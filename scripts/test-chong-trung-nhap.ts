// Chống hồi quy: nhập lại cùng file Excel/GEDCOM không nhân bản người;
// gỡ bản sao nhập lặp giữ gốc, nối lại quan hệ.
import assert from 'node:assert';
import { parseGiaPhaRows } from '../src/utils/excelImport';
import { parseGedcom } from '../src/utils/gedcom';
import { timBanSaoNhapLap } from '../src/utils/chongTrungNhap';
import type { Member } from '../src/types/genealogy';

const rows = [
  ['Mã người', 'Họ tên', 'Vai trò', 'Giới tính', 'Đời', 'Thứ tự', 'Mã Cha', 'Mã mẹ', 'Mã chồng', 'Năm sinh', 'Năm mất', 'Ngày giỗ âm', 'Ghi chú'],
  ['D1_001', 'Lê Công Mao', 'Cụ Tổ', 'Nam', 1, 1, '', '', '', '', '', '', ''],
  ['D1_001_V1', 'Tịnh Bà', 'Vợ', 'Nữ', 1, 1, '', '', 'D1_001', '', '', '', ''],
  ['D2_001', 'Lê Công Nên', 'Con trai', 'Nam', 2, 1, 'D1_001', 'D1_001_V1', '', '', '', '', ''],
  ['D2_001_V1', 'Bùi Thị Việt', 'Vợ', 'Nữ', 2, 1, '', '', 'D2_001', '', '', '', ''],
  ['D3_001', 'Lê Công Hạnh', 'Con trai', 'Nam', 3, 1, 'D2_001', 'D2_001_V1', '', '', '', '', ''],
];
const lan1 = parseGiaPhaRows(rows, []);
assert.equal(lan1.errors.length, 0, JSON.stringify(lan1.errors));
assert.equal(lan1.added.length, 5);
const lan2 = parseGiaPhaRows(rows, lan1.added);
assert.equal(lan2.added.length, 0, 'nhập lại cùng Excel phải thêm 0, không cấp mã mới');
assert.equal(lan2.skippedCount, 5, 'báo bỏ qua đủ 5 người đã có');

// Thêm 1 người mới vào file cũ: chỉ thêm người đó, Cha nối sang người đã có.
const rowsMoi = [...rows, ['D4_001', 'Lê Công Tống', 'Con trai', 'Nam', 4, 1, 'D3_001', '', '', '', '', '', '']];
const lan3 = parseGiaPhaRows(rowsMoi, lan1.added);
assert.equal(lan3.added.length, 1);
assert.equal(lan3.skippedCount, 5);
assert.equal(lan3.added[0].id_bo, 'D3_001');

// GEDCOM cùng người nhưng mã khác (đã nhập Excel trước) cũng bỏ qua.
const ged = ['0 HEAD', '1 GEDC', '2 VERS 5.5.1', '0 @I1@ INDI', '1 NAME Lê Công Mao', '1 SEX M',
  '0 @I2@ INDI', '1 NAME Tịnh Bà', '1 SEX F', '0 @I3@ INDI', '1 NAME Lê Công Nên', '1 SEX M',
  '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@', '1 CHIL @I3@', '0 TRLR'].join('\n');
const g = parseGedcom(ged, lan1.added);
assert.equal(g.added.length, 0, 'GEDCOM trùng người đã có phải bỏ qua hết');
assert.equal(g.skippedCount, 3);

// Gỡ bản sao: cây gốc 5 + 2 bản sao nguyên cây (mã cấp lại) = 15 -> còn 5.
const sao = (ds: Member[], hauTo: string, lech: number): Member[] =>
  ds.map((m) => ({
    ...m,
    id: m.id.replace(/_(\d+)(_V\d+)?$/, (_x, n, v) => `_${String(Number(n) + lech).padStart(3, '0')}${v ?? ''}`) + hauTo,
    id_bo: m.id_bo ? m.id_bo.replace(/_(\d+)(_V\d+)?$/, (_x, n, v) => `_${String(Number(n) + lech).padStart(3, '0')}${v ?? ''}`) + hauTo : '',
    id_me: m.id_me ? m.id_me.replace(/_(\d+)(_V\d+)?$/, (_x, n, v) => `_${String(Number(n) + lech).padStart(3, '0')}${v ?? ''}`) + hauTo : '',
    id_chong: m.id_chong ? m.id_chong.replace(/_(\d+)(_V\d+)?$/, (_x, n, v) => `_${String(Number(n) + lech).padStart(3, '0')}${v ?? ''}`) + hauTo : '',
  }));
