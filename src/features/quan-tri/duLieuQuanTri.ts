// Đợt 2 (31/12/2026): dữ liệu Quản trị — bài viết & duyệt, chuyên mục,
// sự kiện tin nóng. Chưa có bảng Supabase riêng (không tự chạy SQL), nên
// lưu trên máy này (localStorage) chờ Admin chạy migration
// supabase/migrations/0006_quan_tri_bai_viet.sql để đồng bộ cả họ.
import type { Member, MemberMedia } from '../../types/genealogy';

export type TrangThaiBai = 'cho_duyet' | 'da_dang' | 'tu_choi';

export interface ChuyenMuc { ma: string; ten: string; moTa: string }
export interface BaiViet {
  ma: string; tieuDe: string; chuyenMuc: string; noiDung: string;
  tacGia: string; trangThai: TrangThaiBai; taoLuc: string;
}
export interface SuKien {
  ma: string; tieuDe: string; ngay: string; diaDiem: string;
  noiDung: string; tinNong: boolean; taoLuc: string;
}
export interface DuLieuQuanTri {
  chuyenMuc: ChuyenMuc[]; baiViet: BaiViet[]; suKien: SuKien[];
}

export const KHOA_LUU_QUAN_TRI = 'giaphatree_quan_tri_v1';

export const CHUYEN_MUC_MAC_DINH: ChuyenMuc[] = [
  { ma: 'tin-tuc', ten: 'Tin tức dòng họ', moTa: 'Tin mới của họ, của các phái/chi' },
  { ma: 'su-kien', ten: 'Sự kiện & giỗ chạp', moTa: 'Giỗ tổ, họp họ, khánh thành, mừng thọ' },
  { ma: 'tu-lieu', ten: 'Tư liệu & ký ức', moTa: 'Ảnh cũ, lời kể, văn bia, sắc phong' },
  { ma: 'khuyen-hoc', ten: 'Khuyến học', moTa: 'Học bổng, đỗ đạt, gương học tập' },
  { ma: 'thong-bao', ten: 'Thông báo ban quản trị', moTa: 'Thông báo chính thức của ban quản trị họ' },
];

export function duLieuMacDinh(): DuLieuQuanTri {
  return { chuyenMuc: [...CHUYEN_MUC_MAC_DINH], baiViet: [], suKien: [] };
}

function laChuoi(v: unknown): v is string { return typeof v === 'string'; }

export function docDuLieuQuanTri(json: string | null): DuLieuQuanTri {
  if (!json) return duLieuMacDinh();
  try {
    const o = JSON.parse(json) as Partial<DuLieuQuanTri>;
    const chuyenMuc = Array.isArray(o.chuyenMuc)
      ? o.chuyenMuc.filter((c): c is ChuyenMuc => !!c && laChuoi(c.ma) && laChuoi(c.ten))
          .map((c) => ({ ma: c.ma, ten: c.ten, moTa: laChuoi(c.moTa) ? c.moTa : '' }))
      : [];
    const baiViet = Array.isArray(o.baiViet)
      ? o.baiViet.filter((b): b is BaiViet => !!b && laChuoi(b.ma) && laChuoi(b.tieuDe))
          .map((b) => ({
            ma: b.ma, tieuDe: b.tieuDe, chuyenMuc: laChuoi(b.chuyenMuc) ? b.chuyenMuc : 'tin-tuc',
            noiDung: laChuoi(b.noiDung) ? b.noiDung : '', tacGia: laChuoi(b.tacGia) ? b.tacGia : '',
            trangThai: (['cho_duyet', 'da_dang', 'tu_choi'].includes(b.trangThai) ? b.trangThai : 'cho_duyet') as TrangThaiBai,
            taoLuc: laChuoi(b.taoLuc) ? b.taoLuc : '',
          }))
      : [];
    const suKien = Array.isArray(o.suKien)
      ? o.suKien.filter((s): s is SuKien => !!s && laChuoi(s.ma) && laChuoi(s.tieuDe))
          .map((s) => ({
            ma: s.ma, tieuDe: s.tieuDe, ngay: laChuoi(s.ngay) ? s.ngay : '',
            diaDiem: laChuoi(s.diaDiem) ? s.diaDiem : '', noiDung: laChuoi(s.noiDung) ? s.noiDung : '',
            tinNong: s.tinNong === true, taoLuc: laChuoi(s.taoLuc) ? s.taoLuc : '',
          }))
      : [];
    return { chuyenMuc: chuyenMuc.length ? chuyenMuc : [...CHUYEN_MUC_MAC_DINH], baiViet, suKien };
  } catch {
    return duLieuMacDinh();
  }
}

export function maMoi(tienTo: string, luc: number): string {
  return `${tienTo}-${luc.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function duyetBai(ds: BaiViet[], ma: string, trangThai: TrangThaiBai): BaiViet[] {
  return ds.map((b) => (b.ma === ma ? { ...b, trangThai } : b));
}

export function suKienSapToi(ds: SuKien[], homNay: string): SuKien[] {
  return [...ds]
    .filter((s) => !s.ngay || s.ngay >= homNay)
    .sort((a, b) => (Number(b.tinNong) - Number(a.tinNong)) || a.ngay.localeCompare(b.ngay));
}

function boDau(s: string): string {
  return s.toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
}

export function locThanhVien(members: Member[], tuKhoa: string, doi: number | 0): Member[] {
  const q = boDau(tuKhoa.trim());
  return members.filter((m) =>
    (doi === 0 || m.doi === doi)
    && (!q || boDau(`${m.ho_ten} ${m.biet_danh} ${m.id}`).includes(q)));
}

export interface NhomAlbum { ma: string; ten: string; anh: MemberMedia[] }

export function gomAlbum(media: MemberMedia[], members: Member[]): NhomAlbum[] {
  const tenTheoId = new Map(members.map((m) => [m.id, m.ho_ten]));
  const nhom: Record<string, NhomAlbum> = {
    avatar: { ma: 'avatar', ten: 'Ảnh đại diện', anh: [] },
    photo: { ma: 'photo', ten: 'Ảnh tư liệu', anh: [] },
    mo: { ma: 'mo', ten: 'Ảnh mộ / bia mộ', anh: [] },
  };
  for (const x of media) {
    if (x.kind === 'audio' || !x.url) continue;
    const g = nhom[x.kind] ?? nhom.photo;
    g.anh.push({ ...x, caption: x.caption || tenTheoId.get(x.member_id) || '' });
  }
  return Object.values(nhom);
}

export const NHAN_VAI_TRO: Record<string, string> = {
  admin: 'Admin — toàn quyền sửa, duyệt, sao lưu, đổi mật khẩu',
  member: 'Thành viên — xem, xác nhận, đề xuất sửa (Admin duyệt)',
  guest: 'Khách — chỉ xem phần công khai',
};
