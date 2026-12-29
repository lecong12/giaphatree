// Test chữ in tùy biến: khung gốc nguyên vẹn (không inpaint), subset font
// đủ dấu tiếng Việt, dòng tên họ dưới tiêu đề gốc, câu đối thư pháp đúng
// tâm cột gốc, PDF vector nhúng đúng hai font (không còn Dancing Script).
import assert from 'node:assert';
import { drawPosterTitle, duongKhungIn } from '../src/utils/posterDraw';
import { posterGeom } from '../src/utils/posterLayout';
import { FONT_PLAYFAIR_B64, FONT_THUPHAP_B64, giaiMaB64 } from '../src/utils/printAssets';
import { PdfCtx, docTtf, ghiPdf } from '../src/features/in-moi/ban-in-vr6/pdfVector';
import type { Member } from '../src/types/genealogy';

// Khung gốc nguyên vẹn: mọi đường xuất in nạp print-frame gốc, không
// khung trống inpaint, kể cả khi đã tùy biến chữ (giữ hoa văn cuốn thư).
assert.deepEqual(
  duongKhungIn({ ten_ho: 'Lê Công', cau_doi_trai: 'Câu mới' }, true),
  ['/images/print-frame-hd.jpg', '/images/print-frame.webp'],
  'luôn nạp khung gốc nguyên vẹn',
);

// Subset font: đủ chữ mẫu + dấu chồng, advance dương (không phải .notdef).
const mau = 'GIA PHẢ DÒNG TỘC HỌ LÊ CÔNG Phúc Đức Tổ Tiên Gieo Trồng Từ Kiếp Trước '
  + 'Nhân Tâm Con Cháu Bồi Đắp Mãi Về Sau ẮẰẲẴẶẤẦẨẪẬỀỂỄỆỐỒỔỖỘỚỜỞỠỢỨỪỬỮỰỲỴỶỸĐđ';
for (const [ten, b64] of [['Playfair', FONT_PLAYFAIR_B64], ['HL Thu Phap', FONT_THUPHAP_B64]] as const) {
  const f = docTtf(giaiMaB64(b64), ten);
  for (const c of mau) {
    if (c === ' ') continue;
    const gid = f.cmap.get(c.codePointAt(0)!);
    assert.ok(gid !== undefined && gid !== 0, `${ten} thiếu glyph ${c}`);
    assert.ok(f.advances[gid] > 0, `${ten} advance ${c} bằng 0`);
  }
}

// Vẽ thử bằng ctx ghi lại: chỉ dòng tên họ dưới tiêu đề gốc; câu đối đã
// đổi vẽ đúng tâm cột x98/2302, bước 29,5mm như gốc.
interface LanVe { text: string; x: number; y: number; font: string }
const lanVe: LanVe[] = [];
let dichX = 0; let dichY = 0;
const ctxGhi = {
  font: '', fillStyle: '', textAlign: '', textBaseline: '',
  save() { /* ghi nhận không cần */ }, restore() { dichX = 0; dichY = 0; },
  fillRect() { /* không được phủ mảng khi có ảnh khung */ },
  drawImage() { /* sao chép vệt nền giấy thật */ },
  translate(x: number, y: number) { dichX = x; dichY = y; },
  rotate() { /* cong chữ */ },
  measureText(t: string) {
    const size = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? '10');
    return { width: [...t].length * size * 0.55 };
  },
  fillText(text: string, x: number, y: number) {
    lanVe.push({ text, x: x + dichX, y: y + dichY, font: this.font });
  },
};
drawPosterTitle(
  ctxGhi,
  [{ id: 'D1', ho_ten: 'LÊ CÔNG TỔ', doi: 1 } as unknown as Member],
  {
    ten_ho: 'Lê Công',
    cau_doi_trai: 'Tổ tiên tích đức ngàn năm thịnh',
    cau_doi_phai: 'Con cháu thảo hiền vạn đại vinh',
    khungCoSanChu: true,
  },
  posterGeom(),
  { naturalWidth: 4096, naturalHeight: 2048 },
);
const coFont = (v: LanVe) => parseFloat(/([\d.]+)px/.exec(v.font)![1]);
const tieuDe = lanVe.filter((v) => v.font.includes('Playfair Display'));
const cauDoi = lanVe.filter((v) => v.font.includes('HL Thu Phap'));
assert.ok(tieuDe.length > 5, 'dòng tên họ có vẽ');
assert.equal(tieuDe.map((v) => v.text).join(''), 'HỌLÊCÔNG', 'chỉ vẽ dòng tên họ, không vẽ lại tiêu đề gốc');
assert.ok(tieuDe.every((v) => Math.abs(coFont(v) - 15) < 0.01), 'dòng tên họ cỡ 15mm');
assert.ok(tieuDe.every((v) => v.y > 160 && v.y < 177), 'dòng tên họ ở giấy trống dưới tiêu đề gốc, trên dải đỏ đáy cuốn thư');
assert.equal(cauDoi.length, 14, 'câu đối 7+7 từ');
for (const x of [98, 2302]) {
  assert.equal(new Set(cauDoi.filter((v) => Math.round(v.x) === x).map(coFont)).size, 1,
    `câu đối x${x} chung một cỡ chữ`);
}
assert.deepEqual([...new Set(cauDoi.map((v) => Math.round(v.x)))].sort((a, b) => a - b), [98, 2302],
  'tâm cột câu đối đúng gốc x98/2302');
