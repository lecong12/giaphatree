// Viền ô tô cùng màu chữ trong ô (28/12/2026): nam đỏ, vợ tím nhạt, con gái xanh dương.
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions } from '../src/utils/posterLayout';
import { layoutRowPoster, measureRowPoster } from '../src/utils/posterRowLayout';
import { drawPoster, mauChuTheoVaiTro } from '../src/utils/posterDraw';
import { drawRowPoster } from '../src/utils/posterRowDraw';
import { xepBanInVr6 } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { veBanInVr6 } from '../src/features/in-moi/ban-in-vr6/veVr6';
import { roleColors } from '../src/utils/roleColors';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, x = '') => { if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${x}`); } };
let seq = 0;
const mk = (p: Partial<Member>): Member => ({
  id: `m${++seq}`, ho_ten: 'Lê Công Văn Đức', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
  doi: 1, id_bo: '', id_chong: '', thu_tu: seq, trang_thai: 'da_mat', nam_sinh: '1900',
  ngay_mat: '1970', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '',
  hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
  chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
  hien_thi_in: true, ...p,
} as Member);

const to = mk({ doi: 1 });
const members = [
  to,
  mk({ doi: 1, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: to.id, ho_ten: 'Thị Đà' }),
  mk({ doi: 2, id_bo: to.id, ho_ten: 'Lê Công Nền' }),
  mk({ doi: 2, vai_tro: 'con_gai', gioi_tinh: 'Nu', id_bo: to.id, ho_ten: 'Lê Thị Mai' }),
];
members.push(mk({ doi: 2, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: members[2].id, ho_ten: 'Bùi Thị Việt' }));

check('màu nam đỏ', mauChuTheoVaiTro('xuat_dinh') === '#e60000');
check('màu vợ tím nhạt', mauChuTheoVaiTro('vo_dau') === '#9333ea');
check('màu con gái xanh', mauChuTheoVaiTro('con_gai') === '#0000cc');
for (const vt of ['xuat_dinh', 'vo_dau', 'con_gai'] as const) {
  const c = roleColors(vt);
  check(`trang chính ${vt} viền khớp chữ`, c.borderClass.replace('border-', '') === c.nameTextClass.replace('text-', ''), `${c.borderClass} vs ${c.nameTextClass}`);
}

// Ctx giả ghi lại màu stroke của từng hình chữ nhật ô.
function fakeCtx() {
  const rects: { x: number; y: number; w: number; h: number; stroke: string }[] = [];
  let cur: { x: number; y: number; w: number; h: number } | null = null;
  const ctx: Record<string, unknown> = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', lineCap: '',
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, fillRect() {}, drawImage() {}, beginPath() { cur = null; },
    moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, closePath() {}, fill() {}, fillText() {},
    setLineDash() {}, measureText: (t: string) => ({ width: t.length * 2 }),
    rect(x: number, y: number, w: number, h: number) { cur = { x, y, w, h }; },
    stroke() { if (cur) rects.push({ ...cur, stroke: String(ctx.strokeStyle) }); },
  };
  return { ctx, rects };
}

function kiemTra(label: string, boxes: { x: number; y: number; w: number; h: number; member: Member }[], draw: (ctx: unknown) => void) {
  const { ctx, rects } = fakeCtx();
  draw(ctx);
  for (const box of boxes) {
    const r = rects.find((q) => Math.abs(q.x - box.x) < 0.01 && Math.abs(q.y - box.y) < 0.01 && Math.abs(q.w - box.w) < 0.01 && Math.abs(q.h - box.h) < 0.01);
    check(`${label}: ô ${box.member.ho_ten} viền = màu chữ`, !!r && r.stroke === mauChuTheoVaiTro(box.member.vai_tro), r?.stroke ?? 'không thấy ô');
  }
}

const pc = posterChosenOptions(members, { w: 2400, h: 4800 });
const lp = layoutPoster(members, { ...pc, stretch: true });
kiemTra('phả đồ', lp.boxes, (ctx) => drawPoster(ctx, lp, members, null, '28/12/2026'));

const mr = measureRowPoster(members, { w: 2400, h: 4800 });
const lr = layoutRowPoster(members, mr.chosen);
kiemTra('bản in gia phả', lr.boxes, (ctx) => drawRowPoster(ctx, lr, members, null, '28/12/2026'));

const { layout: lv } = xepBanInVr6(members, { w: 2400, h: 4800 });
kiemTra('bản in Vr6/PDF', lv.boxes, (ctx) => veBanInVr6(ctx, lv, members, null, {}));

console.log(`test-vien-o-theo-mau-chu: ${passed} đạt, ${failed} lỗi`);
if (failed) process.exit(1);
