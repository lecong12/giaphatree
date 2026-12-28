// Diềm 16→9mm, khe ô tăng một tí, cỡ chữ đều theo nhóm đời (28/12/2026).
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions, posterGeom, SPOUSE_GAP_MM, MIN_GAP_MM } from '../src/utils/posterLayout';
import { ROW_GAPS, rowSiblingGapMm } from '../src/utils/posterRowLayout';
import { DO_DAY_DIEM_MM, doDayDiemMm } from '../src/utils/posterDraw';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, x = '') => { if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${x}`); } };
check('diềm 9mm mọi khổ', DO_DAY_DIEM_MM === 9
  && [2400, 4800, 10800].every((w) => doDayDiemMm(posterGeom({ posterWmm: w, posterHmm: 2250 })) === 9));
check('khe vợ chồng 4→4,25mm', SPOUSE_GAP_MM === 4.25);
check('khe ô kề 6→7mm', MIN_GAP_MM === 7);
check('khe anh em đời 1–4: 4→5mm', rowSiblingGapMm(4) === 5);
check('khe anh em đời 6+: 3→4mm', rowSiblingGapMm(6, true) === 4);
check('khe giữa nhà 6→7mm', ROW_GAPS.house === 7);

let seq = 0;
const mk = (p: Partial<Member>): Member => ({
  id: `m${++seq}`, ho_ten: 'Lê Công Văn Đức', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
  doi: 1, id_bo: '', id_chong: '', thu_tu: seq, trang_thai: 'da_mat', nam_sinh: '1900',
  ngay_mat: '1970', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '',
  hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
  chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
  hien_thi_in: true, ...p,
} as Member);
const soChinh: Record<number, number> = { 1: 1, 2: 1, 3: 9, 4: 8, 5: 23, 6: 32, 7: 74, 8: 167, 9: 213, 10: 167, 11: 73, 12: 25, 13: 5 };
const ten = ['Lê Công Văn Đức', 'Nguyễn Thị Thanh Huyền', 'Lê Công Trương(Dụng)', 'Trần Thị Phương Linh', 'Lê Công Quốc Bảo', 'Phạm Thị Thu Hằng', 'Lê Thị Biền', 'Lê Công HVVD'];
const members: Member[] = [];
let frontier: Member[] = [];
for (let doi = 1; doi <= 13; doi++) {
  const next: Member[] = [];
  for (let i = 0; i < soChinh[doi]; i++) {
    const female = doi >= 5 && i % 3 === 2;
    const m = mk({ doi, ho_ten: ten[(seq + i) % ten.length], vai_tro: female ? 'con_gai' : 'xuat_dinh', gioi_tinh: female ? 'Nu' : 'Nam', id_bo: frontier.length ? frontier[i % frontier.length].id : '' });
    members.push(m);
    if (!female) next.push(m);
  }
  frontier = next.length ? next : frontier;
}
const chong = members.filter((m) => m.vai_tro === 'xuat_dinh' && m.doi >= 5 && m.doi <= 11);
for (let i = 0; i < 202; i++) {
  const h = chong[i % chong.length];
  members.push(mk({ doi: h.doi, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: h.id, ho_ten: ten[i % ten.length] }));
}

for (const [label, w, h] of [['225×1080', 10800, 2250], ['240×480', 4800, 2400]] as const) {
  const size = { posterWmm: w, posterHmm: h, moiNguoiMotO: true };
  const pc = posterChosenOptions(members, size);
  check(`${label}: có phương án vừa khổ gợi ý`, pc !== null);
  if (!pc) continue;
  const l = layoutPoster(members, { ...pc, stretch: true });
  check(`${label}: vừa khổ, không tràn lề`, l.fits && l.leTraiMm >= -0.01 && l.lePhaiMm >= -0.01,
    `lề ${l.leTraiMm.toFixed(1)}/${l.lePhaiMm.toFixed(1)}mm`);
  // Phân bố cỡ chữ tên: mỗi nhóm đời một cỡ chủ đạo; ô co chỉ là ngoại lệ cực dài.
  for (const [nhom, boxes] of [['đời 1–5', l.boxes.filter((b) => b.doi <= 5)], ['đời 6+', l.boxes.filter((b) => b.doi >= 6)]] as const) {
    const sizes = boxes.flatMap((b) => b.textLines.filter((x) => x.kind === 'main' || x.kind === 'wife').map((x) => Math.round(x.fontMm * 100) / 100));
    const freq = new Map<number, number>();
    for (const s of sizes) freq.set(s, (freq.get(s) ?? 0) + 1);
    const [mode, modeCount] = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
    const le = sizes.filter((s) => Math.abs(s - mode) > 0.01).length;
    console.log(`${label} ${nhom}: cỡ chữ chủ đạo ${mode}mm, ${modeCount}/${sizes.length} dòng, ngoại lệ co ${le}`, [...freq.entries()]);
    check(`${label} ${nhom}: cỡ chữ chủ đạo là nhóm lớn nhất (từ dài co cả tên trong ô)`, modeCount / sizes.length >= 0.35, `${modeCount}/${sizes.length}`);
  }
  // Khe ngang nhỏ nhất giữa ô cùng hàng đời 6+ phải rõ (≥2mm ở phương án hẹp nhất).
  const late = l.boxes.filter((b) => b.doi >= 6).sort((a, b) => a.y - b.y || a.x - b.x);
  let minGap = Infinity;
  for (let i = 0; i < late.length; i++) for (let j = i + 1; j < late.length; j++) {
    const a = late[i], b = late[j];
    if (b.y > a.y + a.h) break;
    if (Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) <= 0.01) continue;
    const gap = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
    if (gap >= -0.01) minGap = Math.min(minGap, gap);
  }
  console.log(`${label}: khe ô đời 6+ nhỏ nhất ${minGap.toFixed(2)}mm`);
  check(`${label}: khe ô đời 6+ ≥2mm`, minGap >= 1.99, `${minGap}`);
}
console.log(`test-diem-nho-hon-khe-o-chu-deu: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
