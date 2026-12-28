// Hai bản in vẽ cây như màn hình chính (28/12/2026): cùng thứ tự người,
// tâm đơn vị cha trên trung điểm tâm đơn vị con đầu–con cuối, đường rơi
// chạm tâm đơn vị vợ chồng của con, bus giữa khe đời, không đường chéo,
// hai bản in cho cùng tọa độ ô/đường nối.
import type { Member } from '../src/types/genealogy';
import { buildOrgTreeLayout } from '../src/utils/treeLayout';
import { layoutPoster, posterChosenOptions } from '../src/utils/posterLayout';
import { layoutRowPoster } from '../src/utils/posterRowLayout';
import { chooseRowOptions } from '../src/utils/printExport';
import { xepBanInVr6, diLaiLine } from '../src/features/in-moi/ban-in-vr6/kieuVr6';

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

const screen = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, 1, true);
const screenOrder = new Map<number, string[]>();
for (const c of screen.cards) {
  const a = screenOrder.get(c.member.doi) ?? [];
  a.push(c.member.id);
  screenOrder.set(c.member.doi, a);
}
// Thứ tự trái→phải trên màn hình theo x trong từng đời.
for (const [doi, ids] of screenOrder) {
  const sorted = [...screen.cards.filter((c) => c.member.doi === doi)]
    .sort((a, b) => a.x - b.x).map((c) => c.member.id);
  screenOrder.set(doi, sorted);
  void ids;
}

for (const [label, wMm, hMm] of [['240×480', 4800, 2400], ['480×960', 9600, 4800]] as const) {
  const size = { posterWmm: wMm, posterHmm: hMm, moiNguoiMotO: true };
  const poster = layoutPoster(members, posterChosenOptions(members, size)!);
  const row = layoutRowPoster(members, chooseRowOptions(members, size));
  check(`${label}: cả hai bản in vừa khổ`, poster.fits && row.fits);

  for (const [name, boxes, lines, spouse] of [
    ['phả đồ', poster.boxes, poster.lines, poster.spouseSegments],
    ['bản in gia phả', row.boxes, row.lines, row.spouseSegments],
  ] as const) {
    // Thứ tự người từng đời khớp màn hình chính.
    let orderOk = true;
    for (const [doi, ids] of screenOrder) {
      const got = boxes.filter((b) => b.doi === doi).sort((a, b) => a.x - b.x).map((b) => b.id);
      if (JSON.stringify(got) !== JSON.stringify(ids)) orderOk = false;
    }
    check(`${label} ${name}: thứ tự người khớp màn hình chính`, orderOk);

    const unitCx = (headId: string) => {
      const unit = boxes.filter((x) => x.id === headId || x.spouseOf === headId);
      return (Math.min(...unit.map((x) => x.x)) + Math.max(...unit.map((x) => x.x + x.w))) / 2;
    };
    // Nhánh thẳng xuống (28/12/2026): điểm giữa đoạn vợ chồng (đầu đoạn
    // dọc đầu tiên) nằm đúng trên trung điểm thanh ngang con, đường
    // xuống là một đoạn dọc thẳng, không gấp khúc ngang.
    let maxDev = 0;
    for (const line of lines) {
      if (!line.childIds.length) continue;
      const mid = (unitCx(line.childIds[0]) + unitCx(line.childIds[line.childIds.length - 1])) / 2;
      maxDev = Math.max(maxDev, Math.abs(line.segments[0].x1 - mid),
        Math.abs(line.segments[0].x1 - line.segments[0].x2));
    }
    check(`${label} ${name}: cha mẹ thẳng trên các con, không gấp khúc`, maxDev < 0.01, `lệch ${maxDev.toFixed(2)}mm`);

    // Đường rơi chạm tâm đơn vị con; bus giữa khe đời; không đường chéo.
    let dropOk = true, busOk = true, diag = 0;
    const boxById = new Map(boxes.map((b) => [b.id, b]));
    for (const line of lines) {
      for (const s of line.segments)
        if (Math.abs(s.x1 - s.x2) > 0.01 && Math.abs(s.y1 - s.y2) > 0.01) diag++;
      for (const id of line.childIds) {
        const kid = boxById.get(id)!;
        const drop = line.segments.find((s) => s.y2 >= kid.y - 0.01 && s.y2 <= kid.y + kid.h / 2 + 0.01 && Math.abs(s.x1 - s.x2) < 0.01 && Math.abs(s.x1 - unitCx(id)) < 0.01);
        if (!drop) dropOk = false;
      }
      const parent = boxById.get(line.parentId)!;
      const kidTop = Math.min(...line.childIds.map((id) => boxById.get(id)!.y));
      if (line.busY <= parent.y + parent.h || line.busY >= kidTop) busOk = false;
    }
    check(`${label} ${name}: đường rơi chạm tâm đơn vị con`, dropOk);
    check(`${label} ${name}: thanh ngang con nằm trong khe đời`, busOk);
    check(`${label} ${name}: không đường chéo`, diag === 0);

    // Đường vợ chồng cạnh→cạnh, không xuyên ô.
    const spouseOk = spouse.every((s) => s.x2 > s.x1 && Math.abs(s.y1 - s.y2) < 0.01
      && !boxes.some((b) => s.y1 > b.y + 0.01 && s.y1 < b.y + b.h - 0.01
        && Math.min(s.x2, b.x + b.w) - Math.max(s.x1, b.x) > 0.01));
    check(`${label} ${name}: đường vợ chồng cạnh-cạnh`, spouseOk);
  }

  // Hai bản in cùng máy bố cục: tọa độ ô theo id lệch nhau chỉ do phương
  // án chữ; thứ tự và quan hệ cha-con phải giống hệt.
  const rel = (lines: { parentId: string; childIds: string[] }[]) =>
    lines.map((l) => `${l.parentId}>${l.childIds.join(',')}`).sort().join('|');
  check(`${label}: hai bản in cùng quan hệ nối cha-con`, rel(poster.lines) === rel(row.lines));
}
// Đường bản in gia phả thật (Vr6, có ô ngang wideIds) cũng phải theo
// cùng máy bố cục: vừa khổ, thứ tự khớp màn hình, bus giữa khe đời.
{
  const vr = xepBanInVr6(members, { posterWmm: 4800, posterHmm: 2400, moiNguoiMotO: true }).layout;
  check('Vr6 240×480: vừa khổ', vr.fits, `${Math.round(vr.needW)}x${Math.round(vr.needH)}`);
  let orderOk = true;
  for (const [doi, ids] of screenOrder) {
    const got = vr.boxes.filter((b) => b.doi === doi).sort((a, b) => a.x - b.x).map((b) => b.id);
    if (JSON.stringify(got) !== JSON.stringify(ids)) orderOk = false;
  }
  check('Vr6: thứ tự người khớp màn hình chính', orderOk);
  const segs = diLaiLine(vr).flat();
  check('Vr6: không đường chéo', segs.every((s) => Math.abs(s.x1 - s.x2) < 0.01 || Math.abs(s.y1 - s.y2) < 0.01));
}
console.log(`test-in-theo-man-hinh-chinh: ${passed} đạt, ${failed} không đạt (${members.length} người)`);
if (failed) process.exit(1);
