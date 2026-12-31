// Đồng bộ Supabase (31/12/2026): chuyển đổi hàng bài viết/chuyên mục/
// sự kiện/quỹ họ + gộp bản trên máy vào bản chung. Bốn luồng in giữ nguyên.
import { readFileSync } from 'node:fs';
import {
  baiVietTuHang, chuyenMucTuHang, gopQuanTri, gopQuy, hangBaiViet,
  hangChuyenMuc, hangKhoanQuy, hangSuKien, khoanQuyTuHang, suKienTuHang,
} from '../src/features/dong-bo/dongBo';
import { duLieuMacDinh, type DuLieuQuanTri } from '../src/features/quan-tri/duLieuQuanTri';
import type { KhoanQuy } from '../src/features/dot-bon/duLieuDotBon';

let failed = 0, passed = 0;
function check(name: string, cond: boolean) {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name}`); }
}

const cm = { ma: 'tin-tuc', ten: 'Tin tức', moTa: 'Tin họ' };
check('Chuyên mục đi-về Supabase giữ nguyên',
  JSON.stringify(chuyenMucTuHang(hangChuyenMuc(cm))) === JSON.stringify(cm));

const bai = {
  ma: 'bai-1', tieuDe: 'Giỗ tổ', chuyenMuc: 'su-kien', noiDung: 'Mời cả họ',
  tacGia: 'Admin', trangThai: 'da_dang' as const, taoLuc: '2026-12-31T00:00:00.000Z',
};
const baiVe = baiVietTuHang(hangBaiViet(bai));
check('Bài viết đi-về giữ tiêu đề/trạng thái/chuyên mục',
  baiVe.tieuDe === 'Giỗ tổ' && baiVe.trangThai === 'da_dang' && baiVe.chuyenMuc === 'su-kien');
check('Trạng thái lạ ép về chờ duyệt',
  baiVietTuHang({ id: 'x', status: 'la' }).trangThai === 'cho_duyet');

const sk = {
  ma: 'sk-1', tieuDe: 'Họp họ', ngay: '2027-01-15', diaDiem: 'Nhà thờ họ',
  noiDung: '', tinNong: true, taoLuc: '',
};
const skVe = suKienTuHang(hangSuKien(sk));
check('Sự kiện đi-về giữ ngày/tin nóng', skVe.ngay === '2027-01-15' && skVe.tinNong);
check('Sự kiện không ngày gửi null, đọc về rỗng',
  hangSuKien({ ...sk, ngay: '' }).event_date === null
  && suKienTuHang({ id: 'y', event_date: null }).ngay === '');

const khoan: KhoanQuy = {
  id: 'quy-1', ngay: '2026-12-31', loai: 'thu', muc: 'Đóng góp công đức',
  nguoi: 'Lê Công A', soTien: 500000, ghiChu: 'Biên lai 01',
};
const khoanVe = khoanQuyTuHang(hangKhoanQuy(khoan));
check('Khoản quỹ đi-về giữ số tiền/loại/người',
  khoanVe.soTien === 500000 && khoanVe.loai === 'thu' && khoanVe.nguoi === 'Lê Công A');
check('Khoản quỹ loại lạ ép về thu, tiền chuỗi ép số',
  khoanQuyTuHang({ id: 'q', kind: 'la', amount: '2000' }).loai === 'thu'
  && khoanQuyTuHang({ id: 'q', amount: '2000' }).soTien === 2000);

// Gộp: bản máy có bài/sự kiện/chuyên mục riêng -> đẩy lên, không trùng mã.
const chung: DuLieuQuanTri = { ...duLieuMacDinh(), baiViet: [bai] };
const may: DuLieuQuanTri = {
  chuyenMuc: [...duLieuMacDinh().chuyenMuc, { ma: 'cm-rieng', ten: 'Riêng', moTa: '' }],
  baiViet: [bai, { ...bai, ma: 'bai-may', tieuDe: 'Bài trên máy' }],
  suKien: [sk],
};
const gop = gopQuanTri(chung, may);
check('Gộp quản trị: chỉ đẩy mục máy chưa có trên chung',
  gop.canDay.baiViet.length === 1 && gop.canDay.baiViet[0].ma === 'bai-may'
  && gop.canDay.suKien.length === 1 && gop.canDay.chuyenMuc.length === 1);
check('Gộp quản trị: bản chung giữ đủ, không trùng bài',
  gop.duLieu.baiViet.length === 2 && gop.duLieu.suKien.length === 1);

const gq = gopQuy([khoan], [khoan, { ...khoan, id: 'quy-may' },
  { ...khoan, id: 'quy-0', soTien: 0 }]);
check('Gộp quỹ: đẩy khoản máy mới, bỏ khoản 0 đồng',
  gq.canDay.length === 1 && gq.canDay[0].id === 'quy-may' && gq.duLieu.length === 2);

// Migration 0007: đủ bảng quỹ + policy RLS 4 bảng, chạy lại an toàn.
const sql = readFileSync('supabase/migrations/0007_dong_bo_quan_tri_quy.sql', 'utf8');
check('0007 tạo bảng fund_entries', sql.includes('create table if not exists public.fund_entries'));
for (const bang of ['article_categories', 'articles', 'events', 'fund_entries']) {
  check(`0007 bật RLS ${bang}`,
    sql.includes(`alter table public.${bang} enable row level security`));
}
check('0007 thành viên chỉ gửi bài chờ duyệt',
  sql.includes("status = 'cho_duyet'"));
check('0007 gỡ policy cũ trước khi tạo (chạy lại an toàn)',
  (sql.match(/drop policy if exists/g) ?? []).length >= 9);
check('0007 không cấp quyền cho anon',
  sql.includes('from anon') && !/grant[^;]*to anon/.test(sql));

// Bốn luồng in giữ nguyên: đợt này không sửa file luồng in.
const quanTri = readFileSync('src/features/quan-tri/QuanTri.tsx', 'utf8');
const dotBon = readFileSync('src/features/dot-bon/DotBon.tsx', 'utf8');
check('Quản trị nối đồng bộ Supabase', quanTri.includes('taiQuanTri') && quanTri.includes('luuBaiViet'));
check('Quỹ họ nối đồng bộ Supabase', dotBon.includes('taiQuy') && dotBon.includes('luuKhoanQuy'));

console.log(`test-dong-bo-068: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
