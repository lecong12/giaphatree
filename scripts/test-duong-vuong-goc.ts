// Đường nối vuông góc, không chéo; cây lấp đầy khổ lớn (27/12/2026).
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions } from '../src/utils/posterLayout';
import { layoutRowPoster } from '../src/utils/posterRowLayout';
import { chooseRowOptions } from '../src/utils/printExport';
import { diLaiLine, xepBanInVr6 } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { buildOrgTreeLayout } from '../src/utils/treeLayout';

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
const members: Member[] = [];
const root = mk({ doi: 1 });
members.push(root, mk({ vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: root.id, ho_ten: 'Nguyễn Thị Hoa' }));
let frontier = [root];
const soDinh: Record<number, number> = { 2: 2, 3: 4, 4: 7, 5: 12, 6: 20, 7: 32, 8: 48, 9: 64, 10: 80, 11: 96, 12: 110, 13: 120 };
for (let doi = 2; doi <= 13; doi++) {
  const next: Member[] = [];
  for (let i = 0; i < soDinh[doi]; i++) {
    const son = mk({ doi, id_bo: frontier[i % frontier.length].id });
    members.push(son);
    if (doi <= 12) members.push(mk({ vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi, id_chong: son.id, ho_ten: 'Trần Thị Lan' }));
    next.push(son);
  }
  frontier = next;
}
type Seg = { x1: number; y1: number; x2: number; y2: number };
const cheo = (segs: Seg[]) => segs.filter((s) => Math.abs(s.x1 - s.x2) > 0.01 && Math.abs(s.y1 - s.y2) > 0.01).length;

for (const [label, wMm, hMm] of [['240×480', 4800, 2400], ['480×960', 9600, 4800]] as const) {
  const o = { posterWmm: wMm, posterHmm: hMm, moiNguoiMotO: true };
  const po = posterChosenOptions(members, o)!;
  const pl = layoutPoster(members, po);
  const rl = layoutRowPoster(members, chooseRowOptions(members, o));
  const vr = xepBanInVr6(members, o).layout;
  console.log(`${label}: phả đồ ${Math.round(pl.needW)}×${Math.round(pl.needH)}/${Math.round(pl.haveW)}×${Math.round(pl.haveH)}`
    + ` hàng ngang ${Math.round(rl.needW)}×${Math.round(rl.needH)}/${Math.round(rl.haveW)}×${Math.round(rl.haveH)}`);
  check(`${label} phả đồ: không đường chéo`, cheo(pl.lines.flatMap((l) => l.segments)) === 0);
  check(`${label} hàng ngang: không đường chéo`, cheo(rl.lines.flatMap((l) => l.segments)) === 0);
  check(`${label} bản in mới: không đường chéo`, cheo(diLaiLine(vr).flat()) === 0);
  check(`${label} phả đồ: khe đời ngắn, đoạn trên đầu ô con ≤24mm`, Math.max(...Object.values(pl.lineGapByDoi)) <= 18 * (hMm / 1200) + 12, `${Math.max(...Object.values(pl.lineGapByDoi))}`);
  check(`${label} hàng ngang: khe đời ngắn`, Math.max(...Object.values(rl.gapHeights)) <= 18 * (hMm / 1200) + 12, `${Math.max(...Object.values(rl.gapHeights))}`);
  check(`${label}: vừa khổ`, pl.fits && rl.fits);
}
const tree = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, 1, true);
check('màn hình cây: không đường chéo', cheo(tree.connectors) === 0, `${cheo(tree.connectors)}`);
console.log(`test-duong-vuong-goc: ${passed} đạt, ${failed} không đạt (${members.length} người)`);
if (failed) process.exit(1);
