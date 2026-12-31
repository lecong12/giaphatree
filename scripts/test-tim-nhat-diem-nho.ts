// Vợ/dâu tím nhạt thống nhất + đường diềm mảnh cố định (28/12/2026).
import { readFileSync } from 'node:fs';
import { MAU_VO_DAU, roleColors } from '../src/utils/roleColors';
import { mauChuTheoVaiTro, veKhungIn, doDayDiemMm, DO_DAY_DIEM_MM } from '../src/utils/posterDraw';
import { posterGeom } from '../src/utils/posterLayout';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, x = '') => { if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${x}`); } };

check('mã tím nhạt duy nhất', MAU_VO_DAU === '#9333ea' && mauChuTheoVaiTro('vo_dau') === MAU_VO_DAU);
const dau = roleColors('vo_dau');
check('trang chính vợ/dâu tím nhạt, chữ tên đậm sắc nét', dau.headerHex === MAU_VO_DAU && dau.topBarClass.includes('bg-purple-600')
  && dau.borderClass === 'border-purple-800' && dau.nameTextClass === 'text-purple-800');
check('nam đỏ, con gái xanh giữ nguyên', mauChuTheoVaiTro('xuat_dinh') === '#e60000' && mauChuTheoVaiTro('con_gai') === '#0000cc');
for (const f of ['src/utils/printExport.ts', 'src/features/in-moi/ban-in-vr6/kieuVr6.ts',
  'src/features/xem-cay/XemTheoNguoi.tsx', 'src/components/tree/OrgChartCanvas.tsx']) {
  const s = readFileSync(f, 'utf8');
  check(`${f}: không còn xanh lá vợ/dâu`, !s.includes('#15803d') && !s.includes('green-700'));
}

// Diềm: dày cố định 9mm ở mọi khổ (16mm vẫn còn to, 28/12/2026).
for (const wMm of [4800, 8400, 10800]) {
  const g = posterGeom({ posterWmm: wMm, posterHmm: 2250 });
  check(`khổ rộng ${wMm / 10}cm: diềm ${DO_DAY_DIEM_MM}mm`, doDayDiemMm(g) === DO_DAY_DIEM_MM, `${doDayDiemMm(g)}`);
}
check('khổ gốc 240cm: diềm 9mm mảnh hơn gốc', doDayDiemMm(posterGeom()) === 9);

// Vẽ khung khổ 225×1080: có lát diềm đáy dày đúng 9mm chạm đáy trang,
// họa tiết lát không bóp méo (tỉ lệ nguồn/đích bằng nhau).
const calls: number[][] = [];
const ctxGia = { drawImage: (...a: unknown[]) => calls.push(a.slice(1) as number[]), save() {}, restore() {}, fillRect() {}, fillStyle: '' };
const g = posterGeom({ posterWmm: 10800, posterHmm: 2250 });
veKhungIn(ctxGia, { width: 4096, height: 2048 }, g);
const latDay = calls.filter((c) => c.length === 8 && Math.abs(c[5] + c[7] - 2250) < 0.01 && Math.abs(c[7] - DO_DAY_DIEM_MM) < 0.01);
check('diềm đáy lát dày 9mm chạm đáy', latDay.length > 10, `${latDay.length}`);
check('lát diềm không bóp méo', latDay.every((c) => Math.abs(c[2] / c[6] - c[3] / c[7]) < 0.01));

console.log(`test-tim-nhat-diem-nho: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
