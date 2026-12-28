// Thu gọn nhánh con chỉ ẩn hậu duệ của người được bấm (28/12/2026):
// cha, ông, anh em và nhánh bên cạnh giữ nguyên; xổ lại đúng như cũ.
// Kèm kiểm tra neo thẻ đứng yên trên màn hình sau khi bố cục co lại.
import {
  buildOrgTreeLayout,
  batTatThuNhanh,
  dichChuyenNeoThe,
} from '../src/utils/treeLayout';
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterGeom, posterChosenOptions, textWidthMm } from '../src/utils/posterLayout';
import { measureRowPoster } from '../src/utils/posterRowLayout';
import { veNenHoaVan, veNenVaKhung, DUONG_NEN_HOA_VAN } from '../src/utils/posterDraw';
import { FONT_HO_TEN, FONT_HO_TEN_FAMILY } from '../src/utils/posterFonts';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, extra = '') => {
  if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${extra}`); }
};

const base = {
  gioi_tinh: 'Nam', id_chong: '', id_me: '', trang_thai: 'con_song',
  nam_sinh: null, ngay_mat: null, ngay_gio_am: '', xac_nhan: '', ghi_chu: '',
} as unknown as Member;
const p = (id: string, doi: number, id_bo: string, thu_tu: number): Member =>
  ({ ...base, id, ho_ten: `NGƯỜI ${id}`, doi, id_bo, thu_tu, vai_tro: 'xuat_dinh' } as Member);

// Ông A -> cha B1, chú B2 -> C1 (con B1), C2 (con B2) -> D1 -> E1.
const members: Member[] = [
  p('A', 1, '', 1),
  p('B1', 2, 'A', 1), p('B2', 2, 'A', 2),
  p('C1', 3, 'B1', 1), p('C1B', 3, 'B1', 2), p('C2', 3, 'B2', 1),
  p('D1', 4, 'C1', 1), p('D2', 4, 'C2', 1),
  p('E1', 5, 'D1', 1),
];
const visible = (collapsed: Set<string>) =>
  new Set(buildOrgTreeLayout(members, collapsed, null, false, undefined, undefined, null, 1, true)
    .cards.map((c) => c.member.id));

// Ban đầu mở hết.
const moHet = new Set<string>();
check('mở hết thấy đủ 9 người', visible(moHet).size === 9);

// Thu gọn nhánh con C1: chỉ D1/E1 ẩn; ông A, cha B1, chú B2,
// anh em C1B, nhánh bên C2/D2 còn nguyên.
const thuC1 = batTatThuNhanh(moHet, 'C1');
check('thu C1 chỉ thêm đúng C1 vào tập thu', thuC1.size === 1 && thuC1.has('C1'));
const v1 = visible(thuC1);
check('thu C1: ông/cha/chú còn', v1.has('A') && v1.has('B1') && v1.has('B2'));
check('thu C1: C1 và anh em C1B còn', v1.has('C1') && v1.has('C1B'));
check('thu C1: nhánh bên C2/D2 còn', v1.has('C2') && v1.has('D2'));
check('thu C1: chỉ hậu duệ D1/E1 ẩn', !v1.has('D1') && !v1.has('E1') && v1.size === 7);

// Xổ lại C1: trở về đúng trạng thái mở hết.
const xoLai = batTatThuNhanh(thuC1, 'C1');
check('xổ lại C1 thấy đủ 9 người', visible(xoLai).size === 9 && xoLai.size === 0);

// Thu sâu hơn ở D1: A/B1/C1 (ông/cha) và mọi nhánh khác còn nguyên.
const thuD1 = batTatThuNhanh(moHet, 'D1');
const v2 = visible(thuD1);
check('thu D1: chỉ E1 ẩn, còn 8 người', !v2.has('E1') && v2.size === 8);
check('thu D1: ông A, cha C1, cụ B1 còn', v2.has('A') && v2.has('B1') && v2.has('C1'));

// Đang có nhánh khác đang thu sẵn: thu thêm C1 không đụng trạng thái cũ.
const thuSan = new Set(['C2']);
const thuThem = batTatThuNhanh(thuSan, 'C1');
check('thu thêm không đụng nhánh đang thu sẵn',
  thuThem.has('C2') && thuThem.has('C1') && thuThem.size === 2);
const v3 = visible(thuThem);
check('hai nhánh thu: A/B1/B2/C1/C1B/C2 còn, D1/E1/D2 ẩn',
  ['A', 'B1', 'B2', 'C1', 'C1B', 'C2'].every((id) => v3.has(id)) &&
  !v3.has('D1') && !v3.has('E1') && !v3.has('D2'));

// Neo thẻ: tâm thẻ dịch từ (1000,400) về (300,400) ở scale 0,5 thì
// transform phải cộng +350 để thẻ đứng yên trên màn hình.
const neo = dichChuyenNeoThe({ x: 1000, y: 400 }, { x: 300, y: 400 }, 0.5);
check('neo thẻ giữ đứng yên', neo.dx === 350 && neo.dy === 0, `${neo.dx},${neo.dy}`);
const neo2 = dichChuyenNeoThe({ x: 500, y: 200 }, { x: 500, y: 260 }, 1);
check('neo thẻ trục dọc', neo2.dx === 0 && neo2.dy === -60);

// Chữ trong một ô cùng một cỡ (28/12/2026): LÊ CÔNG ĐA, NGUYỄN THỊ
// DIỄN ở ô dọc đời 6+ — từ dài co cả tên, không chữ to chữ nhỏ.
{
  const ten: Member[] = [
    { ...p('X1', 6, '', 1), ho_ten: 'LÊ CÔNG ĐA' },
    { ...p('X2', 6, '', 2), ho_ten: 'NGUYỄN THỊ DIỄN', vai_tro: 'vo_dau', gioi_tinh: 'Nữ', id_chong: 'X1' },
    { ...p('X3', 6, '', 3), ho_ten: 'LÊ THỊ THUỶ', vai_tro: 'con_gai', gioi_tinh: 'Nữ' },
  ] as Member[];
  const lay = layoutPoster(ten, { font: FONT_HO_TEN, moiNguoiMotO: true });
  for (const id of ['X1', 'X2', 'X3']) {
    const lines = lay.boxes.flatMap((b) => b.textLines)
      .filter((l) => l.memberId === id && (l.kind === 'main' || l.kind === 'wife'));
    const co = new Set(lines.map((l) => l.fontMm.toFixed(4)));
    check(`ô ${id} mọi từ cùng một cỡ chữ`, lines.length >= 3 && co.size === 1,
      lines.map((l) => `${l.text}:${l.fontMm.toFixed(2)}`).join(' '));
    check(`ô ${id} nguyên từ không tách`, lines.every((l) => l.text.length >= 2));
  }
}

// Font họ tên duy nhất Barlow Condensed cả hai bản in.
check('font họ tên duy nhất', FONT_HO_TEN === 'cond' && FONT_HO_TEN_FAMILY === 'Barlow Condensed');
{
  const chon = posterChosenOptions(members, { moiNguoiMotO: true });
  check('phả đồ trực quan chọn font họ tên duy nhất', chon?.font === 'cond', String(chon?.font));
  const row = measureRowPoster(members, { moiNguoiMotO: true });
  check('bản in gia phả chọn font họ tên duy nhất', row.chosen?.font === 'cond', String(row.chosen?.font));
}

// Nền hoa văn: lát đúng asset gốc, không tự vẽ nét; thiếu asset thì
// không vẽ gì (không nét nguệch ngoạc thay thế).
{
  check('đường asset hoa văn gốc', DUONG_NEN_HOA_VAN === '/images/ui-background-pattern.webp');
  const calls: string[] = [];
  const ctx = {
    save() {}, restore() {}, globalAlpha: 1,
    drawImage() { calls.push('drawImage'); },
    arc() { calls.push('arc'); }, stroke() { calls.push('stroke'); },
    beginPath() { calls.push('beginPath'); },
  };
  const geom = posterGeom({ posterWmm: 4800, posterHmm: 2250 });
  const lat: number[][] = [];
  ctx.drawImage = (...a: number[]) => { calls.push('drawImage'); lat.push(a); };
  veNenHoaVan(ctx, geom, { width: 1024, height: 1024 });
  check('nền lát asset gốc, không tự vẽ nét',
    calls.length > 0 && calls.every((c) => c === 'drawImage'), calls.slice(0, 5).join(','));
  // Hoa văn trải đều khắp bản in: lát kín toàn trang, chạm cả bốn góc.
  const phu = (x: number, y: number) => lat.some((a) => a[5] <= x && x < a[5] + a[7] && a[6] <= y && y < a[6] + a[8]);
  check('hoa văn phủ góc trên-trái và trên-phải', phu(1, 1) && phu(geom.w - 1, 1));
  check('hoa văn phủ góc dưới-trái và dưới-phải', phu(1, geom.h - 1) && phu(geom.w - 1, geom.h - 1));
  check('hoa văn phủ lề trái/phải giữa trang', phu(1, geom.h / 2) && phu(geom.w - 1, geom.h / 2));
  check('hoa văn phủ đầu trang và chân trang giữa', phu(geom.w / 2, 1) && phu(geom.w / 2, geom.h - 1));
  calls.length = 0;
  veNenHoaVan(ctx, posterGeom(), null);
  check('thiếu asset thì không vẽ nét tự chế', calls.length === 0);
  // Hoa văn chìm phía sau: lát toàn trang TRƯỚC khung, khung nhân màu
  // (multiply) lên trên để hoa văn hiện xuyên cuốn thư/rồng/câu đối.
  const thuTu: string[] = [];
  const ctx2 = {
    save() {}, restore() {}, globalAlpha: 1, globalCompositeOperation: 'source-over',
    fillStyle: '', fillRect() { thuTu.push('giay'); },
    drawImage(img: { width: number }) {
      thuTu.push(img.width === 1024 ? 'hoa-van' : `khung:${ctx2.globalCompositeOperation}`);
    },
  };
  veNenVaKhung(ctx2, { width: 4096, height: 2048 }, geom, { width: 1024, height: 1024 });
  check('hoa văn lát trước khung, khung multiply chìm hoa văn',
    thuTu[0] === 'giay' && thuTu[1] === 'hoa-van'
    && thuTu.some((t) => t === 'khung:multiply')
    && thuTu.indexOf('khung:multiply') > thuTu.lastIndexOf('hoa-van'),
    thuTu.slice(0, 4).join(','));
}

// Cỡ chữ thống nhất tuyệt đối (28/12/2026): LÊ THỊ MỸ và vợ
// NGUYỄN THỊ DIỄN cùng đời 6+ phải đúng một cỡ; ô vợ tự nới rộng
// cho từ NGUYỄN vừa nguyên từ, không co chữ riêng.
{
  const dong: Member[] = [
    p('T1', 6, '', 1),
    { ...p('MY', 7, 'T1', 1), ho_ten: 'LÊ THỊ MỸ', vai_tro: 'con_gai', gioi_tinh: 'Nữ' } as Member,
    { ...p('CHONG', 7, 'T1', 2), ho_ten: 'LÊ CÔNG Y' } as Member,
    { ...p('DIEN', 7, '', 1), ho_ten: 'NGUYỄN THỊ DIỄN', vai_tro: 'vo_dau', gioi_tinh: 'Nữ', id_chong: 'CHONG' } as Member,
  ];
  const o = { font: 'cond' as const, moiNguoiMotO: true, hepOMm: 11, padMm: 0.5, posterWmm: 4800, posterHmm: 2250 };
  const l = layoutPoster(dong, o);
  const co = new Set<number>();
  for (const b of l.boxes) for (const x of b.textLines)
    if ((x.kind === 'main' || x.kind === 'wife') && b.doi >= 6) co.add(Math.round(x.fontMm * 1000));
  check('100% dòng tên đời 6+ một cỡ chữ duy nhất', co.size === 1, [...co].join(','));
  const oVo = l.boxes.find((b) => b.member.id === 'DIEN');
  check('ô vợ tự nới rộng hơn ô hẹp 11mm', !!oVo && oVo.w > 11, String(oVo?.w));
  const dongNguyen = oVo?.textLines.find((x) => x.text === 'NGUYỄN');
  check('từ NGUYỄN nguyên từ vừa trong ô ở cỡ chung',
    !!oVo && !!dongNguyen && textWidthMm('NGUYỄN', dongNguyen.fontMm, o) <= oVo.w - 1 + 0.01);
}

console.log(`test-thu-nhanh-con: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
