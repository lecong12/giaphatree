// POST /api/member-sync — đồng bộ TẤT CẢ trường dùng chung giữa
// giaphatree (Supabase) và family-app (MongoDB).
//
// Bối cảnh đã chốt 02/01/2027: family-app chạy ở hai nơi — Render
// (https://family-app-a02b.onrender.com) và Vercel
// (https://holecong.vercel.app) — nhưng CÙNG code và CÙNG một MongoDB.
// Vì vậy chỉ có 2 database thật (Supabase ↔ MongoDB chung) và giaphatree
// chỉ gửi tới MỘT đầu mối family-app chính (mặc định Render, đổi bằng
// FAMILY_APP_SYNC_URL hoặc SYNC_PEERS một địa chỉ) để tránh ghi trùng vào
// cùng MongoDB. Đầu Vercel tự thấy dữ liệu vì chung MongoDB; khi sửa trên
// Vercel (hay Render) family-app tự báo về endpoint này kèm secret.
//
// Giao thức chung hai phía (family-app làm y hệt):
//   POST /api/member-sync
//   header x-sync-secret (hoặc x-image-sync-secret) = IMAGE_SYNC_SECRET
//   body { source:'giaphatree'|'family-app', eventId, sentAt ISO,
//          mode:'upsert'|'delete'|'pull'|'full',
//          members:[{ id, updatedAt ISO, fields:{...canonical} }],
//          deleted:[{ id, updatedAt, confirmed:true }] }
// Nhận từ peer KHÔNG báo ngược (chống vòng lặp); xung đột giải quyết
// last-writer-wins theo members.sync_updated_at: cũ hơn bỏ qua (conflict),
// bằng + cùng sync_event_id là idempotent, mới hơn mới ghi.
// Riêng trường image có mốc riêng imageUpdatedAt (ISO, tùy chọn) so với
// members.image_updated_at: bản ghi cũ hơn toàn cục nhưng ảnh mới hơn
// thì chỉ áp ảnh (+thay avatar member_media); bản ghi mới hơn toàn cục
// nhưng ảnh cũ/không rõ mốc thì áp trường khác, giữ ảnh hiện tại.
// imageUpdatedAt vắng mặt = mốc ảnh không rõ: chỉ áp ảnh khi ảnh hiện
// tại rỗng/trùng, không đè ảnh khác đang có. (Ảnh up ở giaphatree mà
// family-app vẫn ảnh cũ sau Đồng bộ toàn bộ là do trước đây image bị
// LWW toàn bản ghi nuốt mất, 02/01/2027.)
//
// Hàng đợi thử lại bền vững: family-app Render miễn phí ngủ khi lâu
// không mở nên lần gửi đầu có thể chậm/hụt. Mọi sự kiện push/full từ
// trình duyệt được ghi vào bảng sync_outbox (Supabase) TRƯỚC khi gửi,
// gửi với timeout dài cho Render thức dậy, hụt thì giữ lại thử lại với
// backoff (cron Worker mỗi 5 phút, lần push sau, hoặc khi family-app
// gọi về — lúc đó Render chắc chắn đang thức). Sự kiện cùng người được
// gộp, luôn đọc bản mới nhất từ DB khi gửi nên không mất sửa. Gửi thành
// công mới xóa hàng đợi; nút Đồng bộ toàn bộ cũng bù được mọi hàng chờ.
//
// Trình duyệt giaphatree gọi cùng endpoint kèm token đăng nhập:
//   { action:'push', ids:[...], deletedIds:[...] } sau lưu/sửa/xóa
//   { action:'full' } sau nhập hàng loạt / nút "Đồng bộ toàn bộ":
//     push toàn bộ sang đầu mối chính + pull về áp dụng LWW + báo cáo.
// Secret chỉ nằm phía server, không lộ ra trình duyệt.
//
// Biến phía server: IMAGE_SYNC_SECRET (bắt buộc, cùng giá trị ở
// Cloudflare/Render/Vercel), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY;
// FAMILY_APP_SYNC_URL / SYNC_PEERS tùy chọn đổi đầu mối chính.
//
// Giới hạn Cloudflare Workers Free: 50 subrequest / invocation. Đồng bộ
// toàn bộ ~992 người PHẢI chia lô gửi peer (200 người/lô) và ghi Supabase
// hàng loạt (upsert/delete theo lô), tuyệt đối không PATCH từng người
// để đóng dấu sync — bản cũ làm vậy nên bấm Đồng bộ toàn bộ bị
// "Too many subrequests by single Worker invocation" (02/01/2027).
//
// Avatar fallback Supabase Storage (vụ Lê Công Sang đời 11, Đồng bộ toàn
// bộ 15:33 ngày 02/01/2027: 992 khớp, giaphatree hiện ảnh quân phục mới
// mà family-app vẫn ảnh cũ): khi Cloudinary chưa cấu hình lúc up, avatar
// nằm ở member_media dạng đường dẫn bucket riêng tư gia-pha-media
// (`avatars/<mã>/…`), members.image giữ link cũ và uploadAvatar còn báo
// đã đồng bộ. Đường dẫn Storage không đồng bộ được (isSyncableImage
// false) nên trước đây buildOutgoingMembers gửi members.image cũ, có
// khi không mốc, family-app giữ/đóng dấu mới cho ảnh cũ vĩnh viễn. Nay
// khi push/full/pull, máy chủ tự chuyển avatar Storage đang hiển thị
// sang Cloudinary family-app/members (giới hạn số ảnh mỗi lần gọi theo
// ngân sách subrequest, còn lại xếp hàng sync_outbox thử lại), cập nhật
// members.image + member_media.url với mốc đủ mới để thắng mốc ảnh cũ
// đã bị bump, rồi mới gửi kèm imageUpdatedAt. Chưa chuyển được (thiếu
// Cloudinary/lỗi/quá giới hạn) thì KHÔNG gửi members.image cũ (bỏ hẳn
// trường image) để không đóng dấu mới cho ảnh cũ, và báo số đã
// chuyển/còn chờ trong báo cáo đồng bộ.

import {
  cloudinaryConfigured,
  isSyncableImage,
  storageAvatarPath,
  uploadAvatarToCloudinary,
  MEDIA_BUCKET,
} from './member-image-sync.js';

export const CANONICAL_FIELDS = [
  'full_name', 'other_names', 'gender', 'birth_date', 'death_date', 'is_live',
  'fid', 'mid', 'pid', 'sheet_source', 'generation', 'order', 'branch',
  'address', 'phone', 'job', 'biography', 'note', 'image',
  'birth_calendar', 'birth_lunar_year', 'birth_lunar_month', 'birth_lunar_day',
  'birth_lunar_is_leap', 'death_calendar', 'death_lunar_year',
  'death_lunar_month', 'death_lunar_day', 'death_lunar_is_leap',
  'death_anniv_lunar_month', 'death_anniv_lunar_day', 'death_anniv_lunar_is_leap',
  'latitude', 'longitude', 'gps_province', 'gps_province_code', 'gps_ward',
  'gps_ward_code', 'gps_hamlet', 'gps_precision',
] as const;
export type CanonicalField = (typeof CANONICAL_FIELDS)[number];
export type CanonicalFields = Partial<Record<CanonicalField, unknown>>;

export interface SyncMemberIn {
  id: string;
  updatedAt: string;
  /** Mốc riêng của trường image (ISO, tùy chọn); vắng mặt = không rõ mốc ảnh. */
  imageUpdatedAt?: string;
  /** eventId riêng của người này khi chuyển tiếp bản nhận từ peer (tùy chọn). */
  eventId?: string;
  fields: CanonicalFields;
}
export interface SyncDeletedIn {
  id: string;
  updatedAt: string;
  confirmed?: unknown;
  eventId?: string;
}
export interface SyncPayload {
  source?: unknown;
  eventId?: unknown;
  sentAt?: unknown;
  mode?: unknown;
  members?: unknown;
  deleted?: unknown;
}

export type MemberRow = Record<string, unknown> & { id: string };
export interface Tombstone {
  member_id: string;
  deleted_at: string;
  source: string;
  event_id: string;
}

/** Người tối đa trong một lô gửi sang family-app. */
export const SYNC_CHUNK_SIZE = 200;
/** Dòng tối đa trong một request ghi hàng loạt lên Supabase. */
export const BULK_WRITE_CHUNK = 100;

export function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

const MEMBER_ID_RE = /^[A-Za-z0-9_.-]{1,64}$/;
export function isValidMemberId(id: unknown): id is string {
  return typeof id === 'string' && MEMBER_ID_RE.test(id) && !id.includes('..');
}

