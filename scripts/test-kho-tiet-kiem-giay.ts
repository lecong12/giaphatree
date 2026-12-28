// Khổ in tiết kiệm giấy (28/12/2026): giảm khe đời xong bản 240×480
// dư trống phía dưới rất nhiều. Họ ~1.000 người/13 đời phải vừa khổ
// ngắn 150×480 (tiết kiệm 37,5% giấy), gợi ý tự động chọn đúng khổ
// tiết kiệm nhất, khung cắt ở giấy trống giữa trang không bóp méo.
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions, posterGeom, posterSizeById } from '../src/utils/posterLayout';
import { layoutRowPoster, measureRowPoster } from '../src/utils/posterRowLayout';
import { xepBanInVr6 } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { khoTietKiemNhat } from '../src/utils/printExport';
import { veKhungIn } from '../src/utils/posterDraw';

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
const chong = members.filter((m) => m.vai_tro === 'xuat_dinh' && m.doi >= 5 && m.doi <= 11);
for (let i = 0; i < 202; i++) {
  const h = chong[i % chong.length];
  members.push(mk({ doi: h.doi, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: h.id, ho_ten: ten[i % ten.length] }));
}
check('dữ liệu mô phỏng 1.000 người', members.length === 1000, `${members.length}`);

// Hình học khổ ngắn: đầu trang giữ tỉ lệ theo bề rộng (ky = kx).
const g150 = posterGeom({ posterWmm: 4800, posterHmm: 1500 });
check('150×480: ky = kx (không bóp méo khung)', g150.ky === g150.kx && g150.titleH === 530, `ky ${g150.ky} titleH ${g150.titleH}`);
check('150×480: vùng cây cao 87,2cm', Math.abs(g150.treeZone.h - 872) < 1, `${g150.treeZone.h}`);

// Cả hai bản in vừa khổ 150×480 và 180×480.
for (const id of ['150x480', '180x480'] as const) {
  const s = posterSizeById(id);
  const size = { posterWmm: s.wMm, posterHmm: s.hMm, moiNguoiMotO: true };
  const pc = posterChosenOptions(members, size);
  check(`${s.label}: phả đồ có phương án vừa`, pc !== null);
  if (pc) {
    const l = layoutPoster(members, { ...pc, stretch: true });
    check(`${s.label}: phả đồ vừa thật`, l.fits, `cao ${(l.needH / 10).toFixed(1)}/${(l.haveH / 10).toFixed(1)}cm`);
    const caps = l.boxes.flatMap((b) => b.textLines
      .filter((x) => x.kind === 'main' || x.kind === 'wife')
      .map((x) => x.fontMm * 0.7)).sort((a, b) => a - b);
    check(`${s.label}: chữ tên trung vị ≥ sàn 3,4mm`, caps[Math.floor(caps.length / 2)] >= 3.4);
  }
  const mr = measureRowPoster(members, size);
  check(`${s.label}: bản in gia phả có phương án vừa`, mr.chosen !== null);
  if (mr.chosen) check(`${s.label}: bản in gia phả vừa thật`, layoutRowPoster(members, mr.chosen).fits);
  const vr = xepBanInVr6(members, size).layout;
  check(`${s.label}: Vr6 vừa thật`, vr.fits, `cao ${(vr.needH / 10).toFixed(1)}/${(vr.haveH / 10).toFixed(1)}cm`);
}

// Gợi ý tự động: khổ tiết kiệm nhất cho họ 1.000 người là 150×480.
for (const kind of ['hard', 'poster'] as const) {
  const goiY = khoTietKiemNhat(members, kind);
  check(`gợi ý ${kind}: 150×480`, goiY?.id === '150x480', goiY?.id ?? 'null');
  check(`gợi ý ${kind}: tiết kiệm 37,5% so 240×480`, goiY?.tietKiemPct === 37.5, `${goiY?.tietKiemPct}`);
}

