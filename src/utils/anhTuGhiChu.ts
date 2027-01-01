// Link ảnh Cloudinary trong dữ liệu cũ (Google Sheet/family-app) nhiều khi
// không nằm ở cột image mà nằm trong cột note/ghi_chu dạng:
//   "image\nhttps://res.cloudinary.com/.../a.jpg"
//   "image\thttps://..." / "image: https://..." / "ảnh: https://..."
// hoặc ghi chú chỉ nguyên một URL ảnh. Trích URL đó vào trường image,
// phần ghi chú còn lại giữ nguyên (bỏ nhãn + URL đã trích).
const URL_RE = /https?:\/\/[^\s"'<>]+/gi;

function laUrlAnh(url: string): boolean {
  return /cloudinary\.com\/[^/]+\/image\/upload\//i.test(url)
    || /\.(?:jpe?g|png|webp|gif|avif)(?:\?[^\s]*)?$/i.test(url);
}

function sachUrl(url: string): string {
  return url.replace(/[)\],.;]+$/, '');
}

export function trichAnhTuGhiChu(note: string): { image: string; ghi_chu: string } {
  const raw = String(note ?? '');
  if (!raw.trim()) return { image: '', ghi_chu: raw };
  // 1) Có nhãn image/avatar/ảnh đứng trước URL (cách nhau tab, :, =, xuống dòng).
  const coNhan = /(?:^|[\n\r;|])\s*(?:image|avatar|anh|ảnh|hinh|hình)\s*(?:[:=\t ]|\r?\n)\s*(https?:\/\/[^\s"'<>]+)/i.exec(raw);
  // 2) Không nhãn: URL ảnh (Cloudinary/đuôi ảnh) nằm trong ghi chú.
  const urls = [...raw.matchAll(URL_RE)].map((m) => sachUrl(m[0])).filter(laUrlAnh);
  const image = coNhan ? sachUrl(coNhan[1]) : (urls[0] ?? '');
  if (!image || !laUrlAnh(image)) return { image: '', ghi_chu: raw };
  let ghi_chu = raw.replace(image, '');
  // Bỏ nhãn "image" còn sót ở đầu dòng/cuối ghi chú sau khi gỡ URL.
  ghi_chu = ghi_chu
    .replace(/(?:^|[\n\r;|])\s*(?:image|avatar|anh|ảnh|hinh|hình)\s*(?:[:=\t])?\s*(?=$|[\n\r;|])/gi, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { image, ghi_chu };
}
