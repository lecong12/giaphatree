// Đường nối bản in mảnh một màu xám đen, thẳng tới trung điểm thanh
// ngang nối con; ô chiều cao cố định, chữ nhiều tự co (27/12/2026).
import { readFileSync } from 'node:fs';
import {
  boxHeightChuanMm, boxHeightMm, fontMainMm, layoutPoster, personTextLines, textWidthMm, HE_SO_CAO_DONG, DEM_DOC_O_MM,
} from '../src/utils/posterLayout';
import { POSTER_LINE_COLOR, ROW_GAPS, ROW_LINE_COLORS, layoutRowPoster } from '../src/utils/posterRowLayout';
import { VR6, diLaiLine } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import type { Member } from '../src/types/genealogy';

let failed = 0;
let passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1;
  else { failed += 1; console.error(`KHÔNG ĐẠT: ${name} ${extra}`); }
}

check('nét nối hàng ngang mảnh 0,45mm', ROW_GAPS.lineWidth === 0.45);
check('nét nối bản in mới mảnh 0,55mm', VR6.lineWidth === 0.55);
check('một màu xám đen, không tô màu',
  POSTER_LINE_COLOR === '#8a8178'
  && Object.values(ROW_LINE_COLORS).flat().every((c) => c === POSTER_LINE_COLOR)
  && VR6.lineColor === POSTER_LINE_COLOR);
const draw = readFileSync('src/utils/posterDraw.ts', 'utf8');
check('phả đồ trực quan nét mảnh xám đen',
  draw.includes('ctx.lineWidth = 0.55') && draw.includes("ctx.strokeStyle = '#8a8178'"));

const nguoi = (p: Partial<Member>): Member =>
  ({
    id: 'X', ho_ten: 'LÊ CÔNG KIẾM', doi: 8, thu_tu: 1, vai_tro: 'con_trai', gioi_tinh: 'nam',
    id_bo: 'B', id_me: '', id_chong: '', nam_sinh: '', ngay_mat: '', ngay_gio_am: '',
    trang_thai: 'da_mat', ghi_chu: '', thong_tin_chong: '', ...p,
  }) as unknown as Member;

const innerW = 24;
const ngan = nguoi({});
const dai = nguoi({
  ho_ten: 'HOÀNG THỊ ÁNH NGUYỆT MINH CHÂU', vai_tro: 'vo_dau', gioi_tinh: 'nu',
  nam_sinh: '1940', ngay_mat: '1968',
});
check('ô tên dài tự cao thêm, ô thường giữ chiều cao chuẩn',
  boxHeightMm(dai, [], innerW + 3) > boxHeightMm(ngan, [], innerW + 3)
  && boxHeightMm(ngan, [], innerW + 3) === boxHeightChuanMm(ngan, []));
const lines = personTextLines(dai, [], innerW, { moiNguoiMotO: true });
const totalH = DEM_DOC_O_MM + lines.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * HE_SO_CAO_DONG) + l.gapBeforeMm, 0);
check('chữ nhiều vừa chiều cao ô đã tự nới', totalH <= boxHeightMm(dai, [], innerW + 3) + 0.01,
  `${totalH.toFixed(2)} > ${boxHeightMm(dai, [], innerW + 3).toFixed(2)}`);
check('cỡ chữ giữ nguyên cỡ chung nhóm đời, không co riêng', Math.max(...lines.map((l) => l.fontMm)) === fontMainMm(6));
check('không dòng nào tràn bề ngang ô',
  lines.every((l) => textWidthMm(l.text, l.fontMm) <= innerW + 0.01));
check('không cắt chữ', lines.map((l) => l.text).join(' ').includes('HOÀNG')
  && lines.some((l) => l.kind === 'life'));

const fam: Member[] = [
  nguoi({ id: 'A', ho_ten: 'LÊ CÔNG A', doi: 5, id_bo: '' }),
  nguoi({ id: 'W', ho_ten: 'NGUYỄN THỊ B', doi: 5, vai_tro: 'vo_dau', gioi_tinh: 'nu', id_bo: '', id_chong: 'A' }),
  nguoi({ id: 'C1', ho_ten: 'LÊ CÔNG C1', doi: 6, id_bo: 'A', id_me: 'W' }),
  nguoi({ id: 'C2', ho_ten: 'LÊ CÔNG C2', doi: 6, thu_tu: 2, id_bo: 'A', id_me: 'W' }),
  nguoi({ id: 'C3', ho_ten: 'LÊ CÔNG C3', doi: 6, thu_tu: 3, id_bo: 'A', id_me: 'W' }),
];
for (const [ten, ls] of [
  ['phả đồ', layoutPoster(fam, { moiNguoiMotO: true }).lines],
  ['bản in hàng ngang', layoutRowPoster(fam, { moiNguoiMotO: true }).lines],
] as const) {
  const l = ls[0];
  const bus = l.segments[l.segments.length - 1 - l.childIds.length];
  const cham = l.segments[l.segments.length - 2 - l.childIds.length];
  check(`${ten}: vuông góc chạm trung điểm thanh ngang con, không chéo`,
    Math.abs(cham.x2 - (bus.x1 + bus.x2) / 2) < 0.01
    && Math.abs(cham.y2 - bus.y1) < 0.01
    && l.segments.every((g) => Math.abs(g.x1 - g.x2) < 0.01 || Math.abs(g.y1 - g.y2) < 0.01));
}
const vr6 = diLaiLine(layoutRowPoster(fam, { moiNguoiMotO: true }))[0];
check('bản in mới: vuông góc chạm trung điểm, không chéo',
  vr6.every((g) => Math.abs(g.x1 - g.x2) < 0.01 || Math.abs(g.y1 - g.y2) < 0.01)
  && vr6.some((g) => Math.abs(g.x2 - (vr6[vr6.length - 4].x1 + vr6[vr6.length - 4].x2) / 2) < 0.01));

console.log(`test-duong-noi-o-co-dinh: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