// Vẽ khung khổ ngắn: cắt 2 đoạn, tỉ lệ nguồn/đích đều nhau (không méo),
// đoạn trên giữ trọn cuốn thư + câu đối (tới dưới đáy câu đối 373mm gốc).
const calls: number[][] = [];
const ctxGia = { drawImage: (...a: unknown[]) => calls.push(a.slice(1) as number[]) };
veKhungIn(ctxGia, { width: 4096, height: 2048 }, g150);
check('khung 150×480: vẽ 2 đoạn cắt', calls.length === 2 && calls.every((c) => c.length === 8), `${calls.length}`);
if (calls.length === 2) {
  const [tren, day] = calls;
  check('đoạn trên: tỉ lệ không méo', Math.abs(tren[2] / tren[6] - tren[3] / tren[7]) < 0.001);
  check('đoạn đáy: tỉ lệ không méo', Math.abs(day[2] / day[6] - day[3] / day[7]) < 0.001);
  check('đoạn trên phủ hết bề rộng, bắt đầu từ đỉnh khung', tren[0] === 0 && tren[1] === 0 && tren[4] === 0 && tren[5] === 0 && tren[6] === 4800);
  check('đoạn trên cao hơn đáy câu đối gốc (373×2=746mm)', tren[7] > 746, `${tren[7]}`);
  check('đoạn đáy chạm đúng đáy khổ', Math.abs(day[5] + day[7] - 1500) < 0.01);
  check('hai đoạn nối liền không hở', Math.abs(tren[7] - day[5]) < 0.01);
}
// Khổ 2:1 vẫn vẽ nguyên khung một lần.
calls.length = 0;
veKhungIn(ctxGia, { width: 4096, height: 2048 }, posterGeom({ posterWmm: 4800, posterHmm: 2400 }));
check('khung 240×480: vẽ nguyên khung', calls.length === 1 && calls[0].length === 4);


// Ông bà thủy tổ đời 1 luôn giữa trang, ngay dưới cuốn thư (28/12/2026).
for (const id of ['150x480', '240x480', '480x960'] as const) {
  const s = posterSizeById(id);
  const size = { posterWmm: s.wMm, posterHmm: s.hMm, moiNguoiMotO: true };
  const pc = posterChosenOptions(members, size);
  if (pc) {
    const l = layoutPoster(members, { ...pc, stretch: true });
    const goc = l.boxes.filter((b) => b.doi === 1);
    const tam = goc.length >= 2
      ? (goc[0].x + goc[0].w + goc[1].x) / 2
      : goc[0].x + goc[0].w / 2;
    check(`${s.label}: tâm cặp đời 1 = tâm trang`, Math.abs(tam - s.wMm / 2) < 0.01, `tam ${tam.toFixed(1)} / ${s.wMm / 2}`);
    check(`${s.label}: đời 1 ngay dưới cuốn thư`, Math.abs(goc[0].y - l.geom.titleH) < 45, `y ${goc[0].y.toFixed(0)} titleH ${l.geom.titleH}`);
  }
  const mr = measureRowPoster(members, size);
  if (mr.chosen) {
    const l = layoutRowPoster(members, mr.chosen);
    const goc = l.boxes.filter((b) => b.doi === 1);
    const tam = goc.length >= 2 ? (goc[0].x + goc[0].w + goc[1].x) / 2 : goc[0].x + goc[0].w / 2;
    check(`${s.label}: bản in gia phả tâm đời 1 = tâm trang`, Math.abs(tam - s.wMm / 2) < 0.01, `tam ${tam.toFixed(1)}`);
  }
}
// Gia đình lệch nhánh: cặp thủy tổ vẫn đúng giữa trang.
{
  const ong = mk({ doi: 1, ho_ten: 'Lê Công Mao' });
  const ba = mk({ doi: 1, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: ong.id, ho_ten: 'Tỉnh Bà' });
  const fam: Member[] = [ong, ba];
  let cha = ong;
  for (let doi = 2; doi <= 6; doi++) {
    const con = mk({ doi, id_bo: cha.id, id_me: doi === 2 ? ba.id : '' });
    fam.push(con);
    for (let i = 0; i < doi * 2; i++) fam.push(mk({ doi, id_bo: cha.id }));
    cha = con;
  }
  const l = layoutPoster(fam, { posterWmm: 4800, posterHmm: 1500, moiNguoiMotO: true, oneLineNames: 'early', stretch: true });
  const goc = l.boxes.filter((b) => b.doi === 1);
  check('gia đình lệch: đủ cặp thủy tổ', goc.length === 2, `${goc.length}`);
  if (goc.length === 2) {
    const tam = (goc[0].x + goc[0].w + goc[1].x) / 2;
    check('gia đình lệch: tâm cặp thủy tổ = tâm trang', Math.abs(tam - 2400) < 0.01, `tam ${tam.toFixed(1)}`);
  }
}

console.log(`test-kho-tiet-kiem-giay: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