function json(b: unknown, s = 200): Response {
  return new Response(JSON.stringify(b), {
    status: s,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const s = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());

function toIntOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
function toNumOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function toBoolOrNull(v: unknown): boolean | null {
  if (typeof v === 'boolean') return v;
  if (v === 1 || v === '1' || v === 'true') return true;
  if (v === 0 || v === '0' || v === 'false') return false;
  return null;
}

/**
 * Ánh xạ một dòng members (Supabase) -> fields canonical gửi family-app.
 * sheet_source theo đúng cách xuất CSV Data/dData hiện tại của app:
 * vo_dau = dData, còn lại (xuat_dinh/con_gai/con_re) = Data
 * (src/utils/csv.ts fullCsvRow). pid chỉ cho vo_dau/con_re (= id_chong,
 * với con_re là mã vợ); fid/mid chỉ cho người trong họ.
 */
export function memberRowToCanonical(row: MemberRow): Record<CanonicalField, unknown> {
  const vaiTro = s(row.vai_tro) || 'xuat_dinh';
  const spouseRole = vaiTro === 'vo_dau' || vaiTro === 'con_re';
  let annivMonth = toIntOrNull(row.death_anniv_lunar_month);
  let annivDay = toIntOrNull(row.death_anniv_lunar_day);
  if ((annivMonth === null || annivDay === null) && s(row.ngay_gio_am)) {
    const m = /^(\d{1,2})\/(\d{1,2})$/.exec(s(row.ngay_gio_am));
    if (m) {
      annivDay = annivDay ?? Number(m[1]);
      annivMonth = annivMonth ?? Number(m[2]);
    }
  }
  return {
    full_name: s(row.ho_ten),
    other_names: s(row.biet_danh),
    gender: s(row.gioi_tinh) === 'Nu' ? 'Nữ' : 'Nam',
    birth_date: s(row.nam_sinh),
    death_date: s(row.ngay_mat),
    is_live: s(row.trang_thai) !== 'da_mat',
    fid: spouseRole ? '' : s(row.id_bo),
    mid: spouseRole ? '' : s(row.id_me),
    pid: spouseRole ? s(row.id_chong) : '',
    sheet_source: vaiTro === 'vo_dau' ? 'dData' : 'Data',
    generation: toIntOrNull(row.doi) ?? 1,
    order: toIntOrNull(row.thu_tu) ?? 1,
    branch: s(row.branch),
    address: s(row.dia_chi),
    phone: s(row.so_dien_thoai),
    job: s(row.nghe_nghiep),
    biography: s(row.biography),
    note: s(row.ghi_chu),
    image: s(row.image),
    birth_calendar: s(row.birth_calendar),
    birth_lunar_year: toIntOrNull(row.birth_lunar_year),
    birth_lunar_month: toIntOrNull(row.birth_lunar_month),
    birth_lunar_day: toIntOrNull(row.birth_lunar_day),
    birth_lunar_is_leap: toBoolOrNull(row.birth_lunar_is_leap) ?? false,
    death_calendar: s(row.death_calendar),
    death_lunar_year: toIntOrNull(row.death_lunar_year),
    death_lunar_month: toIntOrNull(row.death_lunar_month),
    death_lunar_day: toIntOrNull(row.death_lunar_day),
    death_lunar_is_leap: toBoolOrNull(row.death_lunar_is_leap) ?? false,
    death_anniv_lunar_month: annivMonth,
    death_anniv_lunar_day: annivDay,
    death_anniv_lunar_is_leap: toBoolOrNull(row.death_anniv_lunar_is_leap) ?? false,
    latitude: toNumOrNull(row.latitude),
    longitude: toNumOrNull(row.longitude),
    gps_province: s(row.gps_province),
    gps_province_code: s(row.gps_province_code),
    gps_ward: s(row.gps_ward),
    gps_ward_code: s(row.gps_ward_code),
    gps_hamlet: s(row.gps_hamlet),
    gps_precision: s(row.gps_precision),
  };
}

/**
 * Ánh xạ fields canonical nhận từ family-app -> cột members để ghi.
 * Trường vắng mặt = giữ nguyên bản hiện có (existing); trường có mặt
 * (kể cả rỗng/null) = ghi đè. Chỉ trả các cột canonical ánh xạ được nên
 * trường riêng giaphatree (thong_tin_chong, noi_cong_tac, hoc_vi, hoc_ham,
 * giai_thuong, chua_xac_minh, hien_thi_in, xac_nhan*, noi_an_tang,
 * link_ban_do, last_change_*) không bị đụng. ngay_gio_am suy từ
 * death_anniv_lunar_day/month khi có đủ (như nhập CSV Data/dData).
 * vai_tro: bản đã có con_re/con_gai thì giữ nguyên (không phá nối con rể/
 * con gái); còn lại suy từ sheet_source + gender (dData: Nam=con_re,
 * Nữ=vo_dau; Data: Nam=xuat_dinh, Nữ=con_gai — như parseFullCsvRows).
 */
export function canonicalToMemberRow(
  fields: CanonicalFields,
  existing?: MemberRow | null,
): Record<string, unknown> {
  const has = (k: CanonicalField) => Object.prototype.hasOwnProperty.call(fields, k);
  const out: Record<string, unknown> = {};
  const text = (k: CanonicalField, col: string) => {
    if (has(k)) out[col] = s(fields[k]);
  };
  const intText = (k: CanonicalField, col: string) => {
    if (has(k)) {
      const n = toIntOrNull(fields[k]);
      out[col] = n === null ? '' : String(n);
    }
  };
  const boolText = (k: CanonicalField, col: string) => {
    if (has(k)) out[col] = toBoolOrNull(fields[k]) ? '1' : '0';
  };

  text('full_name', 'ho_ten');
  if (has('other_names')) {
    const v = fields.other_names;
    out.biet_danh = Array.isArray(v) ? v.map((x) => s(x)).filter(Boolean).join(', ') : s(v);
  }
  const genderRaw = has('gender') ? s(fields.gender) : s(existing?.gioi_tinh) === 'Nu' ? 'Nữ' : 'Nam';
  const isNu = /^(nữ|nu|f|gai)$/i.test(genderRaw);
  if (has('gender')) out.gioi_tinh = isNu ? 'Nu' : 'Nam';
  text('birth_date', 'nam_sinh');
  text('death_date', 'ngay_mat');
  if (has('is_live')) {
    const live = toBoolOrNull(fields.is_live);
    if (live !== null) out.trang_thai = live ? 'con_song' : 'da_mat';
  } else if (!existing && s(fields.death_date)) {
    out.trang_thai = 'da_mat';
  }
  if (has('generation')) out.doi = toIntOrNull(fields.generation) ?? toIntOrNull(existing?.doi) ?? 1;
  if (has('order')) out.thu_tu = toIntOrNull(fields.order) ?? toIntOrNull(existing?.thu_tu) ?? 1;
  text('branch', 'branch');
  text('address', 'dia_chi');
  text('phone', 'so_dien_thoai');
  text('job', 'nghe_nghiep');
  text('biography', 'biography');
  text('note', 'ghi_chu');
  text('image', 'image');
  text('birth_calendar', 'birth_calendar');
  intText('birth_lunar_year', 'birth_lunar_year');
  intText('birth_lunar_month', 'birth_lunar_month');
  intText('birth_lunar_day', 'birth_lunar_day');
  boolText('birth_lunar_is_leap', 'birth_lunar_is_leap');
  text('death_calendar', 'death_calendar');
  intText('death_lunar_year', 'death_lunar_year');
  intText('death_lunar_month', 'death_lunar_month');
  intText('death_lunar_day', 'death_lunar_day');
  boolText('death_lunar_is_leap', 'death_lunar_is_leap');
  intText('death_anniv_lunar_month', 'death_anniv_lunar_month');
  intText('death_anniv_lunar_day', 'death_anniv_lunar_day');
  boolText('death_anniv_lunar_is_leap', 'death_anniv_lunar_is_leap');
  if (has('latitude')) {
    const n = toNumOrNull(fields.latitude);
    out.latitude = n === null ? '' : String(n);
  }
  if (has('longitude')) {
    const n = toNumOrNull(fields.longitude);
    out.longitude = n === null ? '' : String(n);
  }
  text('gps_province', 'gps_province');
  text('gps_province_code', 'gps_province_code');
  text('gps_ward', 'gps_ward');
  text('gps_ward_code', 'gps_ward_code');
  text('gps_hamlet', 'gps_hamlet');
  text('gps_precision', 'gps_precision');

  const annivDay = has('death_anniv_lunar_day') ? toIntOrNull(fields.death_anniv_lunar_day) : null;
  const annivMonth = has('death_anniv_lunar_month') ? toIntOrNull(fields.death_anniv_lunar_month) : null;
  if (annivDay !== null && annivMonth !== null) {
    out.ngay_gio_am = `${String(annivDay).padStart(2, '0')}/${String(annivMonth).padStart(2, '0')}`;
  }

  // Vai trò + nối quan hệ.
  const existingRole = s(existing?.vai_tro);
  const sheetSource = has('sheet_source')
    ? s(fields.sheet_source)
    : existingRole === 'vo_dau'
      ? 'dData'
      : 'Data';
  let vaiTro: string;
  if (existingRole === 'con_re' || existingRole === 'con_gai') {
    vaiTro = existingRole;
  } else if (sheetSource === 'dData') {
    vaiTro = isNu ? 'vo_dau' : 'con_re';
  } else {
    vaiTro = isNu ? 'con_gai' : 'xuat_dinh';
  }
  out.vai_tro = vaiTro;
  const spouseRole = vaiTro === 'vo_dau' || vaiTro === 'con_re';
  if (spouseRole) {
    out.id_bo = '';
    out.id_me = '';
    out.id_chong = has('pid') && s(fields.pid) ? s(fields.pid) : s(existing?.id_chong);
  } else {
    out.id_chong = '';
    out.id_bo = has('fid') ? s(fields.fid) : s(existing?.id_bo);
    out.id_me = has('mid') ? s(fields.mid) : s(existing?.id_me);
  }
  return out;
}

const TEXT_LIMITS: Partial<Record<CanonicalField, number>> = {
  full_name: 200, other_names: 500, birth_date: 30, death_date: 30,
  branch: 200, address: 500, phone: 50, job: 300, biography: 20000,
  note: 20000, birth_calendar: 30, death_calendar: 30,
  gps_province: 200, gps_province_code: 30, gps_ward: 200,
  gps_ward_code: 30, gps_hamlet: 200, gps_precision: 100,
};

/** Kiểm tra một người trong payload; trả danh sách lỗi (rỗng = hợp lệ). */
export function validateSyncMember(m: unknown, now = Date.now()): string[] {
  const errors: string[] = [];
  if (!m || typeof m !== 'object') return ['không phải object'];
  const rec = m as Record<string, unknown>;
  if (!isValidMemberId(rec.id)) errors.push('mã người không hợp lệ');
  const updatedAt = Date.parse(s(rec.updatedAt));
  if (!Number.isFinite(updatedAt)) errors.push('updatedAt không phải ISO hợp lệ');
  else if (updatedAt > now + 24 * 3600 * 1000) errors.push('updatedAt ở tương lai quá 1 ngày');
  if (rec.imageUpdatedAt !== undefined && rec.imageUpdatedAt !== null && s(rec.imageUpdatedAt)) {
    const imageUpdatedAt = typeof rec.imageUpdatedAt === 'string'
      ? Date.parse(rec.imageUpdatedAt)
      : NaN;
    if (!Number.isFinite(imageUpdatedAt)) errors.push('imageUpdatedAt không phải ISO hợp lệ');
    else if (imageUpdatedAt > now + 24 * 3600 * 1000) errors.push('imageUpdatedAt ở tương lai quá 1 ngày');
  }
  const fields = rec.fields;
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    errors.push('thiếu fields');
    return errors;
  }
  const f = fields as Record<string, unknown>;
  for (const key of Object.keys(f)) {
    if (!(CANONICAL_FIELDS as readonly string[]).includes(key)) {
      errors.push(`trường lạ ngoài whitelist: ${key}`);
    }
  }
  if ('full_name' in f && !s(f.full_name)) errors.push('full_name rỗng');
  for (const [k, limit] of Object.entries(TEXT_LIMITS)) {
    if (k in f && f[k] !== null && typeof f[k] !== 'string' && typeof f[k] !== 'number') {
      errors.push(`${k} phải là chuỗi`);
    } else if (k in f && s(f[k]).length > (limit as number)) {
      errors.push(`${k} quá dài`);
    }
  }
  if ('other_names' in f && !Array.isArray(f.other_names) && typeof f.other_names !== 'string' && f.other_names !== null) {
    errors.push('other_names phải là chuỗi hoặc mảng chuỗi');
  }
  if ('gender' in f && !/^(nam|nữ|nu)$/i.test(s(f.gender))) errors.push('gender phải là Nam/Nữ');
  if ('is_live' in f && toBoolOrNull(f.is_live) === null) errors.push('is_live phải là boolean');
  if ('sheet_source' in f && !['Data', 'dData'].includes(s(f.sheet_source))) {
    errors.push('sheet_source phải là Data/dData');
  }
  for (const k of ['fid', 'mid', 'pid'] as const) {
    if (k in f && s(f[k]) && !isValidMemberId(s(f[k]))) errors.push(`${k} không phải mã người hợp lệ`);
    if (k in f && s(f[k]) && s(f[k]) === s(rec.id)) errors.push(`${k} trỏ về chính mình`);
  }
  if ('generation' in f) {
    const g = toIntOrNull(f.generation);
    if (g === null || g < 1 || g > 40) errors.push('generation ngoài 1–40');
  }
  if ('order' in f) {
    const o = toIntOrNull(f.order);
    if (o === null || o < 1 || o > 100000) errors.push('order không hợp lệ');
  }
  if ('image' in f && !isSyncableImage(s(f.image))) {
    errors.push('image không phải link Cloudinary family-app/members');
  }
  const lunarRanges: [CanonicalField, number, number][] = [
    ['birth_lunar_year', 0, 9999], ['death_lunar_year', 0, 9999],
    ['birth_lunar_month', 1, 12], ['death_lunar_month', 1, 12],
    ['death_anniv_lunar_month', 1, 12],
    ['birth_lunar_day', 1, 31], ['death_lunar_day', 1, 31],
    ['death_anniv_lunar_day', 1, 31],
  ];
  for (const [k, lo, hi] of lunarRanges) {
    if (k in f && f[k] !== null && f[k] !== '') {
      const n = toIntOrNull(f[k]);
      if (n === null || n < lo || n > hi) errors.push(`${k} ngoài ${lo}–${hi}`);
    }
  }
  for (const k of ['birth_lunar_is_leap', 'death_lunar_is_leap', 'death_anniv_lunar_is_leap'] as const) {
    if (k in f && f[k] !== null && f[k] !== '' && toBoolOrNull(f[k]) === null) {
      errors.push(`${k} phải là boolean`);
    }
  }
  if ('latitude' in f && f.latitude !== null && f.latitude !== '') {
    const n = toNumOrNull(f.latitude);
    if (n === null || n < -90 || n > 90) errors.push('latitude ngoài -90–90');
  }
  if ('longitude' in f && f.longitude !== null && f.longitude !== '') {
    const n = toNumOrNull(f.longitude);
    if (n === null || n < -180 || n > 180) errors.push('longitude ngoài -180–180');
  }
  return errors;
}

export type LwwDecision = 'apply' | 'conflict' | 'idempotent';
/**
 * Last-writer-wins: bản đến mới hơn sync_updated_at đang có thì ghi;
 * bằng nhau + cùng eventId là gửi lại (idempotent, không ghi);
 * cũ hơn hoặc bằng mà khác eventId thì bỏ qua (conflict).
 * Chưa có mốc (null) = chưa từng đồng bộ -> nhận.
 */
export function decideLww(
  existingSyncUpdatedAt: string | null | undefined,
  existingEventId: string | null | undefined,
  incomingUpdatedAt: string,
  incomingEventId: string,
): LwwDecision {
  if (!existingSyncUpdatedAt) return 'apply';
  const cur = Date.parse(existingSyncUpdatedAt);
  const inc = Date.parse(incomingUpdatedAt);
  if (!Number.isFinite(cur)) return 'apply';
  if (inc > cur) return 'apply';
  if (inc === cur && existingEventId && existingEventId === incomingEventId) return 'idempotent';
  return 'conflict';
}

export interface SyncStore {
  getMembersByIds(ids: string[]): Promise<MemberRow[]>;
  getAllMembers(): Promise<MemberRow[]>;
  getTombstones(): Promise<Tombstone[]>;
  /** Ghi một người (insert khi existing=null, patch khi đã có). */
  writeMember(id: string, patch: Record<string, unknown>, existing: MemberRow | null): Promise<void>;
  deleteMember(id: string): Promise<void>;
  putTombstone(t: Tombstone): Promise<void>;
  /**
   * Thay avatar member_media khi áp image (rỗng = gỡ). createdAt = mốc
   * ảnh để member_media.created_at khớp image_updated_at, tránh mốc
   * ảnh leo thang mỗi lần Đồng bộ toàn bộ.
   */
  replaceAvatar(id: string, image: string, createdAt?: string): Promise<void>;
  // Đường ghi hàng loạt (1 subrequest/lô) — bắt buộc dùng khi có, kẻo
  // đồng bộ toàn bộ 992 người vượt 50 subrequest của Workers Free.
  writeMembersBulk?(entries: { id: string; patch: Record<string, unknown>; existing: MemberRow | null }[]): Promise<void>;
  deleteMembersBulk?(ids: string[]): Promise<void>;
  putTombstonesBulk?(tombs: Tombstone[]): Promise<void>;
  replaceAvatarsBulk?(entries: { id: string; image: string; createdAt?: string }[]): Promise<void>;
}

export interface ApplyCounts {
  applied: number;
  conflicts: number;
  idempotent: number;
  rejected: number;
  deleted: number;
  deleteConflicts: number;
  errors: { id: string; error: string }[];
}

/**
 * Áp dụng payload nhận từ family-app vào store (Supabase ở server,
 * store giả trong test). KHÔNG báo ngược lại peer.
 * - upsert/full: LWW theo sync_updated_at; tombstone mới hơn/equal chặn
 *   hồi sinh bởi upsert cũ; full thiếu người KHÔNG xóa ai.
 * - delete: chỉ confirmed===true và mới hơn bản hiện có/tombstone cũ.
 */
export async function applyIncomingSync(
  payload: { eventId: string; members: SyncMemberIn[]; deleted: SyncDeletedIn[] },
  store: SyncStore,
  opts?: {
    /** Dòng members đã đọc sẵn (full pull: khỏi đọc lại theo lô, tiết kiệm subrequest). */
    existingRows?: MemberRow[];
    /** Bia mộ đã đọc sẵn, đi cùng existingRows. */
    tombstones?: Tombstone[];
    /**
     * Avatar member_media mới nhất đang có ở giaphatree: ảnh đến từ
     * family-app không được đè avatar đang hiển thị (nhất là avatar
     * Storage chưa chuyển sang Cloudinary) trừ khi mốc ảnh đến mới hơn
     * hẳn created_at của avatar.
     */
    localAvatars?: Map<string, AvatarMediaInfo>;
  },
): Promise<ApplyCounts> {
  const counts: ApplyCounts = {
    applied: 0, conflicts: 0, idempotent: 0, rejected: 0,
    deleted: 0, deleteConflicts: 0, errors: [],
  };
  const memberIds = payload.members.map((m) => m.id);
  const deletedIds = payload.deleted.map((d) => d.id);
  const existingRows = opts?.existingRows
    ?? await store.getMembersByIds([...new Set([...memberIds, ...deletedIds])]);
  const existingById = new Map(existingRows.map((r) => [r.id, r]));
  const tombById = new Map(
    (opts?.tombstones ?? await store.getTombstones()).map((t) => [t.member_id, t]),
  );
  // Gom ghi/xóa/avatar/bia mộ để ghi hàng loạt theo lô ở cuối (không ghi
  // từng người: 992 người = 992 subrequest, vượt giới hạn Workers Free).
  const writes = new Map<string, { id: string; patch: Record<string, unknown>; existing: MemberRow | null }>();
  const avatarWrites = new Map<string, { id: string; image: string; createdAt?: string }>();
  const queueWrite = (id: string, patch: Record<string, unknown>, existing: MemberRow | null) => {
    const prev = writes.get(id);
    if (prev) prev.patch = { ...prev.patch, ...patch };
    else writes.set(id, { id, patch, existing });
  };
  const deletes = new Set<string>();
  const tombWrites = new Map<string, Tombstone>();

  for (const m of payload.members) {
    const eventId = s(m.eventId) || payload.eventId;
    const tomb = tombById.get(m.id);
    if (tomb && Date.parse(m.updatedAt) <= Date.parse(tomb.deleted_at)) {
      counts.conflicts += 1;
      continue;
    }
    const existing = existingById.get(m.id) ?? null;
    const decision = decideLww(
      existing ? s(existing.sync_updated_at) || null : null,
      existing ? s(existing.sync_event_id) : null,
      m.updatedAt,
      eventId,
    );
    // Ảnh quyết định riêng theo imageUpdatedAt so image_updated_at đang
    // lưu, tách khỏi LWW toàn bản ghi ở trên.
    const hasImage = Object.prototype.hasOwnProperty.call(m.fields, 'image');
    const incomingImage = hasImage ? s(m.fields.image) : null;
    const imgStampT = s(m.imageUpdatedAt) ? Date.parse(s(m.imageUpdatedAt)) : NaN;
    const hasImgStamp = Number.isFinite(imgStampT);
    const curImage = s(existing?.image);
    const rawCurStampT = existing ? Date.parse(s(existing.image_updated_at)) : NaN;
    // Avatar member_media đang hiển thị (mới hơn/không cũ hơn mốc
    // members.image) là ảnh thật của người này: mốc so sánh phải tính
    // cả created_at của avatar, nếu không ảnh cũ từ family-app (mốc đã
    // bị bump bởi đồng bộ/import trước) sẽ đè mất avatar Storage chưa
    // kịp chuyển sang Cloudinary và thay luôn member_media.
    const localAvatar = existing ? opts?.localAvatars?.get(m.id) : undefined;
    const localAvatarUrl = localAvatar ? s(localAvatar.url) : '';
    const localAvatarT = localAvatar ? Date.parse(s(localAvatar.created_at)) : NaN;
    const localAvatarIsStorage = Boolean(localAvatarUrl && storageAvatarPath(localAvatarUrl));
    const avatarDisplayed = Boolean(
      localAvatarUrl &&
      localAvatarUrl !== incomingImage &&
      // Avatar Storage đang chờ chuyển không thua mốc bump của ảnh cũ
      // (xem displayedImage); avatar thường mới so mốc như hiển thị.
      (localAvatarIsStorage ||
        !(Number.isFinite(rawCurStampT) && rawCurStampT > (Number.isFinite(localAvatarT) ? localAvatarT : 0) && /^https:\/\//i.test(curImage))),
    );
    // Ảnh đang hiển thị chưa đồng bộ được (Storage/link ngoài) thì ảnh
    // đến không bao giờ đè, kể cả mốc đến mới hơn: mốc đó có thể chỉ là
    // mốc bump của chính ảnh cũ. Ảnh hiển thị sẽ thắng khi chuyển xong
    // với mốc thời điểm chuyển.
    const avatarUnsyncable = avatarDisplayed && !isSyncableImage(localAvatarUrl);
    const curStampT = avatarDisplayed && Number.isFinite(localAvatarT)
      ? Math.max(Number.isFinite(rawCurStampT) ? rawCurStampT : 0, localAvatarT)
      : rawCurStampT;
    let imageApply = false;
    if (incomingImage !== null && !avatarUnsyncable) {
      if (!existing) {
        // Người mới áp tất cả; ảnh rỗng không mốc thì không đóng dấu.
        imageApply = hasImgStamp || incomingImage !== '';
      } else if (hasImgStamp) {
        // Mới hơn mốc đang lưu (chưa có mốc = 0) mới áp; bằng mốc là
        // đã áp rồi, áp lại chỉ làm member_media bị thay vô ích mỗi
        // lần đồng bộ toàn bộ.
        imageApply = imgStampT > (Number.isFinite(curStampT) ? curStampT : 0);
      } else if (curImage === '' && !avatarDisplayed && incomingImage !== '') {
        imageApply = true;
      } else if (!avatarDisplayed && curImage !== '' && curImage === incomingImage) {
        // Trùng link, mốc không rõ: áp để thay avatar member_media cũ
        // đang che link, trừ khi đã đóng dấu từ mốc này trở đi.
        imageApply = !(Number.isFinite(curStampT) && curStampT >= Date.parse(m.updatedAt));
      }
      // Còn lại (mốc không rõ mà ảnh khác đang có, hoặc gỡ ảnh không
      // mốc): không đè ảnh hiện tại.
    }
    const imageStampIso = imageApply
      ? new Date(
          hasImgStamp
            ? imgStampT
            : Math.max(Date.parse(m.updatedAt), Number.isFinite(curStampT) ? curStampT : 0),
        ).toISOString()
      : null;

    if (!existing || decision === 'apply') {
      const patch = canonicalToMemberRow(m.fields, existing);
      if (!existing && !s(patch.ho_ten)) {
        counts.rejected += 1;
        counts.errors.push({ id: m.id, error: 'người mới thiếu full_name' });
        continue;
      }
      if (imageApply && incomingImage !== null && imageStampIso) {
        patch.image = incomingImage;
        patch.image_updated_at = imageStampIso;
      } else {
        // Bản ghi mới hơn nhưng ảnh cũ/không rõ: giữ image +
        // image_updated_at hiện tại, chỉ áp các trường khác.
        delete patch.image;
        if (!existing) patch.image_updated_at = null;
      }
      patch.sync_updated_at = new Date(m.updatedAt).toISOString();
      patch.sync_source = 'family-app';
      patch.sync_event_id = eventId;
      patch.updated_at = new Date(m.updatedAt).toISOString();
      patch.last_changed_by = 'family-app';
      patch.last_change_source = 'sync_family_app';
      patch.last_change_note = `Đồng bộ từ family-app (event ${eventId})`;
      patch.last_batch_id = eventId;
      if (existing) patch.version = (toIntOrNull(existing.version) ?? 1) + 1;
      queueWrite(m.id, patch, existing);
      counts.applied += 1;
      if (imageApply && incomingImage !== null && imageStampIso) {
        // LUÔN thay avatar member_media khi áp ảnh, kể cả members.image
        // đã trùng link (avatar cũ trong member_media che link mới).
        avatarWrites.set(m.id, { id: m.id, image: incomingImage, createdAt: imageStampIso });
      }
      existingById.set(m.id, { ...(existing ?? { id: m.id }), ...patch, id: m.id });
      continue;
    }

    if (imageApply && existing && incomingImage !== null && imageStampIso) {
      // Bản ghi cũ hơn/bằng toàn cục nhưng ảnh mới hơn: chỉ áp image
      // (+thay member_media), không đè trường khác, không lùi mốc
      // sync_updated_at.
      const patch: Record<string, unknown> = {
        image: incomingImage,
        image_updated_at: imageStampIso,
        version: (toIntOrNull(existing.version) ?? 1) + 1,
      };
      queueWrite(m.id, patch, existing);
      avatarWrites.set(m.id, { id: m.id, image: incomingImage, createdAt: imageStampIso });
      existingById.set(m.id, { ...existing, ...patch, id: m.id });
      counts.applied += 1;
      continue;
    }
    if (decision === 'idempotent') counts.idempotent += 1;
    else counts.conflicts += 1;
  }

  for (const d of payload.deleted) {
    if (d.confirmed !== true) {
      counts.rejected += 1;
      counts.errors.push({ id: d.id, error: 'delete thiếu confirmed:true' });
      continue;
    }
    const eventId = s(d.eventId) || payload.eventId;
    const existing = existingById.get(d.id) ?? null;
    const tomb = tombById.get(d.id);
    const curSync = existing ? s(existing.sync_updated_at) : '';
    if (curSync && Date.parse(d.updatedAt) <= Date.parse(curSync)) {
      counts.deleteConflicts += 1;
      continue;
    }
    if (tomb && Date.parse(d.updatedAt) <= Date.parse(tomb.deleted_at)) {
      if (tomb.event_id === eventId) counts.idempotent += 1;
      else counts.deleteConflicts += 1;
      continue;
    }
    if (existing) {
      deletes.add(d.id);
      existingById.delete(d.id);
    }
    const tombstone: Tombstone = {
      member_id: d.id,
      deleted_at: new Date(d.updatedAt).toISOString(),
      source: 'family-app',
      event_id: eventId,
    };
    tombWrites.set(d.id, tombstone);
    tombById.set(d.id, tombstone);
    counts.deleted += 1;
  }
  // Ghi hàng loạt: ưu tiên đường bulk (1 subrequest/lô), store giả trong
  // test không có bulk thì ghi từng người như cũ.
  const writeList = [...writes.values()];
  if (writeList.length) {
    if (store.writeMembersBulk) await store.writeMembersBulk(writeList);
    else for (const w of writeList) await store.writeMember(w.id, w.patch, w.existing);
  }
  const avatarList = [...avatarWrites.values()];
  if (avatarList.length) {
    if (store.replaceAvatarsBulk) await store.replaceAvatarsBulk(avatarList);
    else for (const a of avatarList) await store.replaceAvatar(a.id, a.image, a.createdAt);
  }
  if (deletes.size) {
    const ids = [...deletes];
    if (store.deleteMembersBulk) await store.deleteMembersBulk(ids);
    else for (const id of ids) await store.deleteMember(id);
  }
  if (tombWrites.size) {
    const tombs = [...tombWrites.values()];
    if (store.putTombstonesBulk) await store.putTombstonesBulk(tombs);
    else for (const tb of tombs) await store.putTombstone(tb);
  }
  return counts;
}

/** Avatar member_media mới nhất của một người (để cứu mốc ảnh khi gửi). */
export interface AvatarMediaInfo {
  url: string;
  created_at: string;
  /** Mã dòng member_media (để cập nhật tại chỗ khi chuyển sang Cloudinary). */
  id?: string;
  caption?: string;
  xoa_de_xuat_boi?: string;
  xoa_de_xuat_luc?: string | null;
}

/**
 * Ảnh đang thật sự hiển thị ở giaphatree cho một người, theo đúng quy
 * tắc avatarUrls trong useGenealogyStore: members.image (https) chỉ
 * thắng khi image_updated_at mới hơn created_at của avatar member_media;
 * còn lại avatar thắng; đã gỡ ảnh (image rỗng, mốc gỡ mới hơn avatar)
 * thì không hiện avatar cũ nữa.
 * - avatar-syncable: avatar Cloudinary family-app/members, gửi được.
 * - avatar-unsyncable: avatar đang hiển thị nhưng family-app không đọc
 *   được (đường dẫn Storage gia-pha-media, link ngoài…). storagePath
 *   khác null = chuyển sang Cloudinary được.
 * - members-image: gửi members.image (kể cả rỗng = gỡ ảnh) + mốc.
 * - image-unsyncable: không có avatar thắng, members.image tự nó không
 *   đồng bộ được (vd đường dẫn Storage ghi thẳng vào members.image).
 */
export type DisplayedImage =
  | { kind: 'avatar-syncable'; url: string; stampMs: number }
  | { kind: 'avatar-unsyncable'; url: string; stampMs: number; storagePath: string | null }
  | { kind: 'members-image'; url: string; stampMs: number | null }
  | { kind: 'image-unsyncable'; url: string; stampMs: number | null; storagePath: string | null };

export function displayedImage(row: MemberRow, avatar?: AvatarMediaInfo): DisplayedImage {
  const image = s(row.image);
  const stampT = Date.parse(s(row.image_updated_at));
  const stampMs = Number.isFinite(stampT) ? stampT : null;
  const avatarUrl = avatar ? s(avatar.url) : '';
  const avatarT = avatar ? Date.parse(s(avatar.created_at)) : NaN;
  const avatarMs = Number.isFinite(avatarT) ? avatarT : 0;
  const removed = !image && stampMs !== null && stampMs > avatarMs;
  // Avatar Storage không bao giờ thua members.image chỉ vì mốc: trạng
  // thái "avatar Storage + members.image https + image_updated_at mới
  // hơn avatar" không sinh ra từ luồng up ảnh (up Cloudinary thay luôn
  // avatar member_media), chỉ sinh ra khi mốc ảnh cũ bị bump bởi đồng
  // bộ/import. Ảnh thật đang chờ chuyển phải thắng; mốc chuyển sẽ đủ
  // mới để thắng cả mốc bump đó (conversionStampMs).
  const avatarIsStorage = Boolean(avatarUrl && storageAvatarPath(avatarUrl));
  const imageWins =
    !avatarIsStorage &&
    /^https:\/\//i.test(image) && stampMs !== null && stampMs > avatarMs;
  if (avatarUrl && !removed && !imageWins) {
    // Mốc gửi đi không được cũ hơn mốc members.image đang có: ảnh hiển
    // thị thắng cả hai mốc (vd mốc gỡ/import cũ đã bump image_updated_at
    // mà avatar vẫn là ảnh thật).
    const effStamp = Math.max(avatarMs, stampMs ?? 0);
    if (isSyncableImage(avatarUrl)) {
      return { kind: 'avatar-syncable', url: avatarUrl, stampMs: effStamp };
    }
    return {
      kind: 'avatar-unsyncable',
      url: avatarUrl,
      stampMs: effStamp,
      storagePath: storageAvatarPath(avatarUrl),
    };
  }
  if (image && !isSyncableImage(image)) {
    return { kind: 'image-unsyncable', url: image, stampMs, storagePath: storageAvatarPath(image) };
  }
  return { kind: 'members-image', url: image, stampMs };
}

/** Đóng gói payload gửi đi từ các dòng members + tombstones. */
export function buildOutgoingMembers(
  rows: MemberRow[],
  avatars?: Map<string, AvatarMediaInfo>,
): SyncMemberIn[] {
  return rows.map((row) => {
    // Mốc LWW gửi đi = mốc mới nhất giữa lần sửa ở giaphatree (updated_at)
    // và lần đồng bộ trước (sync_updated_at). Không đóng dấu DB từng
    // người trước khi gửi (tốn subrequest); bản kéo về sau full sẽ đóng
    // dấu hàng loạt qua applyIncomingSync.
    const syncAt = s(row.sync_updated_at);
    const updAt = s(row.updated_at);
    const updatedAt =
      syncAt && updAt
        ? (Date.parse(updAt) > Date.parse(syncAt) ? updAt : syncAt)
        : syncAt || updAt || new Date().toISOString();
    const fields: CanonicalFields = memberRowToCanonical(row);
    const shown = displayedImage(row, avatars?.get(row.id));
    let imageUpdatedAt: string | undefined;
    if (shown.kind === 'avatar-syncable') {
      fields.image = shown.url;
      if (shown.stampMs > 0) imageUpdatedAt = new Date(shown.stampMs).toISOString();
    } else if (shown.kind === 'members-image') {
      fields.image = shown.url;
      if (shown.stampMs !== null) imageUpdatedAt = new Date(shown.stampMs).toISOString();
    } else {
      // Ảnh đang hiển thị chưa đồng bộ được (avatar Storage chưa chuyển
      // sang Cloudinary, thiếu Cloudinary/lỗi/quá giới hạn mỗi lần gọi):
      // TUYỆT ĐỐI không gửi members.image cũ — gửi là family-app giữ ảnh
      // cũ và có thể đóng dấu mốc mới cho nó, ảnh thật không bao giờ
      // thắng nữa (vụ Lê Công Sang). Bỏ hẳn trường image + mốc: bên kia
      // giữ nguyên ảnh của họ, các trường khác vẫn đồng bộ, ảnh thật sẽ
      // sang ở lần chuyển thành công sau.
      delete fields.image;
    }
    return {
      id: row.id,
      updatedAt,
      ...(imageUpdatedAt ? { imageUpdatedAt } : {}),
      eventId: s(row.sync_event_id) || undefined,
      fields,
    };
  });
}

// ---------- Chuyển avatar Storage -> Cloudinary khi đồng bộ ----------

export interface AvatarConversionCandidate {
  id: string;
  row: MemberRow;
  avatar?: AvatarMediaInfo;
  storagePath: string;
  avatarCreatedMs: number;
}

/**
 * Người cần chuyển ảnh: ảnh đang hiển thị là file trong bucket
 * gia-pha-media và khác members.image (đã trùng link Cloudinary thì
 * không cần). Avatar đang chờ Admin duyệt xóa thì bỏ qua lần này —
 * chuyển lúc này sẽ làm mất đề xuất xóa và hồi sinh ảnh sắp bị gỡ.
 * Xếp avatar cũ trước để hàng đợi công bằng qua các lần gọi.
 */
export function findAvatarConversionCandidates(
  rows: MemberRow[],
  avatars?: Map<string, AvatarMediaInfo>,
): AvatarConversionCandidate[] {
  const out: AvatarConversionCandidate[] = [];
  for (const row of rows) {
    const avatar = avatars?.get(row.id);
    if (avatar && s(avatar.xoa_de_xuat_boi)) continue;
    const shown = displayedImage(row, avatar);
    if (
      (shown.kind === 'avatar-unsyncable' || shown.kind === 'image-unsyncable') &&
      shown.storagePath
    ) {
      // Gồm cả ca members.image tự nó là đường dẫn Storage (không có
      // avatar member_media riêng): vẫn chuyển file để family-app đọc
      // được. Avatar chờ duyệt xóa đã bị bỏ qua ở trên.
      out.push({
        id: row.id,
        row,
        avatar: shown.kind === 'avatar-unsyncable' ? avatar : undefined,
        storagePath: shown.storagePath,
        avatarCreatedMs: shown.kind === 'avatar-unsyncable' ? shown.stampMs : (shown.stampMs ?? 0),
      });
    }
  }
  return out.sort((a, b) => a.avatarCreatedMs - b.avatarCreatedMs || a.id.localeCompare(b.id));
}

/**
 * Mốc ảnh sau khi chuyển: phải thắng mốc ảnh cũ bên family-app, mà mốc
 * đó có thể đã bị bump mới hơn created_at của avatar bởi các lần đồng
 * bộ/import trước (ảnh cũ gửi không mốc rồi được đóng dấu lúc áp).
 * Vì vậy mốc chuyển = thời điểm chuyển (now), và nếu image_updated_at
 * cục bộ còn mới hơn now (đã bump/import mốc tương lai gần) thì lấy
 * mốc đó + 1 giây. Trần now + 23 giờ để không bị validate phía nhận
 * chặn "imageUpdatedAt ở tương lai quá 1 ngày" khi mốc cục bộ là rác
 * tương lai xa — trường hợp đó ảnh vẫn sang, chỉ mốc bị kẹp.
 */
export function conversionStampMs(row: MemberRow, avatarCreatedMs: number, nowMs: number): number {
  const stampT = Date.parse(s(row.image_updated_at));
  const wanted = Math.max(
    nowMs,
    avatarCreatedMs + 1000,
    Number.isFinite(stampT) ? stampT + 1000 : 0,
  );
  return Math.min(wanted, nowMs + 23 * 3600 * 1000);
}

export type SyncCallKind = 'full-browser' | 'full-deliver' | 'push' | 'pull' | 'receive-outbox';

/**
 * Ngân sách subrequest mục tiêu cho một lần gọi (giới hạn Workers Free
 * là 50; chừa biên cho lần gửi peer phải thử lại khi Render đang thức).
 */
export const SUBREQUEST_BUDGET = 42;
/** Subrequest cố định của bước chuyển ảnh: ghi members hàng loạt 1 + ghi member_media hàng loạt 1–2 + xếp hàng thử lại 1. */
export const CONVERSION_FIXED_SUBREQUESTS = 4;
/** Mỗi avatar chuyển tốn 2 subrequest: tải file Storage + tải lên Cloudinary. */
export const CONVERSION_SUBREQUESTS_PER_AVATAR = 2;
export const MAX_AVATAR_CONVERSIONS_PER_CALL = 10;

/** Ước lượng subrequest nền của một lần đồng bộ (chưa tính chuyển ảnh). */
export function estimateSyncBaseSubrequests(kind: SyncCallKind, people: number): number {
  const chunks = Math.max(1, Math.ceil(people / SYNC_CHUNK_SIZE));
  switch (kind) {
    case 'full-browser':
      // Nút Đồng bộ toàn bộ 992 người (5 lô): auth + xếp hàng + đọc
      // members/tombstones/avatar + gửi 5 lô + pull + áp dụng hàng loạt
      // + xóa hàng đợi + đếm pending ≈ 28 như đã đo/ước lượng trước đây.
      return 23 + chunks;
    case 'full-deliver':
      // Chỉ gửi toàn bộ từ hàng đợi (cron/push gộp): đọc 3 + gửi theo lô
      // + liệt kê/xóa/đếm hàng đợi.
      return 11 + chunks;
    case 'push':
      // Mỗi lô: đọc + đóng dấu + đọc avatar + gửi (tính cả thử lại) ≈ 5,
      // cộng auth/xếp hàng/liệt kê/xóa/đếm ≈ 5.
      return 5 + 5 * chunks;
    case 'pull':
      // Family-app kéo về: đọc members/tombstones/avatar.
      return 4;
    case 'receive-outbox':
      // Đang trong lần nhận payload từ family-app (đã tốn subrequest áp
      // dụng): không chuyển ảnh ở đây, chỉ xếp hàng cho cron/lần sau.
      return Number.POSITIVE_INFINITY;
  }
}

/**
 * Số avatar Storage tối đa được chuyển trong một lần gọi sao cho tổng
 * subrequest (nền + cố định + 2/ảnh) không vượt ngân sách. Full 992
 * người: nền 28 -> chuyển tối đa 5 ảnh/lần, còn lại xếp hàng thử lại.
 */
export function avatarConversionCap(kind: SyncCallKind, people: number): number {
  const base = estimateSyncBaseSubrequests(kind, people);
  if (!Number.isFinite(base)) return 0;
  const cap = Math.floor(
    (SUBREQUEST_BUDGET - base - CONVERSION_FIXED_SUBREQUESTS) /
      CONVERSION_SUBREQUESTS_PER_AVATAR,
  );
  return Math.max(0, Math.min(MAX_AVATAR_CONVERSIONS_PER_CALL, cap));
}

export interface AvatarConversionReport {
  /** Tổng người có avatar Storage đang hiển thị cần chuyển. */
  candidates: number;
  /** Đã chuyển sang Cloudinary trong lần gọi này. */
  converted: number;
  /** Còn chờ (quá giới hạn mỗi lần gọi / lỗi / thiếu Cloudinary). */
  pending: number;
  /** Số ảnh thử chuyển nhưng lỗi trong lần gọi này. */
  failed: number;
  pendingIds: string[];
  cloudinaryConfigured: boolean;
  note?: string;
}

export function emptyAvatarReport(cloudinaryConfigured = true): AvatarConversionReport {
  return {
    candidates: 0, converted: 0, pending: 0, failed: 0,
    pendingIds: [], cloudinaryConfigured,
  };
}

export interface ConvertedAvatar {
  id: string;
  row: MemberRow;
  avatar?: AvatarMediaInfo;
  image: string;
  stampIso: string;
}

export interface AvatarConversionDeps {
  cloudinaryConfigured: boolean;
  download: (storagePath: string) => Promise<Blob>;
  upload: (memberId: string, file: Blob) => Promise<string>;
  /** Ghi members.image + image_updated_at và member_media.url hàng loạt. */
  persist: (entries: ConvertedAvatar[]) => Promise<void>;
  /** Xếp hàng sync_outbox thử lại các mã còn chờ (cron 5 phút/lần sau). */
  enqueueRetry?: (ids: string[]) => Promise<void>;
  now?: () => number;
}

/**
 * Chuyển tối đa `cap` avatar Storage đang hiển thị sang Cloudinary,
 * cập nhật tại chỗ rows/avatars để payload gửi ngay sau đó mang link
 * mới + imageUpdatedAt đủ mới. Ảnh chưa chuyển được giữ nguyên trạng
 * thái (buildOutgoingMembers sẽ bỏ trường image, không gửi ảnh cũ) và
 * được xếp hàng thử lại tự động khi Cloudinary đã cấu hình. Thiếu
 * Cloudinary thì không xếp hàng vòng lặp vô ích, chỉ báo rõ trong note.
 */
export async function convertStorageAvatars(
  rows: MemberRow[],
  avatars: Map<string, AvatarMediaInfo> | undefined,
  cap: number,
  deps: AvatarConversionDeps,
): Promise<AvatarConversionReport> {
  const candidates = findAvatarConversionCandidates(rows, avatars);
  const report = emptyAvatarReport(deps.cloudinaryConfigured);
  report.candidates = candidates.length;
  // Ảnh đang hiển thị không đồng bộ được nhưng cũng không phải file
  // Storage (link ngoài…): không chuyển tự động được, payload bỏ trường
  // image như thường, nhưng phải đếm + báo rõ chứ không im lặng.
  const blocked = rows.filter((row) => {
    const shown = displayedImage(row, avatars?.get(row.id));
    return (
      (shown.kind === 'avatar-unsyncable' || shown.kind === 'image-unsyncable') &&
      !shown.storagePath
    );
  }).length;
  const blockedNote = blocked
    ? ` Có ${blocked} ảnh đại diện đang hiển thị không phải link Cloudinary/kho Supabase nên chưa đồng bộ sang family-app được (chưa gửi ảnh cũ cho những người này).`
    : '';
  if (!candidates.length) {
    report.pending = blocked;
    if (blockedNote) report.note = blockedNote.trim();
    return report;
  }
  if (!deps.cloudinaryConfigured) {
    report.pending = candidates.length + blocked;
    report.pendingIds = candidates.map((c) => c.id);
    report.note =
      `Còn ${candidates.length} ảnh đại diện nằm trong kho Supabase của giaphatree chưa chuyển sang ` +
      'Cloudinary được vì chưa đặt biến CLOUDINARY_* trên Cloudflare; chưa gửi ảnh cũ sang family-app.' +
      blockedNote;
    return report;
  }
  const nowMs = deps.now?.() ?? Date.now();
  const converted: ConvertedAvatar[] = [];
  const failedIds: string[] = [];
  for (const candidate of candidates.slice(0, Math.max(0, cap))) {
    try {
      const file = await deps.download(candidate.storagePath);
      const image = await deps.upload(candidate.id, file);
      if (!isSyncableImage(image) || !image) {
        throw new Error('Link Cloudinary trả về không hợp lệ');
      }
      const stampIso = new Date(
        conversionStampMs(candidate.row, candidate.avatarCreatedMs, nowMs),
      ).toISOString();
      converted.push({
        id: candidate.id, row: candidate.row, avatar: candidate.avatar, image, stampIso,
      });
    } catch {
      failedIds.push(candidate.id);
    }
  }
  let persisted: ConvertedAvatar[] = [];
  if (converted.length) {
    try {
      await deps.persist(converted);
      persisted = converted;
    } catch {
      // Ghi DB hụt: coi như chưa chuyển (payload sẽ bỏ trường image,
      // không gửi ảnh cũ), xếp hàng thử lại toàn bộ.
      failedIds.push(...converted.map((c) => c.id));
    }
  }
  for (const entry of persisted) {
    entry.row.image = entry.image;
    entry.row.image_updated_at = entry.stampIso;
    entry.row.version = (toIntOrNull(entry.row.version) ?? 1) + 1;
    if (avatars) {
      avatars.set(entry.id, {
        ...(entry.avatar ?? {}),
        url: entry.image,
        created_at: entry.stampIso,
      });
    }
  }
  const doneIds = new Set(persisted.map((c) => c.id));
  report.converted = persisted.length;
  report.failed = failedIds.length;
  report.pendingIds = candidates.filter((c) => !doneIds.has(c.id)).map((c) => c.id);
  report.pending = report.pendingIds.length + blocked;
  if (report.pendingIds.length > 0) {
    report.note =
      `Đã chuyển ${report.converted} ảnh đại diện từ kho Supabase sang Cloudinary, còn ` +
      `${report.pendingIds.length} ảnh chờ chuyển (giới hạn subrequest mỗi lần gọi) — app tự thử lại, ` +
      'chưa gửi ảnh cũ sang family-app cho các người này.' + blockedNote;
    if (deps.enqueueRetry) {
      await deps.enqueueRetry(report.pendingIds).catch(() => undefined);
    }
  } else if (report.converted > 0) {
    report.note =
      `Đã chuyển ${report.converted} ảnh đại diện từ kho Supabase sang Cloudinary để đồng bộ sang family-app.` +
      blockedNote;
  } else if (blockedNote) {
    report.note = blockedNote.trim();
  }
  return report;
}

/**
 * Chia payload gửi peer thành lô tối đa SYNC_CHUNK_SIZE người (deleted
 * chia đều theo lô). 992 người -> 5 lô, mỗi lô 1 subrequest.
 */
export function buildChunkedPayloads(
  members: SyncMemberIn[],
  deleted: SyncDeletedIn[],
  mode: 'upsert' | 'delete' | 'full',
  eventId: string,
  sentAt: string,
): Record<string, unknown>[] {
  const memberChunks = chunkArray(members, SYNC_CHUNK_SIZE);
  const deletedChunks = chunkArray(deleted, SYNC_CHUNK_SIZE);
  const total = Math.max(memberChunks.length, deletedChunks.length, 1);
  return Array.from({ length: total }, (_, i) => ({
    source: 'giaphatree',
    eventId,
    sentAt,
    mode,
    members: memberChunks[i] ?? [],
    deleted: deletedChunks[i] ?? [],
  }));
}
export function buildOutgoingDeleted(tombs: Tombstone[]): SyncDeletedIn[] {
  return tombs.map((t) => ({
    id: t.member_id,
    updatedAt: t.deleted_at,
    confirmed: true,
    eventId: t.event_id || undefined,
  }));
}

/**
 * Đầu mối family-app chính duy nhất để gửi: SYNC_PEERS (danh sách cách
 * nhau dấu phẩy — chỉ lấy địa chỉ ĐẦU TIÊN vì Render+Vercel chung một
 * MongoDB, gửi cả hai là ghi trùng) hoặc FAMILY_APP_SYNC_URL cũ; mặc
 * định Render. Địa chỉ gốc hay .../api/member-image-sync đều đổi path
 * thành /api/member-sync.
 */
export function resolveSyncPeer(env: {
  SYNC_PEERS?: string;
  FAMILY_APP_SYNC_URL?: string;
}): string {
  const candidates = [
    ...(env.SYNC_PEERS || '').split(',').map((x) => x.trim()).filter(Boolean),
    (env.FAMILY_APP_SYNC_URL || '').trim(),
    'https://family-app-a02b.onrender.com',
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      const u = new URL(c);
      if (u.protocol !== 'https:') continue;
      u.pathname = '/api/member-sync';
      u.search = '';
      u.hash = '';
      return u.toString();
    } catch {
      continue;
    }
  }
  return 'https://family-app-a02b.onrender.com/api/member-sync';
}

// ---------- Hàng đợi thử lại sync_outbox ----------

export interface OutboxRow {
  id: string;
  event_id: string;
  kind: 'push' | 'full';
  payload: { ids?: string[]; deletedIds?: string[] };
  attempts: number;
  next_attempt_at: string;
  last_error?: string;
  created_at?: string;
}

/** Backoff thử lại: 30s, 1m, 2m, 4m… tối đa 30 phút. */
export function retryDelayMs(attempts: number): number {
  const base = 30_000 * 2 ** Math.max(0, attempts);
  return Math.min(base, 30 * 60_000);
}

export const PUSH_SOFT_TIMEOUT_MS = 10_000;

/**
 * Chờ một việc tối đa softMs: xong kịp thì trả kết quả, quá hạn trả
 * { timedOut: true } để nơi gọi báo đã xếp hàng, việc gốc vẫn chạy
 * tiếp ở nền (hàng đợi sync_outbox là lưới an toàn nếu nền bị cắt).
 */
export async function withSoftTimeout<T>(
  work: Promise<T>,
  softMs: number,
): Promise<{ timedOut: false; value: T } | { timedOut: true }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work.then((value) => ({ timedOut: false as const, value })),
      new Promise<{ timedOut: true }>((resolve) => {
        timer = setTimeout(() => resolve({ timedOut: true }), softMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface CoalescedOutbox {
  full: boolean;
  ids: string[];
  deletedIds: string[];
  rowIds: string[];
  eventId: string;
}

/**
 * Gộp các sự kiện chờ: có full thì một lần full thay tất cả; push gộp
 * mã người (bản mới nhất đọc từ DB lúc gửi nên sửa sau thắng). Người
 * vừa sửa vừa xóa trong hàng chờ: giữ cả hai mã, lúc gửi tra DB quyết
 * định theo tồn tại thật. eventId lấy của sự kiện mới nhất.
 */
export function coalesceOutbox(rows: OutboxRow[]): CoalescedOutbox {
  const ids = new Set<string>();
  const deletedIds = new Set<string>();
  let full = false;
  for (const r of rows) {
    if (r.kind === 'full') full = true;
    for (const id of r.payload?.ids ?? []) ids.add(id);
    for (const id of r.payload?.deletedIds ?? []) deletedIds.add(id);
  }
  return {
    full,
    ids: [...ids],
    deletedIds: [...deletedIds],
    rowIds: rows.map((r) => r.id),
    eventId: rows.length ? rows[rows.length - 1].event_id : '',
  };
}

export interface OutboxDeps {
  listDue: () => Promise<OutboxRow[]>;
  remove: (rowIds: string[]) => Promise<void>;
  fail: (rows: OutboxRow[], error: string, nextAttemptAt: string) => Promise<void>;
  deliver: (merged: CoalescedOutbox) => Promise<AvatarConversionReport | void>;
  countPending: () => Promise<number>;
  now?: () => number;
}

/**
 * Thử gửi các sự kiện đến hạn một lượt (đã gộp). Thành công xóa hàng
 * đợi; hụt giữ lại, tăng attempts và hẹn lần sau theo backoff. Báo cáo
 * chuyển avatar Storage (nếu có) đi kèm để hiện cho người dùng.
 */
export async function processOutboxWithDeps(
  deps: OutboxDeps,
): Promise<{ delivered: boolean; pending: number; error?: string; avatar?: AvatarConversionReport }> {
  const rows = await deps.listDue();
  if (!rows.length) return { delivered: false, pending: await deps.countPending() };
  const merged = coalesceOutbox(rows);
  try {
    const avatar = (await deps.deliver(merged)) || undefined;
    await deps.remove(merged.rowIds);
    return { delivered: true, pending: await deps.countPending(), ...(avatar ? { avatar } : {}) };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Lỗi gửi đồng bộ';
    const maxAttempts = Math.max(...rows.map((r) => r.attempts || 0));
    const next = new Date((deps.now?.() ?? Date.now()) + retryDelayMs(maxAttempts)).toISOString();
    await deps.fail(rows, message, next).catch(() => undefined);
    // Hàng đã xếp mà đếm pending hụt (vd hết subrequest) thì pending vẫn
    // phải >= số hàng đang chờ, không bao giờ báo 0 khi đã xếp hàng.
    const counted = await deps.countPending().catch(() => 0);
    return { delivered: false, pending: Math.max(counted, rows.length), error: message };
  }
}

// ---------- Store Supabase (service role qua PostgREST) ----------

function supabaseAdmin(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return url && key ? { url, key } : null;
}

async function sbFetch(path: string, init: RequestInit): Promise<Response> {
  const sb = supabaseAdmin();
  if (!sb) throw new Error('missing-service-role');
  return fetch(`${sb.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: sb.key,
      authorization: `Bearer ${sb.key}`,
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

async function sbGetAll(path: string): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  const page = 1000;
  for (let offset = 0; ; offset += page) {
    const res = await sbFetch(`${path}${path.includes('?') ? '&' : '?'}limit=${page}&offset=${offset}`, {
      method: 'GET',
    });
    if (!res.ok) throw new Error(`Supabase GET ${path.split('?')[0]} lỗi ${res.status}`);
    const rows = (await res.json().catch(() => [])) as Record<string, unknown>[];
    out.push(...rows);
    if (rows.length < page) break;
  }
  return out;
}

function makeSupabaseStore(): SyncStore {
  return {
    async getMembersByIds(ids) {
      if (!ids.length) return [];
      const rows: MemberRow[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        const chunk = ids.slice(i, i + 200);
        const inList = chunk.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
        const res = await sbFetch(`members?id=in.(${encodeURIComponent(inList)})&select=*`, {
          method: 'GET',
        });
        if (!res.ok) throw new Error(`Không đọc được members (${res.status})`);
        rows.push(...((await res.json().catch(() => [])) as MemberRow[]));
      }
      return rows;
    },
    async getAllMembers() {
      return (await sbGetAll('members?select=*&order=id')) as MemberRow[];
    },
    async getTombstones() {
      return (await sbGetAll('member_sync_tombstones?select=*')) as unknown as Tombstone[];
    },
    async writeMember(id, patch, existing) {
      if (existing) {
        const version = toIntOrNull(existing.version);
        const filter = version === null
          ? `members?id=eq.${encodeURIComponent(id)}`
          : `members?id=eq.${encodeURIComponent(id)}&version=eq.${version}`;
        const res = await sbFetch(filter, {
          method: 'PATCH',
          headers: { prefer: 'return=representation' },
          body: JSON.stringify(patch),
        });
        if (!res.ok) throw new Error(`Không ghi được người ${id} (${res.status})`);
        const rows = (await res.json().catch(() => [])) as unknown[];
        if (!rows.length) throw new Error(`Người ${id} vừa đổi version, bỏ qua để tránh ghi đè`);
      } else {
        const res = await sbFetch('members', {
          method: 'POST',
          headers: { prefer: 'return=minimal' },
          body: JSON.stringify({ id, version: 1, ...patch }),
        });
        if (!res.ok) throw new Error(`Không thêm được người ${id} (${res.status})`);
      }
    },
    async deleteMember(id) {
      const res = await sbFetch(`members?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(`Không xóa được người ${id} (${res.status})`);
      await sbFetch(`member_media?member_id=eq.${encodeURIComponent(id)}&kind=eq.avatar`, {
        method: 'DELETE',
      }).catch(() => undefined);
    },
    async putTombstone(t) {
      const res = await sbFetch('member_sync_tombstones?on_conflict=member_id', {
        method: 'POST',
        headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(t),
      });
      if (!res.ok) throw new Error(`Không ghi được tombstone ${t.member_id} (${res.status})`);
    },
    async replaceAvatar(id, image, createdAt) {
      const del = await sbFetch(
        `member_media?member_id=eq.${encodeURIComponent(id)}&kind=eq.avatar`,
        { method: 'DELETE' },
      );
      if (!del.ok) throw new Error(`Chưa thay được avatar của ${id} (${del.status})`);
      if (image) {
        const ins = await sbFetch('member_media', {
          method: 'POST',
          body: JSON.stringify({
            member_id: id, kind: 'avatar', url: image, caption: '',
            ...(createdAt ? { created_at: createdAt } : {}),
          }),
        });
        if (!ins.ok) throw new Error(`Chưa ghi được avatar của ${id} (${ins.status})`);
      }
    },
    // Ghi hàng loạt: upsert mảng theo lô BULK_WRITE_CHUNK dòng, 1
    // subrequest/lô (992 người = 10 subrequest thay vì 992).
    async writeMembersBulk(entries) {
      const existingEntries = entries.filter((e) => e.existing);
      const newEntries = entries.filter((e) => !e.existing);
      // Người đã có: gửi nguyên dòng hiện tại + patch (đủ mọi cột, không
      // cột nào bị null hóa); người mới: chỉ patch + version 1, cột còn
      // lại lấy mặc định của bảng.
      const groups: Record<string, unknown>[][] = [
        existingEntries.map((e) => ({ ...(e.existing as MemberRow), ...e.patch, id: e.id })),
        newEntries.map((e) => ({ id: e.id, version: 1, ...e.patch })),
      ];
      for (const group of groups) {
        for (const chunk of chunkArray(group, BULK_WRITE_CHUNK)) {
          // PostgREST bulk insert cần mọi object cùng tập khóa: bổ khóa
          // thiếu bằng giá trị rỗng đúng kiểu của dòng mẫu.
          const keys = [...new Set(chunk.flatMap((r) => Object.keys(r)))];
          const normalized = chunk.map((r) => {
            const out: Record<string, unknown> = {};
            for (const k of keys) {
              if (k in r) out[k] = r[k];
              else {
                const sample = chunk.find((x) => k in x)?.[k];
                out[k] = typeof sample === 'number' ? 0 : typeof sample === 'boolean' ? false : '';
              }
            }
            return out;
          });
          const res = await sbFetch('members?on_conflict=id', {
            method: 'POST',
            headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify(normalized),
          });
          if (!res.ok) {
            const detail = await res.text().catch(() => '');
            throw new Error(`Không ghi hàng loạt được ${chunk.length} người (${res.status}) ${detail.slice(0, 200)}`);
          }
        }
      }
    },
    async deleteMembersBulk(ids) {
      for (const chunk of chunkArray(ids, SYNC_CHUNK_SIZE)) {
        const inList = chunk.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
        const res = await sbFetch(`members?id=in.(${encodeURIComponent(inList)})`, { method: 'DELETE' });
        if (!res.ok) throw new Error(`Không xóa hàng loạt được (${res.status})`);
        await sbFetch(
          `member_media?member_id=in.(${encodeURIComponent(inList)})&kind=eq.avatar`,
          { method: 'DELETE' },
        ).catch(() => undefined);
      }
    },
    async putTombstonesBulk(tombs) {
      for (const chunk of chunkArray(tombs, SYNC_CHUNK_SIZE)) {
        const res = await sbFetch('member_sync_tombstones?on_conflict=member_id', {
          method: 'POST',
          headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(chunk),
        });
        if (!res.ok) throw new Error(`Không ghi hàng loạt bia mộ được (${res.status})`);
      }
    },
    async replaceAvatarsBulk(entries) {
      for (const chunk of chunkArray(entries, SYNC_CHUNK_SIZE)) {
        const inList = chunk.map((e) => `"${e.id.replace(/"/g, '')}"`).join(',');
        const del = await sbFetch(
          `member_media?member_id=in.(${encodeURIComponent(inList)})&kind=eq.avatar`,
          { method: 'DELETE' },
        );
        if (!del.ok) throw new Error(`Chưa thay hàng loạt avatar được (${del.status})`);
        const withImage = chunk.filter((e) => e.image);
        if (withImage.length) {
          const ins = await sbFetch('member_media', {
            method: 'POST',
            body: JSON.stringify(
              withImage.map((e) => ({
                member_id: e.id, kind: 'avatar', url: e.image, caption: '',
                ...(e.createdAt ? { created_at: e.createdAt } : {}),
              })),
            ),
          });
          if (!ins.ok) throw new Error(`Chưa ghi hàng loạt avatar được (${ins.status})`);
        }
      }
    },
  };
}

function newEventId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return c?.randomUUID ? c.randomUUID() : `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function sendToPeer(body: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const secret = process.env.IMAGE_SYNC_SECRET || '';
  const peer = resolveSyncPeer(process.env as { SYNC_PEERS?: string; FAMILY_APP_SYNC_URL?: string });
  // Render miễn phí ngủ khi lâu không mở, thức dậy có thể mất ~1 phút:
  // timeout 55s mỗi lần thử; hụt nhanh (mất mạng/502 lúc đang thức) thử
  // lại một lần trong cùng request, hụt nữa thì hàng đợi sync_outbox
  // thử lại sau với backoff.
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = Date.now();
    const res = await fetch(peer, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-sync-secret': secret },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(55_000),
    }).catch(() => null);
    if (res) {
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok || attempt === 1 || Date.now() - started > 20_000) {
        return { ok: res.ok, status: res.status, data };
      }
    } else if (attempt === 1 || Date.now() - started > 20_000) {
      return {
        ok: false,
        status: 0,
        data: { error: `Không gọi được family-app (${peer}) — có thể Render đang ngủ` },
      };
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  return { ok: false, status: 0, data: { error: `Không gọi được family-app (${peer})` } };
}

/**
 * Gửi members/deleted sang peer theo lô SYNC_CHUNK_SIZE, gộp counts các
 * lô. Hụt giữa chừng thì lỗi kèm tiến độ đã gửi (lô đã nhận là
 * idempotent, thử lại toàn bộ không sao).
 */
async function sendChunkedToPeer(
  members: SyncMemberIn[],
  deleted: SyncDeletedIn[],
  mode: 'upsert' | 'delete' | 'full',
  eventId: string,
): Promise<{ chunks: number; people: number; counts: Record<string, unknown> }> {
  const payloads = buildChunkedPayloads(members, deleted, mode, eventId, new Date().toISOString());
  const counts: Record<string, unknown> = {};
  let sentPeople = 0;
  for (let i = 0; i < payloads.length; i++) {
    const sent = await sendToPeer(payloads[i]);
    if (!sent.ok) {
      const base = s(sent.data.error) || `family-app chưa nhận đồng bộ (${sent.status || 'mất mạng'})`;
      throw new Error(
        payloads.length > 1
          ? `Đã gửi ${sentPeople}/${members.length} người (${i}/${payloads.length} lô) thì hụt: ${base}`
          : base,
      );
    }
    sentPeople += (payloads[i].members as unknown[]).length;
    const c = (sent.data.counts ?? {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries(c)) {
      if (typeof v === 'number') counts[k] = (typeof counts[k] === 'number' ? (counts[k] as number) : 0) + v;
      else if (Array.isArray(v)) counts[k] = [...((counts[k] as unknown[]) ?? []), ...v].slice(0, 50);
    }
  }
  return { chunks: payloads.length, people: members.length, counts };
}


// ---------- sync_outbox phía server (Supabase, service role) ----------

/** Ghi sự kiện chờ trước khi gửi; false nếu chưa chạy schema 0013. */
async function enqueueOutbox(
  kind: 'push' | 'full',
  payload: { ids?: string[]; deletedIds?: string[] },
  eventId: string,
): Promise<boolean> {
  const res = await sbFetch('sync_outbox', {
    method: 'POST',
    headers: { prefer: 'return=minimal' },
    body: JSON.stringify({ event_id: eventId, kind, payload }),
  }).catch(() => null);
  return Boolean(res?.ok);
}

async function removeOutboxEvent(eventId: string): Promise<void> {
  await sbFetch(`sync_outbox?event_id=eq.${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
  }).catch(() => undefined);
}

async function markOutboxEventFailed(eventId: string, error: string): Promise<void> {
  await sbFetch(`sync_outbox?event_id=eq.${encodeURIComponent(eventId)}`, {
    method: 'PATCH',
    headers: { prefer: 'return=minimal' },
    body: JSON.stringify({
      attempts: 1,
      next_attempt_at: new Date(Date.now() + retryDelayMs(0)).toISOString(),
      last_error: error.slice(0, 500),
      updated_at: new Date().toISOString(),
    }),
  }).catch(() => undefined);
}

async function countPendingOutbox(): Promise<number> {
  // Đếm chính xác bằng header count của PostgREST (1 subrequest, không
  // tải hết hàng); hụt thì trả -1 để nơi gọi không báo nhầm 0.
  const res = await sbFetch('sync_outbox?select=id', {
    method: 'GET',
    headers: { prefer: 'count=exact', range: '0-0' },
  }).catch(() => null);
  if (!res?.ok) return -1;
  const total = Number((res.headers.get('content-range') || '').split('/')[1]);
  if (Number.isFinite(total)) return total;
  const rows = (await res.json().catch(() => [])) as unknown[];
  return Array.isArray(rows) ? rows.length : -1;
}

/**
 * Đọc avatar member_media hàng loạt để buildOutgoingMembers cứu mốc
 * ảnh + chuyển avatar Storage sang Cloudinary: có ids thì 1 query/lô
 * 200 người, không ids (full/pull) thì phân trang sbGetAll
 * (member_media có thể quá 1000 dòng). Chỉ giữ avatar mới nhất của mỗi
 * người, kèm mã dòng/caption/đề xuất xóa để cập nhật tại chỗ khi
 * chuyển. Schema cũ chưa có cột xoa_* thì đọc lại dạng rút gọn.
 */
async function fetchAvatarMap(ids?: string[]): Promise<Map<string, AvatarMediaInfo>> {
  const map = new Map<string, AvatarMediaInfo>();
  const add = (rows: Record<string, unknown>[]) => {
    for (const r of rows) {
      const id = s(r.member_id);
      const url = s(r.url);
      const createdAt = s(r.created_at);
      if (!id || !url) continue;
      const prev = map.get(id);
      if (!prev || Date.parse(createdAt) >= Date.parse(prev.created_at)) {
        map.set(id, {
          url,
          created_at: createdAt,
          id: s(r.id) || undefined,
          caption: s(r.caption),
          // Schema cũ chưa có cột xoa_*: để undefined để persist không
          // gửi cột không tồn tại.
          xoa_de_xuat_boi: 'xoa_de_xuat_boi' in r ? s(r.xoa_de_xuat_boi) : undefined,
          xoa_de_xuat_luc: 'xoa_de_xuat_luc' in r ? s(r.xoa_de_xuat_luc) || null : undefined,
        });
      }
    }
  };
  const fullSelect = 'id,member_id,url,created_at,caption,xoa_de_xuat_boi,xoa_de_xuat_luc';
  const basicSelect = 'id,member_id,url,created_at,caption';
  const fetchWith = async (select: string): Promise<boolean> => {
    if (ids) {
      for (const chunk of chunkArray(ids, SYNC_CHUNK_SIZE)) {
        const inList = chunk.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
        const res = await sbFetch(
          `member_media?select=${select}&kind=eq.avatar&member_id=in.(${encodeURIComponent(inList)})&order=created_at.asc,member_id.asc`,
          { method: 'GET' },
        );
        if (!res.ok) return false;
        add((await res.json().catch(() => [])) as Record<string, unknown>[]);
      }
    } else {
      try {
        add(await sbGetAll(
          `member_media?select=${select}&kind=eq.avatar&order=created_at.asc,member_id.asc`,
        ));
      } catch {
        return false;
      }
    }
    return true;
  };
  if (!(await fetchWith(fullSelect))) {
    map.clear();
    if (!(await fetchWith(basicSelect))) {
      throw new Error('Không đọc được avatar member_media');
    }
  }
  return map;
}

/**
 * Bộ máy chuyển avatar Storage -> Cloudinary phía server: tải file từ
 * bucket riêng tư gia-pha-media bằng service role, tải lên Cloudinary
 * family-app/members bằng biến CLOUDINARY_*, ghi members.image +
 * image_updated_at và member_media.url hàng loạt (mỗi bảng 1
 * subrequest/lô), còn chờ thì xếp hàng sync_outbox thử lại tự động.
 */
function makeAvatarConversionDeps(store: SyncStore): AvatarConversionDeps {
  return {
    cloudinaryConfigured: cloudinaryConfigured(process.env),
    async download(storagePath) {
      const sb = supabaseAdmin();
      if (!sb) throw new Error('missing-service-role');
      const encoded = storagePath.split('/').map(encodeURIComponent).join('/');
      const res = await fetch(`${sb.url}/storage/v1/object/${MEDIA_BUCKET}/${encoded}`, {
        headers: { apikey: sb.key, authorization: `Bearer ${sb.key}` },
      });
      if (!res.ok) throw new Error(`Không tải được file ảnh trong kho Supabase (${res.status})`);
      return res.blob();
    },
    upload: (memberId, file) => uploadAvatarToCloudinary(memberId, file, process.env),
    async persist(entries) {
      // members: ghi nguyên dòng + image/mốc mới/version+1 hàng loạt.
      const memberEntries = entries.map((e) => ({
        id: e.id,
        existing: e.row,
        patch: {
          image: e.image,
          image_updated_at: e.stampIso,
          version: (toIntOrNull(e.row.version) ?? 1) + 1,
        },
      }));
      if (store.writeMembersBulk) await store.writeMembersBulk(memberEntries);
      else for (const e of memberEntries) await store.writeMember(e.id, e.patch, e.existing);
      // member_media: dòng avatar đã có thì upsert tại chỗ theo id (giữ
      // caption/đề xuất xóa), chưa có dòng avatar thì chèn mới.
      const updates = entries.filter((e) => e.avatar?.id);
      const inserts = entries.filter((e) => !e.avatar?.id);
      if (updates.length) {
        const res = await sbFetch('member_media?on_conflict=id', {
          method: 'POST',
          headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(updates.map((e) => ({
            id: e.avatar?.id,
            member_id: e.id,
            kind: 'avatar',
            url: e.image,
            caption: e.avatar?.caption ?? '',
            created_at: e.stampIso,
            ...(e.avatar?.xoa_de_xuat_boi !== undefined
              ? {
                  xoa_de_xuat_boi: e.avatar.xoa_de_xuat_boi,
                  xoa_de_xuat_luc: e.avatar.xoa_de_xuat_luc ?? null,
                }
              : {}),
          }))),
        });
        if (!res.ok) throw new Error(`Chưa cập nhật được member_media (${res.status})`);
      }
      if (inserts.length) {
        const res = await sbFetch('member_media', {
          method: 'POST',
          headers: { prefer: 'return=minimal' },
          body: JSON.stringify(inserts.map((e) => ({
            member_id: e.id, kind: 'avatar', url: e.image, caption: '',
            created_at: e.stampIso,
          }))),
        });
        if (!res.ok) throw new Error(`Chưa ghi được member_media (${res.status})`);
      }
    },
    async enqueueRetry(ids) {
      await enqueueOutbox('push', { ids }, newEventId());
    },
  };
}

/**
 * Chuyển avatar Storage đang hiển thị sang Cloudinary trước khi đóng
 * gói gửi đi, giới hạn theo ngân sách subrequest của loại lần gọi.
 * Không có ứng viên thì không tốn subrequest nào.
 */
async function convertAvatarsForSync(
  kind: SyncCallKind,
  rows: MemberRow[],
  avatars: Map<string, AvatarMediaInfo>,
  store: SyncStore,
): Promise<AvatarConversionReport> {
  return convertStorageAvatars(
    rows,
    avatars,
    avatarConversionCap(kind, rows.length),
    makeAvatarConversionDeps(store),
  );
}

/** Gửi một đợt push đã gộp: đọc bản mới nhất từ DB, đóng dấu LWW, gửi peer. */
async function deliverPush(
  ids: string[],
  deletedIds: string[],
  eventId: string,
  kind: SyncCallKind = 'push',
): Promise<AvatarConversionReport> {
  const store = makeSupabaseStore();
  const nowIso = new Date().toISOString();
  // Song song các việc độc lập để rút ngắn đường sửa một người: đọc
  // members và avatar cùng lúc thay vì nối tiếp nhau.
  const [existing, avatars] = await Promise.all([
    store.getMembersByIds([...new Set([...ids, ...deletedIds])]),
    ids.length ? fetchAvatarMap(ids) : Promise.resolve(new Map<string, AvatarMediaInfo>()),
  ]);
  const existingIds = new Set(existing.map((r) => r.id));
  const idSet = new Set(ids);
  const rows = existing.filter((r) => idSet.has(r.id));
  // Xóa chỉ áp cho người thật sự không còn trong DB (đã tạo lại thì thôi).
  const deleted: SyncDeletedIn[] = [];
  const tombs: Tombstone[] = [];
  for (const id of deletedIds) {
    if (existingIds.has(id)) continue;
    tombs.push({ member_id: id, deleted_at: nowIso, source: 'giaphatree', event_id: eventId });
    deleted.push({ id, updatedAt: nowIso, confirmed: true, eventId });
  }
  // Đóng dấu hàng loạt theo lô id (1 PATCH/lô 200 người) và ghi bia mộ
  // là hai việc độc lập: chạy song song.
  await Promise.all([
    (async () => {
      for (const chunk of chunkArray(rows, SYNC_CHUNK_SIZE)) {
        const inList = chunk.map((r) => `"${r.id.replace(/"/g, '')}"`).join(',');
        const res = await sbFetch(`members?id=in.(${encodeURIComponent(inList)})`, {
          method: 'PATCH',
          headers: { prefer: 'return=minimal' },
          body: JSON.stringify({
            sync_updated_at: nowIso,
            sync_source: 'giaphatree',
            sync_event_id: eventId,
          }),
        });
        if (!res.ok) throw new Error(`Không đóng dấu đồng bộ hàng loạt được (${res.status})`);
        for (const row of chunk) {
          row.sync_updated_at = nowIso;
          row.sync_source = 'giaphatree';
          row.sync_event_id = eventId;
        }
      }
    })(),
    tombs.length ? store.putTombstonesBulk?.(tombs) : Promise.resolve(),
  ]);
  if (!rows.length && !deleted.length) return emptyAvatarReport(cloudinaryConfigured(process.env));
  // Avatar Storage đang hiển thị: chuyển sang Cloudinary trước khi gửi
  // (giới hạn theo subrequest); chưa chuyển được thì payload bỏ trường
  // image, không gửi ảnh cũ sang family-app.
  const avatar = await convertAvatarsForSync(kind, rows, avatars, store);
  await sendChunkedToPeer(
    buildOutgoingMembers(rows, avatars),
    deleted,
    deleted.length && !rows.length ? 'delete' : 'upsert',
    eventId,
  );
  return avatar;
}

/**
 * Gửi toàn bộ (full push) sang đầu mối chính theo lô 200 người; trả số
 * người/lô đã gửi + rows/tombs/avatars để nút đồng bộ khỏi đọc DB lại
 * lần nữa khi áp bản kéo về. Không đóng dấu sync từng người ở đây: mốc
 * LWW gửi đi lấy max(updated_at, sync_updated_at), bản kéo về sau đó
 * đóng dấu hàng loạt. Avatar Storage đang hiển thị được chuyển sang
 * Cloudinary trước khi gửi, tối đa avatarConversionCap ảnh/lần gọi
 * (full 992 người: 5 ảnh), còn lại xếp hàng sync_outbox thử lại.
 */
async function deliverFullPush(
  eventId: string,
  kind: SyncCallKind = 'full-deliver',
): Promise<{
  people: number;
  chunks: number;
  pushCounts: unknown;
  rows: MemberRow[];
  tombs: Tombstone[];
  avatars: Map<string, AvatarMediaInfo>;
  avatar: AvatarConversionReport;
}> {
  const store = makeSupabaseStore();
  const [rows, tombs, avatars] = await Promise.all([
    store.getAllMembers(), store.getTombstones(), fetchAvatarMap(),
  ]);
  const avatar = await convertAvatarsForSync(kind, rows, avatars, store);
  const sent = await sendChunkedToPeer(
    buildOutgoingMembers(rows, avatars),
    buildOutgoingDeleted(tombs),
    'full',
    eventId,
  );
  return { people: rows.length, chunks: sent.chunks, pushCounts: sent.counts, rows, tombs, avatars, avatar };
}

/**
 * Thử gửi hàng đợi đến hạn (gộp sự kiện); dùng cho push/cron/receive.
 * context 'receive': đang trong lần nhận payload từ family-app nên
 * không chuyển avatar Storage ở đây (cap 0, chỉ xếp hàng cho cron/lần
 * đồng bộ sau) để không vượt 50 subrequest của lần gọi nhận.
 */
async function processOutbox(
  context: 'browser' | 'cron' | 'receive' = 'cron',
): Promise<{ delivered: boolean; pending: number; error?: string; avatar?: AvatarConversionReport }> {
  return processOutboxWithDeps({
    async listDue() {
      const nowIso = new Date().toISOString();
      const res = await sbFetch(
        `sync_outbox?next_attempt_at=lte.${encodeURIComponent(nowIso)}&order=created_at.asc&limit=200&select=*`,
        { method: 'GET' },
      ).catch(() => null);
      if (!res?.ok) return [];
      return ((await res.json().catch(() => [])) as OutboxRow[]) ?? [];
    },
    async remove(rowIds) {
      for (const chunk of chunkArray(rowIds, SYNC_CHUNK_SIZE)) {
        const inList = chunk.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
        await sbFetch(`sync_outbox?id=in.(${encodeURIComponent(inList)})`, { method: 'DELETE' });
      }
    },
    async fail(rows, error, nextAttemptAt) {
      // Gộp theo attempts rồi PATCH hàng loạt theo lô id.
      const byAttempts = new Map<number, string[]>();
      for (const r of rows) {
        const key = (r.attempts || 0) + 1;
        byAttempts.set(key, [...(byAttempts.get(key) ?? []), r.id]);
      }
      for (const [attempts, ids] of byAttempts) {
        for (const chunk of chunkArray(ids, SYNC_CHUNK_SIZE)) {
          const inList = chunk.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
          await sbFetch(`sync_outbox?id=in.(${encodeURIComponent(inList)})`, {
            method: 'PATCH',
            headers: { prefer: 'return=minimal' },
            body: JSON.stringify({
              attempts,
              next_attempt_at: nextAttemptAt,
              last_error: error.slice(0, 500),
              updated_at: new Date().toISOString(),
            }),
          });
        }
      }
    },
    async deliver(merged) {
      const kind: SyncCallKind = context === 'receive'
        ? 'receive-outbox'
        : merged.full
          ? 'full-deliver'
          : 'push';
      if (merged.full) {
        const delivered = await deliverFullPush(merged.eventId || newEventId(), kind);
        return delivered.avatar;
      }
      return deliverPush(merged.ids, merged.deletedIds, merged.eventId || newEventId(), kind);
    },
    countPending: countPendingOutbox,
  });
}

/** Nhận payload từ family-app (đã kiểm secret). Không báo ngược. */
async function receive(body: SyncPayload): Promise<Response> {
  if (s(body.source) !== 'family-app') {
    return json({ error: 'source phải là family-app' }, 400);
  }
  const mode = s(body.mode);
  if (!['upsert', 'delete', 'pull', 'full'].includes(mode)) {
    return json({ error: 'mode phải là upsert/delete/pull/full' }, 400);
  }
  const eventId = s(body.eventId);
  if (!eventId || eventId.length > 128) return json({ error: 'Thiếu eventId hợp lệ' }, 400);
  if (!supabaseAdmin()) {
    return json({ error: 'Chưa đặt SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY' }, 501);
  }
  const store = makeSupabaseStore();
  try {
    if (mode === 'pull') {
      const [rows, tombs, avatars] = await Promise.all([
        store.getAllMembers(), store.getTombstones(), fetchAvatarMap(),
      ]);
      // Avatar Storage đang hiển thị chuyển sang Cloudinary trước khi
      // trả bản full (giới hạn subrequest, còn chờ xếp hàng thử lại);
      // chưa chuyển được thì entry bỏ trường image, không gửi ảnh cũ.
      const avatar = await convertAvatarsForSync('pull', rows, avatars, store);
      return json({
        ok: true,
        source: 'giaphatree',
        eventId: newEventId(),
        sentAt: new Date().toISOString(),
        mode: 'full',
        members: buildOutgoingMembers(rows, avatars),
        deleted: buildOutgoingDeleted(tombs),
        counts: {
          members: rows.length,
          deleted: tombs.length,
          avatarConverted: avatar.converted,
          avatarPending: avatar.pending,
        },
      });
    }
    const rawMembers = Array.isArray(body.members) ? body.members : [];
    const rawDeleted = Array.isArray(body.deleted) ? body.deleted : [];
    if (rawMembers.length > 5000 || rawDeleted.length > 5000) {
      return json({ error: 'Payload quá lớn (tối đa 5000 người/lần)' }, 413);
    }
    const members: SyncMemberIn[] = [];
    const errors: { id: string; error: string }[] = [];
    let rejected = 0;
    for (const m of rawMembers) {
      const errs = validateSyncMember(m);
      if (errs.length) {
        rejected += 1;
        errors.push({ id: s((m as Record<string, unknown>)?.id) || '?', error: errs.join('; ') });
      } else {
        members.push(m as SyncMemberIn);
      }
    }
    const deleted: SyncDeletedIn[] = [];
    for (const d of rawDeleted) {
      const rec = (d ?? {}) as Record<string, unknown>;
      if (!isValidMemberId(rec.id) || !Number.isFinite(Date.parse(s(rec.updatedAt)))) {
        rejected += 1;
        errors.push({ id: s(rec.id) || '?', error: 'deleted thiếu mã/updatedAt hợp lệ' });
      } else {
        deleted.push(d as SyncDeletedIn);
      }
    }
    // Avatar đang hiển thị ở giaphatree (nhất là avatar Storage chưa
    // chuyển) không bị ảnh cũ từ family-app đè mất: chỉ đọc avatar của
    // những người payload có mang trường image.
    const imageIds = members
      .filter((m) => Object.prototype.hasOwnProperty.call(m.fields, 'image'))
      .map((m) => m.id);
    const localAvatars = imageIds.length
      ? await fetchAvatarMap(imageIds).catch(() => undefined)
      : undefined;
    const counts = await applyIncomingSync(
      { eventId, members, deleted },
      store,
      { localAvatars },
    );
    // family-app vừa gọi về = Render đang thức: tranh thủ gửi hàng chờ
    // (không chuyển avatar Storage trong lần gọi nhận này, cap 0).
    void processOutbox('receive').catch(() => undefined);
    return json({
      ok: true,
      source: 'giaphatree',
      eventId,
      mode,
      counts: { ...counts, rejected: counts.rejected + rejected, errors: [...errors, ...counts.errors].slice(0, 50) },
    });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : 'Lỗi đồng bộ' }, 502);
  }
}

