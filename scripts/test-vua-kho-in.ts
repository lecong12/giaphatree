// Vừa khổ in với họ ~1.000 người (28/12/2026): dữ liệu thật chọn khổ
// lớn nhất 480×960 vẫn báo "không có phương án vừa khổ" (cần 1312,7cm /
// vùng cây 864cm) vì ô chuẩn rộng theo từ dài nhất cả họ. Phương án ô
// hẹp theo từng người + tên xuống dòng + đóng gói hàng phải vừa cả
// 240×480 lẫn 480×960, chữ thật không dưới sàn cap tên 3,4mm.
// Cập nhật 28/12/2026: cỡ chữ thống nhất tuyệt đối, không co riêng
// từng ô — ô tự nới cho từ dài nhất vừa nguyên từ ở cỡ chung nên
// họ 1.000 người cần khổ rộng từ 720cm; khổ gợi ý tự tăng theo đó.
import type { Member } from '../src/types/genealogy';
import { layoutPoster, posterChosenOptions, POSTER_SIZES } from '../src/utils/posterLayout';
import { layoutRowPoster, measureRowPoster } from '../src/utils/posterRowLayout';
import { xepBanInVr6 } from '../src/features/in-moi/ban-in-vr6/kieuVr6';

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

const capStats = (boxes: { textLines: { kind: string; fontMm: number }[] }[]) => {
  const caps = boxes.flatMap((b) => b.textLines
    .filter((x) => x.kind === 'main' || x.kind === 'wife')
    .map((x) => x.fontMm * 0.7)).sort((a, b) => a - b);
  return { med: caps[Math.floor(caps.length / 2)], below: caps.filter((c) => c < 2.7).length, tong: caps.length };
};

for (const s of POSTER_SIZES.filter((x) => x.wMm !== 8400)) {
  const size = { posterWmm: s.wMm, posterHmm: s.hMm, moiNguoiMotO: true };
  const pc = posterChosenOptions(members, size);
  const mr = measureRowPoster(members, size);
  if (s.wMm >= 7200) {
    check(`${s.label}: phả đồ có phương án vừa khổ`, pc !== null);
    check(`${s.label}: bản in gia phả có phương án vừa khổ`, mr.chosen !== null, mr.chosenKey ?? 'null');
    if (pc) {
      const l = layoutPoster(members, { ...pc, stretch: true });
      check(`${s.label}: phả đồ vừa khổ thật`, l.fits, `${(l.needW / 10).toFixed(1)}/${(l.haveW / 10).toFixed(1)}cm`);
      const st = capStats(l.boxes);
      check(`${s.label}: chữ tên trung vị ≥ 3,3mm`, st.med >= 3.3, `med ${st.med.toFixed(2)}`);
      check(`${s.label}: không tên nào dưới sàn đọc được 2,7mm`, st.below === 0, `${st.below}/${st.tong}`);
      const coDoi6 = new Set(l.boxes.filter((b) => b.doi >= 6)
        .flatMap((b) => b.textLines.filter((x) => x.kind === 'main' || x.kind === 'wife')
          .map((x) => Math.round(x.fontMm * 1000))));
      check(`${s.label}: 100% dòng tên đời 6+ một cỡ chữ duy nhất`, coDoi6.size === 1, [...coDoi6].join(','));
      const diag = l.lines.flatMap((x) => x.segments)
        .filter((x) => Math.abs(x.x1 - x.x2) > 0.01 && Math.abs(x.y1 - x.y2) > 0.01).length;
      check(`${s.label}: không đường chéo`, diag === 0);
      const overlap = l.boxes.some((a, i) => l.boxes.some((b, j) => j > i
        && a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01
        && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01));
      check(`${s.label}: ô không chồng nhau`, !overlap);
    }
    if (mr.chosen) {
      const l = layoutRowPoster(members, mr.chosen);
      check(`${s.label}: bản in gia phả vừa khổ thật`, l.fits, `${(l.needW / 10).toFixed(1)}/${(l.haveW / 10).toFixed(1)}cm`);
    }
  }
}

// Đường bản in thật Vr6 (JPEG/PDF) ở hai khổ chính.
for (const [label, w, h] of [['225×720', 7200, 2250], ['480×960', 9600, 4800]] as const) {
  const { layout } = xepBanInVr6(members, { posterWmm: w, posterHmm: h, moiNguoiMotO: true });
  check(`Vr6 ${label}: vừa khổ`, layout.fits, `${(layout.needW / 10).toFixed(1)}/${(layout.haveW / 10).toFixed(1)}cm`);
  const st = capStats(layout.boxes);
  check(`Vr6 ${label}: chữ tên trung vị ≥ 3,3mm`, st.med >= 3.3, `med ${st.med.toFixed(2)}`);
  const coVr6 = new Set(layout.boxes.filter((b) => b.doi >= 6)
    .flatMap((b) => b.textLines.filter((x) => x.kind === 'main' || x.kind === 'wife')
      .map((x) => Math.round(x.fontMm * 1000))));
  check(`Vr6 ${label}: 100% dòng tên đời 6+ một cỡ chữ duy nhất`, coVr6.size === 1, [...coVr6].join(','));
}
console.log(`test-vua-kho-in: ${passed} đạt, ${failed} không đạt (${members.length} người)`);
if (failed) process.exit(1);
