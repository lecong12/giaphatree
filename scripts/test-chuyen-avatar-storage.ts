// Test chuyển avatar Supabase Storage -> Cloudinary khi đồng bộ
// (vụ Lê Công Sang đời 11: Đồng bộ toàn bộ 15:33 ngày 02/01/2027,
// 992 khớp, giaphatree hiện ảnh quân phục mới mà family-app vẫn ảnh cũ
// vì avatar nằm ở member_media dạng đường dẫn bucket riêng tư
// gia-pha-media, members.image giữ link cũ, uploadAvatar báo synced).
import { readFileSync } from 'node:fs';
import {
  applyIncomingSync,
  avatarConversionCap,
  buildOutgoingMembers,
  conversionStampMs,
  convertStorageAvatars,
  displayedImage,
  estimateSyncBaseSubrequests,
  findAvatarConversionCandidates,
  CONVERSION_FIXED_SUBREQUESTS,
  CONVERSION_SUBREQUESTS_PER_AVATAR,
  SUBREQUEST_BUDGET,
  type AvatarConversionDeps,
  type AvatarMediaInfo,
  type MemberRow,
  type SyncStore,
  type Tombstone,
} from '../api/member-sync';
import { storageAvatarPath } from '../api/member-image-sync';

let fail = 0;
const check = (name: string, ok: boolean) => {
  console.log(ok ? 'OK' : 'FAIL', name);
  if (!ok) fail += 1;
};

const IMG_CU = 'https://res.cloudinary.com/x/image/upload/family-app/members/495_cu.jpg';
const IMG_QUAN_PHUC = 'https://res.cloudinary.com/x/image/upload/family-app/members/495_1767000000.jpg';
const AVATAR_STORAGE = 'avatars/495/avatar-1767000000000-abc123.jpg';
const AVATAR_CREATED = '2027-01-02T08:00:00.000Z'; // up ảnh quân phục buổi sáng
const BUMP = '2027-01-02T15:33:00.000Z'; // Đồng bộ toàn bộ đóng dấu ảnh cũ
const NOW = Date.parse('2027-01-02T16:00:00.000Z'); // lần đồng bộ sau bản sửa

// --- Nhận diện đường dẫn Storage ---
check('đường dẫn thuần avatars/ là Storage', storageAvatarPath(AVATAR_STORAGE) === AVATAR_STORAGE);
check(
  'URL sign của bucket gia-pha-media là Storage',
  storageAvatarPath(
    'https://abc.supabase.co/storage/v1/object/sign/gia-pha-media/avatars/495/a.jpg?token=xyz',
  ) === 'avatars/495/a.jpg',
);
check(
  'URL public bucket khác không phải Storage của app',
  storageAvatarPath('https://abc.supabase.co/storage/v1/object/public/bucket-khac/avatars/495/a.jpg') === null,
);
check('link Cloudinary không phải Storage', storageAvatarPath(IMG_CU) === null);
check('đường dẫn chứa .. bị từ chối', storageAvatarPath('avatars/../secret.jpg') === null);
check('rỗng không phải Storage', storageAvatarPath('') === null);

function sangRow(extra: Record<string, unknown> = {}): MemberRow {
  return {
    id: '495', ho_ten: 'LÊ CÔNG SANG', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
    doi: 11, thu_tu: 1, trang_thai: 'con_song', version: 5,
    image: IMG_CU, image_updated_at: null,
    updated_at: '2027-01-01T00:00:00.000Z',
    sync_updated_at: BUMP, sync_event_id: 'evt-full-1533',
    ...extra,
  };
}
const sangAvatar = (): AvatarMediaInfo => ({
  id: 'media-495', url: AVATAR_STORAGE, created_at: AVATAR_CREATED, caption: '',
});

function fakeDeps(over: Partial<AvatarConversionDeps> = {}): AvatarConversionDeps & {
  persisted: unknown[]; enqueued: string[][];
} {
  const persisted: unknown[] = [];
  const enqueued: string[][] = [];
  return {
    persisted, enqueued,
    cloudinaryConfigured: true,
    download: async (path) => new Blob([`file:${path}`], { type: 'image/jpeg' }),
    upload: async () => IMG_QUAN_PHUC,
    persist: async (entries) => { persisted.push(...entries); },
    enqueueRetry: async (ids) => { enqueued.push(ids); },
    now: () => NOW,
    ...over,
  };
}

