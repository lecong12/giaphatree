// Phả đồ trực quan hiển thị khác bản in gia phả (28/12/2026): ô nền màu
// nhạt theo vai trò + chú thích, không dải nền xen kẽ đời; bản in gia phả (Vr6)
// giữ nguyên nền trắng ngà/xám, không bị đổi theo.
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions, personTextLines, textWidthMm } from '../src/utils/posterLayout';
import { drawPoster, nenOTrucQuan } from '../src/utils/posterDraw';
import { xepBanInVr6 } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { veBanInVr6 } from '../src/features/in-moi/ban-in-vr6/veVr6';
import { NEN_O_CON_SONG, NEN_O_DA_MAT } from '../src/utils/trangThaiHienThi';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, x = '') => { if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${x}`); } };
let seq = 0;
const mk = (p: Partial<Member>): Member => ({
  id: `m${++seq}`, ho_ten: 'Lê Công Văn Đức', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
  doi: 1, id_bo: '', id_chong: '', thu_tu: seq, trang_thai: 'con_song', nam_sinh: '1950',
  ngay_mat: '', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '',
  hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
  chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
  hien_thi_in: true, ...p,
} as Member);

const to = mk({ doi: 1, trang_thai: 'da_mat' });
const members = [
  to,
  mk({ doi: 1, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: to.id, ho_ten: 'Thị Đà', trang_thai: 'da_mat' }),
  mk({ doi: 2, id_bo: to.id, ho_ten: 'Lê Công Nền' }),
  mk({ doi: 2, vai_tro: 'con_gai', gioi_tinh: 'Nu', id_bo: to.id, ho_ten: 'Lê Thị Mai' }),
];
members.push(mk({ doi: 2, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: members[2].id, ho_ten: 'Bùi Thị Việt' }));
members.push(mk({ doi: 3, id_bo: members[2].id, ho_ten: 'Lê Công Cháu' }));

check('nền nam hồng nhạt', nenOTrucQuan(members[2]) === '#fde8e8');
check('nền con gái xanh nhạt', nenOTrucQuan(members[3]) === '#e3ebff');
check('nền vợ tím nhạt', nenOTrucQuan(members[4]) === '#f1e4fd');
check('đã mất vẫn xám nhẹ', nenOTrucQuan(to) === NEN_O_DA_MAT);

function fakeCtx() {
  const fills: string[] = []; const texts: string[] = []; const fillRects: string[] = [];
  const ctx: Record<string, unknown> = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', lineCap: '',
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, drawImage() {},
    beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, closePath() {}, rect() {}, stroke() {},
    fill() { fills.push(String(ctx.fillStyle)); },
    fillRect() { fillRects.push(String(ctx.fillStyle)); },
    fillText(t: string) { texts.push(t); },
    setLineDash() {}, measureText: (t: string) => ({ width: t.length * 2 }),
  };
  return { ctx, fills, texts, fillRects };
}

const pc = posterChosenOptions(members, { w: 2400, h: 4800 });
const lp = layoutPoster(members, { ...pc, stretch: true });
const a = fakeCtx();
drawPoster(a.ctx, lp, members, null, '28/12/2026');
check('phả đồ có nền màu theo vai trò', ['#fde8e8', '#e3ebff'].every((c) => a.fills.includes(c)), a.fills.join(','));
check('phả đồ không dải nền xanh xám xen kẽ đời', !a.fillRects.some((c) => c === '#efe6cf' || c === '#e7ecf3'));
check('phả đồ có chú thích', a.texts.includes('Vợ/dâu') && a.texts.some((t) => t.includes('Đã mất')));

const { layout: lv } = xepBanInVr6(members, { w: 2400, h: 4800 });
const b = fakeCtx();
veBanInVr6(b.ctx, lv, members, null, {});
check('bản in gia phả giữ nền trắng ngà', b.fills.includes(NEN_O_CON_SONG));
check('bản in gia phả không nền màu trực quan', !b.fills.some((c) => ['#fde8e8', '#e3ebff', '#f1e4fd'].includes(c)));
check('bản in gia phả không dải đời trực quan', !b.fillRects.some((c) => c === '#efe6cf' || c === '#e7ecf3'));

// Tên dài: nguyên từ một dòng ở cỡ chữ chung, ô tự nới, không cắt THAN/H.
const dai = mk({ doi: 7, ho_ten: 'Lê Công Thanhthanhthanh' });
const dong = personTextLines(dai, [], 12, { moiNguoiMotO: true });
check('từ dài hiện nguyên một dòng', dong.some((l) => l.text === 'THANHTHANHTHANH'), dong.map((l) => l.text).join('/'));
check('không từ nào bị tách dòng', !dong.some((l) => l.text === 'THAN' || l.text === 'H'));
check('dòng dài giữ cỡ chữ chung, không co riêng', dong.filter((l) => l.kind === 'main').every((l) => Math.abs(l.fontMm - dong[0].fontMm) < 0.001));

console.log(`test-pha-do-truc-quan-rieng: ${passed} đạt, ${failed} lỗi`);
if (failed) process.exit(1);
