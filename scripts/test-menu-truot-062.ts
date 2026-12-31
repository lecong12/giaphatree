// Lệnh 062 (30/12/2026, anh Hán): gom nút chức năng đầu trang vào menu trượt.
// Kiểm: đủ mọi chức năng cũ, đúng quyền theo vai trò, App chỉ còn nút Menu
// trên thanh đầu, phần đầu mở rộng chỉ còn giải thích ký hiệu.
import { readFileSync } from 'node:fs';
import { taoMenu, soTrenNutMenu, vuotDeDong, type DauVaoMenu, type MaMuc } from '../src/features/menu-truot/duLieuMenu';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}
const dv = (o: Partial<DauVaoMenu>): DauVaoMenu => ({
  vaiTro: 'member', tab: 'ORG_CHART', daXacNhan: 378, tongNguoi: 386, choDuyet: 0,
  canhBao: 0, locDangBat: false, soKetQuaLoc: 0, ...o,
});
const ma = (v: DauVaoMenu) => taoMenu(v).flatMap((n) => n.muc.map((m) => m.ma));
const muc = (v: DauVaoMenu, m: MaMuc) => taoMenu(v).flatMap((n) => n.muc).find((x) => x.ma === m);

const chung: MaMuc[] = ['cong-di-san', 'tien-ich', 'loc', 'lich-gio', 'thong-ke', 'thong-ke-dong-toc', 'xung-ho', 'xac-nhan', 'in-an', 'huong-dan', 'cai-app', 'tai-khoan'];
const chiAdmin: MaMuc[] = ['so-do', 'sua-noi', 'du-lieu', 'duyet', 'doi-mat-khau', 'lich-su'];
const chiThanhVien: MaMuc[] = ['de-xuat', 'them-nguoi'];

const admin = ma(dv({ vaiTro: 'admin' }));
const tv = ma(dv({ vaiTro: 'member' }));
check('Admin thấy đủ mục chung + mục Admin', [...chung, ...chiAdmin].every((m) => admin.includes(m)));
check('Admin không thấy mục chỉ Thành viên (như thanh cũ)', chiThanhVien.every((m) => !admin.includes(m)));
check('Thành viên thấy mục chung + Đề xuất, Thêm người', [...chung, ...chiThanhVien].every((m) => tv.includes(m)));
check('Thành viên KHÔNG thấy mục Admin', chiAdmin.every((m) => !tv.includes(m)));
check('Không trùng mục', new Set(admin).size === admin.length && new Set(tv).size === tv.length);
check('Xác nhận hiện số x / tổng', muc(dv({}), 'xac-nhan')?.so === '378 / 386');
check('Duyệt hiện số chờ duyệt', muc(dv({ vaiTro: 'admin', choDuyet: 3 }), 'duyet')?.so === '3');
check('Nút Menu có số chờ duyệt cho Admin', soTrenNutMenu({ vaiTro: 'admin', choDuyet: 3 }) === 3);
check('Nút Menu không có số cho Thành viên', soTrenNutMenu({ vaiTro: 'member', choDuyet: 3 }) === 0);
check('Sửa & Nối hiện số cảnh báo', muc(dv({ vaiTro: 'admin', canhBao: 2 }), 'sua-noi')?.so === '2');
check('Tab đang mở được đánh dấu', muc(dv({ vaiTro: 'admin', tab: 'ADMIN_EDITOR' }), 'sua-noi')?.dangChon === true && !muc(dv({ vaiTro: 'admin', tab: 'ADMIN_EDITOR' }), 'so-do')?.dangChon);
check('Lọc đang bật hiện số kết quả', muc(dv({ locDangBat: true, soKetQuaLoc: 12 }), 'loc')?.so === '12');
check('Tài khoản ghi vai trò', muc(dv({ vaiTro: 'admin' }), 'tai-khoan')?.nhan === 'Tài khoản: Admin');
check('Mỗi mục có tên và mô tả', taoMenu(dv({ vaiTro: 'admin' })).every((n) => n.muc.every((m) => m.nhan.length > 3 && m.moTa.length > 3)));
check('Vuốt trái đủ xa thì đóng', vuotDeDong(-80, 10) && !vuotDeDong(-30, 0) && !vuotDeDong(-80, 120) && !vuotDeDong(80, 0));

