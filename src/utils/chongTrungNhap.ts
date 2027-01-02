// Chống nhập trùng Excel/GEDCOM + gỡ bản sao do nhập lặp.
// Nhận diện "cùng một người" theo chữ ký cấu trúc: tên (không dấu/hoa thường),
// đời, vai trò, giới tính và chữ ký đệ quy của Cha/mẹ/chồng. Nhờ vậy nhập lại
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
  // Người chưa nối (không Cha/mẹ/chồng, đời > 1): thêm năm sinh/mất + ghi chú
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
  /** Người đã có trên cây được cập nhật thông tin bổ sung từ file (trạng thái, năm sinh/mất, giỗ, ghi chú, nối con rể...). */
  updated: Member[];
  updatedCount: number;
  skippedCount: number;
  skippedIds: string[];
}

const TRUONG_BO_SUNG = [
  'nam_sinh', 'ngay_mat', 'ngay_gio_am', 'thong_tin_chong', 'nghe_nghiep',
  'noi_cong_tac', 'hoc_vi', 'hoc_ham', 'giai_thuong', 'so_dien_thoai',
  'dia_chi', 'ghi_chu', 'biet_danh', 'noi_an_tang', 'link_ban_do', 'image',
] as const;

const boCoTrangThaiFile = (m: Member): Member => {
  if (!m.trang_thai_tu_file && m.thu_tu_goc_file === undefined) return m;
  // Giữ thu_tu_tu_file: màn So sánh/dịch thứ tự cần biết đây là order
  // tuyệt đối ghi rõ trong file, không phải chèn tay Thứ N.
  const { trang_thai_tu_file: _bo, thu_tu_goc_file: _bo2, ...rest } = m;
  return rest as Member;
};

/** Lọc người sắp nhập đã có trên cây: bỏ qua, quan hệ của người mới còn lại
 *  trỏ sang người đã có tương ứng. Đếm theo hàng đợi từng chữ ký nên hai
 *  người trùng tên thật (cùng chữ ký) vẫn nhập đủ số lượng còn thiếu. */
