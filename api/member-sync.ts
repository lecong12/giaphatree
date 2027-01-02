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

import { isSyncableImage } from './member-image-sync.js';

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
): Promise<ApplyCounts> {
  const counts: ApplyCounts = {
    applied: 0, conflicts: 0, idempotent: 0, rejected: 0,
    deleted: 0, deleteConflicts: 0, errors: [],
  };
  const memberIds = payload.members.map((m) => m.id);
  const deletedIds = payload.deleted.map((d) => d.id);
  const existingRows = await store.getMembersByIds([...new Set([...memberIds, ...deletedIds])]);
  const existingById = new Map(existingRows.map((r) => [r.id, r]));
  const tombById = new Map((await store.getTombstones()).map((t) => [t.member_id, t]));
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
    const curStampT = existing ? Date.parse(s(existing.image_updated_at)) : NaN;
    let imageApply = false;
    if (incomingImage !== null) {
      if (!existing) {
        // Người mới áp tất cả; ảnh rỗng không mốc thì không đóng dấu.
        imageApply = hasImgStamp || incomingImage !== '';
      } else if (hasImgStamp) {
        // Mới hơn mốc đang lưu (chưa có mốc = 0) mới áp; bằng mốc là
        // đã áp rồi, áp lại chỉ làm member_media bị thay vô ích mỗi
        // lần đồng bộ toàn bộ.
        imageApply = imgStampT > (Number.isFinite(curStampT) ? curStampT : 0);
      } else if (curImage === '' && incomingImage !== '') {
        imageApply = true;
      } else if (curImage !== '' && curImage === incomingImage) {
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
    const fields = memberRowToCanonical(row);
    // Mốc riêng của ảnh: avatar member_media đồng bộ được và không cũ
    // hơn image_updated_at thì lấy avatar + created_at làm mốc (đường
    // cứu ảnh đã up trước khi có image_updated_at, vd ảnh quân phục up
    // ở giaphatree mà members.image chưa có mốc); ngược lại lấy
    // members.image + image_updated_at nếu có.
    let imageUpdatedAt: string | undefined;
    const stampT = Date.parse(s(row.image_updated_at));
    const avatar = avatars?.get(row.id);
    const avatarUrl = avatar ? s(avatar.url) : '';
    const avatarT = avatar ? Date.parse(s(avatar.created_at)) : NaN;
    if (
      avatarUrl &&
      isSyncableImage(avatarUrl) &&
      Number.isFinite(avatarT) &&
      avatarT >= (Number.isFinite(stampT) ? stampT : 0)
    ) {
      fields.image = avatarUrl;
      imageUpdatedAt = new Date(avatarT).toISOString();
    } else if (Number.isFinite(stampT)) {
      imageUpdatedAt = new Date(stampT).toISOString();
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
  deliver: (merged: CoalescedOutbox) => Promise<void>;
  countPending: () => Promise<number>;
  now?: () => number;
}

/**
 * Thử gửi các sự kiện đến hạn một lượt (đã gộp). Thành công xóa hàng
 * đợi; hụt giữ lại, tăng attempts và hẹn lần sau theo backoff.
 */
export async function processOutboxWithDeps(
  deps: OutboxDeps,
): Promise<{ delivered: boolean; pending: number; error?: string }> {
  const rows = await deps.listDue();
  if (!rows.length) return { delivered: false, pending: await deps.countPending() };
  const merged = coalesceOutbox(rows);
  try {
    await deps.deliver(merged);
    await deps.remove(merged.rowIds);
    return { delivered: true, pending: await deps.countPending() };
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
 * ảnh: có ids thì 1 query/lô 200 người, không ids (full/pull) thì
 * phân trang sbGetAll (member_media có thể quá 1000 dòng). Chỉ giữ
 * avatar mới nhất của mỗi người.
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
        map.set(id, { url, created_at: createdAt });
      }
    }
  };
  if (ids) {
    for (const chunk of chunkArray(ids, SYNC_CHUNK_SIZE)) {
      const inList = chunk.map((id) => `"${id.replace(/"/g, '')}"`).join(',');
      const res = await sbFetch(
        `member_media?select=member_id,url,created_at&kind=eq.avatar&member_id=in.(${encodeURIComponent(inList)})&order=created_at.asc,member_id.asc`,
        { method: 'GET' },
      );
      if (!res.ok) throw new Error(`Không đọc được avatar member_media (${res.status})`);
      add((await res.json().catch(() => [])) as Record<string, unknown>[]);
    }
  } else {
    add(await sbGetAll(
      'member_media?select=member_id,url,created_at&kind=eq.avatar&order=created_at.asc,member_id.asc',
    ));
  }
  return map;
}

/** Gửi một đợt push đã gộp: đọc bản mới nhất từ DB, đóng dấu LWW, gửi peer. */
async function deliverPush(ids: string[], deletedIds: string[], eventId: string): Promise<void> {
  const store = makeSupabaseStore();
  const nowIso = new Date().toISOString();
  const existing = await store.getMembersByIds([...new Set([...ids, ...deletedIds])]);
  const existingIds = new Set(existing.map((r) => r.id));
  const idSet = new Set(ids);
  const rows = existing.filter((r) => idSet.has(r.id));
  // Đóng dấu hàng loạt theo lô id (1 PATCH/lô 200 người, không PATCH
  // từng người — vượt 50 subrequest Workers Free khi nhập hàng loạt).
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
  // Xóa chỉ áp cho người thật sự không còn trong DB (đã tạo lại thì thôi).
  const deleted: SyncDeletedIn[] = [];
  const tombs: Tombstone[] = [];
  for (const id of deletedIds) {
    if (existingIds.has(id)) continue;
    tombs.push({ member_id: id, deleted_at: nowIso, source: 'giaphatree', event_id: eventId });
    deleted.push({ id, updatedAt: nowIso, confirmed: true, eventId });
  }
  if (tombs.length) await store.putTombstonesBulk?.(tombs);
  if (!rows.length && !deleted.length) return;
  const avatars = await fetchAvatarMap(rows.map((r) => r.id));
  await sendChunkedToPeer(
    buildOutgoingMembers(rows, avatars),
    deleted,
    deleted.length && !rows.length ? 'delete' : 'upsert',
    eventId,
  );
}

/**
 * Gửi toàn bộ (full push) sang đầu mối chính theo lô 200 người; trả số
 * người/lô đã gửi + rows để nút đồng bộ khỏi đọc DB lại lần nữa.
 * Không đóng dấu sync từng người ở đây: mốc LWW gửi đi lấy max(updated_at,
 * sync_updated_at), bản kéo về sau đó đóng dấu hàng loạt.
 */
async function deliverFullPush(
  eventId: string,
): Promise<{ people: number; chunks: number; pushCounts: unknown; rows: MemberRow[] }> {
  const store = makeSupabaseStore();
  const [rows, tombs, avatars] = await Promise.all([
    store.getAllMembers(), store.getTombstones(), fetchAvatarMap(),
  ]);
  const sent = await sendChunkedToPeer(
    buildOutgoingMembers(rows, avatars),
    buildOutgoingDeleted(tombs),
    'full',
    eventId,
  );
  return { people: rows.length, chunks: sent.chunks, pushCounts: sent.counts, rows };
}

/** Thử gửi hàng đợi đến hạn (gộp sự kiện); dùng cho push/cron/receive. */
async function processOutbox(): Promise<{ delivered: boolean; pending: number; error?: string }> {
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
      if (merged.full) await deliverFullPush(merged.eventId || newEventId());
      else await deliverPush(merged.ids, merged.deletedIds, merged.eventId || newEventId());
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
      return json({
        ok: true,
        source: 'giaphatree',
        eventId: newEventId(),
        sentAt: new Date().toISOString(),
        mode: 'full',
        members: buildOutgoingMembers(rows, avatars),
        deleted: buildOutgoingDeleted(tombs),
        counts: { members: rows.length, deleted: tombs.length },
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
    const counts = await applyIncomingSync({ eventId, members, deleted }, store);
    // family-app vừa gọi về = Render đang thức: tranh thủ gửi hàng chờ.
    void processOutbox().catch(() => undefined);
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
async function browserAction(req: Request, body: Record<string, unknown>): Promise<Response> {
  const secret = process.env.IMAGE_SYNC_SECRET || '';
  if (!secret) return json({ error: 'Chưa đặt IMAGE_SYNC_SECRET', synced: false }, 501);
  if (!supabaseAdmin()) {
    return json({ error: 'Chưa đặt SUPABASE_SERVICE_ROLE_KEY', synced: false }, 501);
  }
  const action = s(body.action);
  const peer = resolveSyncPeer(process.env as { SYNC_PEERS?: string; FAMILY_APP_SYNC_URL?: string });
  const store = makeSupabaseStore();

  // Cron Worker (mỗi 5 phút) thử lại hàng đợi: xác thực bằng CRON_SECRET.
  if (action === 'retry') {
    const cronSecret = process.env.CRON_SECRET || '';
    const given = req.headers.get('x-cron-secret') || '';
    if (!cronSecret || !safeEqual(given, cronSecret)) {
      return json({ error: 'Sai khóa cron', synced: false }, 401);
    }
    const result = await processOutbox();
    return json({ ok: true, peer, ...result });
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
        return json({ ok: true, synced: true, peer, pending: Math.max(0, await countPendingOutbox()) });
      }
      const eventId = newEventId();
      const queued = await enqueueOutbox('push', { ids, deletedIds }, eventId);
      if (!queued) {
        // Chưa chạy schema 0013 (chưa có sync_outbox): gửi thẳng một lần,
        // hụt thì báo rõ để bấm Đồng bộ toàn bộ bù sau khi chạy schema.
        try {
          await deliverPush(ids, deletedIds, eventId);
          return json({ ok: true, synced: true, peer, pending: 0 });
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
      const result = await processOutbox();
      if (result.delivered) {
        return json({ ok: true, synced: true, peer, pending: result.pending });
      }
      // Render có thể đang ngủ: sự kiện đã nằm bền trong sync_outbox,
      // cron/lần push sau/family-app gọi về sẽ thử lại với backoff.
      return json(
        {
          ok: true,
          synced: false,
          queued: true,
          pending: result.pending,
          peer,
          error: result.error || 'family-app chưa nhận, đã xếp hàng chờ thử lại',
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
      try {
        const delivered = await deliverFullPush(eventId);
        pushCounts = delivered.pushCounts;
        pushedPeople = delivered.people;
        pushedChunks = delivered.chunks;
        localRows = delivered.rows;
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
      );
      // Full thành công thay thế mọi sự kiện chờ tạo trước lúc bắt đầu
      // (gồm hàng full vừa xếp ở trên).
      await sbFetch(
        `sync_outbox?created_at=lte.${encodeURIComponent(startedAt)}`,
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
          pushCounts,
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

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') return json({ error: 'Body không phải JSON' }, 400);
  const given = req.headers.get('x-sync-secret') || req.headers.get('x-image-sync-secret') || '';
  if (given) {
    const secret = process.env.IMAGE_SYNC_SECRET || '';
    if (!secret) return json({ error: 'Chưa đặt IMAGE_SYNC_SECRET' }, 501);
    if (!safeEqual(given, secret)) return json({ error: 'Sai khóa đồng bộ' }, 401);
    return receive(body as SyncPayload);
  }
  return browserAction(req, body);
}
