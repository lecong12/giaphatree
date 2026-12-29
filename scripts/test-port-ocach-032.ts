// Lệnh 032: các tùy chọn riêng cho bản họ Nguyễn Ô Cách khi port từ -three.
// - Khung in có sẵn chữ (VITE_KHUNG_IN_CO_SAN_CHU) thì không vẽ chữ đè.
// - Chữ huy hiệu riêng (VITE_CHU_HUY_HIEU).
// - Bảng "Tiến độ xác nhận" có nút cho Admin.
// Mặc định (không đặt biến) app chạy y như trước 032.
import { readFileSync } from 'node:fs';
import { drawPosterTitle, duongKhungIn } from '../src/utils/posterDraw';
import { posterGeom } from '../src/utils/posterLayout';
import { genLabelCx, KHUNG_IN_CO_SAN_CHU, POSTER_KHUNG_GEMINI_CAM } from '../src/utils/posterLayout';
import type { Member } from '../src/types/genealogy';

let failed = 0;
let passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1;
  else {
    failed += 1;
    console.error(`KHÔNG ĐẠT: ${name} ${extra}`);
  }
}

function fakeCtx() {
  const texts: string[] = [];
  const fills: Array<[number, number, number, number]> = [];
  const ctx = {
    font: '', textAlign: '', textBaseline: '', fillStyle: '',
    measureText: (t: string) => ({ width: t.length * 5 }),
    fillText: (t: string) => { texts.push(t); },
    globalCompositeOperation: 'source-over',
    fillRect: (x: number, y: number, w: number, h: number) => { if (ctx.globalCompositeOperation !== 'multiply') fills.push([x, y, w, h]); },
    beginPath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    closePath: () => undefined,
    fill: () => { fills.push([0, 0, 0, 0]); },
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    scale: () => undefined,
    rotate: () => undefined,
    drawImage: () => undefined,
  };
  return { ctx, texts, fills };
}
const members = [{ id: 'D1', ho_ten: 'Nguyễn Văn A', doi: 1 } as unknown as Member];

const a = fakeCtx();
drawPosterTitle(a.ctx, members, { ten_ho: 'Nguyễn' });
check('mặc định vẫn vẽ tiêu đề cuộn thư', a.texts.join('').includes('GIAPHẢDÒNGTỘC'));
check('mặc định vẫn vẽ "HỌ NGUYỄN"', a.texts.join('').includes('HỌNGUYỄN'));
check('mặc định vẫn vẽ câu đối', a.texts.length > 10, `số chữ ${a.texts.length}`);

const b = fakeCtx();
drawPosterTitle(b.ctx, members, {
  ten_ho: 'MẪU',
  cau_doi_trai: 'Phúc Đức Tổ Tiên Gieo Trồng Từ Kiếp Trước',
  cau_doi_phai: 'Nhân Tâm Con Cháu Bồi Đắp Mãi Về Sau',
  khungCoSanChu: true,
});
check('khung có sẵn chữ + cài đặt mặc định: giữ nguyên chữ gốc', b.texts.length === 0 && b.fills.length === 0,
  `số chữ ${b.texts.length}, số mảng phủ ${b.fills.length}`);

const c = fakeCtx();
drawPosterTitle(c.ctx, members, {
  ten_ho: 'Lê Công',
  cau_doi_trai: 'Tổ tiên tích đức ngàn năm thịnh',
  cau_doi_phai: 'Con cháu thảo hiền vạn đại vinh',
  khungCoSanChu: true,
}, posterGeom(), { naturalWidth: 4096, naturalHeight: 2048 });
check('khung có sẵn chữ + tên họ riêng: vẽ HỌ LÊ CÔNG', c.texts.join('').includes('HỌLÊCÔNG'), c.texts.join(' | '));
check('khung có sẵn chữ + câu đối riêng: vẽ cả hai câu mới',
  ['Tổ', 'Thịnh', 'Con', 'Vinh'].every((w) => c.texts.includes(w)), c.texts.join(' | '));
check('chữ tùy biến không phủ mảng phẳng che hoa văn', c.fills.length === 0, `số mảng phủ ${c.fills.length}`);

