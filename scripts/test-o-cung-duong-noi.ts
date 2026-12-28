// Ô cứng + khoảng hở + đường phối ngẫu + không nét mồ côi (28/12/2026).
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions, HE_SO_CAO_DONG, DEM_DOC_O_MM } from '../src/utils/posterLayout';
import { layoutRowPoster, measureRowPoster } from '../src/utils/posterRowLayout';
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

// Cấu trúc như họ thật: 798 suất đinh/con gái + 202 vợ = 1.000 người,
// đời 9 đông nhất (258 người), nhiều người lá không con.
const soChinh: Record<number, number> = { 1: 1, 2: 1, 3: 9, 4: 8, 5: 23, 6: 32, 7: 74, 8: 167, 9: 213, 10: 167, 11: 73, 12: 25, 13: 5 };
const ten = ['Lê Công Văn Đức', 'Nguyễn Thị Thanh Huyền', 'Lê Công Trương(Dụng)', 'Trần Thị Phương Linh', 'Lê Công Quốc Bảo', 'Phạm Thị Thu Hằng'];
const members: Member[] = [];
let frontier: Member[] = [];
for (let doi = 1; doi <= 13; doi++) {
  const next: Member[] = [];
  for (let i = 0; i < soChinh[doi]; i++) {
    const female = doi >= 5 && i % 3 === 2;
    const m = mk({
      doi, ho_ten: ten[(seq + i) % ten.length],
      vai_tro: female ? 'con_gai' : 'xuat_dinh', gioi_tinh: female ? 'Nu' : 'Nam',
      id_bo: frontier.length ? frontier[i % frontier.length].id : '',
    });
    members.push(m);
    if (!female) next.push(m);
  }
  frontier = next.length ? next : frontier;
}
// 202 vợ gắn cho suất đinh đời 5–11.
const chong = members.filter((m) => m.vai_tro === 'xuat_dinh' && m.doi >= 5 && m.doi <= 11);
for (let i = 0; i < 202; i++) {
  const h = chong[i % chong.length];
  members.push(mk({ doi: h.doi, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: h.id, ho_ten: ten[i % ten.length] }));
}
// Thêm vợ đời 1–5 để kiểm đường phối ngẫu ô ngang.
for (const h of members.filter((m) => m.vai_tro === 'xuat_dinh' && m.doi <= 5))
  members.push(mk({ doi: h.doi, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: h.id, ho_ten: 'Thị Đà' }));
const couples = members.filter((m) => m.vai_tro === 'vo_dau' && m.id_chong).length;

