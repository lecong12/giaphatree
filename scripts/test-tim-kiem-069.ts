// Thanh tìm kiếm luôn hiển thị ở cả chế độ đầy đủ và thu gọn phần đầu
// (anh Lê chốt 31/12/2026). Bốn luồng in giữ nguyên.
import { readFileSync } from 'node:fs';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}

const app = readFileSync('src/App.tsx', 'utf8');

check('Ô tìm kiếm màn rộng không bị ẩn khi thu gọn phần đầu',
  !app.includes("headerCollapsed ? 'hidden' : 'hidden lg:block'"));
check('Ô tìm kiếm màn rộng luôn hiện từ lg trở lên',
  app.includes("'relative flex-1 max-w-md min-w-[180px] order-3 w-full lg:w-auto hidden lg:block'"));
check('Ô tìm kiếm điện thoại vẫn luôn hiện ngoài header',
  app.includes("renderSearchBox('mobile', 'relative flex-1 min-w-0')"));
check('Placeholder tìm họ tên/năm sinh/ngày giỗ giữ nguyên',
  app.includes('placeholder="Tìm họ tên, năm sinh, ngày giỗ..."'));

const layout = readFileSync('src/utils/treeLayout.ts', 'utf8');
const canvas = readFileSync('src/components/tree/OrgChartCanvas.tsx', 'utf8');
check('Ô người màn hình thu hẹp 204 -> 168', layout.includes('export const CARD_WIDTH_SCREEN = 168;'));
check('Bản in giữ CARD_WIDTH 204', layout.includes('export const CARD_WIDTH = 204;') && layout.includes('beRongO = CARD_WIDTH'));
check('Cây màn hình dùng ô hẹp', canvas.includes('CARD_WIDTH_SCREEN, // ô người thu hẹp'));

console.log(`test-tim-kiem-069: ${passed} đạt, ${failed} không đạt`);
if (failed > 0) process.exit(1);
