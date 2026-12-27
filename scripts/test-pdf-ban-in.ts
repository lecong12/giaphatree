// Test PDF một trang cho hai bản in chính: khổ vừa giới hạn trang PDF thì
// đúng kích thước thật, khổ 300×600 / 360×720 thu tỉ lệ và ghi chú phóng.
import assert from 'node:assert';
import { ghiChuTiLePdf, ghiPdfAnh, keHoachTrangPdf, PDF_TRANG_TOI_DA_MM } from '../src/utils/posterPdf';
import { POSTER_SIZES } from '../src/utils/posterLayout';

// Khổ 120×240 đến 240×480: trang đúng khổ thật.
for (const s of POSTER_SIZES.slice(0, 4)) {
  const k = keHoachTrangPdf(s.wMm, s.hMm);
  assert.equal(k.tiLe, 1, s.id);
  assert.equal(k.trangWmm, s.wMm);
  assert.equal(k.trangHmm, s.hMm);
  assert.equal(k.phongKhiIn, 100);
  assert.equal(ghiChuTiLePdf(s.wMm, s.hMm), '');
}
// Khổ 300×600 và 360×720: chiều dài thu về 508cm, tỉ lệ giữ nguyên 2:1.
for (const s of POSTER_SIZES.slice(4)) {
  const k = keHoachTrangPdf(s.wMm, s.hMm);
  assert.ok(k.tiLe < 1, s.id);
  assert.ok(Math.abs(k.trangWmm - PDF_TRANG_TOI_DA_MM) < 0.01, s.id);
  assert.ok(Math.abs(k.trangWmm / k.trangHmm - 2) < 0.001, s.id);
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
