// Lệnh 024 (gộp bản đầy đủ): nút "Thêm người" trên màn chính cho Thành viên,
// và dòng ngày tháng / LIỆT SỸ / nhà chồng trên bản in.
import { readFileSync } from 'node:fs';
import { personTextLines, posterLifeParts, posterLifeText, posterGioText } from '../src/utils/posterLayout';
import type { Member } from '../src/types/genealogy';

let failed = 0;
let passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1;
  else {
    failed += 1;
    console.error(`KHÔNG ĐẠT: ${name} ${extra}`);
  }
}

// 1. Nút "Thêm người" trên màn chính. Lệnh 062 (30/12/2026, anh Hán): mọi nút
// đầu trang vào menu trượt; nút Menu luôn hiện (cả khi thu gọn), mục "Thêm người"
// chỉ Thành viên thấy và mở thẳng bước thêm người qua form đề xuất.
const app = readFileSync('src/App.tsx', 'utf8');
const duLieuMenu = readFileSync('src/features/menu-truot/duLieuMenu.ts', 'utf8');
check('menu có mục Thêm người chỉ cho Thành viên', /if \(thanhVien\) \{[\s\S]{0,300}ma: 'them-nguoi'/.test(duLieuMenu));
const caseThem = app.slice(app.indexOf("case 'them-nguoi':"), app.indexOf("case 'them-nguoi':") + 200);
check('mục Thêm người mở thẳng bước thêm người', /startWithAdd: true/.test(caseThem));
check('mục Thêm người đi qua form đề xuất (chờ Admin duyệt)', /setProposalState\(/.test(caseThem));
check('nút Menu nằm ngoài điều kiện thu gọn', /\{\/\* Lệnh 062[^\n]*\*\/\}\s*\n\s*<MenuTrangChinh /.test(app));
// Anh Hán 30/12 "Để 2 nút ở ngoài": nút Thêm người nằm sẵn trên thanh đầu (cả khi thu gọn).
const ngoai = readFileSync('src/features/menu-truot/NutNgoaiMenu.tsx', 'utf8');
check('nút Thêm người ngoài menu chỉ cho Thành viên', /dauVao\.vaiTro === 'member' && \(\s*\n\s*<button[\s\S]{0,120}data-testid="nut-them-nguoi"/.test(ngoai));
check('nút Thêm người ngoài menu mở mục them-nguoi', ngoai.includes("onChon('them-nguoi')"));
check('App gắn nút ngoài menu không phụ thuộc thu gọn', /\{\/\* Lệnh 062[^\n]*\*\/\}\s*\n\s*<NutNgoaiMenu /.test(app));
check('ProposalModal nhận startWithAdd', /startWithAdd=\{proposalState\.startWithAdd === true\}/.test(app));
const form = readFileSync('src/components/modals/ProposalModal.tsx', 'utf8');
check('form có 3 cách thêm', ['Thêm con mới', 'Thêm vợ', 'Thêm con dâu chưa rõ chồng'].every((t) => form.includes(t)));
check('form mở ở bước chọn cách thêm', /setAddChooser\(startWithAdd\)/.test(form));

// 2. Bản in: dòng ngày tháng, LIỆT SỸ, nhà chồng.
const nguoi = (p: Partial<Member>): Member =>
  ({
    id: 'X', ho_ten: 'NGUYỄN VĂN MẪU', doi: 5, thu_tu: 1, vai_tro: 'con_trai', gioi_tinh: 'nam',
    id_bo: 'B', id_chong: '', nam_sinh: '', ngay_mat: '', ngay_gio_am: '', trang_thai: 'da_mat',
    ghi_chu: '', thong_tin_chong: '', ...p,
  }) as unknown as Member;
check('sinh + mất đủ ngày', posterLifeText(nguoi({ nam_sinh: '1868', ngay_mat: '19/08/1903' })) === '1868 – 1903'); // lệnh 028: bản in chỉ năm
check('chỉ năm', posterLifeText(nguoi({ nam_sinh: '1895', ngay_mat: '1933' })) === '1895 – 1933');
check('còn sống', posterLifeText(nguoi({ nam_sinh: '1975', trang_thai: 'con_song' })) === '1975 –');
check('thiếu năm sinh', posterLifeText(nguoi({ ngay_mat: '1903-08-19' })) === '– 1903'); // lệnh 028
check('chỉ có giỗ âm', posterLifeText(nguoi({ ngay_gio_am: '24/1' })) === '24/01');
check('người sống không in giỗ', posterLifeText(nguoi({ trang_thai: 'con_song', ngay_gio_am: '24/1' })) === '');
check('không có gì thì rỗng', posterLifeParts(nguoi({})).length === 0);
check('giỗ sai bỏ qua', posterGioText('45/13') === '');

const ls = personTextLines(nguoi({ nam_sinh: '1940', ngay_mat: '1968', ghi_chu: 'Liệt sỹ' }), [], 60);
check('dòng LIỆT SỸ', ls.some((l) => l.kind === 'martyr' && l.text === 'LIỆT SỸ'));
const ns = personTextLines(nguoi({ vai_tro: 'con_gai', thong_tin_chong: 'Lấy chồng bên nhà ông Mẫu' }), [], 60);
check('dòng nhà chồng con gái', ns.filter((l) => l.kind === 'note').map((l) => l.text).join(' ') === 'LẤY CHỒNG BÊN NHÀ ÔNG MẪU');
const nt = personTextLines(nguoi({ vai_tro: 'con_trai', thong_tin_chong: 'Lấy chồng bên nhà ông Mẫu' }), [], 60);
check('con trai không in dòng nhà chồng', !nt.some((l) => l.kind === 'note'));
const hep = personTextLines(nguoi({ nam_sinh: '1868', ngay_mat: '19/8/1903' }), [], 8);
check('ô hẹp: ngày tháng xuống 2 dòng', hep.filter((l) => l.kind === 'life').length === 2);

console.log(`test-them-nguoi-ban-in-024: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
