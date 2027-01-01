// In sổ gia phả (theo family-app): nội dung sửa được + giới hạn, phần sổ,
// nhóm đời > phái > gia đình, vợ trong mục chồng, dâu/rể, hồ sơ, phụ lục,
// mục lục ước tính trang, tiêu đề đời La Mã.
import type { Member } from '../src/types/genealogy';
import {
  CAC_PHAN_SO, GIOI_HAN_NOI_DUNG, NOI_DUNG_MAC_DINH, PHAN_MAC_DINH,
  cacTrangGioiThieu, catDoanVan, chuanHoaNoiDung, dinhDangCon,
  dungDuLieuSo, tieuDeDoi, uocTinhMucLuc,
} from '../src/features/in-moi/so-gia-pha/duLieuSo';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}

const nguoi = (p: Partial<Member>): Member => ({
  id: 'x', ho_ten: 'Lê Công X', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 2,
  id_bo: '', id_chong: '', thu_tu: 1, trang_thai: 'con_song', nam_sinh: '1950',
  ngay_mat: '', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '',
  hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
  chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
  hien_thi_in: true, xac_nhan: 'chua', xac_nhan_boi: '', xac_nhan_luc: null, version: 1,
  ...p,
});

// 1. Phần sổ đúng cấu trúc family-app, mặc định bật hết.
check('đủ 10 phần sổ', CAC_PHAN_SO.length === 10);
check('phần mặc định bật hết', CAC_PHAN_SO.every((p) => PHAN_MAC_DINH[p.id]));
check('có cây thư mục + phả hệ + dâu rể + phụ lục',
  ['cay-thu-muc', 'pha-he', 'dau-re', 'phu-luc'].every((id) => CAC_PHAN_SO.some((p) => p.id === id)));

// 2. Nội dung sổ: giới hạn như clan-book-content.js, chuẩn hoá cắt + bỏ NUL.
check('giới hạn lời nói đầu 6000, phả ký 12000',
  GIOI_HAN_NOI_DUNG.preface === 6000 && GIOI_HAN_NOI_DUNG.history === 12000);
check('bìa mặc định HỌ LÊ CÔNG', NOI_DUNG_MAC_DINH.familyName === 'HỌ LÊ CÔNG');
const chuan = chuanHoaNoiDung({ preface: 'a\0b', familyName: 'x'.repeat(150), chiefName: 5 as never });
check('chuẩn hoá bỏ NUL', chuan.preface === 'ab');
check('chuẩn hoá cắt theo giới hạn', chuan.familyName.length === 100);
check('chuẩn hoá giữ mặc định khi sai kiểu', chuan.chiefName === '');

// 3. Bài mở đầu: trống -> 1 trang lời nói đầu mặc định; có bài -> đúng thứ tự 4 bài.
check('trống nội dung vẫn có lời nói đầu', cacTrangGioiThieu(NOI_DUNG_MAC_DINH).length === 1
  && cacTrangGioiThieu(NOI_DUNG_MAC_DINH)[0].tieuDe === 'LỜI NÓI ĐẦU');
const trang = cacTrangGioiThieu({ ...NOI_DUNG_MAC_DINH, history: 'Lịch sử họ.', ngoaiPha: 'Ngoại phả.' });
check('phả ký trước ngoại phả', trang.map((t) => t.tieuDe).join('|') === 'PHẢ KÝ - LỊCH SỬ DÒNG HỌ|NGOẠI PHẢ');
check('cắt đoạn dài 1800', catDoanVan('từ '.repeat(1000)).length >= 2);

// 4. Trình bày port family-app.
check('đời La Mã', tieuDeDoi(1) === 'ĐỜI THỨ I' && tieuDeDoi(5) === 'ĐỜI THỨ V' && tieuDeDoi(13) === 'ĐỜI THỨ XIII');
check('dòng con trưởng/thứ', dinhDangCon([
  { hoTen: 'Lê Công A', thuTu: 1 }, { hoTen: 'Lê Công B', thuTu: 2 },
]) === 'trưởng Lê Công A; thứ 2 Lê Công B');

