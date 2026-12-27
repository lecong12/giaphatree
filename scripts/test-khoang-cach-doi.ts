// Khe dọc giữa các đời trên bản in có trần: khổ lớn không dồn hết chiều
// cao dư vào khe đời, cây căn giữa vùng cây.
import type { Member } from '../src/types/genealogy';
import { MAX_LINE_GAP_MM, layoutPoster, posterChosenOptions } from '../src/utils/posterLayout';
import { layoutRowPoster, measureRowPoster } from '../src/utils/posterRowLayout';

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
    const father = frontier[i % frontier.length];
    const son = mk({ doi, id_bo: father.id });
    members.push(son);
    if (doi <= 12) members.push(mk({ vai_tro: 'vo_dau', gioi_tinh: 'Nu', doi, id_chong: son.id, ho_ten: 'Trần Thị Lan' }));
    next.push(son);
  }
  frontier = next;
}

let failed = 0;
const check = (name: string, cond: boolean) => {
  if (!cond) { failed++; console.error('KHÔNG ĐẠT: ' + name); }
};

for (const size of [{ posterWmm: 4800, posterHmm: 2400 }, { posterWmm: 7200, posterHmm: 3600 }]) {
  const o = { ...size, moiNguoiMotO: true };
  const rowMeasure = measureRowPoster(members, o);
  check(`hàng ngang vừa khổ ${size.posterHmm / 10}x${size.posterWmm / 10}`, !!rowMeasure.chosen);
  if (rowMeasure.chosen) {
    const l = layoutRowPoster(members, rowMeasure.chosen);
    const gaps = Object.values(l.gapHeights);
    check('khe hàng ngang không phình theo khổ', Math.max(...gaps) <= 60);
    check('cây hàng ngang căn giữa dọc', l.bands[0].y > l.zone.y + 100);
  }
  const posterOpts = posterChosenOptions(members, o);
  check(`phả đồ vừa khổ ${size.posterHmm / 10}x${size.posterWmm / 10}`, !!posterOpts);
  if (posterOpts) {
    const l = layoutPoster(members, posterOpts);
    check('khe phả đồ không vượt trần', Math.max(...Object.values(l.lineGapByDoi)) <= MAX_LINE_GAP_MM + 0.01);
    check('cây phả đồ căn giữa dọc', l.bands[0].y > l.zone.y + 100);
  }
}
console.log(`test-khoang-cach-doi: ${failed ? failed + ' không đạt' : 'đạt'}`);
if (failed) process.exit(1);
