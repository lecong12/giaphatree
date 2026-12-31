// Đợt 3 (31/12/2026): Hồ sơ & xác nhận — thống kê xác nhận từng người,
// kho ảnh đại diện/tư liệu, ký ức lời kể, lịch sử thay đổi, 4 luồng in
// JPEG + lịch sử ấn bản, mục menu Hồ sơ. Luồng in giữ nguyên: chỉ kiểm
// trang Hồ sơ mở hộp In ấn sẵn có, không sửa file luồng in.
import { readFileSync } from 'node:fs';
import type {
  Member, MemberChange, MemberConfirmation, MemberMedia, MemberStory,
} from '../src/types/genealogy';
import {
  LUONG_IN_JPEG, dinhDangNgay, locKhoAnh, locKyUc, locLichSu, locXacNhan,
  luotTheoNguoi, thongKeKhoAnh, thongKeXacNhan,
} from '../src/features/ho-so/duLieuHoSo';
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
const ds = [
  nguoi({ id: 'a', ho_ten: 'Lê Công Phú', doi: 5, xac_nhan: 'da_xac_nhan', xac_nhan_boi: 'Admin' }),
  nguoi({ id: 'b', ho_ten: 'Nguyễn Thị B', doi: 6, xac_nhan: 'cho_duyet' }),
  nguoi({ id: 'c', ho_ten: 'Lê Công C', doi: 6, xac_nhan: 'tranh_chap' }),
  nguoi({ id: 'd', ho_ten: 'Lê Công D', doi: 7 }),
];
const conf: MemberConfirmation[] = [
  { id: '1', member_id: 'a', by_name: 'X', relation: '', verdict: 'dung', note: '', created_at: '' },
  { id: '2', member_id: 'a', by_name: 'Y', relation: '', verdict: 'dung', note: '', created_at: '' },
  { id: '3', member_id: 'c', by_name: 'Z', relation: '', verdict: 'sai', note: '', created_at: '' },
];
const tk = thongKeXacNhan(ds, conf);
check('Thống kê xác nhận đủ 4 trạng thái + phần trăm',
  tk.tong === 4 && tk.daXacNhan === 1 && tk.chua === 1 && tk.choDuyet === 1
  && tk.tranhChap === 1 && tk.phanTram === 25);
check('Lượt Đúng/Sai', tk.luotDung === 2 && tk.luotSai === 1);
check('Lượt theo người', luotTheoNguoi(conf).get('a')?.dung === 2
  && luotTheoNguoi(conf).get('c')?.sai === 1);
check('Lọc xác nhận không dấu', locXacNhan(ds, 'le cong phu', 'tat-ca', 0).length === 1);
check('Lọc theo trạng thái + đời',
  locXacNhan(ds, '', 'cho_duyet', 6)[0]?.id === 'b'
  && locXacNhan(ds, '', 'tat-ca', 6).length === 2);
check('Thống kê rỗng không chia 0', thongKeXacNhan([], []).phanTram === 0);

const media: MemberMedia[] = [
  { id: 'm1', member_id: 'a', kind: 'avatar', url: 'u1', caption: '', created_at: '2026-01-01' },
  { id: 'm2', member_id: 'a', kind: 'avatar', url: 'u2', caption: '', created_at: '2026-02-01' },
  { id: 'm3', member_id: 'b', kind: 'photo', url: 'u3', caption: 'Ảnh giỗ tổ', created_at: '2026-03-01' },
  { id: 'm4', member_id: 'c', kind: 'mo', url: '', caption: '', created_at: '' },
  { id: 'm5', member_id: 'd', kind: 'audio', url: 'u5', caption: '', created_at: '2026-04-01' },
];
const stories: MemberStory[] = [
  { id: 's1', member_id: 'a', title: 'Chuyện nhà thờ', content: 'Ngày xưa…', audio_url: 'a1', created_at: '2026-01-02' },
  { id: 's2', member_id: 'b', title: 'Lời kể', content: 'Bà kể…', audio_url: '', created_at: '2026-05-02' },
];
const tkAnh = thongKeKhoAnh(media, stories, ds.length);
check('Thống kê kho ảnh bỏ url trống, đếm người có ảnh đại diện',
  tkAnh.avatar === 2 && tkAnh.photo === 1 && tkAnh.mo === 0 && tkAnh.audio === 1
  && tkAnh.nguoiCoAnhDaiDien === 1 && tkAnh.kyUc === 2 && tkAnh.kyUcCoGhiAm === 1);
