// 5 đời đầu ô ngang (28/12/2026): dữ liệu mô phỏng như test-vua-kho-in
// (1.000 người/13 đời, đời 1–5 ít người).
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions, POSTER_SIZES } from '../src/utils/posterLayout';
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
check('dữ liệu mô phỏng 1.000 người', members.length === 1000, `${members.length}`);

// 28/12/2026: 5 đời đầu ít người -> ô họ tên theo chiều ngang (tên tối
// đa 2 dòng, ô rộng hơn cao), đời 6+ giữ nguyên ô hẹp như bản đối lưu.
// Đường cha mẹ -> con: một đoạn dọc thẳng từ điểm giữa vợ chồng chạm
// đúng trung điểm thanh ngang con; không đoạn ngang trung gian gấp khúc.
const straightBad = (lines: { segments: { x1: number; y1: number; x2: number; y2: number }[]; busY: number; busX0: number; busX1: number }[]) =>
  lines.filter((l) => {
    const mid = (l.busX0 + l.busX1) / 2;
    const first = l.segments[0];
    if (!first || Math.abs(first.x1 - first.x2) > 0.01 || Math.abs(first.x1 - mid) > 0.01) return true;
    return l.segments.some((sg) => Math.abs(sg.y1 - sg.y2) <= 0.01
      && Math.abs(sg.x1 - sg.x2) > 0.01 && Math.abs(sg.y1 - l.busY) > 0.01);
  }).length;
const nameLineCount = (b: { textLines: { kind: string; memberId: string }[] }) => {
  const by = new Map<string, number>();
  for (const l of b.textLines)
    if (l.kind === 'main' || l.kind === 'wife') by.set(l.memberId, (by.get(l.memberId) ?? 0) + 1);
  return Math.max(0, ...by.values());
};
for (const [label, w, h] of [['225×720', 7200, 2250], ['480×960', 9600, 4800]] as const) {
  const size = { posterWmm: w, posterHmm: h, moiNguoiMotO: true };
  const pc = posterChosenOptions(members, size);
  check(`${label}: phả đồ có phương án vừa khổ`, pc !== null);
  if (pc) {
    const l = layoutPoster(members, { ...pc, stretch: true });
    check(`${label}: phả đồ vừa khổ thật`, l.fits, `${(l.needW / 10).toFixed(1)}/${(l.haveW / 10).toFixed(1)}cm`);
    const early = l.boxes.filter((b) => b.doi <= 5);
    const late = l.boxes.filter((b) => b.doi >= 6);
    check(`${label}: phả đồ đời 1–5 tên ≤2 dòng`, early.every((b) => nameLineCount(b) <= 2),
      `max ${Math.max(...early.map(nameLineCount))}`);
    check(`${label}: phả đồ đời 1–5 ô ngang rộng hơn cao (trung vị)`,
      early.filter((b) => b.w > b.h).length >= early.length * 0.8,
      `${early.filter((b) => b.w > b.h).length}/${early.length}`);
    check(`${label}: phả đồ đời 6+ vẫn ô hẹp như cũ`, late.every((b) => b.w <= 30),
      `maxW ${Math.max(...late.map((b) => b.w)).toFixed(1)}mm`);
    check(`${label}: phả đồ đường xuống con thẳng dọc, không gấp khúc`, straightBad(l.lines) === 0,
      `${straightBad(l.lines)}/${l.lines.length} nhà lệch`);
  }
  const mr = measureRowPoster(members, size);
  check(`${label}: bản in gia phả có phương án vừa khổ`, mr.chosen !== null, mr.chosenKey ?? 'null');
  if (mr.chosen) {
    const l = layoutRowPoster(members, mr.chosen);
    check(`${label}: bản in gia phả vừa khổ thật`, l.fits, `${(l.needW / 10).toFixed(1)}/${(l.haveW / 10).toFixed(1)}cm`);
    const early = l.boxes.filter((b) => b.doi <= 5);
    check(`${label}: bản in đời 1–5 tên ≤2 dòng`, early.every((b) => nameLineCount(b) <= 2),
      `max ${Math.max(...early.map(nameLineCount))}`);
    check(`${label}: bản in đường xuống con thẳng dọc, không gấp khúc`, straightBad(l.lines) === 0,
      `${straightBad(l.lines)}/${l.lines.length} nhà lệch`);
  }
  const { layout } = xepBanInVr6(members, size);
  check(`Vr6 ${label}: vừa khổ`, layout.fits, `${(layout.needW / 10).toFixed(1)}/${(layout.haveW / 10).toFixed(1)}cm`);
  const early = layout.boxes.filter((b) => b.doi <= 5);
  check(`Vr6 ${label}: đời 1–5 tên ≤2 dòng`, early.every((b) => nameLineCount(b) <= 2),
    `max ${Math.max(...early.map(nameLineCount))}`);
  check(`Vr6 ${label}: đường xuống con thẳng dọc, không gấp khúc`, straightBad(layout.lines) === 0,
    `${straightBad(layout.lines)}/${layout.lines.length} nhà lệch`);
  const ve = diLaiLine(layout);
  const veBad = ve.filter((segs, i) => {
    const l = layout.lines[i];
    const mid = (Math.min(...l.childDropXs) + Math.max(...l.childDropXs)) / 2;
    return !segs.length || Math.abs(segs[0].x1 - segs[0].x2) > 0.01 || Math.abs(segs[0].x1 - mid) > 0.01;
  }).length;
  check(`Vr6 ${label}: line vẽ thật thẳng dọc`, veBad === 0, `${veBad}/${ve.length} nhà lệch`);
}
console.log(`test-5-doi-dau-ngang: ${passed} đạt, ${failed} không đạt (${members.length} người)`);
if (failed) process.exit(1);
