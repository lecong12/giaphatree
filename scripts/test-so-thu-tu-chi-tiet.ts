// Chi tiết người: nhãn con/anh chị em chỉ hiện số thứ tự (1)(2)(3),
// không ghi (thứ 1); danh sách xếp đúng thứ tự tăng dần.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { getFamilyRelations, normalizeSiblingThuTu } from '../src/utils/genealogyRules';

let failed = 0;
function check(name: string, cond: boolean) {
  console.log(cond ? 'OK' : 'FAIL', name);
  if (!cond) failed++;
}

const M = (id: string, thu_tu: number, extra: Partial<Member> = {}): Member =>
  ({ id, ho_ten: id, vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 2, thu_tu, ...extra }) as Member;

// Bố B, 4 con xáo trộn thứ tự nhập; xem chi tiết con thứ 3.
const members = [
  M('B', 1, { doi: 1 }),
  M('C3', 3, { id_bo: 'B' }),
  M('C1', 1, { id_bo: 'B' }),
  M('C4', 4, { id_bo: 'B' }),
  M('C2', 2, { id_bo: 'B' }),
  M('D2', 2, { doi: 3, id_bo: 'C3' }),
  M('D1', 1, { doi: 3, id_bo: 'C3' }),
];
const display = normalizeSiblingThuTu(members);
const fam = getFamilyRelations(display, 'C3');
check('anh chi em dung thu tu 1,2,4 (bo chinh minh thu 3)',
  fam.siblings.map((s) => s.thu_tu).join(',') === '1,2,4');
check('cac con dung thu tu 1,2',
  fam.children.map((c) => c.thu_tu).join(',') === '1,2');

const src = readFileSync('src/components/common/MemberDetailDrawer.tsx', 'utf8');
check('khong con nhan (thu N) o con/anh chi em', !src.includes('` (thứ ${'));
check('nhan chi la so (N)', (src.match(/` \(\$\{[a-z]+\.thu_tu\}\)`/g) ?? []).length === 4);

if (failed) process.exit(1);
