// Đợt 1 (31/12/2026): Cổng di sản — thống kê mở rộng, can chi, văn khấn,
// menu có mục cổng/tiện ích, App nối CongDiSan. Số liệu từ dữ liệu thật.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import {
  VAN_KHAN, canChiNam, canChiNgay, canChiThangAm, mucHocVan, phaiCua, thongKeDongToc,
} from '../src/features/cong-di-san/duLieuCong';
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

const phu = nguoi({ id: 'phu', ho_ten: 'Lê Công Phú', doi: 5, trang_thai: 'da_mat' });
const nhon = nguoi({ id: 'nhon', ho_ten: 'Hiển Tổ Lê Công Nhơn', doi: 5, trang_thai: 'da_mat' });
const conPhu = nguoi({ id: 'a', ho_ten: 'Lê Công A', doi: 6, id_bo: 'phu', hoc_vi: 'Thạc sĩ', xac_nhan: 'da_xac_nhan' });
const voA = nguoi({ id: 'b', ho_ten: 'Nguyễn Thị B', doi: 6, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'a', hoc_vi: 'Cử nhân' });
const conNhon = nguoi({ id: 'c', ho_ten: 'Lê Thị C', doi: 7, vai_tro: 'con_gai', gioi_tinh: 'Nu', id_bo: 'nhon', trang_thai: 'da_mat' });
const to = nguoi({ id: 'to', ho_ten: 'Lê Công Mao', doi: 1, trang_thai: 'da_mat' });
const an = nguoi({ id: 'an', ho_ten: 'Người Ẩn', doi: 6, id_bo: 'phu', hien_thi_in: false });
const ds = [to, phu, nhon, conPhu, voA, conNhon, an];
const byId = new Map(ds.map((m) => [m.id, m]));

check('Phái theo cụ đời 5 (con + vợ)', phaiCua(conPhu, byId) === 'nhat' && phaiCua(voA, byId) === 'nhat');
check('Phái Bốn nhận cả tên có tiền tố', phaiCua(conNhon, byId) === 'bon');
check('Đời 1 thuộc nhóm chung', phaiCua(to, byId) === 'chung');
check('Học vấn: thạc sĩ / cử nhân / chưa ghi',
  mucHocVan(conPhu) === 'Thạc sĩ'
  && mucHocVan(voA) === 'Đại học / Cử nhân / Kỹ sư / Bác sĩ'
  && mucHocVan(conNhon) === 'Chưa ghi học vấn');

const tk = thongKeDongToc(ds);
check('Tổng chỉ người hiển thị', tk.tong === 6);
check('Còn sống + đã mất = tổng', tk.conSong + tk.daMat === tk.tong && tk.conSong === 2);
check('Nam + nữ = tổng', tk.nam + tk.nu === tk.tong && tk.nam === 4 && tk.nu === 2);
check('Con dâu / con gái / suất đinh', tk.conDau === 1 && tk.conGai === 1 && tk.xuatDinh === 4);
check('Số đời 1–7', tk.doiDau === 1 && tk.doiCuoi === 7);
check('Tổng theo phái = tổng', tk.theoPhai.reduce((s, p) => s + p.tong, 0) === tk.tong);
check('Phái Nhất 3 người (cụ + con + dâu)', tk.theoPhai.find((p) => p.ma === 'nhat')?.tong === 3);
check('Học vấn toàn họ cộng đủ', Object.values(tk.hocVanToanHo).reduce((s, n) => s + n, 0) === tk.tong);
check('Đã xác nhận đếm đúng', tk.daXacNhan === 1);

check('Can chi năm 2024 Giáp Thìn, Phú Đăng Hỏa', canChiNam(2024).canChi === 'Giáp Thìn' && canChiNam(2024).menh === 'Phú Đăng Hỏa');
check('Can chi năm 2026 Bính Ngọ', canChiNam(2026).canChi === 'Bính Ngọ');
check('Can chi ngày 1/1/2000 Mậu Ngọ', canChiNgay(1, 1, 2000) === 'Mậu Ngọ');
check('Tháng Giêng năm Giáp là Bính Dần', canChiThangAm(1, 2024) === 'Bính Dần');
check('Tháng Chạp năm Giáp là Đinh Sửu', canChiThangAm(12, 2024) === 'Đinh Sửu');

check('Văn khấn đủ 5 bài, có chỗ điền', VAN_KHAN.length === 5
  && VAN_KHAN.every((b) => b.noiDung.includes('[họ tên]') || b.noiDung.includes('[……]'))
  && VAN_KHAN.some((b) => b.ma === 'nha-tho-ho'));

const dv: DauVaoMenu = {
  vaiTro: 'member', tab: 'ORG_CHART', daXacNhan: 0, tongNguoi: 0,
  choDuyet: 0, canhBao: 0, locDangBat: false, soKetQuaLoc: 0,
};
const maMenu = taoMenu(dv).flatMap((n) => n.muc.map((m) => m.ma));
check('Menu có cổng di sản + tiện ích', maMenu.includes('cong-di-san') && maMenu.includes('tien-ich'));

const app = readFileSync('src/App.tsx', 'utf8');
check('App nối CongDiSan + xử lý 2 mục menu',
  app.includes('<CongDiSan') && app.includes("case 'cong-di-san':") && app.includes("case 'tien-ich':"));
const cong = readFileSync('src/features/cong-di-san/CongDiSan.tsx', 'utf8');
check('Cổng có tin nóng, giới thiệu, tộc ước, sự kiện, thống kê, tiện ích',
  ['Tin nóng', 'Giới thiệu dòng họ', 'Tộc ước', 'Tin tức & sự kiện',
   'Thống kê dòng tộc', 'Học vấn theo phái', 'Cơ cấu giới tính',
   'Đổi lịch âm dương', 'Tra can chi', 'Văn khấn cổ truyền'].every((x) => cong.includes(x)));

console.log(`test-cong-di-san-063: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