const cay3001 = [...lan1.added, ...sao(lan1.added, '', 100), ...sao(lan1.added, '', 200)];
assert.equal(cay3001.length, 15);
const kq = timBanSaoNhapLap(cay3001);
assert.equal(kq.removeIds.length, 10, 'gỡ đúng 10 bản sao');
assert.equal(kq.keepers.length, 5, 'còn đúng 5 người gốc');
const ids = new Set(kq.keepers.map((m) => m.id));
for (const m of kq.keepers) {
  for (const ref of [m.id_bo, m.id_me, m.id_chong]) {
    assert.ok(!ref || ids.has(ref), `quan hệ của ${m.id} phải trỏ người còn giữ, không trỏ bản sao đã xóa`);
  }
}
assert.ok(ids.has('D1_001') && ids.has('D3_001'), 'giữ mã gốc, không xóa gốc');

// Người chưa nối trùng tên không tự gỡ (an toàn).
const chuaNoi: Member[] = [1, 2].map((n) => ({
  ...lan1.added[4], id: `D9_00${n}`, ho_ten: 'Nguyễn Văn Sơn', doi: 9, id_bo: '', id_me: '', id_chong: '', ghi_chu: '',
}));
assert.equal(timBanSaoNhapLap(chuaNoi).removeIds.length, 0);
console.log('test-chong-trung-nhap: đạt');

// Thay thế toàn bộ: không bỏ qua người trong cùng file, kể cả anh em ruột
// trùng tên/cùng Cha mẹ khác Thứ tự (vd nhiều "Lê HVVD"), và không chống
// trùng với cây cũ sắp bị xóa.
const rowsTrungTen = [
  ...rows,
  ['D3_002', 'Lê HVVD', 'Con trai', 'Nam', 3, 2, 'D2_001', 'D2_001_V1', '', '', '', '', ''],
  ['D3_003', 'Lê HVVD', 'Con trai', 'Nam', 3, 3, 'D2_001', 'D2_001_V1', '', '', '', '', ''],
  ['D3_004', 'Lê HVVD', 'Con trai', 'Nam', 3, 4, 'D2_001', 'D2_001_V1', '', '', '', '', ''],
];
const thayThe = parseGiaPhaRows(rowsTrungTen, lan1.added, { replaceAll: true });
assert.equal(thayThe.errors.length, 0, JSON.stringify(thayThe.errors));
assert.equal(thayThe.added.length, 8, 'thay thế toàn bộ phải nhập đủ mọi dòng trong file');
assert.equal(thayThe.skippedCount ?? 0, 0, 'thay thế toàn bộ không bỏ qua ai vì chống trùng');
assert.equal(thayThe.added.filter((m) => m.ho_ten === 'Lê HVVD').length, 3);

// Gỡ bản sao nhập lặp: giữ đủ anh em ruột trùng tên khác Thứ tự, chỉ gỡ
// bản sao cùng Thứ tự như bản gốc (3 bản cây 8 người -> còn đúng 8).
const cayLap = [...thayThe.added, ...sao(thayThe.added, '', 100), ...sao(thayThe.added, '', 200)];
const goLap = timBanSaoNhapLap(cayLap);
assert.equal(goLap.keepers.length, 8, 'gỡ bản sao không được xóa anh em ruột trùng tên khác Thứ');
assert.equal(goLap.removeIds.length, 16);
assert.equal(goLap.keepers.filter((m) => m.ho_ten === 'Lê HVVD').length, 3);

