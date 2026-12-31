// Đợt 5 (31/12/2026): Quản lý nâng cao — khôi phục từng giá trị lịch sử,
// bật/tắt tiện ích công khai–thành viên, danh mục chi phái, học vấn thủ công.
// Bốn luồng in giữ nguyên: đợt này không sửa file luồng in.
import { readFileSync } from 'node:fs';
import type { Member, MemberChange } from '../src/types/genealogy';
import { mucHocVan } from '../src/features/cong-di-san/duLieuCong';
import {
  HOC_VI_THEO_MUC, danhMucChiPhai, docCaiDatTienIch, docTenChi,
  duocMoTienIch, keHoachKhoiPhuc, locLichSuKhoiPhuc, locNguoiHocVan,
} from '../src/features/dot-nam/duLieuDotNam';
import { taoMenu, type DauVaoMenu } from '../src/features/menu-truot/duLieuMenu';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}
function nguoi(o: Partial<Member>): Member {
  return {
    id: 'x', ho_ten: 'Lê Công X', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam', doi: 6,
    id_bo: '', id_chong: '', thu_tu: 1, trang_thai: 'con_song', nam_sinh: '', ngay_mat: '',
    ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '', hoc_vi: '',
    hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
    chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
    hien_thi_in: true, xac_nhan: 'chua', xac_nhan_boi: '', xac_nhan_luc: null, version: 1,
    ...o,
  };
}
function dong(o: Partial<MemberChange>): MemberChange {
  return {
    id: 'c1', member_id: 'a', field: 'nghe_nghiep', old_value: 'Giáo viên',
    new_value: 'Kỹ sư', changed_by: 'Admin', source: 'admin_direct',
    request_id: null, confirmed_by: '', batch_id: null,
    created_at: '2026-12-31T00:00:00Z', ...o,
  };
}
const a = nguoi({ id: 'a', ho_ten: 'Lê Công A', nghe_nghiep: 'Kỹ sư', doi: 7 });

const kh = keHoachKhoiPhuc(dong({}), a);
check('Khôi phục nghề nghiệp về giá trị cũ', kh.ok && kh.giaTri === 'Giáo viên');
check('Đã bằng giá trị cũ thì không khôi phục',
  !keHoachKhoiPhuc(dong({ old_value: 'Kỹ sư' }), a).ok);
check('Không khôi phục trường id / trường lạ',
  !keHoachKhoiPhuc(dong({ field: 'id', old_value: 'z' }), a).ok
  && !keHoachKhoiPhuc(dong({ field: 'version', old_value: '1' }), a).ok);
check('Khôi phục số đời ép kiểu số',
  keHoachKhoiPhuc(dong({ field: 'doi', old_value: '6', new_value: '7' }), a).giaTri === 6);
check('Số đời cũ không hợp lệ bị chặn',
  !keHoachKhoiPhuc(dong({ field: 'doi', old_value: 'x', new_value: '7' }), a).ok);
check('Khôi phục đúng/sai ép kiểu boolean',
  keHoachKhoiPhuc(dong({ field: 'hien_thi_in', old_value: 'false', new_value: 'true' }), a).giaTri === false);
check('Giới tính cũ ngoài danh sách bị chặn',
  !keHoachKhoiPhuc(dong({ field: 'gioi_tinh', old_value: 'Khac', new_value: 'Nam' }), a).ok);
check('Người không còn thì không khôi phục', !keHoachKhoiPhuc(dong({}), undefined).ok);
const dsLs = locLichSuKhoiPhuc(
  [dong({}), dong({ id: 'c2', old_value: 'Kỹ sư' })], [a], 'giao vien', true);
check('Lọc lịch sử khôi phục được + tìm không dấu', dsLs.length === 1 && dsLs[0].tenNguoi === 'Lê Công A');

// Bật/tắt tiện ích
const caiDat = docCaiDatTienIch('{"tien-ich":"thanh-vien","dot-bon":"tat","la":"x"}');
check('Đọc cài đặt tiện ích, bỏ giá trị lạ',
  caiDat['tien-ich'] === 'thanh-vien' && caiDat['dot-bon'] === 'tat'
  && Object.keys(caiDat).length === 2);
check('Mặc định công khai cho khách', duocMoTienIch({}, 'tien-ich', 'guest'));
check('Chỉ thành viên: khách bị chặn, thành viên mở được',
  !duocMoTienIch(caiDat, 'tien-ich', 'guest') && duocMoTienIch(caiDat, 'tien-ich', 'member'));
