// Chạy toàn bộ test thuần (không cần Supabase) — dùng cho `npm test` và CI.
// Test .ts được đóng gói bằng esbuild (có sẵn qua vite) ra thư mục tạm rồi chạy.
// Ba test cần Postgres giả lập (test-save-members, test-xac-nhan-migration,
// test-gan-me-thanh-vien)
// không chạy ở đây.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mjsTests = [
  'scripts/test-change-log.mjs',
  'scripts/test-data-rules.mjs',
  'scripts/test-thu-tu-hook.mjs',
];
const tsTests = [
  'scripts/test-csv-day-du-data.ts',
  'scripts/test-anh-cloudinary.ts',
  'scripts/test-dong-bo-anh-family-app.ts',
  'scripts/test-dong-bo-tat-ca-truong.ts',
  'scripts/test-chuyen-avatar-storage.ts',
  'scripts/test-gedcom-anh-obje.ts',
  'scripts/test-anh-tu-note.ts',
  'scripts/test-save-members-image.ts',
  'scripts/test-so-thu-tu-chi-tiet.ts',
  'scripts/test-sua-order-goc.ts',
  'scripts/test-vet-tim-vo.ts',
  'scripts/test-bo-cuc-moi-nguoi-mot-o.ts',
  'scripts/test-diff-compare.ts',
  'scripts/test-xac-nhan-016.ts',
  'scripts/test-xac-nhan-gio.ts',
  'scripts/test-chon-con-me.ts',
  'scripts/test-ghi-chu-vo.ts',
  'scripts/test-nhap-lieu-013.ts',
  'scripts/test-doi-mat-khau-024.ts',
  'scripts/test-mo-phan-024.ts',
  'scripts/test-them-nguoi-ban-in-024.ts',
  'scripts/test-an-truong-025.ts',
  'scripts/test-thu-tu-doi-026.ts',
  'scripts/test-anh-mo-027.ts',
  'scripts/test-thay-anh-nam-028.ts',
  'scripts/test-doi-cho-gio-029.ts',
  'scripts/test-duong-to-030.ts',
  'scripts/test-xoa-anh-031.ts',
  'scripts/test-port-ocach-032.ts',
  'scripts/test-tien-do-dang-nhap-037.ts',
  'scripts/test-ban-in-o-ngang.ts',
  'scripts/test-xuat-jpeg.ts',
  'scripts/test-vach-chia-ngan.ts',
  'scripts/test-line-vr5.ts',
  'scripts/test-vo-hien-thi-in.ts',
  'scripts/test-danh-sach-an-in.ts',
  'scripts/test-noi-chi-don-gian.ts',
  'scripts/test-xuat-excel-nhanh.ts',
  'scripts/test-nhac-gio-cron-039.ts',
  'scripts/test-sao-luu-042.ts',
  'scripts/test-thong-ke-tong.ts',
  'scripts/test-cu-to-20261222.ts',
  'scripts/test-pha-ky-046.ts',
  'scripts/test-pdf-chia-to-046.ts',
  'scripts/test-xem-cay-047.ts',
  'scripts/test-mau-vai-tro.ts',
  'scripts/test-them-con-chon-me.ts',
  'scripts/test-ban-in-vr6.ts',
  'scripts/test-bo-tranh-theo-chi.ts',
  'scripts/test-pha-do-mot-to.ts',
  'scripts/test-chu-dong-nhat-hieu-nang.ts',
  'scripts/test-kho-in-lon.ts',
  'scripts/test-khoang-cach-doi.ts',
  'scripts/test-pdf-ban-in.ts',
  'scripts/test-chu-in.ts',
  'scripts/test-ten-hien-thi-in.ts',
  'scripts/test-khong-hien-mau.ts',
  'scripts/test-duong-noi-o-co-dinh.ts',
  'scripts/test-noi-vo-chong-con.ts',
  'scripts/test-duong-vuong-goc.ts',
  'scripts/test-in-theo-man-hinh-chinh.ts',
  'scripts/test-vua-kho-in.ts',
  'scripts/test-kho-tiet-kiem-giay.ts',
  'scripts/test-5-doi-dau-ngang.ts',
  'scripts/test-o-cung-duong-noi.ts',
  'scripts/test-vien-o-theo-mau-chu.ts',
  'scripts/test-tim-nhat-diem-nho.ts',
  'scripts/test-diem-nho-hon-khe-o-chu-deu.ts',
  'scripts/test-pha-do-truc-quan-rieng.ts',
  'scripts/test-thu-nhanh-con.ts',
  'scripts/test-khong-hien-mau-060.ts',
  'scripts/test-menu-truot-062.ts',
  'scripts/test-nut-dong-062b.ts',
  'scripts/test-cong-di-san-063.ts',
  'scripts/test-quan-tri-064.ts',
  'scripts/test-ho-so-065.ts',
  'scripts/test-dot-bon-066.ts',
  'scripts/test-dot-nam-067.ts',
  'scripts/test-dong-bo-068.ts',
  'scripts/test-tim-kiem-069.ts',
  'scripts/test-nhan-phai-070.ts',
  'scripts/test-chu-o-cay-sac-net-071.ts',
  'scripts/test-cuon-gia-pha-072.ts',
  'scripts/test-so-gia-pha-073.ts',
  'scripts/test-tai-members-theo-trang.ts',
  'scripts/test-chong-trung-nhap.ts',
  'scripts/test-con-re-074.ts',
  'scripts/test-order-goc-tan-goc.ts',
  // .mjs nhưng import thẳng file .ts nên đóng gói qua esbuild như test .ts,
  // để CI Node 20 cũng chạy được (Node 20 chưa tự đọc file .ts).
  'scripts/test-seed-mau.mjs',
  'scripts/test-xung-ho.mjs',
  'scripts/test-thu-tu.mjs',
];

// Thư mục tạm nằm trong node_modules để test .ts gọi được gói npm (read-excel-file).
mkdirSync(join(root, 'node_modules', '.cache'), { recursive: true });
const out = mkdtempSync(join(root, 'node_modules', '.cache', 'gia-pha-test-'));
let failed = 0;

function run(file, label) {
  console.log(`\n=== ${label} ===`);
  const r = spawnSync(process.execPath, [file], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) {
    failed += 1;
    console.error(`LỖI: ${label} (mã thoát ${r.status})`);
  }
}

try {
  for (const t of mjsTests) run(join(root, t), t);
  for (const t of tsTests) {
    const outfile = join(out, t.replace(/[\\/]/g, '_').replace(/\.ts$/, '.mjs'));
    await build({
      entryPoints: [join(root, t)],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile,
      packages: 'external',
      logLevel: 'error',
    });
    run(outfile, t);
  }
} finally {
  rmSync(out, { recursive: true, force: true });
}

if (failed > 0) {
  console.error(`\n${failed} test lỗi.`);
  process.exit(1);
}
console.log('\nTất cả test đạt.');
