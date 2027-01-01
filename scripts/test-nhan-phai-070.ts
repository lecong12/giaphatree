// Nhãn ô cây (anh Lê chốt 31/12/2026): bỏ "Thứ 1/Thứ 2...", thay bằng
// Phái Nhất/Nhì/Ba/Bốn từ đời 5; đời 1-4 chưa phân phái, không hiện phái.
// Bốn luồng in giữ nguyên.
import { readFileSync } from 'node:fs';
import { tenPhaiCua } from '../src/features/cong-di-san/duLieuCong';
import type { Member } from '../src/types/genealogy';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}

const mk = (id: string, ho_ten: string, doi: number, id_bo = '', id_chong = '') =>
  ({ id, ho_ten, doi, id_bo, id_chong }) as Member;

const members = [
  mk('d4', 'Lê Công Tống', 4),
  mk('phu', 'Lê Công Phú', 5, 'd4'),
  mk('sinh', 'Lê Công Sinh', 5, 'd4'),
  mk('lai', 'Lê Công Lại', 5, 'd4'),
  mk('nhon', 'Lê Công Nhơn', 5, 'd4'),
  mk('con-phu', 'Lê Công A', 9, 'phu'),
  mk('con-sinh', 'Lê Thị B', 8, 'sinh'),
  mk('con-lai', 'Lê Công C', 7, 'lai'),
  mk('vo-nhon', 'Mai Thị D', 9, '', 'nhon'),
  mk('chua-noi', 'Lê Công E', 9),
];
const byId = new Map(members.map((m) => [m.id, m]));

check('Đời 4 không hiện phái', tenPhaiCua(members[0], byId) === null);
check('Cụ đời 5 Phú -> Phái Nhất', tenPhaiCua(members[1], byId) === 'Phái Nhất');
check('Con cháu Phái Nhất', tenPhaiCua(members[5], byId) === 'Phái Nhất');
check('Con cháu Phái Nhì', tenPhaiCua(members[6], byId) === 'Phái Nhì');
check('Con cháu Phái Ba', tenPhaiCua(members[7], byId) === 'Phái Ba');
check('Vợ theo chồng Phái Bốn', tenPhaiCua(members[8], byId) === 'Phái Bốn');
check('Chưa nối phái -> không hiện', tenPhaiCua(members[9], byId) === null);

const canvas = readFileSync('src/components/tree/OrgChartCanvas.tsx', 'utf8');
check('Đầu ô không còn nhãn Thứ', !canvas.includes('`Thứ ${member.thu_tu}`'));
check('Đầu ô hiện tên phái', canvas.includes('` • ${tenPhai}`'));
check('Đầu ô bỏ nhãn Vợ/Dâu (màu đã phân biệt)', !canvas.includes("'/Dâu'") && canvas.includes("(member.vai_tro === 'vo_dau' || member.vai_tro === 'con_re') && roleTheme.roleTag"));
check('Vợ đời 5 hiện phái theo chồng khi không nhãn vai trò', canvas.includes('` • ${tenPhai}`'));

console.log(`test-nhan-phai-070: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
