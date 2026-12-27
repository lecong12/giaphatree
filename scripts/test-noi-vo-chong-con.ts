// Đường xuống con nối từ điểm giữa đoạn ngang nối vợ chồng của đúng
// người mẹ, thẳng tới trung điểm thanh ngang nối các con (27/12/2026).
import { layoutPoster } from '../src/utils/posterLayout';
import { layoutRowPoster } from '../src/utils/posterRowLayout';
import { diLaiLine } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { buildOrgTreeLayout } from '../src/utils/treeLayout';
import type { Member } from '../src/types/genealogy';

let failed = 0;
let passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1;
  else { failed += 1; console.error(`KHÔNG ĐẠT: ${name} ${extra}`); }
}
const gan = (a: number, b: number) => Math.abs(a - b) < 0.01;

const nguoi = (p: Partial<Member>): Member =>
  ({
    id: 'X', ho_ten: 'LÊ CÔNG X', doi: 5, thu_tu: 1, vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
    id_bo: '', id_me: '', id_chong: '', nam_sinh: '', ngay_mat: '', ngay_gio_am: '',
    trang_thai: 'da_mat', ghi_chu: '', thong_tin_chong: '', ...p,
  }) as unknown as Member;

// Chồng + vợ 1 (2 con) + vợ 2 (2 con) + 1 con chưa rõ mẹ.
const fam: Member[] = [
  nguoi({ id: 'A', ho_ten: 'LÊ CÔNG A' }),
  nguoi({ id: 'W1', ho_ten: 'NGUYỄN THỊ MỘT', vai_tro: 'vo_dau', gioi_tinh: 'Nữ', id_chong: 'A' }),
  nguoi({ id: 'W2', ho_ten: 'TRẦN THỊ HAI', vai_tro: 'vo_dau', gioi_tinh: 'Nữ', thu_tu: 2, id_chong: 'A' }),
  nguoi({ id: 'C1', doi: 6, id_bo: 'A', id_me: 'W1' }),
  nguoi({ id: 'C2', doi: 6, thu_tu: 2, id_bo: 'A', id_me: 'W1' }),
  nguoi({ id: 'C3', doi: 6, thu_tu: 3, id_bo: 'A', id_me: 'W2' }),
  nguoi({ id: 'C4', doi: 6, thu_tu: 4, id_bo: 'A', id_me: 'W2' }),
  nguoi({ id: 'C5', doi: 6, thu_tu: 5, id_bo: 'A', id_me: '' }),
];

for (const [ten, layout] of [
  ['phả đồ trực quan', layoutPoster(fam, { moiNguoiMotO: true })],
  ['bản in hàng ngang', layoutRowPoster(fam, { moiNguoiMotO: true })],
] as const) {
  const box = (id: string) => layout.boxes.find((b) => b.id === id)!;
  const cx = (id: string) => box(id).x + box(id).w / 2;
  const spouseY = box('A').y + box('A').h / 2;
  check(`${ten}: tách 2 nhà theo mẹ (con chưa rõ mẹ theo vợ 1)`,
    layout.lines.length === 2
    && layout.lines[0].childIds.join() === 'C1,C2,C5'
    && layout.lines[1].childIds.join() === 'C3,C4',
    JSON.stringify(layout.lines.map((l) => l.childIds)));
  const [l1, l2] = layout.lines;
  check(`${ten}: con vợ 1 nối từ giữa đoạn chồng–vợ 1`,
    gan(l1.segments[0].x1, (cx('A') + cx('W1')) / 2) && gan(l1.segments[0].y1, spouseY),
    `${l1.segments[0].x1},${l1.segments[0].y1}`);
  check(`${ten}: con vợ 2 nối từ giữa đoạn vợ 1–vợ 2`,
    gan(l2.segments[0].x1, (cx('W1') + cx('W2')) / 2) && gan(l2.segments[0].y1, spouseY),
    `${l2.segments[0].x1},${l2.segments[0].y1}`);
  for (const [i, l] of layout.lines.entries()) {
    const bus = l.segments[l.segments.length - 1 - l.childIds.length];
    const cham = l.segments[l.segments.length - 2 - l.childIds.length];
    check(`${ten} nhà ${i + 1}: vuông góc chạm trung điểm thanh ngang con`,
      gan(cham.x2, (bus.x1 + bus.x2) / 2) && gan(cham.y2, bus.y1)
      && l.segments.every((g) => gan(g.x1, g.x2) || gan(g.y1, g.y2)));
  }
  check(`${ten}: có 2 đoạn ngang vợ chồng kề nhau`,
    layout.spouseSegments.length === 2
    && gan((layout.spouseSegments[0].x1 + layout.spouseSegments[0].x2) / 2, l1.segments[0].x1)
    && gan((layout.spouseSegments[1].x1 + layout.spouseSegments[1].x2) / 2, l2.segments[0].x1));
}

// Bản in mới (Vr6) đi lại line từ layout hàng ngang: giữ nguyên điểm bắt đầu.
{
  const row = layoutRowPoster(fam, { moiNguoiMotO: true });
  const vr6 = diLaiLine(row);
  check('bản in mới: giữ điểm giữa đoạn vợ chồng',
    vr6.length === 2
    && gan(vr6[0][0].x1, row.lines[0].segments[0].x1)
    && gan(vr6[0][0].y1, row.lines[0].segments[0].y1)
    && gan(vr6[1][0].x1, row.lines[1].segments[0].x1));
}

// Màn hình cây.
{
  const tree = buildOrgTreeLayout(fam, new Set(), null, false, undefined, undefined, null, 1, true);
  const card = (id: string) => tree.cards.find((c) => c.member.id === id)!;
  const cx = (id: string) => card(id).x + card(id).width / 2;
  const drops = tree.connectors.filter((c) => c.kind === 'parent-drop');
  check('màn hình cây: đường xuống con vuông góc theo mẹ', drops.length >= 2 && drops.every((d) => gan(d.x1, d.x2) || gan(d.y1, d.y2)));
  const starts = drops.filter((d) => gan(d.y1, card('A').y + card('A').height / 2));
  check('màn hình cây: bắt đầu giữa đoạn vợ chồng, giữa chiều cao ô',
    starts.some((d) => gan(d.x1, (cx('A') + cx('W1')) / 2))
    && starts.some((d) => gan(d.x1, (cx('W1') + cx('W2')) / 2)));
  const buses = tree.connectors.filter((c) => c.kind === 'bus-bar');
  check('màn hình cây: vuông góc chạm trung điểm thanh ngang con',
    buses.length === 2 && buses.every((b) => drops.some((d) => gan(d.x2, (b.x1 + b.x2) / 2) && gan(d.y2, b.y1))));
}

// Không có vợ: thả từ đáy ô cha như cũ.
{
  const don: Member[] = [
    nguoi({ id: 'A' }),
    nguoi({ id: 'C1', doi: 6, id_bo: 'A' }),
    nguoi({ id: 'C2', doi: 6, thu_tu: 2, id_bo: 'A' }),
  ];
  const row = layoutRowPoster(don, { moiNguoiMotO: true });
  const a = row.boxes.find((b) => b.id === 'A')!;
  check('không vợ: thả từ đáy ô cha',
    gan(row.lines[0].segments[0].x1, a.x + a.w / 2)
    && gan(row.lines[0].segments[0].y1, a.y + a.h));
}

console.log(`test-noi-vo-chong-con: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