check('Tắt hẳn: thành viên bị chặn, Admin vẫn vào để bật lại',
  !duocMoTienIch(caiDat, 'dot-bon', 'member') && duocMoTienIch(caiDat, 'dot-bon', 'admin'));
check('Cài đặt hỏng thì về mặc định', Object.keys(docCaiDatTienIch('{hỏng')).length === 0);

// Danh mục chi phái: Phái Nhất cụ Phú đời 5, hai chi đời 6
const ds = [
  nguoi({ id: 'p5', ho_ten: 'Lê Công Phú', doi: 5, trang_thai: 'da_mat' }),
  nguoi({ id: 'c6a', ho_ten: 'Lê Công A6', doi: 6, id_bo: 'p5' }),
  nguoi({ id: 'c6b', ho_ten: 'Lê Công B6', doi: 6, id_bo: 'p5', trang_thai: 'da_mat' }),
  nguoi({ id: 'd7', ho_ten: 'Lê Công D7', doi: 7, id_bo: 'c6a' }),
  nguoi({ id: 'v7', ho_ten: 'Nguyễn Thị V', doi: 7, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: 'd7' }),
  nguoi({ id: 's5', ho_ten: 'Lê Công Sinh', doi: 5, trang_thai: 'da_mat' }),
];
const dm = danhMucChiPhai(ds);
const nhat = dm.find((x) => x.ma === 'nhat')!;
check('Phái Nhất đủ 5 người, 2 chi', nhat.tong === 5 && nhat.cacChi.length === 2);
check('Chi A6 gồm cụ + con + dâu, xếp trước',
  nhat.cacChi[0].ma === 'c6a' && nhat.cacChi[0].soNguoi === 3 && nhat.cacChi[0].conSong === 3);
check('Phái Nhì chưa có chi đời 6',
  dm.find((x) => x.ma === 'nhi')!.cacChi.length === 0);
check('Đọc tên chi riêng, bỏ trống',
  docTenChi('{"c6a":"Chi trưởng","c6b":"  "}').c6a === 'Chi trưởng'
  && !('c6b' in docTenChi('{"c6b":"  "}')));

// Học vấn thủ công ghi vào hoc_vi thật, thống kê đợt 1 xếp đúng mức
for (const muc of ['Tiến sĩ', 'Thạc sĩ', 'Đại học / Cử nhân / Kỹ sư / Bác sĩ',
  'Cao đẳng / Trung cấp', 'Phổ thông'] as const) {
  check(`Học vị ghi cho mức ${muc} xếp đúng`,
    mucHocVan(nguoi({ hoc_vi: HOC_VI_THEO_MUC[muc] })) === muc);
}
check('Chưa ghi học vấn thì hoc_vi trống', HOC_VI_THEO_MUC['Chưa ghi học vấn'] === '');
const dsHv = locNguoiHocVan(
  [nguoi({ id: 'h1', ho_ten: 'Lê Công Học' }),
   nguoi({ id: 'h2', ho_ten: 'Lê Công Sĩ', hoc_vi: 'Tiến sĩ' })],
  '', true, mucHocVan);
check('Lọc người chưa ghi học vấn', dsHv.length === 1 && dsHv[0].id === 'h1');

const vao: DauVaoMenu = {
  vaiTro: 'guest', tab: 'ORG_CHART', daXacNhan: 0, tongNguoi: 5,
  choDuyet: 0, canhBao: 0, locDangBat: false, soKetQuaLoc: 0,
};
check('Menu có Quản lý nâng cao',
  taoMenu(vao).some((n) => n.muc.some((m) => m.ma === 'dot-nam')));

const app = readFileSync('src/App.tsx', 'utf8');
check('App mở Quản lý nâng cao bằng hash',
  app.includes('#quan-ly-nang-cao') && app.includes('#danh-muc-chi-phai')
  && app.includes('#nhap-hoc-van') && app.includes('#bat-tat-tien-ich'));
check('App áp dụng bật/tắt tiện ích khi mở menu', app.includes('duocMoTienIch'));
const trang = readFileSync('src/features/dot-nam/DotNam.tsx', 'utf8');
check('Trang ghi rõ cài đặt/tên chi lưu máy, chưa đồng bộ',
  trang.includes('chưa đồng bộ cả họ') && trang.includes('lưu trên máy này'));
check('Khôi phục có xác nhận 2 bước + ghi nhật ký',
  trang.includes('Xác nhận khôi phục') && trang.includes('ghi nhật ký'));

console.log(`test-dot-nam-067: ${passed} đạt, ${failed} lỗi`);
if (failed > 0) process.exit(1);