const app = readFileSync('src/App.tsx', 'utf8');
const header = app.slice(app.indexOf('<header'), app.indexOf('</header>'));
check('App nối menu thanh đầu + nút nổi', (app.match(/<MenuTrangChinh /g) ?? []).length === 2 && header.includes('<MenuTrangChinh') && app.includes('chonMucMenu} noi'));
check('Thanh đầu không còn nút chức năng cũ', ['setLunarModalOpen(true)', 'setStatsModalOpen(true)', 'setPrintModalOpen(true)', 'setBackupModalOpen(true)', 'setChangeHistoryModalOpen(true)', 'setPwaModalOpen(true)', 'setLoginModalOpen(true)', 'setGuideOpen(true)', "setActiveTab('ADMIN_EDITOR')"].every((x) => !header.includes(x)));
check('Phần đầu mở rộng chỉ còn chú giải', header.includes('<ChuGiaiDau />') && header.includes('max-h-[32dvh] overflow-y-auto'));
check('Mobile luôn mở đầu thu gọn thanh mỏng (anh Lê 31/12/2026)', app.includes("window.matchMedia('(max-width: 1023px)').matches) return true"));
check('Thanh mỏng vẫn hiện tổng số người', header.includes('headerCollapsed ? (') && header.includes('Tổng {visibleMembers.length} người'));
check('Nút mở chú thích có nhãn rõ', header.includes('Mở chú thích màu thẻ và ký hiệu'));
check('Header mobile một hàng, không xuống dòng nút', header.includes('flex flex-nowrap lg:flex-wrap'));
const sw = app.slice(app.indexOf('const chonMucMenu'), app.indexOf('const chonMucMenu') + 3500);
const moiMa: MaMuc[] = [...chung, ...chiAdmin, ...chiThanhVien];
check('App xử lý đủ mọi mục', moiMa.every((m) => sw.includes(`case '${m}':`)));
const menu = readFileSync('src/features/menu-truot/MenuTrangChinh.tsx', 'utf8');
check('Menu thu hẹp 340px, điện thoại tối đa 85vw (anh Lê 14:48 30/12/2026)', menu.includes('w-[min(85vw,340px)]'));
check('Menu trượt từ trái', menu.includes('-translate-x-full') && menu.includes('left-0'));
check('Đóng bằng nền tối và phím Esc', menu.includes("e.key === 'Escape'") && menu.includes('onClick={() => setMo(false)}'));
const gd = readFileSync('src/features/menu-truot/ChuGiaiDau.tsx', 'utf8');
check('Chú giải có Suất đinh, Con dâu, Con gái', gd.includes('Suất đinh') && gd.includes('Con dâu') && gd.includes('Con gái') && gd.includes('<SymbolLegend />'));

// Anh Hán 30/12 "Để 2 nút ở ngoài": Xác nhận (mọi người) + Thêm người (Thành viên) trên thanh đầu.
const ngoai = readFileSync('src/features/menu-truot/NutNgoaiMenu.tsx', 'utf8');
check('Nút ngoài: Xác nhận cho mọi người, có số x / tổng', ngoai.includes("onChon('xac-nhan')") && ngoai.includes('{dauVao.daXacNhan} / {dauVao.tongNguoi}') && !/vaiTro === '\w+' && \(\s*\n\s*<button[^>]*\n[^>]*onClick=\{\(\) => onChon\('xac-nhan'\)/.test(ngoai));
check('Nút ngoài: Thêm người chỉ Thành viên', /dauVao\.vaiTro === 'member' && \([\s\S]{0,200}onChon\('them-nguoi'\)/.test(ngoai));
check('App gắn nút ngoài một lần, trong thanh đầu', (app.match(/<NutNgoaiMenu /g) ?? []).length === 1 && header.includes('<NutNgoaiMenu'));
check('Hai mục vẫn có trong menu', tv.includes('xac-nhan') && tv.includes('them-nguoi') && admin.includes('xac-nhan'));

console.log(`test-menu-truot-062: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);

const menuTsx = readFileSync('src/features/menu-truot/MenuTrangChinh.tsx', 'utf8');
check('Nút Menu luôn có chữ Menu cả điện thoại', menuTsx.includes('<span>Menu</span>') && !menuTsx.includes('hidden sm:inline'));
check('Có nút Menu nổi góc dưới trái, ẩn khi in', menuTsx.includes('fixed left-3 bottom-3') && menuTsx.includes('print:hidden'));
check('Màn khách cũng thấy nút Menu', app.includes('data-nut-menu-khach'));
check('Menu có Thống kê dòng tộc', tv.includes('thong-ke-dong-toc'));
console.log(`test-menu-truot-062 bổ sung: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
