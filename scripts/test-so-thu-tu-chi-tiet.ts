// Chi tiết người: thứ tự anh chị em căn cứ order gốc (thu_tu theo từng
// mẹ), hiển thị "1. Tên, 2. Tên"; không đánh số lại gộp cả Cha/theo tuổi.
// Ca Lê Công Kỷ: Cha Biên, mẹ Xân (vợ 1) con order 1..8, mẹ Trai (vợ 2)
// con order 1..4 (Kỷ order 4) — trước đây hiện Kỷ con thứ 12, anh chị
// em bị đánh lại 1..11 sai order.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { applySiblingOrderShift, getFamilyRelations, normalizeSiblingThuTu, reassignThuTuByAge, siblingComparator, titleCaseName } from '../src/utils/genealogyRules';
import { parseCSVToMembers } from '../src/utils/csv';
import { parseGiaPhaRows } from '../src/utils/excelImport';
import { parseGedcom } from '../src/utils/gedcom';
import { buildMemberDiff, applySelectedDiff } from '../src/utils/diffCompare';
import { locNguoiTrungLap } from '../src/utils/chongTrungNhap';

let failed = 0;
function check(name: string, cond: boolean) {
  console.log(cond ? 'OK' : 'FAIL', name);
  if (!cond) failed++;
}
const M = (id: string, thu_tu: number, extra: Partial<Member> = {}): Member =>
  ({ id, ho_ten: id, vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 9, thu_tu, ...extra }) as Member;

