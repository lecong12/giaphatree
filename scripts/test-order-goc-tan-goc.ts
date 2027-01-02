// Chống hồi quy sửa tận gốc order: order/_ORDER/Thứ tự ghi rõ trong file
// nguồn là nguồn sự thật theo từng mẹ (con gái gộp chung con trai, không
// sắp riêng, không sắp theo tuổi, không đánh số gộp qua mẹ). Mọi đường
// nhập Thêm/thay toàn bộ phải giữ nguyên; sửa thông tin thường không
// được đánh số lại cả nhà; chỉ thêm mới/sửa tay Thứ N mới chèn/dịch.
import assert from 'node:assert';
import { parseGiaPhaRows } from '../src/utils/excelImport';
import { parseGedcom } from '../src/utils/gedcom';
import { buildMemberDiff, applySelectedDiff } from '../src/utils/diffCompare';
import { applySiblingOrderShift, applyWifeOrderShift } from '../src/utils/genealogyRules';
import type { Member } from '../src/types/genealogy';

const HEAD_SIMPLE = ['Mã người', 'Họ tên', 'Vai trò', 'Giới tính', 'Đời', 'Thứ tự', 'Mã Cha', 'Mã mẹ', 'Mã chồng'];
// Nhà mẫu: mẹ 1 có 4 con (2 HVVD trùng tên + con gái ở giữa), mẹ 2 có 2 con.
const rows = [
  HEAD_SIMPLE,
  ['D1_001', 'Ông Mẫu', 'Cụ Tổ', 'Nam', 1, 1, '', '', ''],
  ['D1_001_V1', 'Bà Một', 'Vợ', 'Nữ', 1, 1, '', '', 'D1_001'],
  ['D1_001_V3', 'Bà Ba', 'Vợ', 'Nữ', 1, 3, '', '', 'D1_001'],
  ['D2_001', 'Lê HVVD', 'Con trai', 'Nam', 2, 1, 'D1_001', 'D1_001_V1', ''],
  ['D2_002', 'Con Gái Mẫu', 'Con gái', 'Nữ', 2, 2, 'D1_001', 'D1_001_V1', ''],
  ['D2_003', 'Lê HVVD', 'Con trai', 'Nam', 2, 3, 'D1_001', 'D1_001_V1', ''],
  ['D2_004', 'Con Út Mẫu', 'Con trai', 'Nam', 2, 5, 'D1_001', 'D1_001_V1', ''],
  ['D2_005', 'Con Mẹ Ba', 'Con gái', 'Nữ', 2, 1, 'D1_001', 'D1_001_V3', ''],
  ['D2_006', 'Con Trai Mẹ Ba', 'Con trai', 'Nam', 2, 2, 'D1_001', 'D1_001_V3', ''],
];
const lan1 = parseGiaPhaRows(rows, [], { replaceAll: true });
assert.equal(lan1.errors.length, 0, JSON.stringify(lan1.errors));
assert.equal(lan1.added.length, 9);
// Thay toàn bộ: vợ hở số (1,3) và con hở số (1,2,3,5) giữ nguyên.
const sauShift = applyWifeOrderShift([], applySiblingOrderShift([], lan1.added).members).members;
assert.deepEqual(
  Object.fromEntries(sauShift.map((m) => [m.id, m.thu_tu])),
  { D1_001: 1, D1_001_V1: 1, D1_001_V3: 3, D2_001: 1, D2_002: 2, D2_003: 3, D2_004: 5, D2_005: 1, D2_006: 2 },
  'thay toàn bộ phải giữ nguyên order gốc kể cả hở số',
);

