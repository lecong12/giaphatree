// Test đồng bộ tất cả trường giaphatree ↔ family-app (api/member-sync.ts):
// ánh xạ hai chiều, LWW, idempotent, delete không confirmed, tombstone
// chặn hồi sinh, validate whitelist/mã/image, chọn đầu mối chính duy nhất.
import { readFileSync } from 'node:fs';
import {
  applyIncomingSync,
  buildChunkedPayloads,
  buildOutgoingMembers,
  BULK_WRITE_CHUNK,
  chunkArray,
  SYNC_CHUNK_SIZE,
  canonicalToMemberRow,
  decideLww,
  coalesceOutbox,
  memberRowToCanonical,
  processOutboxWithDeps,
  resolveSyncPeer,
  retryDelayMs,
  validateSyncMember,
  withSoftTimeout,
  PUSH_SOFT_TIMEOUT_MS,
  type MemberRow,
  type SyncStore,
  type Tombstone,
} from '../api/member-sync';

let fail = 0;
const check = (name: string, ok: boolean) => {
  console.log(ok ? 'OK' : 'FAIL', name);
  if (!ok) fail += 1;
};

// --- Ánh xạ giaphatree -> canonical ---
const wife = memberRowToCanonical({
  id: '100_V1', ho_ten: 'NGUYỄN THỊ A', biet_danh: 'A', vai_tro: 'vo_dau',
  gioi_tinh: 'Nu', doi: 5, id_bo: '', id_me: '', id_chong: '100', thu_tu: 2,
  trang_thai: 'da_mat', nam_sinh: '1900', ngay_mat: '1970', ngay_gio_am: '15/08',
  dia_chi: 'Linh An', so_dien_thoai: '090', nghe_nghiep: 'Nông', ghi_chu: 'ghi',
  image: 'https://res.cloudinary.com/x/image/upload/family-app/members/a.jpg',
  branch: 'Phái Nhất', biography: 'tiểu sử',
  birth_lunar_year: '1900', birth_lunar_is_leap: '1', latitude: '16.8', longitude: '107.1',
  gps_province: 'Quảng Trị', gps_province_code: '45',
});
check('vo_dau -> sheet_source dData + pid=id_chong', wife.sheet_source === 'dData' && wife.pid === '100' && wife.fid === '');
check('gioi_tinh Nu -> Nữ, da_mat -> is_live false', wife.gender === 'Nữ' && wife.is_live === false);
check('biet_danh -> other_names', wife.other_names === 'A');
check('ngay_gio_am suy death_anniv 15/8', wife.death_anniv_lunar_day === 15 && wife.death_anniv_lunar_month === 8);
check('lunar/gps text -> số/bool', wife.birth_lunar_year === 1900 && wife.birth_lunar_is_leap === true && wife.latitude === 16.8);
check('gps code giữ chuỗi', wife.gps_province_code === '45');

const sonInLaw = memberRowToCanonical({
  id: '200', ho_ten: 'TRẦN VĂN B', vai_tro: 'con_re', gioi_tinh: 'Nam', doi: 6,
  id_chong: '201', thu_tu: 1, trang_thai: 'con_song',
});
check('con_re -> Data + pid=mã vợ', sonInLaw.sheet_source === 'Data' && sonInLaw.pid === '201');
const daughter = memberRowToCanonical({
  id: '201', ho_ten: 'LÊ THỊ C', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 6,
  id_bo: '100', id_me: '100_V1', thu_tu: 3, trang_thai: 'con_song',
});
check('con_gai -> Data + fid/mid', daughter.sheet_source === 'Data' && daughter.fid === '100' && daughter.mid === '100_V1' && daughter.pid === '');

