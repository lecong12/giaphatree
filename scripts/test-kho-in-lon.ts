// Khổ in lớn, bố cục mỗi người một ô: dữ liệu giả lập ~1.000 người / 13 đời phải vừa
// một khổ trong POSTER_SIZES ở cả bản in hàng ngang lẫn phả đồ trực quan,
// cỡ chữ tên không dưới sàn 3,4mm. Khổ 120×240 gốc giữ nguyên hình học cũ.
import type { Member } from '../src/types/genealogy';
import { POSTER_SIZES, posterGeom, treeZone } from '../src/utils/posterLayout';
import { measureRowPoster } from '../src/utils/posterRowLayout';
import { measurePoster } from '../src/utils/posterLayout';

let seq = 0;
const mk = (p: Partial<Member>): Member => ({
  id: `m${++seq}`, ho_ten: 'Lê Công Văn Đức', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
  doi: 1, id_bo: '', id_chong: '', thu_tu: seq, trang_thai: 'da_mat', nam_sinh: '1900',
  ngay_mat: '1970', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '',
  hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
  chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
  hien_thi_in: true, ...p,
} as Member);

// Cây giả lập: mỗi người đời <13 có 2 con trai (một số 1 con ở đời cuối để
// tổng quanh 1.000), kèm vợ cho phần lớn suất đinh.
const members: Member[] = [];
const root = mk({ doi: 1 });
members.push(root, mk({ vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi: 1, id_chong: root.id, ho_ten: 'Nguyễn Thị Hoa' }));
let frontier = [root];
// Số suất đinh từng đời: tăng dần rồi chững, tổng kèm vợ quanh 1.000.
const soDinh: Record<number, number> = { 2: 2, 3: 4, 4: 7, 5: 12, 6: 20, 7: 32, 8: 48, 9: 64, 10: 80, 11: 96, 12: 110, 13: 120 };
for (let doi = 2; doi <= 13; doi++) {
  const next: Member[] = [];
  for (let i = 0; i < soDinh[doi]; i++) {
    const father = frontier[i % frontier.length];
    const son = mk({ doi, id_bo: father.id });
    members.push(son);
    if (doi <= 12) members.push(mk({ vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi, id_chong: son.id, ho_ten: 'Trần Thị Lan' }));
    next.push(son);
  }
  frontier = next;
}
console.log(`dữ liệu giả lập: ${members.length} người, đời 1–13`);
if (members.length < 900) throw new Error('dữ liệu giả lập quá ít');

// Khổ gốc không đổi: vùng cây 2160×886mm.
const z0 = treeZone();
if (Math.round(z0.w) !== 2160 || Math.round(z0.h) !== 886) throw new Error(`vùng cây khổ gốc đổi: ${z0.w}×${z0.h}`);
const g2 = posterGeom({ posterWmm: 4800, posterHmm: 2400 });
if (g2.treeZone.w <= z0.w || g2.treeZone.h <= z0.h) throw new Error('khổ 240×480 không rộng hơn khổ gốc');

let rowFit = '', posterFit = '';
for (const size of POSTER_SIZES) {
  const o = { posterWmm: size.wMm, posterHmm: size.hMm, moiNguoiMotO: true };
  const row = measureRowPoster(members, o);
  const poster = measurePoster(members, o);
  console.log(`${size.label}: hàng ngang ${row.chosenKey ?? 'không vừa'}, phả đồ ${poster.chosenKey ?? 'không vừa'}`);
  if (!rowFit && row.chosen) {
    rowFit = size.label;
    const r = row.rows.find((x) => x.key === row.chosenKey)!;
    if (r.minMainCap < 3.39) throw new Error(`chữ tên dưới sàn: ${r.minMainCap}mm`);
  }
  if (!posterFit && poster.chosenKey) posterFit = size.label;
}
if (!rowFit) throw new Error('bản in hàng ngang không vừa khổ nào');
if (!posterFit) throw new Error('phả đồ trực quan không vừa khổ nào');
console.log(`OK: hàng ngang vừa từ ${rowFit}, phả đồ vừa từ ${posterFit}`);
