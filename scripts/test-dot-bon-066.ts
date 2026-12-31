// Đợt 4 (31/12/2026): Việc họ — mộ phần, sổ quỹ + bảng vàng + đọc tiền
// thành chữ, mừng thọ, biến nhắc giỗ email, mục menu Việc họ.
// Bốn luồng in giữ nguyên: đợt này không sửa file luồng in.
import { readFileSync } from 'node:fs';
import type { Member, MemberMedia } from '../src/types/genealogy';
import {
  BIEN_NHAC_GIO, bangVang, danhSachMo, danhSachMungTho, demNgayGio,
  docTienChu, locMo, thongKeMo, thongKeTongHop, tongQuy, type KhoanQuy,
} from '../src/features/dot-bon/duLieuDotBon';
import { taoMenu, type DauVaoMenu } from '../src/features/menu-truot/duLieuMenu';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}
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
const ds = [
  nguoi({ id: 'a', ho_ten: 'Lê Công Phú', doi: 5, trang_thai: 'da_mat', ngay_gio_am: '1/1', noi_an_tang: 'Nghĩa trang họ, khu A', link_ban_do: 'https://maps.example/a' }),
  nguoi({ id: 'b', ho_ten: 'Nguyễn Thị B', doi: 6, trang_thai: 'da_mat', link_ban_do: 'http://khong-an-toan' }),
  nguoi({ id: 'c', ho_ten: 'Lê Công C', doi: 6, trang_thai: 'da_mat' }),
  nguoi({ id: 'd', ho_ten: 'Lê Công D', doi: 7, nam_sinh: '1946' }),
  nguoi({ id: 'e', ho_ten: 'Lê Thị E', doi: 7, nam_sinh: '2000' }),
];
const media: MemberMedia[] = [
  { id: 'm1', member_id: 'a', kind: 'mo', url: 'u1', caption: '', created_at: '' },
  { id: 'm2', member_id: 'd', kind: 'avatar', url: 'u2', caption: '', created_at: '' },
];
const mo = danhSachMo(ds, media);
check('Mộ phần chỉ người đã mất', mo.length === 3);
check('Link bản đồ không https bị bỏ', mo.find((x) => x.nguoi.id === 'b')?.linkBanDo === '');
const tk = thongKeMo(mo);
check('Thống kê mộ', tk.tong === 3 && tk.coNoi === 1 && tk.coBanDo === 1 && tk.coAnh === 1 && tk.chuaGhi === 2);
check('Lọc mộ không dấu', locMo(mo, 'nghia trang', false).length === 1);
check('Lọc mộ chỉ có vị trí/ảnh', locMo(mo, '', true).length === 1);

const quy: KhoanQuy[] = [
  { id: '1', ngay: '2026-01-01', loai: 'thu', muc: 'Đóng góp công đức', nguoi: 'Anh A', soTien: 5000000, ghiChu: '' },
  { id: '2', ngay: '2026-01-02', loai: 'thu', muc: 'Đóng góp công đức', nguoi: 'Anh A', soTien: 2000000, ghiChu: '' },
  { id: '3', ngay: '2026-01-03', loai: 'thu', muc: 'Khuyến học', nguoi: 'Chị B', soTien: 10000000, ghiChu: '' },
  { id: '4', ngay: '2026-01-04', loai: 'chi', muc: 'Giỗ tổ / giỗ chạp', nguoi: '', soTien: 3000000, ghiChu: '' },
];
const tq = tongQuy(quy);
check('Tổng quỹ', tq.thu === 17000000 && tq.chi === 3000000 && tq.ton === 14000000);
const vang = bangVang(quy);
check('Bảng vàng công đức', vang[0]?.nguoi === 'Chị B' && vang[1]?.tong === 7000000 && vang[1]?.soLan === 2);
check('Đọc tiền thành chữ', docTienChu(14000000) === 'Mười bốn triệu đồng');
check('Đọc tiền lẻ/lăm/mốt', docTienChu(1015000) === 'Một triệu không trăm mười lăm nghìn đồng'
  && docTienChu(21) === 'Hai mươi mốt đồng' && docTienChu(0) === 'không đồng');

const mt = danhSachMungTho(ds, 2026);
check('Mừng thọ 80', mt.length === 1 && mt[0].nguoi.id === 'd' && mt[0].tuoi === 80 && mt[0].moc === 80);
check('Đếm ngày giỗ đã ghi', demNgayGio(ds) === 1);
check('Biến nhắc giỗ đủ 3', BIEN_NHAC_GIO.map((b) => b.ten).join(',')
  === 'CRON_SECRET,RESEND_API_KEY,REMINDER_FROM_EMAIL');

const vao: DauVaoMenu = {
  vaiTro: 'guest', tab: 'ORG_CHART', daXacNhan: 0, tongNguoi: 5,
  choDuyet: 0, canhBao: 0, locDangBat: false, soKetQuaLoc: 0,
};
check('Menu có Việc họ cho cả khách',
  taoMenu(vao).some((n) => n.muc.some((m) => m.ma === 'dot-bon')));

const app = readFileSync('src/App.tsx', 'utf8');
check('App mở Việc họ bằng hash', app.includes('#viec-ho') && app.includes('#mo-phan')
  && app.includes('#quy-ho') && app.includes('#nhac-gio-email'));
const trang = readFileSync('src/features/dot-bon/DotBon.tsx', 'utf8');
check('Trang ghi rõ quỹ đồng bộ Supabase, không giữ tiền',
  trang.includes('đồng bộ Supabase cho cả họ') && trang.includes('không nhận/giữ tiền'));
check('Trang dặn không gửi khóa vào chat', trang.includes('Không gửi khóa/mật khẩu vào chat'));

const th = thongKeTongHop([
  ...ds,
  nguoi({ id: 'f', vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'd', nghe_nghiep: 'Giáo viên' }),
  nguoi({ id: 'g', vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'd', nghe_nghiep: 'Giáo viên' }),
]);
check('Thống kê tổng hợp hôn nhân/dâu', th.dauReDuyNhat === 2 && th.cuocHonNhan === 1);
check('Thống kê nghề + bảng đời', th.theoNghe[0]?.nhan === '(chưa ghi nghề)'
  && th.theoDoi.some((x) => x.doi === 6 && x.dau === 2));
console.log(`\nĐợt 4 Việc họ: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
