// Test PDF một trang cho hai bản in chính: khổ vừa giới hạn trang PDF thì
// đúng kích thước thật, khổ 300×600 / 360×720 thu tỉ lệ và ghi chú phóng.
import assert from 'node:assert';
import { ghiChuTiLePdf, ghiPdfAnh, keHoachTrangPdf, PDF_TRANG_TOI_DA_MM } from '../src/utils/posterPdf';
import { POSTER_SIZES } from '../src/utils/posterLayout';

// Khổ dài ≤508cm (gồm khổ ngắn tiết kiệm 150×480): trang đúng khổ thật.
for (const s of POSTER_SIZES.filter((x) => Math.max(x.wMm, x.hMm) <= PDF_TRANG_TOI_DA_MM)) {
  const k = keHoachTrangPdf(s.wMm, s.hMm);
  assert.equal(k.tiLe, 1, s.id);
  assert.equal(k.trangWmm, s.wMm);
  assert.equal(k.trangHmm, s.hMm);
  assert.equal(k.phongKhiIn, 100);
  assert.equal(ghiChuTiLePdf(s.wMm, s.hMm), '');
}
// Khổ dài >508cm: chiều dài thu về 508cm, tỉ lệ khổ giữ nguyên.
for (const s of POSTER_SIZES.filter((x) => Math.max(x.wMm, x.hMm) > PDF_TRANG_TOI_DA_MM)) {
  const k = keHoachTrangPdf(s.wMm, s.hMm);
  assert.ok(k.tiLe < 1, s.id);
  assert.ok(Math.abs(Math.max(k.trangWmm, k.trangHmm) - PDF_TRANG_TOI_DA_MM) < 0.01, s.id);
  assert.ok(Math.abs(k.trangWmm / k.trangHmm - s.wMm / s.hMm) < 0.001, s.id);
  assert.ok(k.phongKhiIn > 100);
  assert.ok(ghiChuTiLePdf(s.wMm, s.hMm).includes('phóng'));
}
const k720 = keHoachTrangPdf(7200, 3600);
assert.equal(k720.phongKhiIn, 141.7);

// Ghi PDF: header, MediaBox đúng pt, ảnh nhúng nguyên byte, xref hợp lệ.
const jpegGia = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
const pdf = ghiPdfAnh(jpegGia, 12800, 6400, 4800, 2400, 'Ban in gia pha 240x480');
const text = new TextDecoder('latin1').decode(pdf);
assert.ok(text.startsWith('%PDF-1.4'));
assert.ok(text.includes('/MediaBox [0 0 13606.3 6803.15]'), 'MediaBox 480×240cm');
assert.ok(text.includes('/Width 12800 /Height 6400'));
assert.ok(text.includes('/Filter /DCTDecode'));
assert.ok(text.trimEnd().endsWith('%%EOF'));
// startxref trỏ đúng vị trí bảng xref.
const m = /startxref\n(\d+)\n%%EOF/.exec(text);
assert.ok(m);
assert.equal(text.slice(Number(m[1]), Number(m[1]) + 4), 'xref');
// Khổ thu tỉ lệ: MediaBox không vượt 14.400pt.
const pdf720 = ghiPdfAnh(jpegGia, 12800, 6400, k720.trangWmm, k720.trangHmm);
const text720 = new TextDecoder('latin1').decode(pdf720);
const mb = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text720);
assert.ok(mb);
assert.ok(Number(mb[1]) <= 14400 && Number(mb[2]) <= 14400);

console.log('test-pdf-ban-in: đạt');

// PDF vector: khổ 360×720 thu tỉ lệ vẫn ghi chữ vector (không nhúng ảnh
// toàn trang), MediaBox hợp lệ và nội dung có lệnh vẽ chữ.
import { readFileSync } from 'node:fs';
import { PdfCtx, docTtf, ghiPdf } from '../src/features/in-moi/ban-in-vr6/pdfVector';
import { drawPosterTitle } from '../src/utils/posterDraw';
import { posterGeom } from '../src/utils/posterLayout';
import type { Member } from '../src/types/genealogy';

const semi = docTtf(new Uint8Array(readFileSync('public/fonts/BarlowSemiCondensed-SemiBold.ttf')), 'BarlowSemiCondensed-SemiBold');
const ctxVector = new PdfCtx(7200, 3600, { 'Barlow Semi Condensed': semi }, 'Barlow Semi Condensed', k720.tiLe);
drawPosterTitle(
  ctxVector,
  [{ id: 'D1', ho_ten: 'LÊ CÔNG TỔ', doi: 1 } as unknown as Member],
  {
    ten_ho: 'Lê Công',
    cau_doi_trai: 'Tổ tiên tích đức ngàn năm thịnh',
    cau_doi_phai: 'Con cháu thảo hiền vạn đại vinh',
    khungCoSanChu: true,
  },
  posterGeom({ posterWmm: 7200, posterHmm: 3600 }),
);
const pdfVector = await ghiPdf(ctxVector, async (b) => b, 'Pha do vector 360x720');
const textVector = new TextDecoder('latin1').decode(pdfVector);
const mbVector = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(textVector);
assert.ok(mbVector, 'PDF vector có MediaBox');
assert.ok(Number(mbVector[1]) <= 14400 && Number(mbVector[2]) <= 14400, 'MediaBox PDF vector hợp lệ');
assert.ok(textVector.includes('/Type0'), 'PDF vector nhúng font chữ');
assert.ok(textVector.includes(' Tj'), 'PDF vector có lệnh vẽ chữ, không phải ảnh toàn trang');
assert.ok(!textVector.includes('/Width 12800'), 'PDF vector không nhúng ảnh 12800px toàn trang');
console.log(`PDF vector 360×720: ${pdfVector.length} byte, MediaBox ${mbVector[1]}×${mbVector[2]}pt`);