const yTrai = cauDoi.filter((v) => Math.round(v.x) === 98).map((v) => v.y);
const buoc = yTrai.slice(1).map((y, i) => y - yTrai[i]);
assert.ok(buoc.every((b) => Math.abs(b - 26) < 0.01), `bước câu đối 26mm (${buoc})`);

// PDF vector: nhúng Playfair 800 + HL Thu Phap, có lệnh vẽ chữ.
const fonts = {
  'Playfair Display': docTtf(giaiMaB64(FONT_PLAYFAIR_B64), 'PlayfairDisplay-ExtraBold'),
  'HL Thu Phap': docTtf(giaiMaB64(FONT_THUPHAP_B64), 'HLThuPhap'),
};
const ctxPdf = new PdfCtx(2400, 1200, fonts, 'Playfair Display');
drawPosterTitle(
  ctxPdf,
  [{ id: 'D1', ho_ten: 'LÊ CÔNG TỔ', doi: 1 } as unknown as Member],
  { ten_ho: 'Lê Công', cau_doi_trai: 'Tổ tiên tích đức ngàn năm thịnh', khungCoSanChu: true },
  posterGeom(),
);
const pdf = await ghiPdf(ctxPdf, async (b) => b, 'Chu in test');
const textPdf = new TextDecoder('latin1').decode(pdf);
assert.ok(textPdf.includes('PlayfairDisplay-ExtraBold'), 'PDF nhúng Playfair 800');
assert.ok(textPdf.includes('HLThuPhap'), 'PDF nhúng HL Thu Phap');
assert.ok(!textPdf.includes('Dancing'), 'PDF không còn Dancing Script');
assert.ok(textPdf.includes(' Tj'), 'PDF có lệnh vẽ chữ vector');
// Câu đối rỗng = chưa tùy biến: giữ nguyên câu đối gốc trong khung,
// không phủ dải cột trống thành "biển dán" hai bên (29/12/2026).
let soLanPhuCot = 0;
const ctxRong = {
  ...ctxGhi,
  drawImage() { soLanPhuCot++; },
  fillRect() { soLanPhuCot++; },
  fillText() { soLanPhuCot += 100; },
};
drawPosterTitle(
  ctxRong,
  [{ id: 'D1', ho_ten: 'LÊ CÔNG TỔ', doi: 1 } as unknown as Member],
  { cau_doi_trai: '', cau_doi_phai: '  ', khungCoSanChu: true },
  posterGeom(),
  { naturalWidth: 4096, naturalHeight: 2048 },
);
assert.equal(soLanPhuCot, 0, 'câu đối rỗng không phủ cột, không vẽ lại chữ');

// Bộ tranh: cụm câu đối dịch xa lề vào trong cả hai bên (29/12/2026):
// tâm cột trái x144, phải x2256 (trước 120/2280 còn sát diềm/huy hiệu).
lanVe.length = 0;
drawPosterTitle(
  ctxGhi,
  [{ id: 'D1', ho_ten: 'LÊ CÔNG TỔ', doi: 1 } as unknown as Member],
  {
    ten_ho: 'Lê Công',
    cau_doi_trai: 'Tổ Tông Công Đức Thiên Niên Thịnh',
    cau_doi_phai: 'Tử Hiếu Tôn Hiền Vạn Đại Vinh',
    khungCoSanChu: true, cauDoiDichVaoTrong: true,
  },
  posterGeom(),
  { naturalWidth: 4096, naturalHeight: 2048 },
);
const cauDoiBoTranh = lanVe.filter((v) => v.font.includes('HL Thu Phap'));
assert.deepEqual([...new Set(cauDoiBoTranh.map((v) => Math.round(v.x)))].sort((a, b) => a - b), [144, 2256],
  'bộ tranh: câu đối dịch xa lề cả trái và phải');

console.log('test-chu-in: đạt');