// Cây production sai order (đảo ngược trong từng nhóm mẹ/vợ): nhập Thêm
// lại đúng file nguồn phải sửa đúng từng mã, kể cả 2 anh em HVVD trùng
// tên — không khớp nhầm theo thu_tu đang sai.
const caySai: Member[] = sauShift.map((m) => ({ ...m, thu_tu_tu_file: undefined }));
const dao: Record<string, number> = { D1_001_V1: 3, D1_001_V3: 1, D2_001: 5, D2_002: 3, D2_003: 2, D2_004: 1, D2_005: 2, D2_006: 1 };
for (const m of caySai) if (dao[m.id]) m.thu_tu = dao[m.id];
const nhapThem = parseGiaPhaRows(rows, caySai);
assert.equal(nhapThem.errors.length, 0, JSON.stringify(nhapThem.errors));
assert.equal(nhapThem.added.length, 0, 'nhập lại cùng file không cấp mã mới/tạo bản sao');
const proposed = caySai.map((m) => nhapThem.updated?.find((u) => u.id === m.id) ?? m);
const diff = buildMemberDiff(caySai, proposed, { mode: 'partial' });
const plan = applySelectedDiff(caySai, proposed, diff, new Set(diff.cells.map((c) => c.key)));
const sauThem = caySai.map((m) => plan.rowsToWrite.find((r) => r.id === m.id) ?? m);
assert.deepEqual(
  Object.fromEntries(sauThem.map((m) => [m.id, m.thu_tu])),
  { D1_001: 1, D1_001_V1: 1, D1_001_V3: 3, D2_001: 1, D2_002: 2, D2_003: 3, D2_004: 5, D2_005: 1, D2_006: 2 },
  'nhập Thêm phải khôi phục order gốc đúng từng mã (HVVD không khớp nhầm)',
);
assert.ok(plan.rowsToWrite.every((r) => !r.thu_tu_tu_file && r.thu_tu_goc_file === undefined), 'cờ nhập file không sót trên hàng ghi');

// Sửa ghi chú/năm sinh một người: không đánh số lại cả nhà, hở số giữ nguyên.
const suaThuong = sauShift.map((m) => (m.id === 'D2_002' ? { ...m, ghi_chu: 'sửa ghi chú', nam_sinh: '1900', thu_tu_tu_file: undefined } : m));
const shiftThuong = applySiblingOrderShift(sauShift, [suaThuong.find((m) => m.id === 'D2_002')!]);
assert.deepEqual(
  shiftThuong.changedRows.map((m) => m.id),
  ['D2_002'],
  'sửa thông tin thường chỉ ghi người đó, không renumber anh chị em',
);

// Sửa tay Thứ N (không cờ file) vẫn chèn/dịch như chốt cũ.
const suaTay = { ...sauShift.find((m) => m.id === 'D2_004')!, thu_tu: 2, thu_tu_tu_file: undefined };
const shiftTay = applySiblingOrderShift(sauShift, [suaTay]);
const thuSauTay = Object.fromEntries(shiftTay.members.map((m) => [m.id, m.thu_tu]));
assert.equal(thuSauTay.D2_004, 2, 'sửa tay đưa con út lên thứ 2');
assert.ok(thuSauTay.D2_002 > 2 && thuSauTay.D2_003 > thuSauTay.D2_002, 'anh chị em cũ dịch xuống giữ dãy');

// GEDCOM: _ORDER gốc thắng dãy CHIL; con gái gộp chung dãy con theo mẹ.
const ged = [
  '0 HEAD', '1 GEDC', '2 VERS 5.5.1',
  '0 @I16@ INDI', '1 NAME Lê Công Tống', '1 SEX M', '1 _ID 16', '1 _GENERATION 4', '1 _ORDER 1',
  '0 @I5005@ INDI', '1 NAME Bà Mẫu', '1 SEX F', '1 _ID 5005', '1 _GENERATION 4', '1 _ORDER 1',
  '0 @I39@ INDI', '1 NAME Lê Công Phú', '1 SEX M', '1 _ID 39', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 1',
  '0 @I25@ INDI', '1 NAME Lê Thị Quý', '1 SEX F', '1 _ID 25', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 2',
  '0 @I40@ INDI', '1 NAME Lê Công Sinh', '1 SEX M', '1 _ID 40', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 3',
  '0 @I26@ INDI', '1 NAME Lê Công Lệ', '1 SEX M', '1 _ID 26', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 4',
  '0 @I27@ INDI', '1 NAME Lê Công Nghĩa', '1 SEX M', '1 _ID 27', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 5',
  '0 @I41@ INDI', '1 NAME Lê Công Lại', '1 SEX M', '1 _ID 41', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 6',
  '0 @I42@ INDI', '1 NAME Lê Công Nhơn', '1 SEX M', '1 _ID 42', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 7',
  '0 @I28@ INDI', '1 NAME Lê Thị Nhi', '1 SEX F', '1 _ID 28', '1 _FID 16', '1 _MID 5005', '1 _GENERATION 5', '1 _ORDER 8',
  '0 @F5@ FAM', '1 HUSB @I16@', '1 WIFE @I5005@',
  '1 CHIL @I25@', '1 CHIL @I26@', '1 CHIL @I27@', '1 CHIL @I28@',
  '1 CHIL @I39@', '1 CHIL @I40@', '1 CHIL @I41@', '1 CHIL @I42@',
  '0 TRLR',
].join('\n');
const g = parseGedcom(ged, [], { replaceAll: true });
assert.equal(g.errors.length, 0, JSON.stringify(g.errors));
assert.deepEqual(
  g.added.filter((m) => m.id_bo === '16').sort((a, b) => a.thu_tu - b.thu_tu).map((m) => `${m.thu_tu}.${m.ho_ten}`),
  ['1.Lê Công Phú', '2.Lê Thị Quý', '3.Lê Công Sinh', '4.Lê Công Lệ', '5.Lê Công Nghĩa', '6.Lê Công Lại', '7.Lê Công Nhơn', '8.Lê Thị Nhi'],
  'GEDCOM phải ưu tiên _ORDER gốc, không lấy dãy CHIL',
);

