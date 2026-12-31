// GEDCOM xuất/nhập (tham khảo family-app): vòng tròn xuất -> nhập giữ mã,
// quan hệ, đời, vai trò; nhập GEDCOM chuẩn không thẻ riêng vẫn suy đúng.
import { readFileSync } from 'node:fs';
import { generateGedcom, parseGedcom } from '../src/utils/gedcom';
import type { Member } from '../src/types/genealogy';

let failed = 0, passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name} ${extra}`); }
}
const mk = (p: Partial<Member>): Member => ({
  id: '', ho_ten: '', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 1, id_bo: '', id_me: '',
  id_chong: '', thu_tu: 1, trang_thai: 'con_song', nam_sinh: '', ngay_mat: '', ngay_gio_am: '',
  thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '', hoc_vi: '', hoc_ham: '',
  giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '', chua_xac_minh: false,
  biet_danh: '', noi_an_tang: '', link_ban_do: '', hien_thi_in: true, xac_nhan: 'chua',
  xac_nhan_boi: '', xac_nhan_luc: null, version: 1, ...p,
} as Member);

const members = [
  mk({ id: 'D1_001', ho_ten: 'Lê Công Mao', doi: 1, trang_thai: 'da_mat', ngay_mat: '1852', ngay_gio_am: '1/1' }),
  mk({ id: 'D1_001_V1', ho_ten: 'Tịnh Bà', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: 'D1_001' }),
  mk({ id: 'D2_001', ho_ten: 'Lê Công Nên', doi: 2, id_bo: 'D1_001', id_me: 'D1_001_V1', nam_sinh: '1800' }),
  mk({ id: 'D2_001_V1', ho_ten: 'Bùi Thị Việt', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 2, id_chong: 'D2_001' }),
  mk({ id: 'D2_001_V2', ho_ten: 'Vợ Hai', vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 2, id_chong: 'D2_001', thu_tu: 2 }),
  mk({ id: 'D3_001', ho_ten: 'Lê Thị Gái', vai_tro: 'con_gai', gioi_tinh: 'Nu', doi: 3, id_bo: 'D2_001', id_me: 'D2_001_V2', ghi_chu: 'ghi @ chú' }),
];
const ged = generateGedcom(members);
check('HEAD 5.5.1 UTF-8', ged.startsWith('0 HEAD\r\n') && ged.includes('2 VERS 5.5.1') && ged.includes('1 CHAR UTF-8'));
check('TRLR cuối', ged.trimEnd().endsWith('0 TRLR'));
check('FAM chồng vợ con', /0 @F\d+@ FAM\r\n1 HUSB @I1@\r\n1 WIFE @I2@\r\n1 CHIL @I3@/.test(ged));
check('escape @', ged.includes('ghi @@ chú'));
check('dòng ≤255 byte', ged.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 255));

const back = parseGedcom(ged, []);
check('nhập lại đủ 6 người, 0 lỗi', back.added.length === 6 && back.errors.length === 0, JSON.stringify(back.errors));
const gai = back.added.find((m) => m.id === 'D3_001');
check('con gái giữ vai trò/mẹ vợ hai/đời', gai?.vai_tro === 'con_gai' && gai?.id_me === 'D2_001_V2' && gai?.doi === 3);
check('ghi chú bỏ escape', gai?.ghi_chu === 'ghi @ chú');
const vo2 = back.added.find((m) => m.id === 'D2_001_V2');
check('vợ hai giữ thứ tự/chồng', vo2?.thu_tu === 2 && vo2?.id_chong === 'D2_001');
const to = back.added.find((m) => m.id === 'D1_001');
check('NGÀI ĐẦU HỌ đã mất + giỗ âm', to?.trang_thai === 'da_mat' && to?.ngay_gio_am === '1/1');
const again = parseGedcom(ged, members);
check('nhập trùng mã: bỏ qua hết', again.added.length === 0 && again.warnings.length === 1);

const std = [
  '0 HEAD', '1 CHAR UTF-8',
  '0 @I1@ INDI', '1 NAME Nguyễn Văn Cha', '1 SEX M', '1 BIRT', '2 DATE 1 JAN 1970',
  '0 @I2@ INDI', '1 NAME Trần Thị Mẹ', '1 SEX F',
  '0 @I3@ INDI', '1 NAME Nguyễn Văn Con', '1 SEX M',
  '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@', '1 CHIL @I3@',
  '0 TRLR',
].join('\n');
const imp = parseGedcom(std, []);
const con = imp.added.find((m) => m.id === 'GEDCOM_I3');
check('GEDCOM chuẩn: con nối bố mẹ, đời 2', con?.id_bo === 'GEDCOM_I1' && con?.id_me === 'GEDCOM_I2' && con?.doi === 2);
const me = imp.added.find((m) => m.id === 'GEDCOM_I2');
check('GEDCOM chuẩn: vợ theo FAM, đời 1', me?.vai_tro === 'vo_dau' && me?.id_chong === 'GEDCOM_I1' && me?.doi === 1);
check('GEDCOM chuẩn: năm sinh', imp.added.find((m) => m.id === 'GEDCOM_I1')?.nam_sinh === '01/01/1970');
check('file rỗng báo lỗi', parseGedcom('0 HEAD\n0 TRLR', []).errors.length === 1);
// Chống hồi quy 31/12/2026: GEDCOM thiếu DEAT, đời 1–3 suy luận đã mất
// (không sinh lỗi chặn R5a), đời 4 vẫn còn sống.
check('đời 1 thiếu DEAT -> đã mất', imp.added.find((m) => m.id === 'GEDCOM_I1')?.trang_thai === 'da_mat');
check('đời 2 thiếu DEAT -> đã mất', con?.trang_thai === 'da_mat');
const std4 = [
  '0 HEAD', '1 CHAR UTF-8',
  '0 @I1@ INDI', '1 NAME Cụ Một', '1 SEX M', '1 _GENERATION 4',
  '0 TRLR',
].join('\n');
check('đời 4 thiếu DEAT -> còn sống', parseGedcom(std4, []).added[0]?.trang_thai === 'con_song');
// Hộp so sánh: khối lỗi trong vùng cuộn, footer chỉ Hủy/Lưu;
// cổng lỗi có sửa tại chỗ + sửa tất cả + lý do chung.
const modalSrc = readFileSync('src/components/admin/CompareChangesModal.tsx', 'utf8');
const gatePos = modalSrc.indexOf('<DataRuleGate');
const scrollPos = modalSrc.indexOf('overflow-y-auto');
const footerPos = modalSrc.indexOf('Hủy — không ghi gì');
check('khối lỗi nằm trong vùng cuộn, trước footer', scrollPos > -1 && gatePos > scrollPos && gatePos < footerPos);
check('hộp so sánh nối nút sửa R5a', modalSrc.includes('onFixDeceased') && modalSrc.includes('onFixAllDeceased'));
const gateSrc = readFileSync('src/components/admin/DataRuleGate.tsx', 'utf8');
check('cổng lỗi có sửa tất cả + lý do chung', gateSrc.includes('Đổi tất cả') && gateSrc.includes('Áp cho tất cả'));

console.log(`test-gedcom-072: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