function fakeStore(): SyncStore & {
  rows: Map<string, MemberRow>; avatars: Map<string, string>;
} {
  const rows = new Map<string, MemberRow>();
  const tombs = new Map<string, Tombstone>();
  const avatars = new Map<string, string>();
  return {
    rows, avatars,
    async getMembersByIds(ids) { return ids.map((id) => rows.get(id)).filter(Boolean) as MemberRow[]; },
    async getAllMembers() { return [...rows.values()]; },
    async getTombstones() { return [...tombs.values()]; },
    async writeMember(id, patch, existing) {
      rows.set(id, { ...(existing ?? { id, version: 1 }), ...patch, id });
    },
    async deleteMember(id) { rows.delete(id); },
    async putTombstone(t) { tombs.set(t.member_id, t); },
    async replaceAvatar(id, image) { if (image) avatars.set(id, image); else avatars.delete(id); },
  };
}

// --- Ca Sang 1: image_updated_at rỗng, avatar Storage đang hiển thị ---
{
  const row = sangRow();
  const avatars = new Map([['495', sangAvatar()]]);
  check('ảnh đang hiển thị là avatar Storage chưa đồng bộ được',
    displayedImage(row, avatars.get('495')).kind === 'avatar-unsyncable');
  check('là ứng viên chuyển sang Cloudinary',
    findAvatarConversionCandidates([row], avatars).length === 1);

  // Chưa chuyển: payload KHÔNG được mang members.image cũ.
  const before = buildOutgoingMembers([row], avatars);
  check('chưa chuyển được thì bỏ hẳn trường image, không gửi ảnh cũ',
    !('image' in before[0].fields) && before[0].imageUpdatedAt === undefined);

  const deps = fakeDeps();
  const report = await convertStorageAvatars([row], avatars, 5, deps);
  check('chuyển thành công 1 ảnh, không còn chờ',
    report.converted === 1 && report.pending === 0 && deps.persisted.length === 1);
  check('members.image + member_media.url cập nhật link Cloudinary mới',
    row.image === IMG_QUAN_PHUC && avatars.get('495')?.url === IMG_QUAN_PHUC);
  check('mốc ảnh = thời điểm chuyển, thắng mốc bump 15:33',
    row.image_updated_at === new Date(NOW).toISOString() &&
    Date.parse(String(row.image_updated_at)) > Date.parse(BUMP));

  const after = buildOutgoingMembers([row], avatars);
  check('payload gửi ảnh quân phục kèm imageUpdatedAt đủ mới',
    after[0].fields.image === IMG_QUAN_PHUC &&
    after[0].imageUpdatedAt === new Date(NOW).toISOString());

  // Phía family-app: ảnh cũ đã bị bump mốc 15:33 (mới hơn avatar
  // created_at 08:00), bản ghi còn mới hơn toàn cục — ảnh mới vẫn thắng.
  const family = fakeStore();
  family.rows.set('495', {
    id: '495', ho_ten: 'LÊ CÔNG SANG', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
    doi: 11, thu_tu: 1, trang_thai: 'con_song', version: 9,
    image: IMG_CU, image_updated_at: BUMP,
    sync_updated_at: '2027-01-02T15:40:00.000Z', sync_event_id: 'evt-family',
  });
  family.avatars.set('495', IMG_CU);
  const applied = await applyIncomingSync(
    { eventId: 'evt-sau-sua', members: after, deleted: [] },
    family,
  );
  check('family-app nhận ảnh quân phục, mốc thắng ảnh cũ bị bump',
    applied.applied === 1 &&
    family.rows.get('495')?.image === IMG_QUAN_PHUC &&
    family.rows.get('495')?.image_updated_at === new Date(NOW).toISOString() &&
    family.avatars.get('495') === IMG_QUAN_PHUC);
}

// --- Ca Sang 2: image_updated_at cục bộ đã bị bump mới hơn avatar ---
{
  const row = sangRow({ image_updated_at: BUMP });
  const avatars = new Map([['495', sangAvatar()]]);
  check('mốc bump không làm avatar Storage mất quyền hiển thị/chuyển',
    displayedImage(row, avatars.get('495')).kind === 'avatar-unsyncable' &&
    findAvatarConversionCandidates([row], avatars).length === 1);
  const deps = fakeDeps();
  const report = await convertStorageAvatars([row], avatars, 5, deps);
  const after = buildOutgoingMembers([row], avatars);
  check('chuyển xong mốc vẫn thắng mốc bump cục bộ',
    report.converted === 1 &&
    Date.parse(after[0].imageUpdatedAt ?? '') > Date.parse(BUMP) &&
    after[0].fields.image === IMG_QUAN_PHUC);
  check('conversionStampMs lấy max(now, mốc bump + 1s, avatar + 1s)',
    conversionStampMs(sangRow({ image_updated_at: BUMP }), Date.parse(AVATAR_CREATED), NOW) === NOW &&
    conversionStampMs(
      sangRow({ image_updated_at: '2027-01-02T17:00:00.000Z' }),
      Date.parse(AVATAR_CREATED),
      NOW,
    ) === Date.parse('2027-01-02T17:00:01.000Z'));
  check('mốc rác tương lai xa bị kẹp dưới trần validate 1 ngày',
    conversionStampMs(
      sangRow({ image_updated_at: '2999-01-01T00:00:00.000Z' }),
      Date.parse(AVATAR_CREATED),
      NOW,
    ) === NOW + 23 * 3600 * 1000);
}

