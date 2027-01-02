# Migration database

**Cài mới / nâng cấp: chạy MỘT LẦN file chính thức
`supabase/schema.sql`** (gom migration
0001–0014 theo đúng thứ tự phụ thuộc, idempotent, chạy lại an toàn,
không xóa dữ liệu). Không chạy lẻ từng file nữa.

Các file lẻ dưới đây chỉ giữ làm lịch sử. Migration phát sinh sau này:
thêm file số tiếp theo (0015…) VÀ gộp luôn vào `supabase/schema.sql`, ghi
CHANGELOG, không sửa/đổi tên file cũ.

| Thứ tự | File | Nội dung |
|---|---|---|
| 0001 | `0001_nhap_lieu.sql` | Biệt danh, nơi an táng, link bản đồ, ảnh mộ |
| 0002 | `0002_xoa_anh.sql` | Đề xuất xóa ảnh chờ Admin duyệt |
| 0003 | `0003_hien_thi_pha_do_file_in.sql` | Cột hiển thị phả đồ/file in |
| 0004 | `0004_sao_luu_khoi_phuc.sql` | Hàm Sao lưu 1 chạm + Khôi phục (chỉ Admin) |
| 0005 | `0005_kiem_quyen_004.sql` | Kiểm quyền, chặn đường dẫn ảnh ngoài `avatars/<mã>/` |
| 0006 | `0006_quan_tri_bai_viet.sql` | Bảng `article_categories`, `articles`, `events` |
| 0007 | `0007_dong_bo_quan_tri_quy.sql` | Bảng `fund_entries` + RLS đồng bộ quản trị/quỹ |
| 0008 | `0008_sao_luu_mo_rong.sql` | Sao lưu/khôi phục đủ 13 bảng, tương thích ngược |
| 0009 | `0009_quy_tac_soat_loi.sql` | Quy tắc soát lỗi R1–R9 phía máy chủ |
| 0010 | `0010_con_re.sql` | Vai trò con rể `con_re` nối với vợ |
| 0011 | `0011_csv_day_du_data_ddata.sql` | Cột Data/dData đầy đủ cho CSV 41 cột |
| 0012 | `0012_dong_bo_anh_family_app.sql` | Thành viên tải ảnh Cloudinary, ghi `members.image` để đồng bộ family-app |
| 0013 | `0013_dong_bo_tat_ca_truong.sql` | Đồng bộ tất cả trường với family-app: `sync_updated_at/source/event_id` + bảng `member_sync_tombstones` (RLS, chỉ service role) |
| 0014 | `0014_moc_rieng_cua_anh.sql` | Mốc riêng của ảnh `members.image_updated_at` cho đồng bộ ảnh với family-app; `set_member_avatar` đóng dấu khi ghi Cloudinary |