export function locNguoiTrungLap(added: Member[], existing: Member[]): LocTrungResult {
  if (!added.length || !existing.length) return { added: added.map(boCoTrangThaiFile), updated: [], updatedCount: 0, skippedCount: 0, skippedIds: [] };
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
    // Con rể trong file (đã tự nối vợ từ ghi chú) trùng với người trên cây
    // còn ghi tạm Con trai chưa nối: vẫn là một người, cập nhật thành con_re.
    if (them.vai_tro === 'con_re' && co.vai_tro === 'xuat_dinh') {
      if (co.id_bo || co.id_me) return false;
    } else if (them.vai_tro === 'vo_dau' || them.vai_tro === 'con_re') {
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
  const capTrung: { them: Member; co: Member }[] = [];
  const sorted = [...added].sort((a, b) => a.doi - b.doi || (a.vai_tro === 'vo_dau' || a.vai_tro === 'con_re' ? 1 : 0) - (b.vai_tro === 'vo_dau' || b.vai_tro === 'con_re' ? 1 : 0));
  const keep = new Set<string>();
  for (const m of sorted) {
    const khoaAlt = m.vai_tro === 'con_re'
      ? `${tenChuan(m.ho_ten)}|${m.doi}|xuat_dinh|${m.gioi_tinh}`
      : null;
    const queues = [ungVien.get(khoa(m)) ?? [], ...(khoaAlt ? [ungVien.get(khoaAlt) ?? []] : [])];
    let found: Member | undefined;
    // Cùng mã người là cùng một người, thắng mọi chữ ký tên/quan hệ:
    // anh em ruột trùng tên (vd nhiều Lê HVVD cùng Cha mẹ) mà thu_tu trên
    // cây đang sai thì khớp theo thu_tu sẽ gán order của người này cho
    // người kia, nhập lại file nguồn vẫn không sửa được tận gốc.
    const cungMaRaw = existingById.get(m.id);
    const cungMa = cungMaRaw && cungMaRaw.doi === m.doi &&
      (tenChuan(cungMaRaw.ho_ten) === tenChuan(m.ho_ten) || cungMaRaw.vai_tro === m.vai_tro)
      ? cungMaRaw : undefined;
    if (cungMa) {
      for (const q of ungVien.values()) {
        const idx = q.findIndex((co) => co.id === cungMa.id);
        if (idx >= 0) { found = q.splice(idx, 1)[0]; break; }
      }
    }
    for (const q of found ? [] : queues) {
      let idx = q.findIndex((co) => co.thu_tu === m.thu_tu && khop(m, co));
      if (idx < 0) idx = q.findIndex((co) => khop(m, co));
      if (idx >= 0) { found = q.splice(idx, 1)[0]; break; }
    }
    if (found) {
      remap.set(m.id, found.id);
      skippedIds.push(m.id);
      capTrung.push({ them: m, co: found });
    } else {
      keep.add(m.id);
    }
  }
  const mapId = (id: string) => remap.get(id) ?? id;
  const kept = added
    .filter((m) => keep.has(m.id))
    .map((m) => boCoTrangThaiFile({ ...m, id_bo: mapId(m.id_bo), id_me: mapId(m.id_me), id_chong: mapId(m.id_chong) }));
  // Người trùng: cập nhật thông tin bổ sung từ file qua màn So sánh, thay vì
  // bỏ qua hẳn (trước đây trạng thái đã mất trong file không bao giờ tới cây
  // cũ ở chế độ Thêm, nên còn sống bị đếm sai hàng trăm người).
  const updated: Member[] = [];
  for (const { them, co } of capTrung) {
    const moi: Member = { ...co };
    let doi = false;
    if (them.trang_thai_tu_file && them.trang_thai !== co.trang_thai) {
      moi.trang_thai = them.trang_thai;
      doi = true;
    }
    for (const truong of TRUONG_BO_SUNG) {
      const giaTriFile = String(them[truong] ?? '').trim();
      if (giaTriFile && !String(co[truong] ?? '').trim()) {
        (moi as unknown as Record<string, string>)[truong] = them[truong] as string;
        doi = true;
      }
    }
    // Order ghi rõ trong file là nguồn đúng: nhập Thêm phải cập nhật
    // thu_tu người trùng (qua So sánh), nếu không order sai sẵn trên
    // cây không bao giờ sửa được bằng nhập lại. File mẫu STT không có
    // cột Thứ tự: hạng gốc trong file theo từng mẹ nằm ở thu_tu_goc_file
    // (thu_tu của người mới đã cộng nối tiếp sau con có sẵn nên không
    // dùng để ghi đè người trùng).
    const orderFile = them.thu_tu_goc_file ?? (them.thu_tu_tu_file ? them.thu_tu : undefined);
    if (orderFile !== undefined && orderFile >= 1 && orderFile !== co.thu_tu) {
      moi.thu_tu = orderFile;
      moi.thu_tu_tu_file = true;
      doi = true;
    }
    // Nối quan hệ còn thiếu (vd con rể chưa nối vợ trên cây).
    if (them.vai_tro === 'con_re' && them.id_chong) {
      const voId = mapId(them.id_chong);
      if (co.vai_tro !== 'con_re' || co.id_chong !== voId || co.id_bo || co.id_me) {
        moi.vai_tro = 'con_re';
        moi.id_chong = voId;
        moi.id_bo = '';
        moi.id_me = '';
        moi.doi = them.doi;
        doi = true;
      }
    } else {
      // Cha/mẹ/chồng trong file đã khớp tên người thân trên cây
      // (quanHeKhop) nên cập nhật cả khi cây đang ghi sai/thiếu, miễn
      // mã sau khi map thật sự tồn tại trên cây hoặc trong người mới.
      const tonTai = (id: string) => Boolean(id) && (existingById.has(id) || keep.has(id));
      const boMoi = them.id_bo ? mapId(them.id_bo) : '';
      const meMoi = them.id_me ? mapId(them.id_me) : '';
      const chongMoi = them.id_chong ? mapId(them.id_chong) : '';
      if (boMoi && tonTai(boMoi) && boMoi !== co.id_bo) { moi.id_bo = boMoi; doi = true; }
      if (meMoi && tonTai(meMoi) && meMoi !== co.id_me) { moi.id_me = meMoi; doi = true; }
      if (chongMoi && tonTai(chongMoi) && chongMoi !== co.id_chong) { moi.id_chong = chongMoi; doi = true; }
    }
    if (doi) updated.push(boCoTrangThaiFile(moi));
  }
  return { added: kept, updated, updatedCount: updated.length, skippedCount: skippedIds.length, skippedIds };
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
 *  VÀ có quan hệ (Cha/mẹ/chồng) hoặc là người đời 1 — người chưa nối trùng tên
 *  không tự gỡ. Bản giữ: đầy đủ thông tin hơn, mã gốc nhỏ hơn. Quan hệ của
 *  bản giữ được nối lại sang bản giữ của Cha/mẹ/chồng, không đứt cây. */
export function timBanSaoNhapLap(members: Member[]): BanSaoResult {
  const byId = new Map(members.map((m) => [m.id, m]));
  const cache = new Map<string, string>();
  const groups = new Map<string, Member[]>();
  for (const m of members) {
    // Thứ tự phân biệt anh chị em ruột trùng tên/cùng Cha mẹ (vd nhiều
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
