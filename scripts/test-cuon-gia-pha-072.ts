// Cuốn gia phả PDF: 5 mẫu, bìa mặc định, chương, cờ thiếu thông tin, lịch giỗ.
import type { Member } from '../src/types/genealogy';
import {
  BIA_MAC_DINH, CAC_CHUONG, CAC_MAU_CUON, CHUONG_MAC_DINH, MAU_MAC_DINH,
  demPhaiTheoDoi, docNgayGioAm, dungDuLieuCuon, mauTheoId, nhanTruyenThong, thieuCuaDong,
} from '../src/features/in-moi/cuon-gia-pha/duLieuCuon';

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

// 1. Đủ 5 mẫu, mặc định mẫu 1 cổ điển, màu/font đúng chốt.
check('đủ 5 mẫu', CAC_MAU_CUON.length === 5);
check('mẫu mặc định là cổ điển', MAU_MAC_DINH === 'co-dien' && CAC_MAU_CUON[0].id === 'co-dien');
const m1 = mauTheoId('co-dien');
check('mẫu 1 A4 dọc lề trái 22mm', m1.huong === 'portrait' && m1.leTraiMm === 22);
check('mẫu 1 màu đỏ son/vàng đồng/nền kem', m1.mauChinh === '#8B1E1E' && m1.mauPhu === '#B89242' && m1.nen === '#FAF4E6');
check('mẫu 1 font Playfair + Noto Serif', m1.fontTieuDe.includes('Playfair Display') && m1.fontThan.includes('Noto Serif'));
check('mẫu 2 Be Vietnam Pro', mauTheoId('hien-dai').fontThan.includes('Be Vietnam Pro'));
check('mẫu 3 Lora + Be Vietnam Pro', mauTheoId('tap-chi').fontTieuDe.includes('Lora') && mauTheoId('tap-chi').fontThan.includes('Be Vietnam Pro'));
check('mẫu 4 đen trắng', mauTheoId('tra-cuu').mauChinh === '#111111' && mauTheoId('tra-cuu').nen === '#FFFFFF');
const m5 = mauTheoId('ky-niem');
check('mẫu 5 A4 ngang navy/vàng cát Merriweather+Inter',
  m5.huong === 'landscape' && m5.mauChinh === '#1B2A4A' && m5.mauPhu === '#C9A96E'
  && m5.fontTieuDe.includes('Merriweather') && m5.fontThan.includes('Inter'));

// 2. Bìa mặc định đúng nguyên văn anh chốt.
check('tiêu đề bìa mặc định', BIA_MAC_DINH.tieuDe === 'CUỐN GIA PHẢ DÒNG TỘC HỌ MÃ');
check('địa danh bìa mặc định', BIA_MAC_DINH.phuDe === 'Thôn Khuổi Phầy, Hải Yến, Cao Lộc, Lạng Sơn');

// 3. Chương: đủ 6 chương, mặc định bật hết.
check('đủ 6 chương', CAC_CHUONG.length === 6);
check('chương mặc định bật hết', CAC_CHUONG.every((c) => CHUONG_MAC_DINH[c.id]));

// 4. Cờ thiếu thông tin.
check('thiếu tên + năm sinh', thieuCuaDong(nguoi({ ho_ten: ' ', nam_sinh: '' })).join(',') === 'tên,năm sinh');
check('đã mất thiếu năm mất', thieuCuaDong(nguoi({ trang_thai: 'da_mat', ngay_mat: '' })).includes('năm mất'));
check('còn sống không đòi năm mất', thieuCuaDong(nguoi({})).length === 0);

// 5. Nhãn truyền thống mẫu 1.
check('Thủy tổ đời 1', nhanTruyenThong(nguoi({ doi: 1 })) === 'Thủy tổ');
check('Trưởng nam / Thứ nam', nhanTruyenThong(nguoi({ thu_tu: 1 })) === 'Trưởng nam' && nhanTruyenThong(nguoi({ thu_tu: 3 })) === 'Thứ nam');
check('Chính thất / Kế thất',
  nhanTruyenThong(nguoi({ vai_tro: 'vo_dau', gioi_tinh: 'Nu', thu_tu: 1 })) === 'Chính thất'
  && nhanTruyenThong(nguoi({ vai_tro: 'vo_dau', gioi_tinh: 'Nu', thu_tu: 2 })) === 'Kế thất');

// 6. Ngày giỗ âm + phụ lục xếp theo tháng/ngày, trường thọ, danh mục.
check('đọc ngày giỗ 12/3', docNgayGioAm('12/3')?.ngay === 12 && docNgayGioAm('12/3')?.thang === 3);
check('ngày giỗ sai bị loại', docNgayGioAm('32/13') === null && docNgayGioAm('') === null);

const members: Member[] = [
  nguoi({ id: 'goc', ho_ten: 'Lê Công Gốc', doi: 1, nam_sinh: '1800', ngay_mat: '1885', trang_thai: 'da_mat', ngay_gio_am: '15/8', noi_an_tang: 'Nghĩa trang họ' }),
  nguoi({ id: 'vo-goc', ho_ten: 'Nguyễn Thị Vợ', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'goc', nam_sinh: '', ngay_mat: '', trang_thai: 'da_mat', ngay_gio_am: '2/1' }),
  nguoi({ id: 'con', ho_ten: 'Lê Công Con', doi: 2, id_bo: 'goc', nam_sinh: '1830', ngay_mat: '1925', trang_thai: 'da_mat', ngay_gio_am: '2/1' }),
  nguoi({ id: 'phu', ho_ten: 'Lê Công Phú', doi: 5, id_bo: 'con', nam_sinh: '1900', trang_thai: 'da_mat', ngay_mat: '' }),
  nguoi({ id: 'chau', ho_ten: '', doi: 6, id_bo: 'phu', nam_sinh: '1930' }),
];
const dl = dungDuLieuCuon(members, 2026);
check('danh mục đủ người, đánh số liền', dl.danhMuc.length === 5 && dl.danhMuc.every((d, i) => d.stt === i + 1));
check('phụ lục giỗ xếp tháng 1 trước tháng 8', dl.lichGio.map((g) => g.gio).join(',') === '2/1,2/1,15/8');
check('danh sách thiếu gồm vợ gốc, cụ Phú, cháu chưa tên',
  ['vo-goc', 'phu', 'chau'].every((id) => dl.thieuThongTin.some((d) => d.id === id)));
check('trường thọ tính từ năm thật (95 và 85 tuổi)',
  dl.truongTho.some((n) => n.id === 'con' && n.tuoi === 95) && dl.truongTho.some((n) => n.id === 'goc' && n.tuoi === 85));
check('các mốc chỉ từ dữ liệu (năm sinh sớm nhất 1800)', dl.cacMoc.some((s) => s.includes('1800')));
check('phái Nhất đếm cụ Phú + cháu', demPhaiTheoDoi(members).find((p) => p.ten === 'Phái Nhất')?.tong === 2);
check('dòng danh mục cháu thuộc Phái Nhất', dl.danhMuc.find((d) => d.id === 'chau')?.phai === 'Phái Nhất');

console.log(`\nCuốn gia phả PDF: ${passed} đạt, ${failed} không đạt.`);
if (failed > 0) process.exit(1);