// --- Chưa chuyển được: thiếu Cloudinary / lỗi / quá cap ---
{
  const row = sangRow();
  const avatars = new Map([['495', sangAvatar()]]);
  const deps = fakeDeps({ cloudinaryConfigured: false });
  const report = await convertStorageAvatars([row], avatars, 5, deps);
  check('thiếu Cloudinary: pending=1, báo rõ, không xếp hàng vòng lặp',
    report.converted === 0 && report.pending === 1 &&
    (report.note ?? '').includes('CLOUDINARY') && deps.enqueued.length === 0);
  const out = buildOutgoingMembers([row], avatars);
  check('thiếu Cloudinary vẫn không gửi ảnh cũ', !('image' in out[0].fields));
}
{
  const row = sangRow();
  const avatars = new Map([['495', sangAvatar()]]);
  const deps = fakeDeps({
    download: async () => { throw new Error('Storage lỗi'); },
  });
  const report = await convertStorageAvatars([row], avatars, 5, deps);
  check('lỗi tải file: failed=1, pending=1, xếp hàng thử lại',
    report.failed === 1 && report.pending === 1 &&
    deps.enqueued.length === 1 && deps.enqueued[0][0] === '495');
  check('lỗi chuyển vẫn không gửi ảnh cũ',
    !('image' in buildOutgoingMembers([row], avatars)[0].fields));
}
{
  // members.image tự nó là đường dẫn Storage, không có avatar media.
  const row = sangRow({ image: AVATAR_STORAGE });
  const deps = fakeDeps();
  const report = await convertStorageAvatars([row], new Map(), 5, deps);
  check('members.image dạng Storage cũng được chuyển',
    report.converted === 1 && row.image === IMG_QUAN_PHUC);
}
{
  // Avatar chờ Admin duyệt xóa: không chuyển, không hồi sinh ảnh.
  const row = sangRow();
  const avatars = new Map([['495', { ...sangAvatar(), xoa_de_xuat_boi: 'Admin' }]]);
  check('avatar chờ duyệt xóa không phải ứng viên chuyển',
    findAvatarConversionCandidates([row], avatars).length === 0);
}

{
  // Avatar link ngoài đang hiển thị: không chuyển tự động được, bỏ
  // trường image và báo rõ trong note, không im lặng gửi ảnh cũ.
  const row = sangRow();
  const avatars = new Map([['495', {
    id: 'media-495', url: 'https://example.com/quan-phuc.jpg',
    created_at: AVATAR_CREATED, caption: '',
  }]]);
  const report = await convertStorageAvatars([row], avatars, 5, fakeDeps());
  check('avatar link ngoài: pending báo rõ, payload bỏ trường image',
    report.converted === 0 && report.pending === 1 &&
    (report.note ?? '').includes('chưa đồng bộ') &&
    !('image' in buildOutgoingMembers([row], avatars)[0].fields));
}

