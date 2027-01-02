// Đợt 5 (31/12/2026): dữ liệu thuần cho trang Quản lý nâng cao — khôi phục
// từng giá trị trong lịch sử thay đổi, bật/tắt tiện ích công khai–thành
// viên, danh mục chi phái, nhập học vấn thủ công. Không React để test được.
// Bốn luồng in giữ nguyên; không chạy SQL. Khôi phục/học vấn ghi qua đường
// Admin sẵn có (nhật ký member_changes do trigger ghi). Bật/tắt tiện ích và
// tên gọi chi lưu trên máy này, chưa đồng bộ cả họ.
import type { Member, MemberChange } from '../../types/genealogy';
import { CSV_COLUMNS } from '../../types/genealogy';
import { CAC_PHAI, phaiCua, type MaPhai, type MucHocVan } from '../cong-di-san/duLieuCong';
import { boDauHoSo } from '../ho-so/duLieuHoSo';

export { boDauHoSo as boDau };

// ---------- Khôi phục từng giá trị lịch sử ----------
export const NHAN_TRUONG: Record<string, string> = {
  ho_ten: 'Họ tên', vai_tro: 'Vai trò', gioi_tinh: 'Giới tính', doi: 'Đời',
  id_bo: 'Mã Cha', id_chong: 'Mã chồng', thu_tu: 'Thứ tự', trang_thai: 'Trạng thái',
  nam_sinh: 'Năm sinh', ngay_mat: 'Ngày mất', ngay_gio_am: 'Ngày giỗ âm',
  thong_tin_chong: 'Thông tin chồng', nghe_nghiep: 'Nghề nghiệp',
  noi_cong_tac: 'Nơi công tác', hoc_vi: 'Học vị', hoc_ham: 'Học hàm',
  giai_thuong: 'Giải thưởng', so_dien_thoai: 'Số điện thoại', dia_chi: 'Địa chỉ',
  ghi_chu: 'Ghi chú', chua_xac_minh: 'Chưa xác minh', id_me: 'Mã mẹ',
  biet_danh: 'Biệt danh', noi_an_tang: 'Nơi an táng', link_ban_do: 'Link bản đồ mộ',
  hien_thi_in: 'Hiển thị khi in',
};

const TRUONG_SO = new Set(['doi', 'thu_tu']);
const TRUONG_DUNG_SAI = new Set(['chua_xac_minh', 'hien_thi_in']);
const GIA_TRI_CHO_PHEP: Record<string, string[]> = {
  vai_tro: ['xuat_dinh', 'vo_dau', 'con_gai'],
  gioi_tinh: ['Nam', 'Nu'],
  trang_thai: ['con_song', 'da_mat'],
};

export interface KeHoachKhoiPhuc {
  ok: boolean;
  /** Giá trị cũ đã ép đúng kiểu để ghi lại vào Member. */
  giaTri?: string | number | boolean;
  lyDo: string;
}

/**
 * Kiểm tra một dòng lịch sử có khôi phục được không: trường phải nằm trong
 * danh sách cột thật (trừ id), giá trị cũ hợp lệ theo kiểu, và giá trị hiện
 * tại phải khác giá trị cũ (đã bằng thì không cần khôi phục).
 */
export function keHoachKhoiPhuc(change: MemberChange, member: Member | undefined): KeHoachKhoiPhuc {
  if (!member) return { ok: false, lyDo: 'Người này không còn trong dữ liệu.' };
  const truong = change.field;
  if (truong === 'id' || !(CSV_COLUMNS as readonly string[]).includes(truong)) {
    return { ok: false, lyDo: `Trường “${truong}” không khôi phục tự động được.` };
  }
  const cu = change.old_value ?? '';
  const hienTai = String((member as unknown as Record<string, unknown>)[truong] ?? '');
  if (hienTai === cu) return { ok: false, lyDo: 'Giá trị hiện tại đã bằng giá trị cũ.' };
  if (TRUONG_SO.has(truong)) {
    const so = Number(cu);
    if (!Number.isInteger(so) || so < 1) return { ok: false, lyDo: 'Giá trị cũ không phải số nguyên hợp lệ.' };
    return { ok: true, giaTri: so, lyDo: '' };
  }
  if (TRUONG_DUNG_SAI.has(truong)) {
    if (cu !== 'true' && cu !== 'false') return { ok: false, lyDo: 'Giá trị cũ không phải đúng/sai.' };
    return { ok: true, giaTri: cu === 'true', lyDo: '' };
  }
  const choPhep = GIA_TRI_CHO_PHEP[truong];
  if (choPhep && !choPhep.includes(cu)) {
    return { ok: false, lyDo: `Giá trị cũ “${cu}” không thuộc danh sách cho phép.` };
  }
  if (truong === 'ho_ten' && !cu.trim()) return { ok: false, lyDo: 'Họ tên cũ bị trống.' };
  return { ok: true, giaTri: cu, lyDo: '' };
}