const d = fakeCtx();
drawPosterTitle(d.ctx, members, {
  ten_ho: 'MẪU',
  cau_doi_trai: 'Câu trái riêng',
  cau_doi_phai: 'Nhân Tâm Con Cháu Bồi Đắp Mãi Về Sau',
  khungCoSanChu: true,
}, posterGeom(), { naturalWidth: 4096, naturalHeight: 2048 });
check('chỉ đổi một câu đối: chỉ thay bên trái, giữ nguyên tiêu đề và câu phải gốc trong khung',
  !d.texts.join('').includes('GIAPHẢ') && d.texts.includes('Riêng') && !d.texts.includes('Nhân') && d.fills.length === 0,
  d.texts.join(' | '));
check('luôn nạp khung gốc nguyên vẹn, không khung trống inpaint',
  duongKhungIn({ ten_ho: 'Lê Công' }, true).every((u) => u.startsWith('/images/print-frame')));

// Khung Gemini: nhãn Đời ở tầm chữ câu đối in sẵn dời sang phải chữ (kiểm
// đầy đủ bằng VITE_KHUNG_IN_CO_SAN_CHU=1 node scripts/kiem-*.mjs).
check('biến khung có sẵn chữ đọc đúng boolean', typeof KHUNG_IN_CO_SAN_CHU === 'boolean');
check('nhãn Đời dời phải khi khung có sẵn chữ, ngoài vùng câu đối về x 120',
  KHUNG_IN_CO_SAN_CHU
    ? genLabelCx(280) === 138 && genLabelCx(900) === 120
    : genLabelCx(280) === 120 && genLabelCx(900) === 120);
check('vùng chữ in sẵn khung Gemini đủ 2 cột, đáy y 373',
  POSTER_KHUNG_GEMINI_CAM.length === 2 && POSTER_KHUNG_GEMINI_CAM.every((c) => c.y1 === 373 && c.x1 > c.x0));

const pe = readFileSync('src/utils/printExport.ts', 'utf8');
check('printExport đọc VITE_KHUNG_IN_CO_SAN_CHU', pe.includes('VITE_KHUNG_IN_CO_SAN_CHU'));
check('bản phả đồ truyền khungCoSanChu', /drawPoster\([^;]*khungCoSanChu/.test(pe));
// Lệnh 056: thẻ bản in nhà thờ vẽ theo kiểu mới (in-moi/ban-in-vr6/xuatAnhVr6.ts).
const anhMoi = readFileSync('src/features/in-moi/ban-in-vr6/xuatAnhVr6.ts', 'utf8');
check('bản in nhà thờ truyền khungCoSanChu', pe.includes("import('../features/in-moi/ban-in-vr6/xuatAnhVr6')") && /khungCoSanChu: KHUNG_IN_CO_SAN_CHU/.test(anhMoi));

const app = readFileSync('src/App.tsx', 'utf8');
check('huy hiệu đọc VITE_CHU_HUY_HIEU', app.includes('VITE_CHU_HUY_HIEU'));
check('huy hiệu vẫn lấy chữ đầu Tên họ khi trống', app.includes("charAt(0).toUpperCase()"));
// Lệnh 037: nút khiên trên thanh trên cùng đã bỏ; nút Tiến độ nằm trong hộp
// Xác nhận, cho cả Admin và Thành viên (Thành viên chỉ xem; kiểm ở test 037).
check('có lối mở Tiến độ xác nhận', app.includes('setConfirmationProgressOpen(true)'));
check('có hộp ConfirmationProgressModal', app.includes('<ConfirmationProgressModal'));
check('phần duyệt trong bảng Tiến độ chỉ dành cho Admin', app.includes("isAdmin={store.role === 'admin'}"));

const env = readFileSync('.env.example', 'utf8');
check('.env.example có VITE_CHU_HUY_HIEU', env.includes('VITE_CHU_HUY_HIEU='));
check('.env.example có VITE_KHUNG_IN_CO_SAN_CHU', env.includes('VITE_KHUNG_IN_CO_SAN_CHU='));

console.log(`test-port-ocach-032: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
