// Test chữ in tùy biến: khung trống 4096px, subset font đủ dấu tiếng Việt
// (kể cả dấu chồng), tiêu đề Playfair 800 hai dòng cân đối, câu đối thư
// pháp hai vế dùng chung cỡ/bước và đúng tâm cột gốc, PDF vector nhúng
// đúng hai font mới (không còn Dancing Script).
import assert from 'node:assert';
import { drawPosterTitle } from '../src/utils/posterDraw';
import { posterGeom } from '../src/utils/posterLayout';
import { FONT_PLAYFAIR_B64, FONT_THUPHAP_B64, KHUNG_TRONG_CHU_B64, giaiMaB64 } from '../src/utils/printAssets';
import { PdfCtx, docTtf, ghiPdf } from '../src/features/in-moi/ban-in-vr6/pdfVector';
import type { Member } from '../src/types/genealogy';

// Khung trống: WebP 4096×2048 (đọc header VP8X/VP8L/VP8).
const khung = giaiMaB64(KHUNG_TRONG_CHU_B64);
assert.equal(new TextDecoder().decode(khung.slice(0, 4)), 'RIFF');
assert.equal(new TextDecoder().decode(khung.slice(8, 12)), 'WEBP');
const chunk = new TextDecoder().decode(khung.slice(12, 16));
let khungW = 0; let khungH = 0;
if (chunk === 'VP8X') {
  khungW = 1 + (khung[24] | (khung[25] << 8) | (khung[26] << 16));
  khungH = 1 + (khung[27] | (khung[28] << 8) | (khung[29] << 16));
} else if (chunk === 'VP8L') {
  const b = khung[21] | (khung[22] << 8) | (khung[23] << 16) | (khung[24] << 24);
  khungW = 1 + (b & 0x3fff); khungH = 1 + ((b >> 14) & 0x3fff);
} else {
  khungW = khung[26] | ((khung[27] & 0x3f) << 8);
  khungH = khung[28] | ((khung[29] & 0x3f) << 8);
}
assert.deepEqual([khungW, khungH], [4096, 2048], `khung trống ${khungW}×${khungH}`);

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

// Vẽ thử bằng ctx ghi lại: hai vế câu đối khác số từ vẫn chung cỡ/bước,
// tâm cột đúng x98/2302; tiêu đề dòng chính 34mm, dòng họ 0,70× dòng chính.
interface LanVe { text: string; x: number; y: number; font: string }
const lanVe: LanVe[] = [];
let dichX = 0; let dichY = 0;
const ctxGhi = {
  font: '', fillStyle: '', textAlign: '', textBaseline: '',
  save() { /* ghi nhận không cần */ }, restore() { dichX = 0; dichY = 0; },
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
);
const coFont = (v: LanVe) => parseFloat(/([\d.]+)px/.exec(v.font)![1]);
const tieuDe = lanVe.filter((v) => v.font.includes('Playfair Display'));
const cauDoi = lanVe.filter((v) => v.font.includes('HL Thu Phap'));
assert.ok(tieuDe.length > 10, 'tiêu đề có vẽ');
assert.ok(Math.abs(Math.max(...tieuDe.map(coFont)) - 34) < 0.01, 'dòng chính cỡ gốc 34mm');
assert.ok(
  Math.abs(Math.min(...tieuDe.map(coFont)) - 34 * 0.7) < 0.01,
  'dòng họ phụ cỡ 0,70 dòng chính',
);
assert.equal(cauDoi.length, 14, 'câu đối 7+7 từ');
assert.equal(new Set(cauDoi.map(coFont)).size, 1, 'hai vế câu đối chung cỡ chữ');
assert.deepEqual([...new Set(cauDoi.map((v) => Math.round(v.x)))].sort((a, b) => a - b), [98, 2302],
  'tâm cột câu đối đúng gốc x98/2302');
const yTrai = cauDoi.filter((v) => Math.round(v.x) === 98).map((v) => v.y);
const buoc = yTrai.slice(1).map((y, i) => y - yTrai[i]);
assert.ok(buoc.every((b) => Math.abs(b - 29.5) < 0.01), `bước câu đối 29,5mm (${buoc})`);

// PDF vector: nhúng Playfair 800 + HL Thu Phap, có lệnh vẽ chữ.
const fonts = {
  'Playfair Display': docTtf(giaiMaB64(FONT_PLAYFAIR_B64), 'PlayfairDisplay-ExtraBold'),
  'HL Thu Phap': docTtf(giaiMaB64(FONT_THUPHAP_B64), 'HLThuPhap'),
};
const ctxPdf = new PdfCtx(2400, 1200, fonts, 'Playfair Display');
drawPosterTitle(
  ctxPdf,
  [{ id: 'D1', ho_ten: 'LÊ CÔNG TỔ', doi: 1 } as unknown as Member],
  { ten_ho: 'Lê Công', khungCoSanChu: true },
  posterGeom(),
);
const pdf = await ghiPdf(ctxPdf, async (b) => b, 'Chu in test');
const textPdf = new TextDecoder('latin1').decode(pdf);
assert.ok(textPdf.includes('PlayfairDisplay-ExtraBold'), 'PDF nhúng Playfair 800');
assert.ok(textPdf.includes('HLThuPhap'), 'PDF nhúng HL Thu Phap');
assert.ok(!textPdf.includes('Dancing'), 'PDF không còn Dancing Script');
assert.ok(textPdf.includes(' Tj'), 'PDF có lệnh vẽ chữ vector');
console.log('test-chu-in: đạt');
