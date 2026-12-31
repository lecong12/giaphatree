# Migration database

Quy ước: file đánh số liên tục `0001_...`, `0002_...`, chạy theo thứ tự số
tăng dần trong Supabase SQL Editor. Mỗi file chạy lại nhiều lần không lỗi,
không xóa dữ liệu.

| Thứ tự | File | Nội dung | Đã có trong `schema.sql`? |
|---|---|---|---|
| 0001 | `0001_nhap_lieu.sql` | Biệt danh, nơi an táng, link bản đồ, ảnh mộ | Có |
| 0002 | `0002_xoa_anh.sql` | Đề xuất xóa ảnh chờ Admin duyệt | Có |
| 0003 | `0003_hien_thi_pha_do_file_in.sql` | Cột hiển thị phả đồ/file in | Có |
| 0004 | `0004_sao_luu_khoi_phuc.sql` | Hàm Sao lưu 1 chạm + Khôi phục (chỉ Admin, v1.3.0) | Có |
| 0005 | `0005_kiem_quyen_004.sql` | Chặn đường dẫn ảnh đại diện ngoài `avatars/<mã>/` và kiểm quyền hàm (v1.5.1) | Chưa |
| 0006 | `0006_quan_tri_bai_viet.sql` | Bảng `article_categories`, `articles`, `events` cho trang Quản trị | Chưa |
| 0007 | `0007_dong_bo_quan_tri_quy.sql` | Bảng `fund_entries` (sổ quỹ họ) + policy RLS cho bài viết, chuyên mục, sự kiện và sổ quỹ | Chưa |
| 0008 | `0008_sao_luu_mo_rong.sql` | Mở rộng hàm sao lưu/khôi phục sang 13 bảng (thêm `article_categories`, `articles`, `events`, `fund_entries`), tương thích ngược file cũ 9 bảng | Chưa |
| 0009 | `0009_quy_tac_soat_loi.sql` | Khôi phục quy tắc soát lỗi máy chủ: thêm R5a vào `save_members`, vợ họ khác không cần nối bố mẹ/chưa rõ chồng không chặn | Có |

- **Cài mới:** chạy `supabase/schema.sql`, sau đó chạy tiếp theo thứ tự `0005` → `0006` → `0007` → `0008` → `0009`.
- **Nâng cấp bản cũ:** sao lưu trước, chạy các migration còn thiếu theo thứ tự.
  Không chắc đã chạy file nào thì chạy đủ `0001` → `0009` (chạy lại an toàn).
- Migration mới tiếp theo là `0010_...`; không sửa, không đổi tên file cũ.