const members = [
  M('BIEN', 7, { doi: 8 }),
  M('XAN', 1, { doi: 8, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'BIEN' }),
  M('TRAI', 2, { doi: 8, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'BIEN' }),
  // Con mẹ Xân order 1..8 (xáo trộn khi nhập)
  M('THIEU', 5, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('NGOAN', 1, { id_bo: 'BIEN', id_me: 'XAN' }),
  M('DANG2', 8, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('BANG', 4, { id_bo: 'BIEN', id_me: 'XAN' }),
  M('MEN', 6, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('DIEN', 3, { id_bo: 'BIEN', id_me: 'XAN' }),
  M('CHUNG', 7, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('DANG', 2, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  // Con mẹ Trai order 1..4
  M('KY', 4, { id_bo: 'BIEN', id_me: 'TRAI' }),
  M('THUY', 3, { id_bo: 'BIEN', id_me: 'TRAI', gioi_tinh: 'Nu' }),
  M('THANH', 1, { id_bo: 'BIEN', id_me: 'TRAI', gioi_tinh: 'Nu' }),
  M('NHAN', 2, { id_bo: 'BIEN', id_me: 'TRAI', gioi_tinh: 'Nu' }),
];
const fam = getFamilyRelations(members, 'KY');
check('anh chi em theo order tung me',
  fam.siblings.map((s) => `${s.thu_tu}.${s.id}`).join(',') ===
  '1.NGOAN,2.DANG,3.DIEN,4.BANG,5.THIEU,6.MEN,7.CHUNG,8.DANG2,9.THANH,10.NHAN,11.THUY');
const famBo = getFamilyRelations(members, 'BIEN');
check('cac con order chung tu bo, Ky 12',
  famBo.children.map((c) => `${c.thu_tu}.${c.id}`).join(',').endsWith('9.THANH,10.NHAN,11.THUY,12.KY'));

// Nhập toàn bộ: order từng mẹ đổi thành order chung từ Cha 1..12.
const imported = applySiblingOrderShift([], normalizeSiblingThuTu(members)).members;
check('nhap toan bo order chung tu bo',
  imported.find((m) => m.id === 'KY')?.thu_tu === 12 &&
  imported.find((m) => m.id === 'THANH')?.thu_tu === 9 &&
  imported.find((m) => m.id === 'NGOAN')?.thu_tu === 1 &&
  imported.find((m) => m.id === 'DANG2')?.thu_tu === 8);

// DB lưu lệch số tuyệt đối: con vợ cả 5..12, con vợ hai 1..4 — hiển
// thị vẫn order chung từ Cha 1..12 (Nhàn 10).
const merged = members.map((m) => m.id_me === 'XAN' ? { ...m, thu_tu: m.thu_tu + 4 } : m);
const famNhan = getFamilyRelations(merged, 'NHAN');
check('db danh gop van hien order tung me',
  famNhan.siblings.map((s) => s.thu_tu).join(',') === '1,2,3,4,5,6,7,8,9,11,12' &&
  famNhan.memberOrder === 10);

const src = readFileSync('src/components/common/MemberDetailDrawer.tsx', 'utf8');
check('khong danh so lai trong chi tiet', !src.includes('normalizeSiblingThuTu'));
check('hien thi dang 1. Ten', (src.match(/`\$\{[a-z]+\.thu_tu\}\. `/g) ?? []).length === 4);
check('khong con nhan (N)', !src.includes('` (${'));
check('ho ten hoa dau moi tu', titleCaseName('LÊ THỊ THIỂU') === 'Lê Thị Thiểu' && titleCaseName('LÊ CÔNG KỶ') === 'Lê Công Kỷ');
check('danh sach dung titleCaseName', (src.match(/titleCaseName\([a-z]+\.ho_ten\)/g) ?? []).length >= 4);

// ---- Toàn diện mọi nhà/mọi đường (chốt 02/01/2027) ----
// Một mẹ: con gái + con trai xen kẽ, năm sinh ngược order vẫn theo order.
const motMe = [
  M('BO1', 1, { doi: 5 }),
  M('ME1', 1, { doi: 5, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'BO1' }),
  M('C3', 3, { doi: 6, id_bo: 'BO1', id_me: 'ME1', nam_sinh: '1960' }),
  M('G1', 1, { doi: 6, id_bo: 'BO1', id_me: 'ME1', gioi_tinh: 'Nu', vai_tro: 'con_gai', nam_sinh: '1970' }),
  M('C2', 2, { doi: 6, id_bo: 'BO1', id_me: 'ME1', nam_sinh: '1965' }),
];
check('mot me: con theo order khong theo tuoi',
  getFamilyRelations(motMe, 'BO1').children.map((c) => `${c.thu_tu}.${c.id}`).join(',') === '1.G1,2.C2,3.C3');
check('mot me: con gai giu order trong anh chi em',
  getFamilyRelations(motMe, 'BO1').daughters.map((c) => `${c.thu_tu}.${c.id}`).join(',') === '1.G1');
check('cay: siblingComparator theo order tung me',
  motMe.filter((m) => m.id_bo === 'BO1').sort(siblingComparator(motMe)).map((m) => m.id).join(',') === 'G1,C2,C3');
check('sua nam sinh khong ghi de order', reassignThuTuByAge(motMe) === motMe);
// Cây/in: nhãn Thứ order chung từ Cha, liên tục cả nhà.
const nhanCay = normalizeSiblingThuTu(merged);
check('cay/in: nhan Thu theo tung me',
  ['NGOAN','DANG','DIEN','BANG','THIEU','MEN','CHUNG','DANG2','THANH','NHAN','THUY','KY']
    .map((id) => nhanCay.find((m) => m.id === id)?.thu_tu).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12');
check('cay: thu tu trai-phai gom me vo ca truoc',
  merged.filter((m) => m.id_bo === 'BIEN').sort(siblingComparator(merged)).map((m) => m.id).join(',') ===
  'NGOAN,DANG,DIEN,BANG,THIEU,MEN,CHUNG,DANG2,THANH,NHAN,THUY,KY');
// merged chỉ lệch số tuyệt đối (+4) nên dãy tương đối vẫn đúng; DB sai
// cả dãy tương đối (ca dbSai dưới) thì phải nhập lại file nguồn mới
// khôi phục được — code không tự bịa order từ id/tên.
// Xem từ mẹ vợ hai: con của mẹ đó vẫn mang số chung từ Cha 9..12.
check('con cua me vo hai so chung tu bo',
  getFamilyRelations(members, 'TRAI').children.map((c) => `${c.thu_tu}.${c.id}`).join(',') === '9.THANH,10.NHAN,11.THUY,12.KY');
// Nhập Thêm/cập nhật: DB sai (Xân lưu 5..12 theo dãy Thiểu..Ngoạn),
// file nguồn order gốc -> So sánh phải đề xuất thu_tu đúng và kế hoạch
// ghi đưa về order chung 1..12.
const dbSai = members.map((m) => {
  const sai: Record<string, number> = { THIEU: 5, MEN: 6, CHUNG: 7, DANG2: 8, BANG: 9, DIEN: 10, DANG: 11, NGOAN: 12 };
  return sai[m.id] ? { ...m, thu_tu: sai[m.id] } : m;
});
const proposed = normalizeSiblingThuTu(members).map((m) => ({ ...m, thu_tu_tu_file: true }));
const diff = buildMemberDiff(dbSai, proposed, { mode: 'partial' });
check('so sanh co o thu_tu can sua', diff.cells.filter((c) => c.field === 'thu_tu').length === 12);
const plan = applySelectedDiff(dbSai, proposed, diff, new Set(diff.cells.map((c) => c.key)));
const sauNhap = dbSai.map((m) => plan.rowsToWrite.find((r) => r.id === m.id) ?? m);
check('nhap Them cap nhat order sai thanh dung',
  getFamilyRelations(sauNhap, 'KY').siblings.map((x) => `${x.thu_tu}.${x.id}`).join(',') ===
  '1.NGOAN,2.DANG,3.DIEN,4.BANG,5.THIEU,6.MEN,7.CHUNG,8.DANG2,9.THANH,10.NHAN,11.THUY');
// Thay toàn bộ: order chung từ Cha liên tục cả nhà.
const thayToanBo = applySiblingOrderShift([], normalizeSiblingThuTu(members)).members;
check('thay toan bo order chung tu bo',
  thayToanBo.filter((m) => m.id_bo === 'BIEN').sort(siblingComparator(thayToanBo)).map((m) => `${m.thu_tu}.${m.id}`).join(',') ===
  '1.NGOAN,2.DANG,3.DIEN,4.BANG,5.THIEU,6.MEN,7.CHUNG,8.DANG2,9.THANH,10.NHAN,11.THUY,12.KY');
// CSV đầy đủ Data/dData: order + mid vào thu_tu/id_me, cờ từ file.
const csvFull = [
  'id,full_name,gender,fid,mid,birth_date,death_date,is_live,branch,generation,order,pid,nguon_sheet',
  '142,Lê Công Ông,Nam,,,,,0,4,1,1,,Data',
  '5055,Nguyễn Thị Bà,Nữ,,,,,0,4,1,1,142,dData',
  '294,Lê Công Biên,Nam,142,5055,,,0,4,8,7,,Data',
  '5097,Nguyễn Thị Xân,Nữ,,,,,0,4,8,1,294,dData',
  '5098,Lê Thị Trai,Nữ,,,,,0,4,8,2,294,dData',
  '484,Lê Công Ngoạn,Nam,294,5097,,,1,4,9,1,,Data',
  '488,Lê Thị Thiểu,Nữ,294,5097,,,1,4,9,5,,Data',
  '495,Lê Công Kỷ,Nam,294,5098,,,1,4,9,4,,Data',
].join('\n');
const csvParsed = parseCSVToMembers(csvFull);
check('csv day du: order/mid/co tu file',
  csvParsed.members.find((m) => m.id === '495')?.thu_tu === 3 &&
  csvParsed.members.find((m) => m.id === '495')?.id_me === '5098' &&
  csvParsed.members.find((m) => m.id === '495')?.thu_tu_tu_file === true);
// Excel mẫu Thứ tự (simple): Thứ tự là order chung từ Cha.
const excelSimple = parseGiaPhaRows([
  ['Mã người', 'Họ tên', 'Vai trò', 'Giới tính', 'Đời', 'Thứ tự', 'Mã Cha', 'Mã mẹ', 'Mã chồng'],
  ['D8_001', 'Lê Công Biên', 'Con trai', 'Nam', 8, 7, '', '', ''],
  ['D8_001_V1', 'Nguyễn Thị Xân', 'Vợ', 'Nữ', 8, 1, '', '', 'D8_001'],
  ['D8_001_V2', 'Lê Thị Trai', 'Vợ', 'Nữ', 8, 2, '', '', 'D8_001'],
  ['D9_001', 'Lê Công Ngoạn', 'Con trai', 'Nam', 9, 1, 'D8_001', 'D8_001_V1', ''],
  ['D9_002', 'Lê Thị Thanh', 'Con gái', 'Nữ', 9, 9, 'D8_001', 'D8_001_V2', ''],
], []);
check('excel thu tu: khong loi, order chung tu bo giu nguyen',
  excelSimple.errors.length === 0 &&
  excelSimple.added.find((m) => m.id === 'D9_002')?.thu_tu === 9 &&
  !excelSimple.warnings.some((w) => w.message.includes('Trùng thứ tự')));
// Excel mẫu STT: thứ tự con đếm chung từ Cha theo dòng file.
const HEAD = ['STT *', 'Họ và tên *', 'Giới tính *', 'Đời', 'Cha (STT)', 'Tên Cha (nếu không biết STT)', 'Mẹ (STT)', 'Chồng (STT)', 'Năm sinh', 'Trạng thái', 'Năm mất', 'Ngày giỗ âm', 'Biệt danh', 'Nơi an táng', 'Ghi chú'];
const excelStt = parseGiaPhaRows([
  HEAD,
  [1, 'LÊ CÔNG BIÊN', 'Nam', 8, '', '', '', '', '', 'Đã mất', '', '', '', '', ''],
  [2, 'NGUYỄN THỊ XÂN', 'Nữ', '', '', '', '', 1, '', 'Đã mất', '', '', '', '', ''],
  [3, 'LÊ THỊ TRAI', 'Nữ', '', '', '', '', 2 - 1, '', 'Đã mất', '', '', '', '', ''],
  [4, 'LÊ CÔNG NGOẠN', 'Nam', '', 1, '', 2, '', '', 'Còn sống', '', '', '', '', ''],
  [5, 'LÊ THỊ THANH', 'Nữ', '', 1, '', 3, '', '', 'Còn sống', '', '', '', '', ''],
  [6, 'LÊ THỊ THIỂU', 'Nữ', '', 1, '', 2, '', '', 'Còn sống', '', '', '', '', ''],
], []);
check('excel STT: thu tu con chung tu bo',
  excelStt.errors.length === 0 &&
  excelStt.added.find((m) => m.ho_ten.includes('THANH'))?.thu_tu === 2 &&
  excelStt.added.find((m) => m.ho_ten.includes('THIỂU'))?.thu_tu === 3);
// GEDCOM chuẩn: dãy CHIL từng FAM (từng mẹ) là order; nhập Thêm cập nhật.
const ged = [
  '0 HEAD', '1 CHAR UTF-8',
  '0 @I1@ INDI', '1 NAME Lê Công Biên', '1 SEX M',
  '0 @I2@ INDI', '1 NAME Nguyễn Thị Xân', '1 SEX F',
  '0 @I3@ INDI', '1 NAME Lê Thị Trai', '1 SEX F',
  '0 @I4@ INDI', '1 NAME Lê Công Ngoạn', '1 SEX M',
  '0 @I5@ INDI', '1 NAME Lê Thị Thiểu', '1 SEX F',
  '0 @I6@ INDI', '1 NAME Lê Thị Thanh', '1 SEX F',
  '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@', '1 CHIL @I4@', '1 CHIL @I5@',
  '0 @F2@ FAM', '1 HUSB @I1@', '1 WIFE @I3@', '1 CHIL @I6@',
  '0 TRLR',
].join('\n');
const gedParsed = parseGedcom(ged, []);
check('gedcom: CHIL tung FAM doi thanh order chung tu bo',
  gedParsed.added.find((m) => m.id === 'GEDCOM_I5')?.thu_tu === 2 &&
  gedParsed.added.find((m) => m.id === 'GEDCOM_I6')?.thu_tu === 3);
const gedSai = gedParsed.added.map((m) => m.id === 'GEDCOM_I5' ? { ...m, thu_tu: 9 } : m);
const gedLai = parseGedcom(ged, gedSai);
check('gedcom nhap Them: cap nhat thu_tu sai',
  gedLai.updated?.find((m) => m.id === 'GEDCOM_I5')?.thu_tu === 2);

// Nhập Thêm CSV đầy đủ vào cây đã sai order: người trùng phải được đề
// xuất cập nhật thu_tu/id_me (đây là đường sửa production không cần
// thay toàn bộ).
const caySaiCsv = csvParsed.members.map((m) => ({ ...m, thu_tu: m.id === '484' ? 12 : m.id === '488' ? 5 : m.thu_tu, thu_tu_tu_file: undefined }));
const locCsv = locNguoiTrungLap(csvParsed.members, caySaiCsv);
check('nhap Them csv: cap nhat order nguoi trung',
  locCsv.updated.find((m) => m.id === '484')?.thu_tu === 1 && locCsv.added.length === 0);

if (failed) process.exit(1);
