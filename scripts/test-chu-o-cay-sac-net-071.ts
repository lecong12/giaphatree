// Chữ ô cây sắc nét (anh Lê 31/12/2026): chữ họ tên hơi nhòa, nhất là
// chữ tím vợ/dâu trên nền trắng. Chỉ màn hình chính, 4 luồng in giữ nguyên.
import { readFileSync } from 'node:fs';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}

const canvas = readFileSync('src/components/tree/OrgChartCanvas.tsx', 'utf8');
const css = readFileSync('src/index.css', 'utf8');
const role = readFileSync('src/utils/roleColors.ts', 'utf8');

check('Tên chính cỡ nền 13px', canvas.includes('fitNameFontSize(member.ho_ten, nameAvailPx, 13)'));
check('Tên vợ/con gái cỡ nền 12.5px', (canvas.match(/12\.5/g) ?? []).length >= 2);
check('Chữ vợ tím đậm purple-800 (qua roleColors, con rể xanh riêng)', canvas.includes('roleColors(wife.vai_tro).nameTextClass') && role.includes("nameTextClass: 'text-purple-800'"));
check('Không còn chữ vợ tím nhạt purple-600', !canvas.includes('text-purple-600'));
check('roleColors tên vợ/dâu tím đậm', role.includes("nameTextClass: 'text-purple-800'"));
check('Màu in vợ/dâu giữ nguyên', role.includes("MAU_VO_DAU = '#9333ea'"));
check('CSS viền nét mảnh chữ ô cây', css.includes('.org-card .font-ho-ten') && css.includes('-webkit-text-stroke: 0.25px currentColor'));
check('CSS khử răng cưa chữ ô cây', css.includes('text-rendering: optimizeLegibility'));

console.log(`test-chu-o-cay-sac-net-071: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