export function locLichSuKhoiPhuc(
  rows: MemberChange[], members: Member[], tuKhoa: string, chiKhoiPhucDuoc: boolean,
): (MemberChange & { tenNguoi: string; keHoach: KeHoachKhoiPhuc })[] {
  const theoId = new Map(members.map((m) => [m.id, m]));
  const q = boDauHoSo(tuKhoa.trim());
  return rows
    .map((r) => ({
      ...r,
      tenNguoi: theoId.get(r.member_id)?.ho_ten ?? r.member_id,
      keHoach: keHoachKhoiPhuc(r, theoId.get(r.member_id)),
    }))
    .filter((r) => (!chiKhoiPhucDuoc || r.keHoach.ok)
      && (!q || boDauHoSo(
        `${r.tenNguoi} ${NHAN_TRUONG[r.field] ?? r.field} ${r.old_value ?? ''} ${r.new_value ?? ''} ${r.changed_by}`,
      ).includes(q)));
}

// ---------- Bật/tắt tiện ích công khai – thành viên ----------
export type TrangThaiTienIch = 'cong-khai' | 'thanh-vien' | 'tat';
export const NHAN_TRANG_THAI_TIEN_ICH: Record<TrangThaiTienIch, string> = {
  'cong-khai': 'Công khai (khách xem được)',
  'thanh-vien': 'Chỉ thành viên/Admin',
  tat: 'Tắt hẳn',
};

export const DANH_SACH_TIEN_ICH = [
  { ma: 'tien-ich', ten: 'Tiện ích (lịch âm, can chi, văn khấn, thuốc Nam)' },
  { ma: 'dot-bon', ten: 'Việc họ (xưng hô, mộ phần, quỹ họ, nhắc giỗ)' },
  { ma: 'cong-di-san', ten: 'Trang chủ cổng di sản & thống kê' },
  { ma: 'ho-so', ten: 'Hồ sơ & xác nhận, kho ảnh, ký ức' },
] as const;
export type MaTienIch = (typeof DANH_SACH_TIEN_ICH)[number]['ma'];
export type CaiDatTienIch = Partial<Record<MaTienIch, TrangThaiTienIch>>;

export const KHOA_TIEN_ICH = 'giaphatree-tien-ich-v1';

export function docCaiDatTienIch(raw: string | null): CaiDatTienIch {
  try {
    const o = raw ? JSON.parse(raw) as Record<string, unknown> : {};
    const kq: CaiDatTienIch = {};
    for (const t of DANH_SACH_TIEN_ICH) {
      const v = o[t.ma];
      if (v === 'cong-khai' || v === 'thanh-vien' || v === 'tat') kq[t.ma] = v;
    }
    return kq;
  } catch { return {}; }
}

/** Mặc định mọi tiện ích công khai như hiện nay; Admin đổi thì áp dụng ngay trên máy này. */
export function trangThaiTienIch(caiDat: CaiDatTienIch, ma: MaTienIch): TrangThaiTienIch {
  return caiDat[ma] ?? 'cong-khai';
}

export function duocMoTienIch(
  caiDat: CaiDatTienIch, ma: MaTienIch, vaiTro: 'guest' | 'member' | 'admin',
): boolean {
  const tt = trangThaiTienIch(caiDat, ma);
  if (tt === 'tat') return vaiTro === 'admin';
  if (tt === 'thanh-vien') return vaiTro !== 'guest';
  return true;
}

