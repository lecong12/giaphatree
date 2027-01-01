// Chống nhập trùng Excel/GEDCOM + gỡ bản sao do nhập lặp.
// Nhận diện "cùng một người" theo chữ ký cấu trúc: tên (không dấu/hoa thường),
// đời, vai trò, giới tính và chữ ký đệ quy của bố/mẹ/chồng. Nhờ vậy nhập lại
// cùng file (dù mã người khác nhau do lần nhập trước cấp lại) vẫn nhận ra
// người đã có để BỎ QUA, không cấp mã mới tạo bản sao.
import type { Member } from '../types/genealogy';
import { boDau } from './lineage';

const tenChuan = (s: string) => boDau(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

export function chuKyNguoi(m: Member, byId: Map<string, Member>, cache = new Map<string, string>(), dangXet = new Set<string>()): string {
  const cached = cache.get(m.id);
  if (cached) return cached;
  if (dangXet.has(m.id)) return `vong:${tenChuan(m.ho_ten)}`;
  dangXet.add(m.id);
  const sigOf = (id: string) => {
    const p = id ? byId.get(id) : undefined;
    return p ? chuKyNguoi(p, byId, cache, dangXet) : '';
  };
  const bo = m.vai_tro === 'vo_dau' || m.vai_tro === 'con_re' ? '' : sigOf(m.id_bo);
  const me = m.vai_tro === 'vo_dau' || m.vai_tro === 'con_re' ? '' : sigOf(m.id_me);
  const chong = m.vai_tro === 'vo_dau' || m.vai_tro === 'con_re' ? sigOf(m.id_chong) : '';
  // Người chưa nối (không bố/mẹ/chồng, đời > 1): thêm năm sinh/mất + ghi chú
  // để tránh gộp nhầm hai người trùng tên chưa nối khác nhau.
  const chuaNoi = !bo && !me && !chong && m.doi > 1;
  const them = chuaNoi ? `|${m.nam_sinh}|${m.ngay_mat}|${tenChuan(m.ghi_chu)}` : '';
  const sig = `${tenChuan(m.ho_ten)}|${m.doi}|${m.vai_tro}|${m.gioi_tinh}|bo(${bo})|me(${me})|chong(${chong})${them}`;
  dangXet.delete(m.id);
  cache.set(m.id, sig);
  return sig;
}

export interface LocTrungResult {
  added: Member[];
  skippedCount: number;
  skippedIds: string[];
}

/** Lọc người sắp nhập đã có trên cây: bỏ qua, quan hệ của người mới còn lại
 *  trỏ sang người đã có tương ứng. Đếm theo hàng đợi từng chữ ký nên hai
 *  người trùng tên thật (cùng chữ ký) vẫn nhập đủ số lượng còn thiếu. */
export function locNguoiTrungLap(added: Member[], existing: Member[]): LocTrungResult {
  if (!added.length || !existing.length) return { added, skippedCount: 0, skippedIds: [] };
  const existingById = new Map(existing.map((m) => [m.id, m]));
  const addedById = new Map(added.map((m) => [m.id, m]));
  const combined = new Map([...existingById, ...addedById]);
  const khoa = (m: Member) => `${tenChuan(m.ho_ten)}|${m.doi}|${m.vai_tro}|${m.gioi_tinh}`;
  const ungVien = new Map<string, Member[]>();
  for (const m of existing) {
    const q = ungVien.get(khoa(m)) ?? [];
    q.push(m);
    ungVien.set(khoa(m), q);
  }
  const nam = (v: string) => (/\d{4}/.exec(v || '')?.[0] ?? '');
  // Quan hệ có trong file phải khớp tên người thân trên cây; quan hệ file
  // không có (đầu nhánh xuất theo chi) coi như khớp — vẫn nhận ra cùng người.
  const quanHeKhop = (themId: string, coId: string): boolean => {
    if (!themId) return true;
    const them = combined.get(themId);
    const co = coId ? existingById.get(coId) : undefined;
    if (!them || !co) return false;
    return tenChuan(them.ho_ten) === tenChuan(co.ho_ten) && them.doi === co.doi;
  };
  const khop = (them: Member, co: Member): boolean => {
    if (them.vai_tro === 'vo_dau' || them.vai_tro === 'con_re') {
      if (!quanHeKhop(them.id_chong, co.id_chong)) return false;
    } else {
      if (!quanHeKhop(them.id_bo, co.id_bo)) return false;
      if (!quanHeKhop(them.id_me, co.id_me)) return false;
      // Chưa nối cả hai phía: cần thêm dấu hiệu trùng (ghi chú/năm) mới bỏ qua.
      if (!them.id_bo && !them.id_me && them.doi > 1 && !co.id_bo && !co.id_me) {
        const dauHieu =
          (them.ghi_chu && tenChuan(them.ghi_chu) === tenChuan(co.ghi_chu)) ||
          (nam(them.nam_sinh) && nam(them.nam_sinh) === nam(co.nam_sinh));
        if (!dauHieu) return false;
      }
    }
    if (nam(them.nam_sinh) && nam(co.nam_sinh) && nam(them.nam_sinh) !== nam(co.nam_sinh)) return false;
    if (nam(them.ngay_mat) && nam(co.ngay_mat) && nam(them.ngay_mat) !== nam(co.ngay_mat)) return false;
    return true;
  };
  const remap = new Map<string, string>();
  const skippedIds: string[] = [];
  const sorted = [...added].sort((a, b) => a.doi - b.doi || (a.vai_tro === 'vo_dau' || a.vai_tro === 'con_re' ? 1 : 0) - (b.vai_tro === 'vo_dau' || b.vai_tro === 'con_re' ? 1 : 0));
  const keep = new Set<string>();
  for (const m of sorted) {
    const q = ungVien.get(khoa(m)) ?? [];
    let idx = q.findIndex((co) => co.thu_tu === m.thu_tu && khop(m, co));
    if (idx < 0) idx = q.findIndex((co) => khop(m, co));
    if (idx >= 0) {
      remap.set(m.id, q.splice(idx, 1)[0].id);
      skippedIds.push(m.id);
    } else {
      keep.add(m.id);
    }
  }
  const mapId = (id: string) => remap.get(id) ?? id;
  const kept = added
    .filter((m) => keep.has(m.id))
    .map((m) => ({ ...m, id_bo: mapId(m.id_bo), id_me: mapId(m.id_me), id_chong: mapId(m.id_chong) }));
  return { added: kept, skippedCount: skippedIds.length, skippedIds };
}

export interface BanSaoResult {
  /** Danh sách còn lại sau khi gỡ bản sao (quan hệ đã nối sang bản giữ). */
  keepers: Member[];
  removeIds: string[];
  groupCount: number;
}

const diemDayDu = (m: Member) =>
  [m.nam_sinh, m.ngay_mat, m.ngay_gio_am, m.ghi_chu, m.biet_danh, m.noi_an_tang, m.so_dien_thoai, m.dia_chi, m.nghe_nghiep]
    .filter((v) => String(v ?? '').trim()).length +
  (m.xac_nhan === 'da_xac_nhan' ? 5 : 0);
const soThuTuMa = (id: string) => {
  const v = /_V(\d+)$/.exec(id);
  if (v) return 100000 + Number(v[1]);
  const d = /_(\d+)$/.exec(id);
  return d ? Number(d[1]) : 99999;
};

/** Tìm bản sao do nhập lặp để gỡ an toàn: chỉ gộp nhóm cùng chữ ký cấu trúc
 *  VÀ có quan hệ (bố/mẹ/chồng) hoặc là người đời 1 — người chưa nối trùng tên
 *  không tự gỡ. Bản giữ: đầy đủ thông tin hơn, mã gốc nhỏ hơn. Quan hệ của
 *  bản giữ được nối lại sang bản giữ của bố/mẹ/chồng, không đứt cây. */
export function timBanSaoNhapLap(members: Member[]): BanSaoResult {
  const byId = new Map(members.map((m) => [m.id, m]));
  const cache = new Map<string, string>();
  const groups = new Map<string, Member[]>();
  for (const m of members) {
    // Thứ tự phân biệt anh chị em ruột trùng tên/cùng bố mẹ (vd nhiều
    // "Lê HVVD" khác Thứ) với bản sao nhập lặp (cùng Thứ như bản gốc).
    const sig = `${chuKyNguoi(m, byId, cache)}|thu(${m.thu_tu})`;
    const g = groups.get(sig) ?? [];
    g.push(m);
    groups.set(sig, g);
  }
  const remap = new Map<string, string>();
  const removeIds: string[] = [];
  let groupCount = 0;
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const mau = g[0];
    // Chưa nối nhưng ghi chú định danh rõ (vd con rể ghi tên vợ) và chữ ký
    // đã gồm ghi chú + Thứ tự: bản sao nhập lặp vẫn gỡ được an toàn.
    const coQuanHe = Boolean(mau.id_bo || mau.id_me || mau.id_chong) || mau.doi <= 1 || Boolean(mau.ghi_chu.trim());
    if (!coQuanHe) continue;
    groupCount++;
    const sorted = [...g].sort(
      (a, b) => diemDayDu(b) - diemDayDu(a) || soThuTuMa(a.id) - soThuTuMa(b.id) || a.id.localeCompare(b.id),
    );
    const keeper = sorted[0];
    for (const dup of sorted.slice(1)) {
      remap.set(dup.id, keeper.id);
      removeIds.push(dup.id);
    }
  }
  const removeSet = new Set(removeIds);
  const mapId = (id: string) => remap.get(id) ?? id;
  const keepers = members
    .filter((m) => !removeSet.has(m.id))
    .map((m) => ({ ...m, id_bo: mapId(m.id_bo), id_me: mapId(m.id_me), id_chong: mapId(m.id_chong) }));
  return { keepers, removeIds, groupCount };
}
