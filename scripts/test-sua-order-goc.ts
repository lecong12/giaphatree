// Khôi phục order gốc không chép SQL tay: phân tích file SQL trong repo,
// chốt tổng 992 người, đề xuất chỉ đổi thu_tu qua màn So sánh; hiển thị
// chi tiết đúng khi thu_tu đúng (ca nhà Lê Công Biên, DB đang sai dịch
// một vị trí như ảnh 02/01/2027).
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { getFamilyRelations } from '../src/utils/genealogyRules';
import { buildMemberDiff, applySelectedDiff } from '../src/utils/diffCompare';
import { deXuatSuaOrderGoc, phanTichOrderGoc } from '../src/utils/suaOrderGoc';

let failed = 0;
function check(name: string, cond: boolean) {
  console.log(cond ? 'OK' : 'FAIL', name);
  if (!cond) failed++;
}

const sql = readFileSync('scripts/sua-thu-tu-order-goc-992-nguoi.sql', 'utf8');
const order = phanTichOrderGoc(sql);
check('file goc du 992 nguoi, chot tong khop',
  order.theoMa.size === 992 && order.tongThuTu === 3540 && order.tongMaNhanThuTu === 2376184);
check('order nha Bien chung tu bo: Thanh 9, Nhan 10, Thuy 11, Ky 12',
  [484, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494, 495]
    .map((id) => order.theoMa.get(String(id))).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12');
// File bị dịch một cặp order (như chép tay lệch) phải bị chốt chặn.
let biChan = false;
try {
  phanTichOrderGoc(sql.replace("('484', 1)", "('484', 4)"));
} catch {
  biChan = true;
}
check('file lech mot cap bi chot tong chan', biChan);

// DB đang sai đúng mẫu ảnh: 484=4, 485=1, 486=2, 487=3, 488=4, 489=5,
// 490=6, 491=7, 492=8, 493=1, 494=2, 495=3.
const M = (id: string, thu_tu: number, extra: Partial<Member> = {}): Member =>
  ({ id, ho_ten: id, vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 9, thu_tu, version: 2, ...extra }) as Member;
const saiDb: Record<string, number> = {
  '484': 4, '485': 1, '486': 2, '487': 3, '488': 4, '489': 5,
  '490': 6, '491': 7, '492': 8, '493': 1, '494': 2, '495': 3,
};
const current: Member[] = [
  M('294', 7, { doi: 8 }),
  M('5097', 1, { doi: 8, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: '294' }),
  M('5098', 2, { doi: 8, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: '294' }),
  ...Object.entries(saiDb).map(([id, thu_tu]) =>
    M(id, thu_tu, { id_bo: '294', id_me: Number(id) <= 491 ? '5097' : '5098' })),
  // Người còn lại của bộ 992 giữ đúng order gốc để đủ mã trên cây.
  ...[...order.theoMa.entries()]
    .filter(([id]) => !saiDb[id] && !['294', '5097', '5098'].includes(id))
    .map(([id, thu_tu]) => M(id, thu_tu)),
];
const { proposed, soLech } = deXuatSuaOrderGoc(current, order);
check('de xuat sua dung 12 nguoi lech nha Bien', soLech === 12);
const diff = buildMemberDiff(current, proposed, { mode: 'partial' });
check('so sanh chi co o thu_tu',
  diff.cells.length === 12 && diff.cells.every((c) => c.field === 'thu_tu'));
const plan = applySelectedDiff(current, proposed, diff, new Set(diff.cells.map((c) => c.key)));
const sauSua = current.map((m) => plan.rowsToWrite.find((r) => r.id === m.id) ?? m);
check('ghi dung order goc, khong chen/dich',
  [484, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494, 495]
    .map((id) => sauSua.find((m) => m.id === String(id))?.thu_tu).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12');
const fam = getFamilyRelations(sauSua, '486');
check('chi tiet Dien: con thu 3, anh chi em order chung tu bo',
  fam.memberOrder === 3 &&
  fam.siblings.map((s) => `${s.thu_tu}.${s.id}`).join(',') ===
    '1.484,2.485,4.487,5.488,6.489,7.490,8.491,9.492,10.493,11.494,12.495');
// Cây thiếu mã trong file thì dừng, không ghi một phần.
let dungKhiThieu = false;
try {
  deXuatSuaOrderGoc(current.slice(0, 100), order);
} catch {
  dungKhiThieu = true;
}
check('cay thieu ma thi dung han', dungKhiThieu);

if (failed) process.exit(1);
