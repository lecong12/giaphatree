// Đợt 2 (31/12/2026): thuốc Nam + Quản trị (bài viết/duyệt, chuyên mục,
// sự kiện tin nóng, album, lọc thành viên, menu quản trị theo vai trò).
import { readFileSync } from 'node:fs';
import type { Member, MemberMedia } from '../src/types/genealogy';
import { BAI_THUOC_NAM, timThuocNam } from '../src/features/cong-di-san/duLieuThuocNam';
import {
  CHUYEN_MUC_MAC_DINH, docDuLieuQuanTri, duyetBai, gomAlbum, locThanhVien, suKienSapToi,
  type BaiViet,
} from '../src/features/quan-tri/duLieuQuanTri';
import { taoMenu, type DauVaoMenu } from '../src/features/menu-truot/duLieuMenu';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}

// Thuốc Nam
check('Có ít nhất 10 bài thuốc Nam', BAI_THUOC_NAM.length >= 10);
check('Mỗi bài đủ cây thuốc/cách dùng/lưu ý',
  BAI_THUOC_NAM.every((b) => b.cayThuoc && b.cachDung && b.luuY));
check('Tìm "ho" không dấu ra bài ho', timThuocNam('ho').some((b) => b.ma === 'ho'));
check('Tìm "mat ngu" ra bài khó ngủ', timThuocNam('mat ngu').some((b) => b.ma === 'mat-ngu'));
check('Tìm trống trả tất cả', timThuocNam('').length === BAI_THUOC_NAM.length);
check('Tìm không có thì rỗng', timThuocNam('xyzabc').length === 0);

// Dữ liệu quản trị
check('Chuyên mục mặc định 5 mục', CHUYEN_MUC_MAC_DINH.length === 5);
check('Đọc null ra mặc định', docDuLieuQuanTri(null).chuyenMuc.length === 5);
check('Đọc JSON hỏng ra mặc định', docDuLieuQuanTri('{hỏng').baiViet.length === 0);
const doc = docDuLieuQuanTri(JSON.stringify({
  chuyenMuc: [{ ma: 'a', ten: 'A' }, { hong: true }],
  baiViet: [{ ma: 'b1', tieuDe: 'Bài 1', trangThai: 'la' }],
  suKien: [{ ma: 's1', tieuDe: 'Giỗ tổ', ngay: '2027-01-01', tinNong: true }],
}));
check('Đọc lọc mục hỏng, trạng thái lạ về chờ duyệt',
  doc.chuyenMuc.length === 1 && doc.baiViet[0].trangThai === 'cho_duyet' && doc.suKien[0].tinNong);

const bai: BaiViet[] = [
  { ma: '1', tieuDe: 'A', chuyenMuc: 'tin-tuc', noiDung: '', tacGia: '', trangThai: 'cho_duyet', taoLuc: '' },
  { ma: '2', tieuDe: 'B', chuyenMuc: 'tin-tuc', noiDung: '', tacGia: '', trangThai: 'cho_duyet', taoLuc: '' },
];
check('Duyệt đăng đúng bài, bài khác giữ nguyên',
  duyetBai(bai, '1', 'da_dang')[0].trangThai === 'da_dang'
  && duyetBai(bai, '1', 'da_dang')[1].trangThai === 'cho_duyet');

const sk = suKienSapToi([
  { ma: 'cu', tieuDe: 'Cũ', ngay: '2026-01-01', diaDiem: '', noiDung: '', tinNong: false, taoLuc: '' },
  { ma: 'sau', tieuDe: 'Sau', ngay: '2027-02-01', diaDiem: '', noiDung: '', tinNong: false, taoLuc: '' },
  { ma: 'nong', tieuDe: 'Nóng', ngay: '2027-03-01', diaDiem: '', noiDung: '', tinNong: true, taoLuc: '' },
], '2026-12-31');
check('Sự kiện: bỏ quá khứ, tin nóng ghim đầu', sk.length === 2 && sk[0].ma === 'nong');

// Lọc thành viên + album
function nguoi(o: Partial<Member>): Member {
  return {
    id: 'x', ho_ten: 'Lê Công X', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 6,
    id_bo: '', id_chong: '', thu_tu: 1, trang_thai: 'con_song', nam_sinh: '', ngay_mat: '',
    ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '', hoc_vi: '',
    hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
    chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
    hien_thi_in: true, xac_nhan: 'chua', xac_nhan_boi: '', xac_nhan_luc: null, version: 1,
    ...o,
  };
}
const ds = [nguoi({ id: 'a', ho_ten: 'Lê Công Phú', doi: 5 }), nguoi({ id: 'b', ho_ten: 'Nguyễn Thị B', doi: 6 })];
check('Lọc thành viên không dấu', locThanhVien(ds, 'le cong phu', 0).length === 1);
check('Lọc theo đời', locThanhVien(ds, '', 6).length === 1 && locThanhVien(ds, '', 6)[0].id === 'b');

const media: MemberMedia[] = [
  { id: 'm1', member_id: 'a', kind: 'avatar', url: 'u1', caption: '', created_at: '' },
  { id: 'm2', member_id: 'b', kind: 'photo', url: 'u2', caption: 'Ảnh cũ', created_at: '' },
  { id: 'm3', member_id: 'a', kind: 'audio', url: 'u3', caption: '', created_at: '' },
  { id: 'm4', member_id: 'a', kind: 'mo', url: '', caption: '', created_at: '' },
];
const album = gomAlbum(media, ds);
check('Album gom 3 nhóm, bỏ audio/ảnh trống, chú thích theo tên người',
  album.length === 3
  && album.find((g) => g.ma === 'avatar')?.anh[0].caption === 'Lê Công Phú'
  && album.reduce((s, g) => s + g.anh.length, 0) === 2);

// Menu theo vai trò
const coSo: DauVaoMenu = {
  vaiTro: 'admin', tab: 'ORG_CHART', daXacNhan: 0, tongNguoi: 0,
  choDuyet: 0, canhBao: 0, locDangBat: false, soKetQuaLoc: 0,
};
const maMenu = (v: DauVaoMenu) => taoMenu(v).flatMap((n) => n.muc.map((m) => m.ma));
check('Menu Admin có trang quản trị', maMenu(coSo).includes('quan-tri'));
check('Menu Thành viên có bài viết/album (quan-tri)', maMenu({ ...coSo, vaiTro: 'member' }).includes('quan-tri'));
check('Menu Khách không có quản trị', !maMenu({ ...coSo, vaiTro: 'guest' }).includes('quan-tri'));

// Nối App + migration
const app = readFileSync('src/App.tsx', 'utf8');
check('App nối QuanTri + hash #quan-tri', app.includes('<QuanTri') && app.includes("'#quan-tri'"));
const cong = readFileSync('src/features/cong-di-san/CongDiSan.tsx', 'utf8');
check('Tiện ích có bài thuốc Nam', cong.includes('Bài thuốc Nam') && cong.includes('timThuocNam'));
const sql = readFileSync('supabase/migrations/0006_quan_tri_bai_viet.sql', 'utf8');
check('Migration 0006 có 3 bảng', ['article_categories', 'articles', 'events'].every((t) => sql.includes(t)));

console.log(`test-quan-tri-064: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
