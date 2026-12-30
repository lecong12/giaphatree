// Lệnh 062b (30/12/2026, anh Hán): mọi màn chức năng có nút X tròn to (gấp 1,5
// lần nút cũ) ở góc trên bên phải; bấm là đóng màn, về cây gia phả chính.
import { readFileSync } from 'node:fs';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}
const doc = (f: string) => readFileSync(f, 'utf8');

const nut = doc('src/features/menu-truot/NutDongTron.tsx');
check('nút tròn 48px (gấp 1,5 lần nút cũ 32px)', nut.includes('w-12 h-12 rounded-full'));
check('chữ X to 28px', nut.includes('w-7 h-7'));
check('có nhãn cho người dùng đọc màn hình', nut.includes('aria-label={nhan}'));

// [file, số nút tròn tối thiểu, gọi hàm đóng]
const man: [string, string, number][] = [
  ['Lịch giỗ', 'src/components/modals/LunarCalendarModal.tsx', 1],
  ['Thống kê', 'src/components/modals/StatisticsModal.tsx', 1],
  ['In ấn', 'src/components/print/PrintModal.tsx', 1],
  ['Xác nhận', 'src/components/modals/ConfirmationListModal.tsx', 1],
  ['Tiến độ xác nhận', 'src/components/modals/ConfirmationProgressModal.tsx', 1],
  ['Tra xưng hô', 'src/components/modals/KinshipModal.tsx', 1],
  ['Đề xuất / Thêm người', 'src/components/modals/ProposalModal.tsx', 1],
  ['Duyệt / Đổi mật khẩu', 'src/components/admin/ApprovalQueueModal.tsx', 1],
  ['Đăng nhập + Xuất nhập dữ liệu + Cài app', 'src/components/modals/AuthAndBackupModal.tsx', 3],
  ['Lịch sử thay đổi', 'src/components/admin/ChangeHistory.tsx', 1],
  ['Admin sửa trực tiếp', 'src/components/admin/AdminDirectEditModal.tsx', 1],
  ['Hướng dẫn dùng app', 'src/components/modals/Guide.tsx', 1],
  ['Thông tin một người', 'src/components/common/MemberDetailDrawer.tsx', 1],
];
for (const [ten, f, n] of man) {
  const s = doc(f);
  const so = (s.match(/<NutDongTron onClick=\{(onClose|close)\}/g) ?? []).length;
  check(`${ten}: có ${n} nút X tròn gọi đúng hàm đóng`, so >= n);
  check(`${ten}: không còn nút X nhỏ kiểu cũ ở đầu hộp`, !/className="p-1(\.5)? rounded-(full|lg)[^"]*"\s*(onClick=\{onClose\}|>)\s*\n?\s*(aria-label="Đóng"\s*\n\s*>)?\s*<X className="w-[45] h-[45]"/.test(s));
}

const app = doc('src/App.tsx');
check('tab Sửa thông tin & Nối nhánh có thanh X về cây', /<ThanhVeCay tieuDe="Sửa thông tin & Nối nhánh" onDong=\{\(\) => setActiveTab\('ORG_CHART'\)\} \/>/.test(app));
check('thanh Lọc có nút X tròn', app.includes('<NutDongTron onClick={() => setShowFilterBar(false)}'));

console.log(`test-nut-dong-062b: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
