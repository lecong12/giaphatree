// Bố cục mỗi người một ô: chồng trái, vợ phải (vợ 1 trước vợ 2), anh chị
// trước em, con bác trước con chú, đường ngang vợ chồng + đường dọc xuống con.
import { buildOrgTreeLayout, CARD_WIDTH, ROOT_SCALE, familyCardHeight, moNhanhCon } from '../src/utils/treeLayout';
import { layoutPoster } from '../src/utils/posterLayout';
import { layoutRowPoster } from '../src/utils/posterRowLayout';
import type { Member } from '../src/types/genealogy';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, extra = '') => {
  if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${extra}`); }
};

const base = {
  gioi_tinh: 'Nam', id_chong: '', id_me: '', trang_thai: 'con_song',
  nam_sinh: null, ngay_mat: null, ngay_gio_am: '', xac_nhan: '', ghi_chu: '',
} as unknown as Member;
const p = (id: string, doi: number, id_bo: string, thu_tu: number, extra: Partial<Member> = {}): Member =>
  ({ ...base, id, ho_ten: `NGƯỜI ${id}`, doi, id_bo, thu_tu, vai_tro: 'xuat_dinh', ...extra } as Member);
const wife = (id: string, doi: number, id_chong: string, thu_tu: number): Member =>
  p(id, doi, '', thu_tu, { vai_tro: 'vo_dau', gioi_tinh: 'Nữ', id_chong });

// Cụ tổ 2 vợ; anh cả B1 (2 vợ, con C1A/C1B), em B2 (1 vợ, con C2A), em gái G1.
const members: Member[] = [
  p('A', 1, '', 1), wife('AW2', 1, 'A', 2), wife('AW1', 1, 'A', 1),
  p('B2', 2, 'A', 2, { id_me: 'AW1' }), p('B1', 2, 'A', 1, { id_me: 'AW1' }),
  p('G1', 2, 'A', 3, { vai_tro: 'con_gai', gioi_tinh: 'Nữ', id_me: 'AW2' }),
  wife('B1W2', 2, 'B1', 2), wife('B1W1', 2, 'B1', 1), wife('B2W1', 2, 'B2', 1),
  p('C2A', 3, 'B2', 1, { id_me: 'B2W1' }),
  p('C1B', 3, 'B1', 2, { id_me: 'B1W1' }), p('C1A', 3, 'B1', 1, { id_me: 'B1W1' }),
  // Con dâu chưa rõ chồng, nối theo Cha B2.
  p('D1', 3, 'B2', 2, { vai_tro: 'vo_dau', gioi_tinh: 'Nữ' }),
];
const layout = buildOrgTreeLayout(members, new Set(), null, false, undefined, undefined, null, 1, true);
const card = (id: string) => layout.cards.find((c) => c.member.id === id);
const cx = (id: string) => { const c = card(id)!; return c.x + c.width / 2; };

check('mỗi người một ô (13 người = 13 ô)', layout.cards.length === 13, `có ${layout.cards.length}`);
// Phối ngẫu có ô riêng bên phải thì ô người chính không chứa dòng vợ
// nữa — không lặp tên hai chỗ (Tịnh Bà trong ô Lê Công Mao + ô tím
// riêng, anh chốt 01/01/2027); mỗi người xuất hiện đúng một lần.
check('ô chồng không lặp tên vợ đã có ô riêng',
  layout.cards.every((c) => c.wives.length === 0),
  layout.cards.filter((c) => c.wives.length).map((c) => c.member.id).join(','));
check('mỗi người hiện đúng một lần trên cây',
  new Set(layout.cards.map((c) => c.member.id)).size === 13 &&
  layout.cards.reduce((s, c) => s + 1 + c.wives.length, 0) === 13);
check('chồng trái vợ phải', cx('A') < cx('AW1') && cx('B1') < cx('B1W1'));
check('vợ 1 trước vợ 2', cx('AW1') < cx('AW2') && cx('B1W1') < cx('B1W2'));
check('anh trước em, em gái sau', cx('B1') < cx('B2') && cx('B2') < cx('G1'));
check('con bác trước con chú', cx('C1A') < cx('C1B') && cx('C1B') < cx('C2A'));
check('con dâu chưa rõ chồng có ô riêng', Boolean(card('D1')));
// Vợ chồng ngang hàng trang chính (28/12/2026): cùng y, cùng rộng/cao,
// kể cả NGÀI ĐẦU HỌ (thẻ phóng 2x) với vợ; đường nối ngang giữa chiều cao thẻ.
for (const [h, w] of [['A','AW1'],['A','AW2'],['B1','B1W1'],['B1','B1W2'],['B2','B2W1']] as const) {
  const a = card(h)!, b = card(w)!;
  check(`vợ chồng ${h}-${w} ngang hàng cùng cỡ`,
    a.y === b.y && a.width === b.width && a.height === b.height,
    `${a.y}/${a.width}x${a.height} vs ${b.y}/${b.width}x${b.height}`);
}

// Thẻ thủy tổ bỏ bảng hai con rồng (28/12/2026): chỉ dải Đời 1 + họ tên
// như thẻ thường phóng 2x, không cộng chiều cao dải rồng; vợ cùng cỡ.
{
  const a = card('A')!, b1 = card('B1')!;
  check('thẻ thủy tổ rộng 2x thẻ thường', a.width === CARD_WIDTH * ROOT_SCALE, `${a.width}`);
  check('thẻ thủy tổ cao đúng 2x thẻ thường (không dải rồng)',
    a.height === b1.height * ROOT_SCALE, `${a.height} vs ${b1.height * ROOT_SCALE}`);
}

// Nền xám người đã mất nằm gọn trong ô (28/12/2026): chiều cao thẻ
// phải đủ header + đệm thân + dòng chính min-h 35px, không tràn đáy.
{
  const daMat = p('DM', 9, '', 7, { trang_thai: 'da_mat' });
  check('thẻ đã mất không năm: cao đủ chứa khối xám', familyCardHeight(daMat, [], false) >= 24 + 8 + 35,
    `${familyCardHeight(daMat, [], false)}`);
  const coNam = p('CN', 9, '', 7, { trang_thai: 'da_mat', nam_sinh: '1930', ngay_mat: '2000' });
  check('thẻ đã mất có năm: cao đủ chứa khối xám', familyCardHeight(coNam, [], false) >= 24 + 8 + 35,
    `${familyCardHeight(coNam, [], false)}`);
}

// Huy hiệu "+N con" bấm xổ con (28/12/2026): đang thu -> hiện con;
// bấm tiếp -> xổ đời cháu; không bao giờ thu làm trống cây.
{
  const thu = new Set(['A', 'B1', 'B2']);
  const mo1 = moNhanhCon(thu, 'A', members);
  check('bấm + xổ con đời 2', !mo1.has('A') && mo1.has('B1'));
  const lay1 = buildOrgTreeLayout(members, mo1, null, false, undefined, undefined, null, 1, true);
  check('xổ xong thấy con B1/B2, chưa thấy cháu C1A',
    lay1.cards.some((c) => c.member.id === 'B1') && !lay1.cards.some((c) => c.member.id === 'C1A'));
  const mo2 = moNhanhCon(mo1, 'A', members);
  const lay2 = buildOrgTreeLayout(members, mo2, null, false, undefined, undefined, null, 1, true);
  check('bấm tiếp xổ đời cháu C1A/C2A, cây không trống',
    lay2.cards.some((c) => c.member.id === 'C1A') && lay2.cards.length > lay1.cards.length);
  const mo3 = moNhanhCon(mo2, 'A', members);
  check('bấm nữa không thu lại', mo3.size <= mo2.size && !mo3.has('A'));
  const cardA = lay1.cards.find((c) => c.member.id === 'A')!;
  check('số con trực tiếp của A đúng', cardA.childrenCount === 3, `${cardA.childrenCount}`);
}

// Đường ngang nối vợ chồng.
const spouse = layout.connectors.filter((l) => l.kind === 'spouse');
check('có đường ngang vợ chồng', spouse.length === 5 && spouse.every((l) => l.y1 === l.y2 && l.x2 > l.x1),
  `có ${spouse.length}`);
check('đường phối ngẫu ở giữa chiều cao thẻ',
  spouse.every((l) => {
    const wifeId = l.id.split('-').pop()!;
    const c = card(wifeId)!;
    return Math.abs(l.y1 - (c.y + c.height / 2)) < 0.01;
  }));
// Đường dọc từ giữa cặp vợ chồng xuống con + bus ngang + drop vào từng con.
const drop = layout.connectors.find((l) => l.id === 'pdrop-B1-1');
check('đường dọc từ giữa vợ chồng B1', Boolean(drop) && Math.abs(drop!.x1 - (cx('B1') + cx('B1W1')) / 2) < 1,
  drop ? `x=${drop.x1}` : 'thiếu');
check('có bus ngang và drop xuống từng con',
  layout.connectors.some((l) => l.id === 'bus-B1-1') &&
  layout.connectors.some((l) => l.id === 'cdrop-B1-C1A') &&
  layout.connectors.some((l) => l.id === 'cdrop-B1-C1B'));

// Không ô nào chồng chéo.
let overlap = '';
for (let i = 0; i < layout.cards.length && !overlap; i++)
  for (let j = i + 1; j < layout.cards.length; j++) {
    const a = layout.cards[i], b = layout.cards[j];
    if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height)
      overlap = `${a.member.id}×${b.member.id}`;
  }
check('không chồng chéo ô', !overlap, overlap);

// Mặc định tắt: cây online giữ ô gia đình cũ khi không bật cờ.
const old = buildOrgTreeLayout(members, new Set(), null, false);
check('mặc định vẫn ô gia đình', old.cards.length < 13 && old.connectors.every((l) => l.kind !== 'spouse'));
check('ô gia đình (bản in) vẫn giữ dòng vợ trong ô chồng',
  old.cards.some((c) => c.member.id === 'A' && c.wives.map((w) => w.id).join(',') === 'AW1,AW2'));

// Bản in gia phả (hàng ngang) + phả đồ trực quan (theo cành): mỗi người một ô.
for (const [ten, lay] of [
  ['phả đồ trực quan', layoutPoster(members, { moiNguoiMotO: true, font: 'cond' })],
  ['bản in hàng ngang', layoutRowPoster(members, { moiNguoiMotO: true, font: 'cond' })],
] as const) {
  const bx = (id: string) => lay.boxes.find((b) => b.id === id)!;
  const bcx = (id: string) => bx(id).x + bx(id).w / 2;
  check(`${ten}: mỗi người một ô (13 ô)`, lay.boxes.length === 13, `có ${lay.boxes.length}`);
  check(`${ten}: chồng trái, vợ 1 trước vợ 2`, bcx('B1') < bcx('B1W1') && bcx('B1W1') < bcx('B1W2') && bcx('A') < bcx('AW1') && bcx('AW1') < bcx('AW2'));
  check(`${ten}: anh trước em, con bác trước con chú`, bcx('B1') < bcx('B2') && bcx('C1A') < bcx('C1B') && bcx('C1B') < bcx('C2A'));
  check(`${ten}: có đường ngang vợ chồng`, lay.spouseSegments.length >= 3 && lay.spouseSegments.every((x) => x.y1 === x.y2 && x.x2 > x.x1));
  let ov = '';
  for (let i = 0; i < lay.boxes.length && !ov; i++)
    for (let j = i + 1; j < lay.boxes.length; j++) {
      const a = lay.boxes[i], b = lay.boxes[j];
      if (a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01) ov = `${a.id}×${b.id}`;
    }
  check(`${ten}: không chồng chéo ô`, !ov, ov);
}

console.log(`test-bo-cuc-moi-nguoi-mot-o: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
