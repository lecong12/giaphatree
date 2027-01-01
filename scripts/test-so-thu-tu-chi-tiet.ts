// Chi tiết người: thứ tự anh chị em căn cứ order gốc (thu_tu theo từng
// mẹ), hiển thị "1. Tên, 2. Tên"; không đánh số lại gộp cả bố/theo tuổi.
// Ca Lê Công Kỷ: bố Biên, mẹ Xân (vợ 1) con order 1..8, mẹ Trai (vợ 2)
// con order 1..4 (Kỷ order 4) — trước đây hiện Kỷ con thứ 12, anh chị
// em bị đánh lại 1..11 sai order.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { applySiblingOrderShift, getFamilyRelations, titleCaseName } from '../src/utils/genealogyRules';

let failed = 0;
function check(name: string, cond: boolean) {
  console.log(cond ? 'OK' : 'FAIL', name);
  if (!cond) failed++;
}
const M = (id: string, thu_tu: number, extra: Partial<Member> = {}): Member =>
  ({ id, ho_ten: id, vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 9, thu_tu, ...extra }) as Member;

const members = [
  M('BIEN', 7, { doi: 8 }),
  M('XAN', 1, { doi: 8, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'BIEN' }),
  M('TRAI', 2, { doi: 8, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'BIEN' }),
  // Con mẹ Xân order 1..8 (xáo trộn khi nhập)
  M('THIEU', 5, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('NGOAN', 1, { id_bo: 'BIEN', id_me: 'XAN' }),
  M('DANG2', 8, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('BANG', 4, { id_bo: 'BIEN', id_me: 'XAN' }),
  M('MEN', 6, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('DIEN', 3, { id_bo: 'BIEN', id_me: 'XAN' }),
  M('CHUNG', 7, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  M('DANG', 2, { id_bo: 'BIEN', id_me: 'XAN', gioi_tinh: 'Nu' }),
  // Con mẹ Trai order 1..4
  M('KY', 4, { id_bo: 'BIEN', id_me: 'TRAI' }),
  M('THUY', 3, { id_bo: 'BIEN', id_me: 'TRAI', gioi_tinh: 'Nu' }),
  M('THANH', 1, { id_bo: 'BIEN', id_me: 'TRAI', gioi_tinh: 'Nu' }),
  M('NHAN', 2, { id_bo: 'BIEN', id_me: 'TRAI', gioi_tinh: 'Nu' }),
];
const fam = getFamilyRelations(members, 'KY');
check('anh chi em theo order tung me',
  fam.siblings.map((s) => `${s.thu_tu}.${s.id}`).join(',') ===
  '1.NGOAN,2.DANG,3.DIEN,4.BANG,5.THIEU,6.MEN,7.CHUNG,8.DANG2,1.THANH,2.NHAN,3.THUY');
const famBo = getFamilyRelations(members, 'BIEN');
check('cac con theo order tung me, Ky order 4',
  famBo.children.map((c) => `${c.thu_tu}.${c.id}`).join(',').endsWith('1.THANH,2.NHAN,3.THUY,4.KY'));

// Nhập toàn bộ (prev trống): order gốc giữ nguyên, không đánh gộp 1..12.
const imported = applySiblingOrderShift([], members).members;
check('nhap toan bo giu order goc',
  imported.find((m) => m.id === 'KY')?.thu_tu === 4 &&
  imported.find((m) => m.id === 'THANH')?.thu_tu === 1 &&
  imported.find((m) => m.id === 'NGOAN')?.thu_tu === 1 &&
  imported.find((m) => m.id === 'DANG2')?.thu_tu === 8);

// DB bị đánh gộp: con vợ cả lưu 5..12, con vợ hai 1..4 — hiển thị
// vẫn phải 1..8 rồi 1,3,4 (ca Lê Thị Nhàn).
const merged = members.map((m) => m.id_me === 'XAN' ? { ...m, thu_tu: m.thu_tu + 4 } : m);
const famNhan = getFamilyRelations(merged, 'NHAN');
check('db danh gop van hien order tung me',
  famNhan.siblings.map((s) => s.thu_tu).join(',') === '1,2,3,4,5,6,7,8,1,3,4' &&
  famNhan.memberOrder === 2);

const src = readFileSync('src/components/common/MemberDetailDrawer.tsx', 'utf8');
check('khong danh so lai trong chi tiet', !src.includes('normalizeSiblingThuTu'));
check('hien thi dang 1. Ten', (src.match(/`\$\{[a-z]+\.thu_tu\}\. `/g) ?? []).length === 4);
check('khong con nhan (N)', !src.includes('` (${'));
check('ho ten hoa dau moi tu', titleCaseName('LÊ THỊ THIỂU') === 'Lê Thị Thiểu' && titleCaseName('LÊ CÔNG KỶ') === 'Lê Công Kỷ');
check('danh sach dung titleCaseName', (src.match(/titleCaseName\([a-z]+\.ho_ten\)/g) ?? []).length >= 4);

if (failed) process.exit(1);