type Seg = { x1: number; y1: number; x2: number; y2: number };
type Box = { id: string; x: number; y: number; w: number; h: number; doi: number; spouseOf?: string; textLines: { fontMm: number; gapBeforeMm: number; lineHeightMm?: number }[] };
function kiemTra(label: string, boxes: Box[], lines: { segments: Seg[]; childIds?: string[] }[], spouse: Seg[]) {
  const early = boxes.filter((b) => b.doi <= 5), late = boxes.filter((b) => b.doi >= 6);
  // Ô cứng một cỡ nền, chỉ tự nới rộng/cao khi từ dài nhất/tên nhiều
  // dòng không vừa ở cỡ chữ chung (28/12/2026, không co chữ riêng).
  const minW = (a: Box[]) => Math.min(...a.map((b) => b.w));
  check(`${label}: ô đời 1–5 cứng nền, chỉ nới thêm`, early.every((b) => b.w >= minW(early) - 0.01), `${minW(early)}`);
  check(`${label}: ô đời 6+ cứng nền, chỉ nới thêm`, late.every((b) => b.w >= minW(late) - 0.01), `${minW(late)}`);
  check(`${label}: đời 1–5 ô ngang`, early[0].w > early[0].h);
  // Thu hẹp chiều cao ô (28/12/2026) ở 240×480: ô ngang 36,3→25,7mm,
  // ô dọc hẹp 64→43,9mm; khổ 480×960 chữ phóng to nên ô cao hơn tỉ lệ.
  const tranNgang = label.startsWith('480') ? 32 : 26;
  const tranDoc = label.startsWith('480') ? 56 : 46; // giãn chữ dọc cho thoáng (28/12/2026)
  check(`${label}: ô ngang đời 1–5 đã thu hẹp`, early[0].h <= tranNgang, `${early[0].h.toFixed(1)}mm`);
  check(`${label}: ô dọc đời 6+ đã thu hẹp`, late[0].h <= tranDoc, `${late[0].h.toFixed(1)}mm`);
  // Chữ không cắt: tổng chiều cao dòng vừa trong ô.
  const tran = boxes.filter((b) => DEM_DOC_O_MM + b.textLines.reduce((t, l) => t + (l.lineHeightMm ?? l.fontMm * HE_SO_CAO_DONG) + l.gapBeforeMm, 0) > b.h + 0.05).length;
  check(`${label}: chữ vừa trong ô, không cắt`, tran === 0, `${tran} ô tràn`);
  // Khoảng hở: không cặp ô nào chồng/dính; ô cùng hàng cách nhau >=2mm.
  let minGap = Infinity, overlap = 0;
  const sorted = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x);
  for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length; j++) {
    const a = sorted[i], b = sorted[j];
    if (b.y > a.y + a.h) break;
    const yOverlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (yOverlap <= 0.01) continue;
    const gap = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
    if (gap < -0.01) overlap++;
    else minGap = Math.min(minGap, gap);
  }
  check(`${label}: không ô chồng nhau`, overlap === 0, `${overlap}`);
  check(`${label}: khoảng hở ô cùng hàng >=1,5mm`, minGap >= 1.49, `${minGap.toFixed(2)}mm`);
  // Mọi cặp phối ngẫu có đoạn ngang hiện trong khe hở.
  check(`${label}: đủ đường ngang phối ngẫu mọi cặp`, spouse.length >= couples, `${spouse.length}/${couples}`);
  check(`${label}: đường phối ngẫu nằm ngang, dài rõ`, spouse.every((s) => Math.abs(s.y1 - s.y2) < 0.01 && Math.abs(s.x2 - s.x1) >= 3.9));
  // Không nét mồ côi: mỗi đầu đoạn chạm đoạn khác hoặc mép/trong ô.
  const segs = [...lines.flatMap((l) => l.segments), ...spouse];
  const onSeg = (x: number, y: number, s: Seg) =>
    x >= Math.min(s.x1, s.x2) - 0.05 && x <= Math.max(s.x1, s.x2) + 0.05 &&
    y >= Math.min(s.y1, s.y2) - 0.05 && y <= Math.max(s.y1, s.y2) + 0.05 &&
    Math.abs((x - s.x1) * (s.y2 - s.y1) - (y - s.y1) * (s.x2 - s.x1)) < 0.1;
  const inBox = (x: number, y: number) => boxes.some((b) => x >= b.x - 0.05 && x <= b.x + b.w + 0.05 && y >= b.y - 0.05 && y <= b.y + b.h + 0.05);
  let orphan = 0;
  for (const s of segs) for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]] as const)
    if (!inBox(x, y) && !segs.some((o) => o !== s && onSeg(x, y, o))) orphan++;
  check(`${label}: không đầu nét mồ côi`, orphan === 0, `${orphan}/${segs.length * 2}`);
  // Đường rơi chạm trực tiếp nóc ô con (tâm ô con), không nối vào
  // đường ngang phối ngẫu của con.
  const boxById = new Map(boxes.map((b) => [b.id, b]));
  let dropSai = 0, dropTong = 0;
  for (const line of lines) for (const id of line.childIds ?? []) {
    const kid = boxById.get(id); if (!kid) continue;
    dropTong++;
    const ok = line.segments.some((sg) => Math.abs(sg.x1 - sg.x2) < 0.01
      && Math.abs(sg.x1 - (kid.x + kid.w / 2)) < 0.01 && Math.abs(sg.y2 - kid.y) < 0.01);
    if (!ok) dropSai++;
  }
  check(`${label}: đường rơi chạm nóc ô con`, dropTong > 0 && dropSai === 0, `${dropSai}/${dropTong}`);
}
for (const [label, w, h] of [['225x720', 7200, 2250], ['480x960', 9600, 4800]] as const) {
  const size = { posterWmm: w, posterHmm: h, moiNguoiMotO: true };
  const t0 = Date.now();
  const pc = posterChosenOptions(members, size);
  check(`${label}: phả đồ vừa khổ`, pc !== null);
  if (pc) { const l = layoutPoster(members, { ...pc, stretch: true }); check(`${label}: phả đồ fits`, l.fits, `${Math.round(l.needW)}/${Math.round(l.haveW)}`); kiemTra(`${label} phả đồ`, l.boxes, l.lines, l.spouseSegments); }
  const mr = measureRowPoster(members, size);
  check(`${label}: bản in vừa khổ`, mr.chosen !== null, mr.chosenKey ?? 'null');
  if (mr.chosen) { const l = layoutRowPoster(members, mr.chosen); check(`${label}: bản in fits`, l.fits); kiemTra(`${label} bản in`, l.boxes, l.lines, l.spouseSegments); }
  const { layout } = xepBanInVr6(members, size);
  check(`${label}: Vr6 fits`, layout.fits, `${Math.round(layout.needW)}/${Math.round(layout.haveW)}`);
  kiemTra(`${label} Vr6`, layout.boxes, diLaiLine(layout).map((segments, i) => ({ segments, childIds: layout.lines[i].childIds })), layout.spouseSegments);
  console.log(`${label}: ${Date.now() - t0}ms`);
}
console.log(`test-o-cung-duong-noi: ${passed} đạt, ${failed} không đạt (${members.length} người)`);
if (failed) process.exit(1);
