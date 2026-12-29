// Test tên hiển thị khi in (29/12/2026): đời 1–5 chỉ 3 âm tiết cuối,
// bỏ tiền tố Hiển/Tùng…; đời 6+ bỏ chính thất/thứ thất/vợ cả/vợ thứ…;
// ngoại lệ Lê HVVD / Lê Hữu vị Vô danh giữ nguyên; tên dài không tiền
// tố giữ đủ, không cắt mất chữ tên thật.
import assert from 'node:assert';
import { tenHienThiIn } from '../src/utils/genealogyRules';
import { personTextLines } from '../src/utils/posterLayout';
import type { Member } from '../src/types/genealogy';

const cases: [string, number, string][] = [
  ['Hiển tằng tổ tỷ Lê Thị Chuông', 5, 'Lê Thị Chuông'],
  ['Hiển Cao Cao Tổ Tỷ Lê Thị Chít', 3, 'Lê Thị Chít'],
  ['Hiển cao Tổ khảo thiếp Nguyễn Thị Cựu', 4, 'Nguyễn Thị Cựu'],
  ['Tùng tằng Tổ khảo thiếp Lê Thị Thúi', 5, 'Lê Thị Thúi'],
  ['Hiển Tổ Cô Lê Thị Lựu', 5, 'Lê Thị Lựu'],
  ['Lê HVVD', 4, 'Lê HVVD'],
  ['Lê hữu vị vô danh', 3, 'Lê hữu vị vô danh'],
  ['Lê Thị Yêm hồi tôn', 5, 'Lê Thị Yêm hồi tôn'],
  ['Lê Công Phú', 5, 'Lê Công Phú'],
  ['Chính thất Nguyễn Thị Kiều', 7, 'Nguyễn Thị Kiều'],
  ['chính thất Nguyễn Thị Vói', 7, 'Nguyễn Thị Vói'],
  ['Thứ thất Nguyễn Thị Hường', 9, 'Nguyễn Thị Hường'],
  ['Kế thất Hoàng Thị Thử', 8, 'Hoàng Thị Thử'],
  ['Thứ thiếp Nguyễn Thị Lành', 6, 'Nguyễn Thị Lành'],
  ['Thiếp Nguyễn Thị Tánh', 6, 'Nguyễn Thị Tánh'],
  ['Vợ cả Nguyễn Thị A', 8, 'Nguyễn Thị A'],
  ['Vợ thứ 2 Nguyễn Thị B', 8, 'Nguyễn Thị B'],
  ['Hiển Tổ thúc Lê Công Tín', 6, 'Lê Công Tín'],
  ['Hiển tổ thúc tỷ Bùi Thị Phúc', 6, 'Bùi Thị Phúc'],
  ['Lê Công Lượng (con Thị Ngõ)', 7, 'Lê Công Lượng (con Thị Ngõ)'],
  ['Vợ ông Khoái Mẹ ông Danh', 9, 'Vợ ông Khoái Mẹ ông Danh'],
];
for (const [ten, doi, mong] of cases)
  assert.equal(tenHienThiIn(ten, doi), mong, `${ten} (đời ${doi})`);

// Ô ngang KHÔNG giãn cách từ (anh đính chính 29/12/2026: giãn ô dọc,
// khoảng cách vừa phải); tên đã rút gọn trong ô, cùng một size.
const m = {
  id: 'X1', ho_ten: 'Hiển tằng tổ tỷ Lê Thị Chuông', doi: 5, vai_tro: 'vo_dau',
  id_bo: '', id_me: '', id_chong: 'C1', thu_tu: 1, nam_sinh: '', ngay_mat: '',
  ngay_gio_am: '', trang_thai: 'da_mat', ghi_chu: '', thong_tin_chong: '',
} as unknown as Member;
const lines = personTextLines(m, [], 80, { moiNguoiMotO: true });
const ten = lines.filter((l) => l.kind === 'wife' || l.kind === 'main');
assert.equal(ten.length, 1, 'tên một dòng');
assert.ok(ten[0].text.replace(/\s+/g, ' ') === 'LÊ THỊ CHUÔNG', `tên trong ô: ${ten[0].text}`);
assert.ok(!/ {2,}/.test(ten[0].text), 'ô ngang không giãn cách từ');
// Ô dọc ít chữ: giãn cao dòng vừa phải (1,10x cỡ chữ, trần 1,12x).
const mDoc = { ...m, id: 'X2', ho_ten: 'Lê Công Kỷ', doi: 7, vai_tro: 'con_trai' } as unknown as Member;
const dongDoc = personTextLines(mDoc, [], 14, { moiNguoiMotO: true })
  .filter((l) => l.kind === 'main');
assert.equal(dongDoc.length, 3, 'ô dọc mỗi từ một dòng');
for (const l of dongDoc) {
  assert.ok((l.lineHeightMm ?? 0) > l.fontMm * 0.98, 'ô dọc ít chữ được giãn');
  assert.ok((l.lineHeightMm ?? 0) <= l.fontMm * 1.12, 'giãn vừa phải, không cách xa');
}

// Cỡ chữ họ tên vợ bằng chồng (29/12/2026); tên vợ quá dài mới co nhỏ.
const chong = { ...m, id: 'C1', ho_ten: 'Lê Công Hạnh', doi: 3, vai_tro: 'con_trai', id_chong: '' } as unknown as Member;
const vo = { ...m, id: 'V1', ho_ten: 'Hiển Cao Cao Tổ Tỷ Lê Thị Chít', doi: 3 } as unknown as Member;
const dongVC = personTextLines(chong, [vo], 80, {});
const fChong = dongVC.find((l) => l.kind === 'main')!.fontMm;
const fVo = dongVC.find((l) => l.kind === 'wife')!.fontMm;
assert.equal(fVo, fChong, `cỡ chữ vợ ${fVo} phải bằng chồng ${fChong}`);
const voDai = { ...vo, ho_ten: 'Nguyễn Thị Thanh Huyền Diệu Hương Giang' } as unknown as Member;
const dongDai = personTextLines(chong, [voDai], 40, {});
const fVoDai = dongDai.find((l) => l.kind === 'wife')!.fontMm;
assert.ok(fVoDai < fChong, 'tên vợ quá dài co nhỏ vừa ô');
// Khoảng cách dòng chồng–vợ 3,2mm (29/12/2026: tăng thêm, hai dòng sát quá).
assert.equal(dongVC.find((l) => l.kind === 'wife')!.gapBeforeMm, 3.2,
  'khoảng cách dòng chồng–vợ phải 3,2mm');

console.log('test-ten-hien-thi-in: đạt');