// --- Cap theo ngân sách subrequest Workers Free (50) ---
{
  const capFull = avatarConversionCap('full-browser', 992);
  const baseFull = estimateSyncBaseSubrequests('full-browser', 992);
  check(`full 992 người: nền ${baseFull} subrequest, chuyển tối đa ${capFull} ảnh/lần`,
    baseFull === 28 && capFull === 5);
  check('tổng subrequest full + chuyển ảnh dưới ngân sách và dưới 50',
    baseFull + CONVERSION_FIXED_SUBREQUESTS + capFull * CONVERSION_SUBREQUESTS_PER_AVATAR <= SUBREQUEST_BUDGET &&
    SUBREQUEST_BUDGET < 50);
  check('push 1 người chuyển tối đa 10 ảnh, tổng vẫn dưới giới hạn 50',
    avatarConversionCap('push', 1) === 10 &&
    estimateSyncBaseSubrequests('push', 1) + CONVERSION_FIXED_SUBREQUESTS +
      10 * CONVERSION_SUBREQUESTS_PER_AVATAR < 50);
  check('pull chuyển tối đa 10 ảnh', avatarConversionCap('pull', 992) === 10);
  check('nhận payload từ family-app không chuyển ảnh (cap 0, xếp hàng sau)',
    avatarConversionCap('receive-outbox', 992) === 0);

  // 12 ứng viên, cap full = 5: chuyển 5, còn 7 xếp hàng thử lại,
  // payload của 7 người còn chờ không mang ảnh cũ.
  const rows: MemberRow[] = Array.from({ length: 12 }, (_, i) => sangRow({ id: String(600 + i) }));
  const avatars = new Map(rows.map((r, i) => [r.id, {
    id: `media-${r.id}`,
    url: `avatars/${r.id}/avatar-${i}.jpg`,
    created_at: new Date(Date.parse(AVATAR_CREATED) + i * 60_000).toISOString(),
    caption: '',
  }]));
  const deps = fakeDeps({
    upload: async (memberId) =>
      `https://res.cloudinary.com/x/image/upload/family-app/members/${memberId}_moi.jpg`,
  });
  const report = await convertStorageAvatars(rows, avatars, capFull, deps);
  check('12 ứng viên cap 5: chuyển 5, còn chờ 7, xếp hàng thử lại 7 mã',
    report.candidates === 12 && report.converted === 5 && report.pending === 7 &&
    deps.enqueued.length === 1 && deps.enqueued[0].length === 7);
  const out = buildOutgoingMembers(rows, avatars);
  const sentNew = out.filter((m) => String(m.fields.image ?? '').includes('_moi.jpg')).length;
  const suppressed = out.filter((m) => !('image' in m.fields)).length;
  check('payload: 5 người ảnh mới, 7 người bỏ trường image, 0 người ảnh cũ',
    sentNew === 5 && suppressed === 7 &&
    out.every((m) => m.fields.image !== IMG_CU));
}

// --- Ảnh cũ kéo về không đè avatar Storage đang chờ chuyển ---
{
  const local = fakeStore();
  local.rows.set('495', sangRow());
  local.avatars.set('495', AVATAR_STORAGE);
  const counts = await applyIncomingSync(
    {
      eventId: 'evt-keo-ve',
      members: [{
        id: '495', updatedAt: '2027-01-02T15:40:00.000Z',
        imageUpdatedAt: BUMP, // mốc bump của ảnh cũ, mới hơn avatar 08:00
        fields: {
          full_name: 'LÊ CÔNG SANG', gender: 'Nam', sheet_source: 'Data',
          phone: '090', image: IMG_CU,
        },
      }],
      deleted: [],
    },
    local,
    { localAvatars: new Map([['495', sangAvatar()]]) },
  );
  check('kéo về: trường khác áp, avatar Storage không bị ảnh cũ đè/thay media',
    counts.applied === 1 &&
    local.rows.get('495')?.so_dien_thoai === '090' &&
    local.rows.get('495')?.image === IMG_CU &&
    local.avatars.get('495') === AVATAR_STORAGE);
}

// --- Móc nối code thật ---
const api = readFileSync('api/member-sync.ts', 'utf8');
const storeSrc = readFileSync('src/hooks/useGenealogyStore.ts', 'utf8');
const modal = readFileSync('src/components/modals/AuthAndBackupModal.tsx', 'utf8');
check('push/full/pull đều chuyển avatar Storage trước khi gửi',
  api.includes("convertAvatarsForSync(kind, rows, avatars, store)") &&
  api.includes("convertAvatarsForSync('pull', rows, avatars, store)") &&
  api.includes("'full-browser'"));
check('chuyển bằng CLOUDINARY_* + service role tải file Storage',
  api.includes('uploadAvatarToCloudinary') &&
  api.includes('/storage/v1/object/${MEDIA_BUCKET}/') &&
  api.includes('cloudinaryConfigured(process.env)'));
check('còn chờ thì xếp hàng sync_outbox thử lại',
  api.includes('enqueueRetry') && api.includes("enqueueOutbox('push', { ids }, newEventId())"));
check('báo cáo full có avatarConverted/avatarPending hiện dưới nút',
  api.includes('avatarConverted: avatarReport?.converted') &&
  modal.includes('syncReport.avatarConverted') &&
  modal.includes('syncReport.avatarPending') &&
  storeSrc.includes('avatarPending?: number'));
check('uploadAvatar fallback Storage không báo đã đồng bộ, tự push chuyển Cloudinary ngay',
  !storeSrc.includes('isCloudinary ? await syncAvatarToFamilyApp(memberId, url) : true') &&
  storeSrc.includes('chưa đồng bộ sang family-app. App đang tự chuyển sang Cloudinary') &&
  storeSrc.includes("if (!isCloudinary) syncMembersToFamilyApp({ action: 'push', ids: [memberId] });"));

if (fail) process.exit(1);
console.log('Tất cả test chuyển avatar Storage đạt.');