const members: Member[] = [
  nguoi({ id: 'goc', ho_ten: 'Lê Công Gốc', doi: 1, nam_sinh: '1800', ngay_mat: '1885', trang_thai: 'da_mat', ngay_gio_am: '15/8', ghi_chu: 'Người mở đất lập họ.', nghe_nghiep: 'Làm ruộng' }),
  nguoi({ id: 'vo-goc', ho_ten: 'Nguyễn Thị Vợ', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'goc', nam_sinh: '1805', ngay_mat: '1890', trang_thai: 'da_mat', ngay_gio_am: '2/1' }),
  nguoi({ id: 'con', ho_ten: 'Lê Công Con', doi: 2, id_bo: 'goc', id_me: 'vo-goc', nam_sinh: '1830', ngay_mat: '1925', trang_thai: 'da_mat' }),
  nguoi({ id: 'phu', ho_ten: 'Lê Công Phú', doi: 5, id_bo: 'con', nam_sinh: '1900', ngay_mat: '1970', trang_thai: 'da_mat', ngay_gio_am: '3/3' }),
  nguoi({ id: 'vo-phu', ho_ten: 'Trần Thị Dâu', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 5, id_chong: 'phu', nam_sinh: '1905' }),
  nguoi({ id: 'chau', ho_ten: 'Lê Công Cháu', doi: 6, id_bo: 'phu', id_me: 'vo-phu', nam_sinh: '1930', hoc_vi: 'Đại học' }),
  nguoi({ id: 'gai', ho_ten: 'Lê Thị Gái', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 6, id_bo: 'phu', thu_tu: 2, nam_sinh: '1933', thong_tin_chong: 'Phạm Văn Rể' }),
];
const dl = dungDuLieuSo(members);

// 5. Nhóm đời > phái > gia đình; vợ trong mục chồng, không thẻ riêng.
check('NGÀI ĐẦU HỌ là mục đời 1', dl.tenDauHo.includes('Lê Công Gốc'));
const doi6 = dl.nhom.find((d) => d.doi === 6)!;
check('đời 6 thuộc Phái Nhất', doi6.nhanh.length === 1 && doi6.nhanh[0].ten === 'Phái Nhất');
check('gia đình ghi con của ông/bà', doi6.nhanh[0].giaDinh[0].nhan.includes('ông Lê Công Phú')
  && doi6.nhanh[0].giaDinh[0].nhan.includes('bà Trần Thị Dâu'));
check('tổng mục không tính vợ riêng', dl.tongMuc === 5);
const mucPhu = dl.nhom.find((d) => d.doi === 5)!.nhanh[0].giaDinh[0].muc[0];
check('vợ nằm trong mục cụ Phú', mucPhu.muc.vo.length === 1 && mucPhu.muc.vo[0].hoTen.includes('Trần Thị Dâu'));
check('dòng con của cụ Phú', mucPhu.conNhan.includes('trưởng') && mucPhu.conNhan.includes('thứ 2'));
check('đời 1 chưa phân phái', dl.nhom.find((d) => d.doi === 1)!.nhanh[0].ten === 'Chưa phân phái');

// 6. Dâu và rể, hồ sơ, phụ lục, thống kê, sơ đồ phái.
check('dâu và rể đủ 3 cặp', dl.dauRe.length === 3
  && dl.dauRe.filter((c) => c.loai === 'dau').length === 2
  && dl.dauRe.some((c) => c.loai === 're' && c.trai === 'Phạm Văn Rể'));
check('hồ sơ chỉ người có nội dung', dl.hoSo.map((h) => h.id).join(',') === 'goc,chau');
check('hồ sơ gốc có vợ + nghề', dl.hoSo[0].voChong.includes('Nguyễn Thị Vợ') && dl.hoSo[0].ngheNghiep === 'Làm ruộng');
check('phụ lục người đã khuất 4 người kèm giỗ', dl.phuLuc.length === 4
  && dl.phuLuc.find((m) => m.id === 'phu')?.gio === '3/3');
check('thống kê tổng 7, phái 1', dl.thongKe[0][1] === 7 && dl.thongKe[2][1] === 1);
check('sơ đồ Phái Nhất 3 người (vợ cụ đời 5 ghi trong mục chồng)', dl.soDoPhai.find((p) => p.ten === 'Phái Nhất')?.tong === 3);

// 7. Mục lục ước tính: bìa + mục lục chiếm 2 trang đầu, phần sau nối tiếp.
const mucLuc = uocTinhMucLuc(dl, PHAN_MAC_DINH, NOI_DUNG_MAC_DINH);
check('mục lục bắt đầu từ trang 3', mucLuc[0].trangBatDau === 3);
check('mục lục đủ phần có nội dung', mucLuc.length === 8);
check('tắt phần thì mục lục bỏ phần đó',
  !uocTinhMucLuc(dl, { ...PHAN_MAC_DINH, 'ho-so': false }, NOI_DUNG_MAC_DINH).some((m) => m.id === 'ho-so'));


// 8. CSS lấy nguyên từ family-app: clan-book-export-* (ui-redesign.css) +
// COLORS/pageStyles/BookCoverPage (clan-book-pdf-export.jsx), không tự chế.
import { readFileSync } from 'node:fs';
const cssSo = readFileSync('src/features/in-moi/so-gia-pha/SoGiaPha.css', 'utf8').replace(/\r\n/g, '\n');
check('CSS giao diện theo clan-book-export family-app',
  cssSo.includes('background: rgba(15, 23, 42, 0.62)')
  && cssSo.includes('border: 1px solid #dbe2ea')
  && cssSo.includes('border: 1px solid #cbd5e1')
  && cssSo.includes('box-shadow: 0 24px 70px rgba(0, 0, 0, 0.3)'));