// --- Ánh xạ canonical -> giaphatree ---
const newWife = canonicalToMemberRow(
  { full_name: 'PHẠM THỊ D', gender: 'Nữ', sheet_source: 'dData', pid: '100', generation: 5, order: 1, is_live: true },
  null,
);
check('dData+Nữ người mới -> vo_dau, id_chong=pid', newWife.vai_tro === 'vo_dau' && newWife.id_chong === '100' && newWife.gioi_tinh === 'Nu');
const newSonInLaw = canonicalToMemberRow(
  { full_name: 'HOÀNG VĂN E', gender: 'Nam', sheet_source: 'dData', pid: '201', generation: 6, order: 1 },
  null,
);
check('dData+Nam người mới -> con_re', newSonInLaw.vai_tro === 'con_re' && newSonInLaw.id_chong === '201');
const keepConRe = canonicalToMemberRow(
  { full_name: 'TRẦN VĂN B', gender: 'Nam', sheet_source: 'Data', pid: '', generation: 6, order: 1 },
  { id: '200', vai_tro: 'con_re', id_chong: '201', gioi_tinh: 'Nam' },
);
check('đã có con_re không bị phá vai trò/nối vợ', keepConRe.vai_tro === 'con_re' && keepConRe.id_chong === '201');
const keepConGai = canonicalToMemberRow(
  { full_name: 'LÊ THỊ C', gender: 'Nữ', sheet_source: 'dData', pid: '999', fid: '100', mid: '100_V1' },
  { id: '201', vai_tro: 'con_gai', id_bo: '100', id_me: '100_V1', gioi_tinh: 'Nu' },
);
check('đã có con_gai không bị đổi thành vo_dau', keepConGai.vai_tro === 'con_gai' && keepConGai.id_bo === '100');
const partial = canonicalToMemberRow(
  { phone: '091' },
  { id: '100', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', ho_ten: 'LÊ CÔNG X' },
);
check('trường vắng mặt giữ nguyên (chỉ patch phone)', partial.so_dien_thoai === '091' && !('ho_ten' in partial));
check('trường riêng giaphatree không bị đụng', !('thong_tin_chong' in partial) && !('xac_nhan' in partial));
const anniv = canonicalToMemberRow({ death_anniv_lunar_day: 3, death_anniv_lunar_month: 2 }, null);
check('death_anniv suy ngay_gio_am 03/02', anniv.ngay_gio_am === '03/02' && anniv.death_anniv_lunar_day === '3');

// --- Validate ---
const base = { id: '100', updatedAt: '2027-01-02T00:00:00.000Z', fields: { full_name: 'A', gender: 'Nam', sheet_source: 'Data' } };
check('validate bản đúng', validateSyncMember(base).length === 0);
check('validate trường lạ bị chặn', validateSyncMember({ ...base, fields: { ...base.fields, mat_khau: 'x' } }).length > 0);
check('validate mã xấu bị chặn', validateSyncMember({ ...base, id: '../etc' }).length > 0);
check('validate image ngoài Cloudinary bị chặn', validateSyncMember({ ...base, fields: { ...base.fields, image: 'https://example.com/a.jpg' } }).length > 0);
check('validate gender sai bị chặn', validateSyncMember({ ...base, fields: { ...base.fields, gender: 'Khác' } }).length > 0);
check('validate updatedAt tương lai bị chặn', validateSyncMember({ ...base, updatedAt: '2999-01-01T00:00:00.000Z' }).length > 0);
check('validate imageUpdatedAt đúng', validateSyncMember({ ...base, imageUpdatedAt: '2027-01-02T00:00:00.000Z' }).length === 0);
check('validate imageUpdatedAt sai ISO bị chặn', validateSyncMember({ ...base, imageUpdatedAt: 'hom-qua' }).length > 0);
check('validate imageUpdatedAt tương lai quá 1 ngày bị chặn', validateSyncMember({ ...base, imageUpdatedAt: '2999-01-01T00:00:00.000Z' }).length > 0);

// --- LWW ---
check('LWW mới hơn -> apply', decideLww('2027-01-01T00:00:00Z', 'e1', '2027-01-02T00:00:00Z', 'e2') === 'apply');
check('LWW cũ hơn -> conflict', decideLww('2027-01-02T00:00:00Z', 'e2', '2027-01-01T00:00:00Z', 'e1') === 'conflict');
check('LWW bằng + cùng event -> idempotent', decideLww('2027-01-02T00:00:00Z', 'e2', '2027-01-02T00:00:00Z', 'e2') === 'idempotent');
check('LWW bằng + khác event -> conflict', decideLww('2027-01-02T00:00:00Z', 'e2', '2027-01-02T00:00:00Z', 'e9') === 'conflict');
check('LWW chưa có mốc -> apply', decideLww(null, null, '2027-01-02T00:00:00Z', 'e1') === 'apply');

// --- Đầu mối chính duy nhất (Render+Vercel chung MongoDB) ---
check('mặc định Render', resolveSyncPeer({}) === 'https://family-app-a02b.onrender.com/api/member-sync');
check(
  'FAMILY_APP_SYNC_URL cũ member-image-sync -> member-sync',
  resolveSyncPeer({ FAMILY_APP_SYNC_URL: 'https://family-app-a02b.onrender.com/api/member-image-sync' }) ===
    'https://family-app-a02b.onrender.com/api/member-sync',
);
check(
  'SYNC_PEERS nhiều địa chỉ chỉ lấy đầu tiên',
  resolveSyncPeer({ SYNC_PEERS: 'https://holecong.vercel.app, https://family-app-a02b.onrender.com' }) ===
    'https://holecong.vercel.app/api/member-sync',
);

// --- Áp dụng vào store giả: upsert/idempotent/conflict/delete/tombstone ---
function fakeStore(): SyncStore & { rows: Map<string, MemberRow>; tombs: Map<string, Tombstone>; avatars: Map<string, string> } {
  const rows = new Map<string, MemberRow>();
  const tombs = new Map<string, Tombstone>();
  const avatars = new Map<string, string>();
  return {
    rows, tombs, avatars,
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

const store = fakeStore();
const img = 'https://res.cloudinary.com/x/image/upload/family-app/members/100.jpg';
const payload1 = {
  eventId: 'evt-1',
  members: [{
    id: '100', updatedAt: '2027-01-02T01:00:00.000Z',
    fields: { full_name: 'LÊ CÔNG X', gender: 'Nam', sheet_source: 'Data', generation: 5, order: 1, is_live: false, image: img },
  }],
  deleted: [],
};
const c1 = await applyIncomingSync(payload1, store);
check('upsert người mới applied=1', c1.applied === 1 && store.rows.get('100')?.ho_ten === 'LÊ CÔNG X');
check('ghi sync_updated_at/source/event', store.rows.get('100')?.sync_source === 'family-app' && store.rows.get('100')?.sync_event_id === 'evt-1');
check('image đổi -> thay avatar member_media', store.avatars.get('100') === img);

const c2 = await applyIncomingSync(payload1, store);
check('gửi lại cùng event -> idempotent, không ghi đè', c2.idempotent === 1 && c2.applied === 0);

const c3 = await applyIncomingSync({
  eventId: 'evt-0',
  members: [{ id: '100', updatedAt: '2027-01-01T01:00:00.000Z', fields: { full_name: 'BẢN CŨ', gender: 'Nam', sheet_source: 'Data' } }],
  deleted: [],
}, store);
check('bản cũ hơn -> conflict, giữ bản mới', c3.conflicts === 1 && store.rows.get('100')?.ho_ten === 'LÊ CÔNG X');

const c4 = await applyIncomingSync({
  eventId: 'evt-2', members: [],
  deleted: [{ id: '100', updatedAt: '2027-01-02T02:00:00.000Z' }],
}, store);
check('delete thiếu confirmed bị từ chối, người còn nguyên', c4.rejected === 1 && store.rows.has('100'));

const c5 = await applyIncomingSync({
  eventId: 'evt-3', members: [],
  deleted: [{ id: '100', updatedAt: '2027-01-02T03:00:00.000Z', confirmed: true }],
}, store);
check('delete confirmed mới hơn -> xóa + tombstone', c5.deleted === 1 && !store.rows.has('100') && store.tombs.has('100'));

const c6 = await applyIncomingSync(payload1, store);
check('upsert cũ không hồi sinh người đã xóa (tombstone)', c6.applied === 0 && c6.conflicts === 1 && !store.rows.has('100'));

const c7 = await applyIncomingSync({
  eventId: 'evt-4',
  members: [{ id: '100', updatedAt: '2027-01-02T04:00:00.000Z', fields: { full_name: 'LÊ CÔNG X', gender: 'Nam', sheet_source: 'Data', generation: 5, order: 1 } }],
  deleted: [],
}, store);
check('upsert mới hơn tombstone -> sống lại hợp lệ', c7.applied === 1 && store.rows.has('100'));

// full thiếu người không xóa ai: payload rỗng không đụng store.
const c8 = await applyIncomingSync({ eventId: 'evt-5', members: [], deleted: [] }, store);
check('full thiếu người không xóa', c8.deleted === 0 && store.rows.has('100'));

// Đóng gói gửi đi giữ mốc/event gốc (chuyển tiếp không vòng lặp).
const out = buildOutgoingMembers([...store.rows.values()]);
check('outgoing giữ updatedAt/eventId gốc', out[0].updatedAt === '2027-01-02T04:00:00.000Z' && out[0].eventId === 'evt-4');

// --- Mốc riêng của ảnh (imageUpdatedAt, migration 0014) ---
// Ca thật 02/01/2027: up ảnh quân phục ở giaphatree, Đồng bộ toàn bộ
// xong family-app vẫn ảnh cũ vì image bị LWW toàn bản ghi nuốt mất.
{
  const imgCu = 'https://res.cloudinary.com/x/image/upload/family-app/members/cu.jpg';
  const imgMoi = 'https://res.cloudinary.com/x/image/upload/family-app/members/quan-phuc.jpg';
  const imgStore = fakeStore();
  const seed = (id: string, extra: Record<string, unknown>) => {
    imgStore.rows.set(id, {
      id, ho_ten: 'LÊ CÔNG SANG', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
      doi: 11, thu_tu: 1, trang_thai: 'con_song', version: 3,
      sync_updated_at: '2027-01-02T00:00:00.000Z', sync_source: 'giaphatree',
      sync_event_id: 'evt-goc', image: imgMoi,
      image_updated_at: '2027-01-02T10:00:00.000Z', ...extra,
    });
    imgStore.avatars.set(id, imgMoi);
  };

  // Bản ghi family-app mới hơn toàn cục nhưng image cũ hơn: áp trường
  // khác, giữ ảnh + mốc ảnh giaphatree, không thay avatar.
  seed('300', {});
  const ca1 = await applyIncomingSync({
    eventId: 'evt-img-1',
    members: [{
      id: '300', updatedAt: '2027-01-03T00:00:00.000Z',
      imageUpdatedAt: '2027-01-01T00:00:00.000Z',
      fields: { full_name: 'LÊ CÔNG SANG (sửa ở family)', gender: 'Nam', sheet_source: 'Data', image: imgCu },
    }],
    deleted: [],
  }, imgStore);
  check('bản ghi mới hơn nhưng image cũ không đè ảnh giaphatree',
    ca1.applied === 1 &&
    imgStore.rows.get('300')?.ho_ten === 'LÊ CÔNG SANG (sửa ở family)' &&
    imgStore.rows.get('300')?.image === imgMoi &&
    imgStore.rows.get('300')?.image_updated_at === '2027-01-02T10:00:00.000Z' &&
    imgStore.avatars.get('300') === imgMoi);

  // Bản ghi mới hơn, image khác nhưng không rõ mốc (thiếu
  // imageUpdatedAt): cũng không đè ảnh đang có.
  seed('301', {});
  const ca2 = await applyIncomingSync({
    eventId: 'evt-img-2',
    members: [{
      id: '301', updatedAt: '2027-01-03T00:00:00.000Z',
      fields: { full_name: 'LÊ CÔNG SANG 2', gender: 'Nam', sheet_source: 'Data', image: imgCu },
    }],
    deleted: [],
  }, imgStore);
  check('bản ghi mới hơn nhưng image không rõ mốc không đè ảnh giaphatree',
    ca2.applied === 1 &&
    imgStore.rows.get('301')?.ho_ten === 'LÊ CÔNG SANG 2' &&
    imgStore.rows.get('301')?.image === imgMoi &&
    imgStore.rows.get('301')?.image_updated_at === '2027-01-02T10:00:00.000Z');

  // Bản ghi cũ hơn toàn cục nhưng imageUpdatedAt mới hơn: chỉ image
  // sang (+thay avatar), trường khác và mốc sync giữ nguyên.
  seed('302', { image: imgCu, image_updated_at: '2027-01-01T00:00:00.000Z' });
  imgStore.avatars.set('302', imgCu);
  const ca3 = await applyIncomingSync({
    eventId: 'evt-img-3',
    members: [{
      id: '302', updatedAt: '2027-01-01T12:00:00.000Z',
      imageUpdatedAt: '2027-01-04T00:00:00.000Z',
      fields: { full_name: 'BẢN CŨ KHÔNG ĐƯỢC ĐÈ', gender: 'Nam', sheet_source: 'Data', image: imgMoi },
    }],
    deleted: [],
  }, imgStore);
  check('bản ghi cũ hơn nhưng image mới hơn thì chỉ image sang',
    ca3.applied === 1 &&
    imgStore.rows.get('302')?.ho_ten === 'LÊ CÔNG SANG' &&
    imgStore.rows.get('302')?.image === imgMoi &&
    imgStore.rows.get('302')?.image_updated_at === '2027-01-04T00:00:00.000Z' &&
    imgStore.rows.get('302')?.sync_updated_at === '2027-01-02T00:00:00.000Z' &&
    imgStore.avatars.get('302') === imgMoi);

  // members.image đã trùng link mới nhưng avatar member_media vẫn cũ
  // che: áp ảnh (mốc mới hơn) phải thay luôn member_media.
  seed('303', { image_updated_at: '2027-01-01T00:00:00.000Z' });
  imgStore.avatars.set('303', imgCu);
  const ca4 = await applyIncomingSync({
    eventId: 'evt-img-4',
    members: [{
      id: '303', updatedAt: '2027-01-01T12:00:00.000Z',
      imageUpdatedAt: '2027-01-05T00:00:00.000Z',
      fields: { full_name: 'LÊ CÔNG SANG', gender: 'Nam', sheet_source: 'Data', image: imgMoi },
    }],
    deleted: [],
  }, imgStore);
  check('media cũ bị thay dù members.image trùng link',
    ca4.applied === 1 && imgStore.avatars.get('303') === imgMoi &&
    imgStore.rows.get('303')?.image_updated_at === '2027-01-05T00:00:00.000Z');

  // Gửi lại đúng mốc ảnh đã áp: không áp lại, không thay media vô ích.
  imgStore.avatars.set('303', imgCu);
  const ca5 = await applyIncomingSync({
    eventId: 'evt-img-5',
    members: [{
      id: '303', updatedAt: '2027-01-01T12:00:00.000Z',
      imageUpdatedAt: '2027-01-05T00:00:00.000Z',
      fields: { full_name: 'LÊ CÔNG SANG', gender: 'Nam', sheet_source: 'Data', image: imgMoi },
    }],
    deleted: [],
  }, imgStore);
  check('mốc ảnh bằng mốc đang lưu thì không áp lại',
    ca5.applied === 0 && ca5.conflicts === 1 && imgStore.avatars.get('303') === imgCu);

  // Ảnh hiện tại rỗng + image không rõ mốc: áp, đóng dấu bằng updatedAt.
  seed('304', { image: '', image_updated_at: null });
  imgStore.avatars.delete('304');
  const ca6 = await applyIncomingSync({
    eventId: 'evt-img-6',
    members: [{
      id: '304', updatedAt: '2027-01-03T00:00:00.000Z',
      fields: { full_name: 'LÊ CÔNG SANG', gender: 'Nam', sheet_source: 'Data', image: imgMoi },
    }],
    deleted: [],
  }, imgStore);
  check('ảnh rỗng + image không rõ mốc thì áp, mốc = updatedAt',
    ca6.applied === 1 && imgStore.rows.get('304')?.image === imgMoi &&
    imgStore.rows.get('304')?.image_updated_at === '2027-01-03T00:00:00.000Z' &&
    imgStore.avatars.get('304') === imgMoi);

  // Người mới: áp tất cả, ghi mốc ảnh từ imageUpdatedAt.
  const ca7 = await applyIncomingSync({
    eventId: 'evt-img-7',
    members: [{
      id: '305', updatedAt: '2027-01-03T00:00:00.000Z',
      imageUpdatedAt: '2027-01-02T09:00:00.000Z',
      fields: { full_name: 'NGƯỜI MỚI', gender: 'Nam', sheet_source: 'Data', generation: 11, order: 1, image: imgMoi },
    }],
    deleted: [],
  }, imgStore);
  check('người mới áp tất cả kèm mốc ảnh',
    ca7.applied === 1 && imgStore.rows.get('305')?.image === imgMoi &&
    imgStore.rows.get('305')?.image_updated_at === '2027-01-02T09:00:00.000Z' &&
    imgStore.avatars.get('305') === imgMoi);

  // Outgoing cứu ảnh up trước bản sửa: members.image chưa có mốc,
  // avatar member_media created_at làm imageUpdatedAt.
  const rescue = buildOutgoingMembers(
    [{
      id: '306', ho_ten: 'LÊ CÔNG SANG', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
      doi: 11, thu_tu: 1, trang_thai: 'con_song', image: imgMoi,
      image_updated_at: null, updated_at: '2027-01-01T00:00:00.000Z',
      sync_updated_at: '2027-01-03T00:00:00.000Z',
    }],
    new Map([['306', { url: imgMoi, created_at: '2027-01-02T09:30:00.000Z' }]]),
  );
  check('outgoing lấy avatar media created_at làm imageUpdatedAt (cứu ảnh cũ)',
    rescue[0].imageUpdatedAt === '2027-01-02T09:30:00.000Z' && rescue[0].fields.image === imgMoi);

  // Avatar mới hơn mốc members.image thì thắng; avatar cũ hơn mốc thì
  // giữ members.image + image_updated_at.
  const avatarThang = buildOutgoingMembers(
    [{
      id: '307', ho_ten: 'A', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 11,
      thu_tu: 1, trang_thai: 'con_song', image: imgCu,
      image_updated_at: '2027-01-01T00:00:00.000Z',
      updated_at: '2027-01-03T00:00:00.000Z',
    }],
    new Map([['307', { url: imgMoi, created_at: '2027-01-02T00:00:00.000Z' }]]),
  );
  check('outgoing avatar media mới hơn mốc thì lấy avatar',
    avatarThang[0].fields.image === imgMoi &&
    avatarThang[0].imageUpdatedAt === '2027-01-02T00:00:00.000Z');
  const avatarThua = buildOutgoingMembers(
    [{
      id: '308', ho_ten: 'A', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 11,
      thu_tu: 1, trang_thai: 'con_song', image: imgMoi,
      image_updated_at: '2027-01-03T00:00:00.000Z',
      updated_at: '2027-01-03T00:00:00.000Z',
    }],
    new Map([['308', { url: imgCu, created_at: '2027-01-01T00:00:00.000Z' }]]),
  );
  check('outgoing avatar media cũ hơn mốc thì giữ members.image + mốc',
    avatarThua[0].fields.image === imgMoi &&
    avatarThua[0].imageUpdatedAt === '2027-01-03T00:00:00.000Z');
}

// --- Móc nối code thật ---
const api = readFileSync('api/member-sync.ts', 'utf8');
const worker = readFileSync('worker/index.ts', 'utf8');
const storeSrc = readFileSync('src/hooks/useGenealogyStore.ts', 'utf8');
const modal = readFileSync('src/components/modals/AuthAndBackupModal.tsx', 'utf8');
const migration = readFileSync('supabase/migrations/0013_dong_bo_tat_ca_truong.sql', 'utf8');
check('api kiểm cả hai header secret', api.includes('x-sync-secret') && api.includes('x-image-sync-secret'));
check('worker route /api/member-sync', worker.includes("'/api/member-sync'"));
check('client tự push sau lưu/xóa/nhập', storeSrc.includes("fetch('/api/member-sync'") && storeSrc.includes('syncMembersToFamilyApp'));
check('nút đồng bộ toàn bộ trong Xuất nhập', modal.includes('Đồng bộ toàn bộ với family-app'));
check('kết quả đồng bộ hiện cố định dưới nút + tự cuộn tới',
  modal.includes('syncError') && modal.includes('syncResultRef') &&
  modal.includes('scrollIntoView') && modal.includes('Đã xếp hàng chờ đồng bộ'));
check('lỗi đồng bộ giữ pending/queued/peer để hiện dưới nút',
  storeSrc.includes('FamilyAppSyncError') && storeSrc.includes('queued: data.queued === true'));
check('migration 0013 có tombstone + RLS không policy anon',
  migration.includes('member_sync_tombstones') && migration.includes('enable row level security') && !migration.includes('create policy'));

// --- Hàng đợi thử lại sync_outbox (Render ngủ) ---
check('backoff 30s/1m/2m, trần 30 phút',
  retryDelayMs(0) === 30_000 && retryDelayMs(1) === 60_000 &&
  retryDelayMs(2) === 120_000 && retryDelayMs(20) === 30 * 60_000);
const merged = coalesceOutbox([
  { id: 'r1', event_id: 'e1', kind: 'push', payload: { ids: ['100', '101'] }, attempts: 0, next_attempt_at: '' },
  { id: 'r2', event_id: 'e2', kind: 'push', payload: { ids: ['101'], deletedIds: ['102'] }, attempts: 1, next_attempt_at: '' },
]);
check('gộp sự kiện cùng người, eventId mới nhất',
  merged.ids.join(',') === '100,101' && merged.deletedIds.join(',') === '102' && merged.eventId === 'e2' && !merged.full);
const mergedFull = coalesceOutbox([
  { id: 'r1', event_id: 'e1', kind: 'push', payload: { ids: ['100'] }, attempts: 0, next_attempt_at: '' },
  { id: 'r2', event_id: 'e2', kind: 'full', payload: {}, attempts: 0, next_attempt_at: '' },
]);
check('có full thì gộp thành full', mergedFull.full && mergedFull.rowIds.length === 2);

{
  // Hụt lần đầu (Render ngủ) -> giữ hàng, hẹn backoff; lần sau gửi được -> xóa hàng.
  let rows = [
    { id: 'r1', event_id: 'e1', kind: 'push' as const, payload: { ids: ['100'] }, attempts: 0, next_attempt_at: '' },
  ];
  let failInfo: { error: string; next: string } | null = null;
  const deps = {
    listDue: async () => rows,
    remove: async (ids: string[]) => { rows = rows.filter((r) => !ids.includes(r.id)); },
    fail: async (_r: typeof rows, error: string, next: string) => {
      failInfo = { error, next };
      rows = rows.map((r) => ({ ...r, attempts: r.attempts + 1 }));
    },
    deliver: async () => { throw new Error('Render đang ngủ'); },
    countPending: async () => rows.length,
    now: () => Date.parse('2027-01-02T00:00:00.000Z'),
  };
  const r1 = await processOutboxWithDeps(deps);
  check('gửi hụt giữ hàng chờ + hẹn backoff 30s',
    !r1.delivered && r1.pending === 1 && failInfo !== null &&
    (failInfo as { next: string }).next === '2027-01-02T00:00:30.000Z');
  const r2 = await processOutboxWithDeps({ ...deps, deliver: async () => undefined });
  check('thử lại thành công xóa hàng đợi', r2.delivered && r2.pending === 0 && rows.length === 0);
}
check('migration 0013 có sync_outbox', migration.includes('sync_outbox'));
{
  const migration14 = readFileSync('supabase/migrations/0014_moc_rieng_cua_anh.sql', 'utf8');
  const schema = readFileSync('supabase/schema.sql', 'utf8');
  const imageApi = readFileSync('api/member-image-sync.ts', 'utf8');
  check('migration 0014 thêm image_updated_at + set_member_avatar đóng dấu Cloudinary',
    migration14.includes('add column if not exists image_updated_at') &&
    migration14.includes('image_updated_at = now()'));
  check('schema.sql gom 0001–0014, phần 9 là 0014',
    schema.includes('gom 0001–0014') && schema.includes('PHẦN 9: migration 0014_moc_rieng_cua_anh.sql'));
  check('api đồng bộ đọc avatar hàng loạt + gửi imageUpdatedAt',
    api.includes('fetchAvatarMap') && api.includes('imageUpdatedAt'));
  check('member-image-sync receive đóng dấu image_updated_at',
    imageApi.includes('image_updated_at: new Date().toISOString()'));
  check('store đóng dấu image_updated_at khi up/gỡ ảnh + avatarUrls so mốc',
    storeSrc.includes('image_updated_at: imageStamp') &&
    storeSrc.includes('latestAvatar'));
}
check('worker cron thử lại 5 phút', worker.includes("'*/5 * * * *'"));
check('sửa thường gửi ngay, không chờ hàng đợi đến hạn/cron',
  api.includes('Sửa thường phải gửi NGAY') &&
  api.includes('deliverPush(ids, deletedIds, eventId)') &&
  api.includes('removeOutboxEvent(eventId)') &&
  api.includes('markOutboxEventFailed(eventId, message)') &&
  api.includes('withSoftTimeout(work, PUSH_SOFT_TIMEOUT_MS)') &&
  api.includes('ctx.waitUntil(work)') &&
  !api.includes("const result = await processOutbox('browser');"));
check('client giữ lần gửi khi chuyển tab + báo đã đồng bộ/chờ rõ',
  storeSrc.includes('keepalive: true') &&
  storeSrc.includes('Đã đồng bộ sang family-app.') &&
  storeSrc.includes('phiên đăng nhập đã hết'));
check('ảnh fallback Storage tự push chuyển Cloudinary, không chờ nút toàn bộ',
  storeSrc.includes("if (!isCloudinary) syncMembersToFamilyApp({ action: 'push', ids: [memberId] });") &&
  !storeSrc.includes('đồng bộ khi bấm Đồng bộ toàn bộ'));

// --- Chia lô 992 người: không vượt 50 subrequest Workers Free ---
{
  const rows992: MemberRow[] = Array.from({ length: 992 }, (_, i) => ({
    id: String(1000 + i),
    ho_ten: `NGƯỜI GIẢ ${i + 1}`,
    vai_tro: 'xuat_dinh',
    gioi_tinh: 'Nam',
    doi: 5,
    thu_tu: 1,
    trang_thai: 'con_song',
    updated_at: '2027-01-02T00:00:00.000Z',
    sync_updated_at: '',
  }));
  const outgoing = buildOutgoingMembers(rows992);
  check('outgoing 992 người lấy mốc updated_at khi chưa đóng dấu',
    outgoing.length === 992 && outgoing[0].updatedAt === '2027-01-02T00:00:00.000Z');
  const payloads = buildChunkedPayloads(outgoing, [], 'full', 'evt-992', '2027-01-02T01:00:00.000Z');
  check('992 người chia 5 lô, mỗi lô tối đa 200',
    payloads.length === 5 &&
    payloads.every((pl) => (pl.members as unknown[]).length <= SYNC_CHUNK_SIZE) &&
    payloads.reduce((n, pl) => n + (pl.members as unknown[]).length, 0) === 992);
  // Ước lượng subrequest nút Đồng bộ toàn bộ: auth 1 + xếp hàng 1 +
  // đọc members/tombstones/avatar member_media 3 + gửi 5 lô + pull 1 +
  // áp dụng về (đọc theo lô 200 = 5, tombstones 1, ghi hàng loạt
  // 100/lô = 10, thay avatar hàng loạt xóa+chèn theo lô 200 = 10) +
  // xóa hàng đợi 1 + đếm pending 1 = 39 < 50.
  const estimate = 1 + 1 + 3 + payloads.length + 1 +
    Math.ceil(992 / SYNC_CHUNK_SIZE) + 1 + Math.ceil(992 / BULK_WRITE_CHUNK) +
    2 * Math.ceil(992 / SYNC_CHUNK_SIZE) + 1 + 1;
  check(`ước lượng subrequest đồng bộ toàn bộ 992 người = ${estimate} < 50`, estimate < 50);
  check('chunkArray giữ đủ phần tử', chunkArray(rows992, BULK_WRITE_CHUNK).flat().length === 992);

  // Áp dụng 992 người qua đường bulk: writeMembersBulk gọi 1 lần với đủ
  // 992 (store thật tự chia 100/lô), không ghi từng người.
  const bulkStore = fakeStore();
  let bulkCalls = 0;
  let bulkTotal = 0;
  let singleWrites = 0;
  const origWrite = bulkStore.writeMember.bind(bulkStore);
  bulkStore.writeMember = async (...args) => { singleWrites += 1; return origWrite(...args); };
  bulkStore.writeMembersBulk = async (entries) => {
    bulkCalls += 1;
    bulkTotal += entries.length;
    for (const e of entries) await origWrite(e.id, e.patch, e.existing);
  };
  const counts992 = await applyIncomingSync(
    { eventId: 'evt-992', members: outgoing, deleted: [] },
    bulkStore,
  );
  check('áp dụng 992 người bằng 1 lần ghi hàng loạt, không ghi lẻ',
    counts992.applied === 992 && bulkCalls === 1 && bulkTotal === 992 && singleWrites === 0);
  const again = await applyIncomingSync(
    { eventId: 'evt-992', members: outgoing, deleted: [] },
    bulkStore,
  );
  check('gửi lại 992 người cùng event -> idempotent toàn bộ',
    again.idempotent === 992 && again.applied === 0);
}
check('api không còn đóng dấu sync từng người trong full push',
  !api.includes('Không đóng dấu đồng bộ cho') && api.includes('sendChunkedToPeer') &&
  api.includes('buildChunkedPayloads') && api.includes('writeMembersBulk'));
check('full xếp hàng trước khi gửi, pending không báo 0 khi đã xếp',
  api.includes('queuedFirst') && api.includes('Math.max(1, await countPendingOutbox())'));
check('full thành công xóa cả hàng full của chính lần này (hết báo chờ 1 sự kiện)',
  api.includes('sync_outbox?event_id=eq.${encodeURIComponent(eventId)}') &&
  api.includes('created_at=lte.${encodeURIComponent(startedAt)}'));
check('báo cáo hiện số ảnh family-app đã áp dụng ở chiều gửi đi',
  api.includes('imageApplied') && modal.includes('syncReport.imageApplied') &&
  storeSrc.includes('imageApplied?: number'));
check('báo cáo đồng bộ có số người/số lô hiện dưới nút',
  modal.includes('syncReport.people') && modal.includes('syncReport.chunks') &&
  storeSrc.includes('people?: number'));

{
  // Đếm pending hụt (hết subrequest) mà hàng đã xếp: pending >= 1.
  const rows = [
    { id: 'r9', event_id: 'e9', kind: 'full' as const, payload: {}, attempts: 0, next_attempt_at: '' },
  ];
  const r = await processOutboxWithDeps({
    listDue: async () => rows,
    remove: async () => undefined,
    fail: async () => undefined,
    deliver: async () => { throw new Error('Too many subrequests by single Worker invocation'); },
    countPending: async () => -1,
    now: () => Date.parse('2027-01-02T00:00:00.000Z'),
  });
  check('xếp hàng rồi gửi hụt + đếm pending hụt -> pending vẫn >= 1', !r.delivered && r.pending >= 1);
}

{
  const fast = await withSoftTimeout(Promise.resolve(42), 1000);
  check('soft timeout: việc nhanh trả kết quả ngay', !fast.timedOut && fast.value === 42);
  let backgroundDone = false;
  const slow = await withSoftTimeout(
    new Promise((r) => setTimeout(() => { backgroundDone = true; r(1); }, 60)),
    10,
  );
  check('soft timeout: Render ngủ quá hạn báo xếp hàng, việc gốc vẫn chạy nền',
    slow.timedOut && PUSH_SOFT_TIMEOUT_MS === 10_000);
  await new Promise((r) => setTimeout(r, 80));
  check('soft timeout: việc nền hoàn tất sau khi đã báo xếp hàng', backgroundDone);
}
check('push thành công không đếm pending, xóa hàng đợi chạy nền',
  api.includes('pending: 0,') && api.includes('ctx.waitUntil(cleanup)'));
check('deliverPush đọc members/avatar song song, đóng dấu/bia mộ song song',
  api.includes('const [existing, avatars] = await Promise.all([') &&
  api.includes('tombs.length ? store.putTombstonesBulk?.(tombs)'));
check('worker truyền waitUntil cho member-sync',
  worker.includes('memberSync(request, ctx)'));

if (fail) process.exit(1);
console.log('Tất cả test đồng bộ tất cả trường đạt.');