// Chế độ Thêm: người trùng cập nhật trạng thái/thông tin bổ sung từ file
// (is_live 0 = đã mất), không bỏ qua hẳn. Quy tắc chung, không hardcode tên.
const rowsTrangThai = [
  ['Mã người', 'Họ tên', 'Vai trò', 'Giới tính', 'Đời', 'Thứ tự', 'Mã Cha', 'Mã mẹ', 'Mã chồng', 'Năm sinh', 'Năm mất', 'Ngày giỗ âm', 'Ghi chú', 'Trạng thái', 'is_live'],
  ['D1_001', 'Lê Công Mao', 'Cụ Tổ', 'Nam', 1, 1, '', '', '', '', '', '', '', 'Đã mất', 0],
  ['D1_001_V1', 'Tịnh Bà', 'Vợ', 'Nữ', 1, 1, '', '', 'D1_001', '', '', '', '', 'Đã mất', 0],
  ['D2_001', 'Lê Công Nên', 'Con trai', 'Nam', 2, 1, 'D1_001', 'D1_001_V1', '', 1900, '', '', 'ghi chú bổ sung', '', 0],
  ['D2_001_V1', 'Bùi Thị Việt', 'Vợ', 'Nữ', 2, 1, '', '', 'D2_001', '', '', '', '', 'Còn sống', 1],
  ['D3_001', 'Lê Công Hạnh', 'Con trai', 'Nam', 3, 1, 'D2_001', 'D2_001_V1', '', '', '', '', '', '', ''],
];
const cayCuSong = lan1.added.map((m) => ({ ...m, trang_thai: 'con_song' as const }));
const nhapThem = parseGiaPhaRows(rowsTrangThai, cayCuSong);
assert.equal(nhapThem.errors.length, 0, JSON.stringify(nhapThem.errors));
assert.equal(nhapThem.added.length, 0, 'chế độ Thêm không thêm người trùng');
assert.ok((nhapThem.updatedCount ?? 0) >= 3, 'người trùng phải được cập nhật trạng thái');
const sauCapNhat = cayCuSong.map((m) => nhapThem.updated?.find((u) => u.id === m.id) ?? m);
assert.equal(sauCapNhat.filter((m) => m.trang_thai === 'da_mat').length, 3, 'is_live 0/Đã mất cập nhật đủ 3 người');
assert.equal(sauCapNhat.find((m) => m.id === 'D2_001')?.nam_sinh, '1900', 'bổ sung năm sinh còn trống');
assert.equal(sauCapNhat.find((m) => m.id === 'D3_001')?.trang_thai, 'con_song', 'trạng thái trống trong file không ghi đè cây');

// Tự nối con rể chung: chồng ghi tạm Con trai chưa nối trên cây, vợ con gái
// trong họ; nhập lại file có ghi chú "Con rể, chồng của X (mã)" ở chế độ
// Thêm phải cập nhật thành con_re nối vợ, không tạo bản sao, hết Chưa nối.
const rowsConRe = [
  ['Mã người', 'Họ tên', 'Vai trò', 'Giới tính', 'Đời', 'Thứ tự', 'Mã Cha', 'Mã mẹ', 'Mã chồng', 'Năm sinh', 'Năm mất', 'Ngày giỗ âm', 'Ghi chú', 'Trạng thái'],
  ['D1_001', 'Ông Tổ Mẫu', 'Cụ Tổ', 'Nam', 1, 1, '', '', '', '', '', '', '', 'Đã mất'],
  ['D1_001_V1', 'Bà Tổ Mẫu', 'Vợ', 'Nữ', 1, 1, '', '', 'D1_001', '', '', '', '', 'Đã mất'],
  ['D2_001', 'Con Trai Mẫu', 'Con trai', 'Nam', 2, 1, 'D1_001', 'D1_001_V1', '', '', '', '', '', 'Đã mất'],
  ['D2_001_V1', 'Vợ Mẫu', 'Vợ', 'Nữ', 2, 1, '', '', 'D2_001', '', '', '', '', 'Đã mất'],
  ['D3_001', 'Con Gái Mẫu(Ba)', 'Con gái', 'Nữ', 3, 1, 'D2_001', 'D2_001_V1', '', '', '', '', 'Con gái trong họ, đồng thời là vợ của con rể Chồng Mẫu (D3_002).', 'Còn sống'],
  ['D3_002', 'Chồng Mẫu', 'Con trai', 'Nam', 3, 1, '', '', '', '', '', '', 'Con rể của họ, chồng của Con Gái Mẫu(Ba) (D3_001). Mẫu không có vai trò Con rể nên tạm ghi Con trai.', 'Còn sống'],
];
const cayConReCu = parseGiaPhaRows(rowsConRe, [], { replaceAll: true }).added
  .map((m) => (m.ho_ten === 'Chồng Mẫu' ? { ...m, vai_tro: 'xuat_dinh' as const, id_chong: '' } : m));
const nhapConRe = parseGiaPhaRows(rowsConRe, cayConReCu);
assert.equal(nhapConRe.errors.length, 0, JSON.stringify(nhapConRe.errors));
assert.equal(nhapConRe.added.length, 0, 'con rể trùng không tạo bản sao');
const chongCapNhat = nhapConRe.updated?.find((m) => m.ho_ten === 'Chồng Mẫu');
assert.equal(chongCapNhat?.vai_tro, 'con_re', 'cập nhật vai trò con rể');
assert.equal(chongCapNhat?.id_chong, 'D3_001', 'nối đúng vợ con gái trong họ');
assert.ok(!chongCapNhat?.id_bo, 'con rể hết Chưa nối nhánh');
console.log('test-chong-trung-nhap cap nhat trang thai + con re: dat');