check('CSS dark-mode theo family-app',
  cssSo.includes('background: #171923') && cssSo.includes('background: #222632'));
check('CSS trang sách đúng pt family-app',
  cssSo.includes('padding: 60pt 56pt 68pt')
  && cssSo.includes('font-size: 22pt')
  && cssSo.includes('background: #3e2723')
  && cssSo.includes('border: 3pt solid #d7ccc8'));

// 9. Thứ tự từng trang giống comparePdfMembers family-app + lật trang xem trước.
import { soSanhThanhVienSo, tenVietHoaDauTu } from '../src/features/in-moi/so-gia-pha/duLieuSo';
const byIdTest = new Map(members.map((m) => [m.id, m]));
const sapXep = [...members].sort((a, b) => soSanhThanhVienSo(a, b, byIdTest)).map((m) => m.id);
check('thứ tự đời > phái > thứ tự > tên như family-app',
  sapXep.indexOf('goc') < sapXep.indexOf('con') && sapXep.indexOf('phu') < sapXep.indexOf('chau')
  && sapXep.indexOf('chau') < sapXep.indexOf('gai'));
check('CSS có hiệu ứng lật trang, in tắt hiệu ứng',
  cssSo.includes('@keyframes sgp-lat-toi') || readFileSync('src/features/in-moi/so-gia-pha/SoGiaPha.css', 'utf8').includes('@keyframes sgp-lat-toi'));

check('CSS notebook-page family-app (giấy cũ, lề đỏ, bìa da)',
  readFileSync('src/features/in-moi/so-gia-pha/SoGiaPha.css', 'utf8').includes('#f4ecd8')
  && readFileSync('src/features/in-moi/so-gia-pha/SoGiaPha.css', 'utf8').includes('rgba(229, 115, 115, 0.12)'));

// 10. Kích thước trang + đủ trang thật như family-app: mỗi suất một trang
// notebook (gần 800 trang), xem trước không rút gọn.
check('mỗi suất một trang phả hệ', dl.trangSuot.length === dl.tongMuc && dl.trangSuot.length === 5);
check('thứ tự trang suất đời tăng dần', dl.trangSuot.map((m) => m.muc.doi).join(',') === '1,2,5,6,6');
const mucLucTest = uocTinhMucLuc(dl, PHAN_MAC_DINH, NOI_DUNG_MAC_DINH);
check('mục lục phả hệ đủ số trang suất', mucLucTest.find((m) => m.id === 'pha-he')?.soTrang === dl.trangSuot.length);
const tsxSo = readFileSync('src/features/in-moi/so-gia-pha/SoGiaPha.tsx', 'utf8');
check('xem trước không rút gọn', !tsxSo.includes('GIOI_HAN_XEM_TRUOC') && !tsxSo.includes('xem trước rút gọn'));
check('trang suất đúng bố cục family-app', tsxSo.includes('sgp-doi-trang') && tsxSo.includes('Sinh hạ') && tsxSo.includes('Chính thất'));
check('kích thước trang màn hình 450x650 như PageFlip family-app',
  cssSo.includes('width: 450px') && cssSo.includes('height: 650px')
  && cssSo.includes('padding: 30px 30px 30px 50px'));
check('kích thước trang in A4 210x296mm đệm 40px như printGenealogyBook',
  cssSo.includes('width: 210mm') && cssSo.includes('min-height: 296mm')
  && cssSo.includes('background-size: 25px 25px') && cssSo.includes('border: 10px double #5d4037'));
check('cỡ chữ trang in đúng pt family-app',
  cssSo.includes('.sgp-doi-trang { font-size: 20pt') && cssSo.includes('.sgp-con-dong {\n    font-size: 15pt'));

const tsxKieu = readFileSync('src/features/in-moi/CacKieuInMoi.tsx', 'utf8');
check('sổ là mục 6 riêng, không gộp mục 5',
  tsxKieu.includes('6. In sổ gia phả — Phục lục Phụ ý') && tsxKieu.includes('Xem trước lật trang, in một mặt A4.') && !tsxKieu.includes('Luồng riêng port')
  && tsxKieu.indexOf('5. Kiểu in mới') < tsxKieu.indexOf('Xuất cuốn gia phả PDF')
  && tsxKieu.indexOf('Xuất cuốn gia phả PDF') < tsxKieu.indexOf('6. In sổ gia phả')
  && tsxKieu.indexOf('6. In sổ gia phả') < tsxKieu.indexOf('Tùy chọn và in sổ gia phả'));