// Excel mẫu STT: thứ tự dòng theo từng mẹ là order; nhập Thêm sửa được
// order sai sẵn, con gái gộp chung con trai trong cùng dãy.
const HEAD_STT = ['STT *', 'Họ và tên *', 'Giới tính *', 'Đời', 'Cha (STT)', 'Tên Cha (nếu không biết STT)', 'Mẹ (STT)', 'Chồng (STT)', 'Năm sinh', 'Trạng thái', 'Năm mất', 'Ngày giỗ âm', 'Biệt danh', 'Nơi an táng', 'Ghi chú'];
const rowsStt = [
  HEAD_STT,
  [1, 'Ông STT', 'Nam', 1, '', '', '', '', '', 'Đã mất'],
  [2, 'Bà STT Một', 'Nữ', '', '', '', '', 1, '', 'Đã mất'],
  [3, 'Lê HVVD', 'Nam', '', 1, '', 2, '', '', 'Đã mất'],
  [4, 'Con Gái STT', 'Nữ', '', 1, '', 2, '', '', 'Đã mất'],
  [5, 'Lê HVVD', 'Nam', '', 1, '', 2, '', '', 'Đã mất'],
  [6, 'Bà STT Hai', 'Nữ', '', '', '', '', 1, '', 'Đã mất'],
  [7, 'Con Mẹ Hai', 'Nữ', '', 1, '', 6, '', '', 'Đã mất'],
  [8, 'Con Trai Mẹ Hai', 'Nam', '', 1, '', 6, '', '', 'Đã mất'],
];
const stt1 = parseGiaPhaRows(rowsStt, [], { replaceAll: true });
assert.equal(stt1.errors.length, 0, JSON.stringify(stt1.errors));
const caySttSai = stt1.added.map((m) => ({ ...m, thu_tu_tu_file: undefined, thu_tu_goc_file: undefined }));
const daoStt: Record<string, number> = {};
for (const m of caySttSai) {
  if (m.ho_ten === 'Lê HVVD' && m.thu_tu === 1) daoStt[m.id] = 3;
  if (m.ho_ten === 'Con Gái STT') daoStt[m.id] = 2;
  if (m.ho_ten === 'Lê HVVD' && m.thu_tu === 3) daoStt[m.id] = 1;
  if (m.ho_ten === 'Con Mẹ Hai') daoStt[m.id] = 2;
  if (m.ho_ten === 'Con Trai Mẹ Hai') daoStt[m.id] = 1;
}
for (const m of caySttSai) if (daoStt[m.id]) m.thu_tu = daoStt[m.id];
const sttThem = parseGiaPhaRows(rowsStt, caySttSai);
assert.equal(sttThem.errors.length, 0, JSON.stringify(sttThem.errors));
assert.equal(sttThem.added.length, 0, 'STT nhập lại không tạo bản sao');
const proposedStt = caySttSai.map((m) => sttThem.updated?.find((u) => u.id === m.id) ?? m);
const diffStt = buildMemberDiff(caySttSai, proposedStt, { mode: 'partial' });
const planStt = applySelectedDiff(caySttSai, proposedStt, diffStt, new Set(diffStt.cells.map((c) => c.key)));
const sauStt = caySttSai.map((m) => planStt.rowsToWrite.find((r) => r.id === m.id) ?? m);
assert.deepEqual(
  Object.fromEntries(sauStt.map((m) => [m.id, m.thu_tu])),
  Object.fromEntries(stt1.added.map((m) => [m.id, m.thu_tu])),
  'STT nhập Thêm khôi phục order theo dòng từng mẹ đúng từng người',
);

console.log('test-order-goc-tan-goc: đạt');