/** Kiểm tra token đăng nhập Supabase; trả role trong app_metadata. */
async function authRole(req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anon = process.env.VITE_SUPABASE_ANON_KEY || '';
  if (!token || !sbUrl) return null;
  const me = await fetch(`${sbUrl}/auth/v1/user`, {
    headers: { authorization: `Bearer ${token}`, apikey: anon },
  }).catch(() => null);
  if (!me || !me.ok) return null;
  const user = (await me.json().catch(() => null)) as
    | { app_metadata?: { role?: unknown } }
    | null;
  return s(user?.app_metadata?.role) || 'member';
}

/**
 * Trình duyệt báo vừa lưu/sửa/xóa/nhập: máy chủ đọc DB, đóng dấu
 * sync_updated_at cho người vừa sửa ở giaphatree rồi gửi canonical sang
 * đầu mối family-app chính kèm secret phía server.
 * action 'full': push toàn bộ + pull về áp dụng LWW + báo cáo khớp/lệch.
 */
async function browserAction(
  req: Request,
  body: Record<string, unknown>,
  ctx?: { waitUntil(promise: Promise<unknown>): void },
): Promise<Response> {
  const secret = process.env.IMAGE_SYNC_SECRET || '';
  if (!secret) return json({ error: 'Chưa đặt IMAGE_SYNC_SECRET', synced: false }, 501);
  if (!supabaseAdmin()) {
    return json({ error: 'Chưa đặt SUPABASE_SERVICE_ROLE_KEY', synced: false }, 501);
  }
  const action = s(body.action);
  const peer = resolveSyncPeer(process.env as { SYNC_PEERS?: string; FAMILY_APP_SYNC_URL?: string });
  const store = makeSupabaseStore();
  // Số ảnh avatar Storage đã chuyển/còn chờ để trình duyệt báo rõ
  // (toast khi push, báo cáo dưới nút khi Đồng bộ toàn bộ).
  const avatarFields = (avatar?: AvatarConversionReport) =>
    avatar && (avatar.candidates > 0 || avatar.converted > 0 || avatar.pending > 0)
      ? {
          avatarConverted: avatar.converted,
          avatarPending: avatar.pending,
          avatarFailed: avatar.failed,
          ...(avatar.note ? { avatarNote: avatar.note } : {}),
        }
      : {};

  // Cron Worker (mỗi 5 phút) thử lại hàng đợi: xác thực bằng CRON_SECRET.
  if (action === 'retry') {
    const cronSecret = process.env.CRON_SECRET || '';
    const given = req.headers.get('x-cron-secret') || '';
    if (!cronSecret || !safeEqual(given, cronSecret)) {
      return json({ error: 'Sai khóa cron', synced: false }, 401);
    }
    const result = await processOutbox('cron');
    return json({ ok: true, peer, ...result, ...avatarFields(result.avatar) });
  }

  const role = await authRole(req);
  if (!role) return json({ error: 'Chưa đăng nhập', synced: false }, 401);
  try {
    if (action === 'push') {
      const ids = (Array.isArray(body.ids) ? body.ids : []).map(s).filter(isValidMemberId);
      const deletedIds = (Array.isArray(body.deletedIds) ? body.deletedIds : [])
        .map(s)
        .filter(isValidMemberId);
      if (!ids.length && !deletedIds.length) {
        return json({ ok: true, synced: true, peer, pending: 0 });
      }
      const eventId = newEventId();
      const queued = await enqueueOutbox('push', { ids, deletedIds }, eventId);
      if (!queued) {
        // Chưa chạy schema 0013 (chưa có sync_outbox): gửi thẳng một lần,
        // hụt thì báo rõ để bấm Đồng bộ toàn bộ bù sau khi chạy schema.
        try {
          const avatar = await deliverPush(ids, deletedIds, eventId);
          return json({ ok: true, synced: true, peer, pending: 0, ...avatarFields(avatar) });
        } catch (err) {
          return json(
            {
              error: `${err instanceof Error ? err.message : 'Lỗi đồng bộ'} (chưa có hàng đợi chờ: chạy lại supabase/schema.sql gom 0014)`,
              synced: false,
              peer,
            },
            502,
          );
        }
      }
      // Sửa thường phải gửi NGAY trong chính request này, không đi qua
      // processOutbox/listDue: hàng vừa xếp có next_attempt_at lấy giờ
      // Supabase, lệch đồng hồ với Worker hoặc bị gộp với một hàng
      // full cũ đang chờ là lần sửa bị nằm chờ cron 5 phút, trông như
      // phải bấm Đồng bộ toàn bộ mới sang (anh Lê báo 16:17
      // 02/01/2027). Hàng đợi chỉ là lưới an toàn: xếp trước để không
      // mất sửa, gửi thẳng ngay, thành công xóa hàng, hụt mới hẹn
      // backoff cho cron/lần push sau thử lại.
      // Gửi ngay, nhưng chỉ chờ tối đa 10 giây trong request này:
      // Render thức thì xong trong khoảng đó; Render ngủ lâu hơn thì
      // báo đã xếp hàng cho trình duyệt khỏi chờ cả phút, việc gửi vẫn
      // chạy nền qua waitUntil, hụt nữa hàng đợi cron thử lại.
      const work = deliverPush(ids, deletedIds, eventId).then(
        async (avatar) => {
          // Xóa hàng đợi chạy nền, không chặn toast thành công; không
          // đếm pending trên đường thành công (bớt 1 subrequest + chờ).
          const cleanup = removeOutboxEvent(eventId);
          if (ctx) ctx.waitUntil(cleanup);
          else void cleanup;
          return { ok: true as const, avatar };
        },
        async (err: unknown) => {
          const message = err instanceof Error ? err.message : 'family-app chưa nhận đồng bộ';
          await markOutboxEventFailed(eventId, message);
          return { ok: false as const, message };
        },
      );
      const raced = await withSoftTimeout(work, PUSH_SOFT_TIMEOUT_MS);
      if (raced.timedOut) {
        if (ctx) ctx.waitUntil(work);
        return json(
          {
            ok: true,
            synced: false,
            queued: true,
            pending: 1,
            peer,
            error: 'family-app (Render) đang thức dậy, đã xếp hàng và đang gửi nền',
          },
          202,
        );
      }
      if (raced.value.ok) {
        return json({
          ok: true, synced: true, peer, pending: 0,
          ...avatarFields(raced.value.avatar),
        });
      }
      return json(
        {
          ok: true,
          synced: false,
          queued: true,
          pending: 1,
          peer,
          error: raced.value.message,
        },
        202,
      );
    }

    if (action === 'full') {
      if (role !== 'admin') {
        return json({ error: 'Chỉ Admin đồng bộ toàn bộ được', synced: false }, 403);
      }
      const eventId = newEventId();
      const startedAt = new Date().toISOString();
      // Xếp hàng TRƯỚC khi gửi (như push): hụt giữa chừng hàng đã nằm
      // bền trong sync_outbox, pending báo đúng số thật, không còn cảnh
      // "đã xếp hàng" mà hàng đợi 0 sự kiện vì xếp hàng sau khi đã hết
      // subrequest. Xếp hàng hụt (chưa chạy schema 0013) thì vẫn gửi
      // thẳng, nhưng lỗi phải nói rõ chưa xếp hàng được.
      const queuedFirst = await enqueueOutbox('full', {}, eventId);
      const queuedPending = async (): Promise<number> =>
        queuedFirst ? Math.max(1, await countPendingOutbox()) : 0;
      const markQueuedError = async (message: string): Promise<void> => {
        if (!queuedFirst) return;
        await sbFetch(`sync_outbox?event_id=eq.${encodeURIComponent(eventId)}`, {
          method: 'PATCH',
          headers: { prefer: 'return=minimal' },
          body: JSON.stringify({
            attempts: 1,
            next_attempt_at: new Date(Date.now() + retryDelayMs(0)).toISOString(),
            last_error: message.slice(0, 500),
            updated_at: new Date().toISOString(),
          }),
        }).catch(() => undefined);
      };
      let pushCounts: unknown = null;
      let pushedPeople = 0;
      let pushedChunks = 0;
      let localRows: MemberRow[] = [];
      let localTombs: Tombstone[] = [];
      let localAvatars: Map<string, AvatarMediaInfo> | undefined;
      let avatarReport: AvatarConversionReport | undefined;
      try {
        const delivered = await deliverFullPush(eventId, 'full-browser');
        pushCounts = delivered.pushCounts;
        pushedPeople = delivered.people;
        pushedChunks = delivered.chunks;
        localRows = delivered.rows;
        localTombs = delivered.tombs;
        localAvatars = delivered.avatars;
        avatarReport = delivered.avatar;
      } catch (err) {
        const raw = err instanceof Error ? err.message : 'Lỗi đồng bộ toàn bộ';
        const message = /too many subrequests/i.test(raw)
          ? `Vượt giới hạn 50 subrequest của Cloudflare Workers Free (${raw})`
          : raw;
        await markQueuedError(message);
        return json(
          {
            error: queuedFirst
              ? `${message} — đã xếp hàng chờ thử lại tự động`
              : `${message} (chưa xếp hàng được: chạy lại supabase/schema.sql gom 0014 rồi bấm lại)`,
            synced: false,
            queued: queuedFirst,
            pending: await queuedPending(),
            peer,
          },
          502,
        );
      }
      const pullRes = await sendToPeer({
        source: 'giaphatree',
        eventId: newEventId(),
        sentAt: new Date().toISOString(),
        mode: 'pull',
        members: [],
        deleted: [],
      });
      if (!pullRes.ok) {
        const message =
          s(pullRes.data.error) ||
          `Đã gửi ${pushedPeople} người (${pushedChunks} lô) sang family-app nhưng chưa kéo về được (${pullRes.status || 'mất mạng'})`;
        await markQueuedError(message);
        return json(
          {
            error: queuedFirst ? `${message} — đã xếp hàng chờ thử lại tự động` : message,
            synced: false,
            queued: queuedFirst,
            pending: await queuedPending(),
            peer,
            pushCounts,
            ...avatarFields(avatarReport),
          },
          502,
        );
      }
      const peerMembers = (Array.isArray(pullRes.data.members) ? pullRes.data.members : []) as SyncMemberIn[];
      const peerDeleted = (Array.isArray(pullRes.data.deleted) ? pullRes.data.deleted : []) as SyncDeletedIn[];
      const validMembers: SyncMemberIn[] = [];
      let rejected = 0;
      for (const m of peerMembers) {
        if (validateSyncMember(m).length) rejected += 1;
        else validMembers.push(m);
      }
      const localIds = new Set(localRows.map((r) => r.id));
      const peerIds = new Set(validMembers.map((m) => m.id));
      const matched = [...localIds].filter((id) => peerIds.has(id)).length;
      const applied = await applyIncomingSync(
        { eventId: s(pullRes.data.eventId) || newEventId(), members: validMembers, deleted: peerDeleted },
        store,
        // Đã đọc sẵn lúc push: khỏi đọc lại members/tombstones theo lô
        // (tiết kiệm subrequest cho bước chuyển avatar), và avatar đang
        // hiển thị không bị ảnh cũ kéo về đè mất.
        { existingRows: localRows, tombstones: localTombs, localAvatars },
      );
      // Full thành công thay thế mọi sự kiện chờ tạo trước lúc bắt đầu
      // VÀ chính hàng full vừa xếp ở trên (created_at của nó SAU
      // startedAt vì startedAt lấy trước khi xếp hàng — chỉ xóa theo
      // created_at thì hàng full của chính lần này còn nguyên, báo cáo
      // luôn "còn 1 sự kiện chờ" dù đã đồng bộ xong, vụ 16:08
      // 02/01/2027). Hàng thử lại chuyển avatar còn chờ / sửa mới phát
      // sinh trong lúc push (event khác, sau startedAt) vẫn còn nguyên.
      await sbFetch(
        `sync_outbox?created_at=lte.${encodeURIComponent(startedAt)}`,
        { method: 'DELETE' },
      ).catch(() => undefined);
      await sbFetch(
        `sync_outbox?event_id=eq.${encodeURIComponent(eventId)}`,
        { method: 'DELETE' },
      ).catch(() => undefined);
      return json({
        ok: true,
        synced: true,
        peer,
        report: {
          people: pushedPeople,
          chunks: pushedChunks,
          matched,
          onlyGiaphatree: localIds.size - matched,
          onlyFamilyApp: peerIds.size - matched,
          applied: applied.applied,
          conflicts: applied.conflicts,
          idempotent: applied.idempotent,
          deleted: applied.deleted,
          rejected: rejected + applied.rejected,
          pending: Math.max(0, await countPendingOutbox()),
          // Số ảnh family-app thật sự đã áp dụng ở chiều gửi đi: chuyển
          // avatar sang Cloudinary xong mà mốc ảnh thua bên kia thì số
          // này không tăng — hiện rõ trong báo cáo thay vì chỉ báo
          // "đã chuyển" rồi người dùng sang family-app vẫn thấy ảnh cũ.
          imageApplied:
            typeof (pushCounts as Record<string, unknown> | null)?.imageApplied === 'number'
              ? ((pushCounts as Record<string, unknown>).imageApplied as number)
              : 0,
          pushCounts,
          // Ảnh avatar Storage đã chuyển sang Cloudinary / còn chờ
          // (hiện ngay dưới nút Đồng bộ toàn bộ).
          avatarConverted: avatarReport?.converted ?? 0,
          avatarPending: avatarReport?.pending ?? 0,
          avatarFailed: avatarReport?.failed ?? 0,
          ...(avatarReport?.note ? { avatarNote: avatarReport.note } : {}),
        },
      });
    }
    return json({ error: 'action phải là push/full/retry', synced: false }, 400);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Lỗi đồng bộ', synced: false, peer },
      502,
    );
  }
}

export async function POST(
  req: Request,
  ctx?: { waitUntil(promise: Promise<unknown>): void },
): Promise<Response> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') return json({ error: 'Body không phải JSON' }, 400);
  const given = req.headers.get('x-sync-secret') || req.headers.get('x-image-sync-secret') || '';
  if (given) {
    const secret = process.env.IMAGE_SYNC_SECRET || '';
    if (!secret) return json({ error: 'Chưa đặt IMAGE_SYNC_SECRET' }, 501);
    if (!safeEqual(given, secret)) return json({ error: 'Sai khóa đồng bộ' }, 401);
    return receive(body as SyncPayload);
  }
  return browserAction(req, body, ctx);
}