// 11. Chống tràn/chồng chữ mọi trang (31/12/2026): cột xem trước co được,
// trang không cố định chiều cao cắt chữ, line-height đủ cho dấu tiếng Việt,
// dòng flex/tên dài xuống dòng trong mép trang, in không cắt dòng.
check('cột xem trước min-width 0, không đẩy trang ra ngoài màn hình',
  cssSo.includes('.sgp-than, .sgp-xem-truoc, .sgp-sach, .sgp-lat { min-width: 0; max-width: 100%; }')
  && cssSo.includes('.sgp-xem-truoc { overflow-x: hidden; }'));
check('trang rộng co theo cột, cao tự giãn không cắt chữ giữa dòng',
  cssSo.includes('width: min(450px, 100%); height: auto; min-height: 650px;')
  && cssSo.includes('overflow-x: clip; overflow-y: visible; overflow-wrap: anywhere;')
  && cssSo.includes('content-visibility: visible;'));
check('line-height đủ lớn cho chữ viết tay, không chồng dấu',
  cssSo.includes('.sgp-the-ten b, .sgp-thu-muc-than b { line-height: 1.4; }')
  && cssSo.includes('.sgp-thu-muc-than small, .sgp-mo-dau, .sgp-doan { line-height: 1.55; }'));
check('dòng flex và tên dài xuống dòng trong mép trang',
  cssSo.includes('.sgp-con-dong > * { min-width: 0; overflow-wrap: anywhere; }')
  && cssSo.includes('.sgp-ke-that { white-space: normal; overflow-wrap: anywhere; }')
  && cssSo.includes('.sgp-con-dong { flex-wrap: wrap; }'));
check('in: trang đúng A4, dòng không bị cắt qua trang',
  cssSo.includes('.sgp-trang { width: 210mm; max-width: 210mm; overflow: visible; padding-bottom: 64px; }')
  && cssSo.includes('.sgp-thu-muc-dong, .sgp-con-dong, .sgp-ho-so dl div { break-inside: avoid; }'));


// 12. Suất Phục lục Phụ ý như video family-app: chỉ nam huyết thống,
// con gái/vợ/con rể không có trang riêng; bìa + suất + bìa sau.
check('suất chỉ nam huyết thống', dl.trangSuat.map((m) => m.muc.id).join(',') === 'goc,con,phu,chau');
check('tổng trang kể bìa = suất + 2', dl.trangSuat.length + 2 === 6);
check('toàn bộ chữ trang sổ Dancing Script cả xem trước và in',
  cssSo.includes(".sgp-trang *:not(.sgp-nut-sua)")
  && cssSo.includes("font-family: 'Dancing Script', 'Sriracha', 'Segoe Script', cursive !important")
  && tsxSo.includes('Dancing+Script:wght@400;500;600;700'));
check('nút điều khiển sổ tương phản đậm rõ cả giao diện tối',
  cssSo.includes('.sgp-dieu-khien-so { color: #1f2937; }')
  && cssSo.includes('.sgp-dieu-khien-so .sgp-tim input::placeholder { color: #475569; opacity: 1; }')
  && cssSo.includes('.sgp-dieu-khien-so .sgp-nut:disabled { color: #475569; opacity: .65; }'));
check('PageFlip thật kéo góc cong trang có bóng như family-app',
  tsxSo.includes("import { PageFlip } from 'page-flip'")
  && tsxSo.includes('drawShadow: true') && tsxSo.includes('showPageCorners: true')
  && tsxSo.includes('showCover: true') && tsxSo.includes("flipNext('bottom')")
  && cssSo.includes('.sgp-pageflip .sgp-trang'));
check('tsx sổ có bìa Linh An + điều khiển tìm/số trang/Chỉnh sửa',
  tsxSo.includes('Thôn Linh An, xã Nam Cửa Việt - Quảng Trị')
  && tsxSo.includes('Tìm người') && tsxSo.includes('Chỉnh sửa')
  && tsxSo.includes('Vuốt hoặc kéo góc giấy để lật trang')
  && tsxSo.includes('Chưa có thông tin đời sau.'));
check('CSS hai trang + mặt sau trắng khi in một mặt',
  cssSo.includes('.sgp-hai-trang') && cssSo.includes('.sgp-mat-sau-trang'));
check('họ tên sổ chỉ hoa đầu từ', tenVietHoaDauTu('LÊ CÔNG NÊN') === 'Lê Công Nên' && tenVietHoaDauTu('BÙI THỊ VIỆT') === 'Bùi Thị Việt' && tenVietHoaDauTu('LÊ THỊ TÌNH(BA)') === 'Lê Thị Tình(Ba)' && tenVietHoaDauTu('LÊ HVVD') === 'Lê HVVD');
console.log(`Suất sổ: ${dl.trangSuat.length} (mẫu test)`);
console.log(`\nIn sổ gia phả (theo family-app): ${passed} đạt, ${failed} không đạt.`);
if (failed > 0) process.exit(1);