check('Lọc kho ảnh theo loại + tên không dấu',
  locKhoAnh(media, ds, 'nguyen thi', 'photo').length === 1
  && locKhoAnh(media, ds, '', 'tat-ca').length === 4);
check('Kho ảnh gắn tên + đời, mới nhất trước',
  locKhoAnh(media, ds, '', 'tat-ca')[0].id === 'm5'
  && locKhoAnh(media, ds, 'gio to', 'tat-ca')[0].tenNguoi === 'Nguyễn Thị B');
check('Lọc ký ức theo nội dung không dấu, mới nhất trước',
  locKyUc(stories, ds, 'nha tho').length === 1
  && locKyUc(stories, ds, '')[0].id === 's2');

const rows: MemberChange[] = [
  { id: 'r1', member_id: 'a', field: 'ho_ten', old_value: 'Phu', new_value: 'Phú', changed_by: 'Admin', source: 'admin_direct', request_id: null, confirmed_by: '', batch_id: null, created_at: '2026-01-01' },
  { id: 'r2', member_id: 'b', field: 'nam_sinh', old_value: null, new_value: '1950', changed_by: 'Thành viên', source: 'approve_request', request_id: null, confirmed_by: 'Cô B', batch_id: null, created_at: '2026-01-02' },
];
check('Lọc lịch sử theo nguồn + tìm không dấu',
  locLichSu(rows, ds, '', 'admin_direct').length === 1
  && locLichSu(rows, ds, 'le cong phu', 'tat-ca')[0]?.id === 'r1'
  && locLichSu(rows, ds, '1950', 'tat-ca')[0]?.tenNguoi === 'Nguyễn Thị B');

check('Đủ 4 luồng in JPEG, đúng thứ tự',
  LUONG_IN_JPEG.length === 4
  && LUONG_IN_JPEG.map((l) => l.ma).join(',') === 'ban-in,pha-do,bo-tranh,mot-to');
check('Định dạng ngày', dinhDangNgay('') === '' && dinhDangNgay('không-phải-ngày') === 'không-phải-ngày'
  && dinhDangNgay('2026-12-31T00:00:00Z').includes('2026'));

// Menu: mọi vai trò thấy Hồ sơ & xác nhận
const dauVao = (vaiTro: DauVaoMenu['vaiTro']): DauVaoMenu => ({
  vaiTro, tab: 'ORG_CHART', daXacNhan: 1, tongNguoi: 4, choDuyet: 0,
  canhBao: 0, locDangBat: false, soKetQuaLoc: 0,
});
for (const vt of ['admin', 'member', 'guest'] as const) {
  check(`Menu ${vt} có Hồ sơ & xác nhận`,
    taoMenu(dauVao(vt)).some((n) => n.muc.some((m) => m.ma === 'ho-so')));
}

// Nối trong App + giữ nguyên luồng in (chỉ mở hộp In ấn sẵn có)
const app = readFileSync('src/App.tsx', 'utf8');
check('App nối trang Hồ sơ + hash',
  app.includes("from './features/ho-so/HoSo'")
  && app.includes('#ho-so') && app.includes('#lich-su-an-ban')
  && app.includes("case 'ho-so'"));
const hoSo = readFileSync('src/features/ho-so/HoSo.tsx', 'utf8');
check('Trang Hồ sơ chỉ mở hộp In ấn, đọc print_editions, không vẽ in',
  hoSo.includes('onMoInAn') && hoSo.includes("from('print_editions')")
  && !hoSo.includes('canvas') && !hoSo.includes('toBlob'));

console.log(`\nĐợt 3 Hồ sơ: ${passed} đạt, ${failed} lỗi.`);
if (failed > 0) process.exit(1);