/** Đọc cài đặt từ localStorage của máy này (App dùng khi mở mục menu). */
export function docCaiDatTienIchTuMay(): CaiDatTienIch {
  try { return docCaiDatTienIch(localStorage.getItem(KHOA_TIEN_ICH)); }
  catch { return {}; }
}

// ---------- Danh mục chi phái ----------
export interface ChiTrongPhai {
  /** Khóa ổn định: id cụ đời 6 đứng đầu chi. */
  ma: string;
  tenMacDinh: string;
  cuDoi6: string;
  soNguoi: number;
  conSong: number;
}
export interface PhaiVaChi {
  ma: MaPhai;
  ten: string;
  cu: string;
  tong: number;
  cacChi: ChiTrongPhai[];
}

/**
 * Danh mục chi phái tính từ dữ liệu thật: mỗi phái (cụ đời 5) chia chi theo
 * các cụ đời 6 xuất đinh thuộc phái đó; số người của chi là hậu duệ của cụ
 * đời 6 (kể cả vợ/dâu nối qua chồng). Người đời 1–5 và chưa nối không vào chi.
 */
export function danhMucChiPhai(members: Member[]): PhaiVaChi[] {
  const byId = new Map(members.map((m) => [m.id, m]));
  const chiCua = (m: Member): string => {
    let cur: Member | undefined = m;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      if (cur.doi === 6 && cur.vai_tro === 'xuat_dinh') return cur.id;
      if (cur.doi < 6) return '';
      const parentId: string = cur.id_bo || cur.id_chong;
      cur = parentId ? byId.get(parentId) : undefined;
    }
    return '';
  };
  return CAC_PHAI.map((p) => {
    const chiMap = new Map<string, ChiTrongPhai>();
    let tong = 0;
    for (const m of members) {
      if (phaiCua(m, byId) !== p.ma) continue;
      tong += 1;
      const maChi = chiCua(m);
      if (!maChi) continue;
      const cu = byId.get(maChi)!;
      const o = chiMap.get(maChi) ?? {
        ma: maChi,
        tenMacDinh: `Chi cụ ${cu.ho_ten}`,
        cuDoi6: cu.ho_ten,
        soNguoi: 0,
        conSong: 0,
      };
      o.soNguoi += 1;
      if (m.trang_thai === 'con_song') o.conSong += 1;
      chiMap.set(maChi, o);
    }
    return {
      ma: p.ma, ten: p.ten, cu: p.cu, tong,
      cacChi: [...chiMap.values()].sort((a, b) => b.soNguoi - a.soNguoi),
    };
  });
}

export const KHOA_TEN_CHI = 'giaphatree-ten-chi-v1';
export function docTenChi(raw: string | null): Record<string, string> {
  try {
    const o = raw ? JSON.parse(raw) as Record<string, unknown> : {};
    const kq: Record<string, string> = {};
    for (const [k, v] of Object.entries(o)) if (typeof v === 'string' && v.trim()) kq[k] = v.trim();
    return kq;
  } catch { return {}; }
}

// ---------- Nhập học vấn thủ công ----------
/** Giá trị ghi vào cột hoc_vi thật để thống kê học vấn (đợt 1) xếp đúng mức. */
export const HOC_VI_THEO_MUC: Record<MucHocVan, string> = {
  'Tiến sĩ': 'Tiến sĩ',
  'Thạc sĩ': 'Thạc sĩ',
  'Đại học / Cử nhân / Kỹ sư / Bác sĩ': 'Đại học',
  'Cao đẳng / Trung cấp': 'Cao đẳng',
  'Phổ thông': 'Phổ thông',
  'Chưa ghi học vấn': '',
};

export function locNguoiHocVan(members: Member[], tuKhoa: string, chiChuaGhi: boolean,
  mucCua: (m: Member) => MucHocVan): Member[] {
  const q = boDauHoSo(tuKhoa.trim());
  return members
    .filter((m) => (!chiChuaGhi || mucCua(m) === 'Chưa ghi học vấn')
      && (!q || boDauHoSo(`${m.ho_ten} ${m.biet_danh} ${m.hoc_vi} ${m.nghe_nghiep}`).includes(q)))
    .sort((a, b) => a.doi - b.doi || a.thu_tu - b.thu_tu
      || a.ho_ten.localeCompare(b.ho_ten, 'vi'));
}
