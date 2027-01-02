# Nhật ký cập nhật

## Cập nhật — 02/01/2027 (đồng bộ nhanh hơn)
- Anh Lê yêu cầu 16:26 "cho nó đồng bộ nhanh hơn tí": đường sửa một người ở giaphatree nay đọc members/avatar song song, đóng dấu/bia mộ song song, bỏ đếm hàng đợi khỏi đường thành công, xóa hàng đợi chạy nền qua `waitUntil`.
- Render thức: kỳ vọng toast "Đã đồng bộ sang family-app" trong khoảng 0,8–2,5 giây. Render ngủ quá 10 giây: toast báo đã xếp hàng trong khoảng 10 giây thay vì chờ cả phút, việc gửi vẫn chạy nền, hụt nữa hàng đợi `sync_outbox` thử lại tự động — sửa không mất.
- Không đổi schema, không cần chạy lại SQL.

## Cập nhật — 02/01/2027 (sửa ở giaphatree tự đồng bộ ngay sang family-app)
- Anh Lê báo 16:17: sửa bên family-app tự sang giaphatree, nhưng sửa bên giaphatree phải bấm **Đồng bộ toàn bộ** mới sang family-app. Nguyên nhân: đường sửa thường xếp sự kiện vào `sync_outbox` rồi chỉ gửi các hàng “đến hạn” (`next_attempt_at` lấy giờ Supabase) và gộp với hàng chờ cũ — lệch đồng hồ Worker/Supabase hoặc hàng full cũ đang chờ là lần sửa nằm chờ cron 5 phút, trong khi nút Đồng bộ toàn bộ gửi thẳng nên bấm là qua.
- Nay sửa/lưu/xóa/hoàn tác/gán mẹ/đổi-gỡ ảnh ở giaphatree **gửi ngay trong chính request** sang family-app Render; hàng đợi chỉ là lưới an toàn (xếp trước để không mất sửa, gửi thành công xóa hàng, hụt vì Render ngủ mới hẹn backoff cho cron/lần push sau thử lại và toast báo rõ đang chờ). Client dùng `keepalive` để chuyển/đóng tab ngay sau khi sửa không cắt lần gửi, báo toast “Đã đồng bộ sang family-app” khi qua, hết phiên đăng nhập cũng báo rõ thay vì im lặng.
- Ảnh đại diện fallback kho Supabase Storage nay tự kích hoạt push để máy chủ chuyển sang Cloudinary rồi đồng bộ ngay, không chờ nút Đồng bộ toàn bộ; xóa avatar qua kho ảnh cũng gỡ `members.image` kèm mốc ảnh và báo family-app như các đường gỡ ảnh khác.
- Không đổi schema, không cần chạy lại SQL.

## Cập nhật — 02/01/2027 (avatar kho Supabase tự chuyển sang Cloudinary khi đồng bộ)
- Sửa tiếp vụ ảnh Lê Công Sang đời 11: Đồng bộ toàn bộ 15:33 (992 khớp, 67 bản mới từ family-app) xong giaphatree hiện ảnh quân phục mới mà family-app vẫn ảnh cũ. Nguyên nhân gốc: lúc up, Cloudinary chưa cấu hình nên avatar rơi vào fallback Supabase Storage riêng tư `gia-pha-media` (`avatars/<mã>/…` trong `member_media`), `members.image` giữ link cũ, mà `uploadAvatar` vẫn báo đã đồng bộ; đường dẫn Storage không đồng bộ được nên khi gửi app gửi `members.image` cũ (có khi không mốc), family-app giữ/đóng dấu mới cho ảnh cũ vĩnh viễn.
- Nay khi đồng bộ **push/full/pull**, máy chủ tự chuyển avatar Storage đang hiển thị sang Cloudinary `family-app/members` bằng biến `CLOUDINARY_*` + `SUPABASE_SERVICE_ROLE_KEY`, cập nhật `members.image` + `member_media.url`, đóng `image_updated_at` bằng thời điểm chuyển (đủ mới để thắng mốc ảnh cũ đã bị bump bởi đồng bộ/import trước, kể cả khi `image_updated_at` đang rỗng hoặc mốc bump mới hơn `created_at` của avatar) rồi mới gửi sang family-app kèm `imageUpdatedAt`. **Không cần up lại ảnh Sang** — bấm Đồng bộ toàn bộ lại là ảnh tự sang.
- Tôn trọng giới hạn **50 subrequest của Cloudflare Workers Free**: mỗi lần gọi chỉ chuyển tối đa theo ngân sách (full 992 người nền ~28 subrequest → tối đa 5 ảnh/lần, mỗi ảnh 2 subrequest tải Storage + tải Cloudinary, ghi DB hàng loạt), còn lại xếp hàng `sync_outbox` thử lại tự động mỗi 5 phút; báo cáo dưới nút **Đồng bộ toàn bộ** hiện số ảnh đã chuyển/còn chờ. Ảnh cũ kéo về từ family-app cũng không còn đè/thay mất avatar Storage đang chờ chuyển.
- Chưa chuyển được (thiếu Cloudinary/lỗi/quá giới hạn mỗi lần gọi) thì **không gửi `members.image` cũ** sang family-app (bỏ hẳn trường `image`) để tránh đóng dấu mới cho ảnh cũ, và báo rõ trong báo cáo/toast. Up ảnh fallback Supabase Storage không còn báo đã đồng bộ: báo ảnh đã lưu ở giaphatree, sẽ tự chuyển khi đồng bộ nếu Cloudinary đã cấu hình.
- Không đổi schema, không cần chạy lại SQL. Cần `CLOUDINARY_CLOUD_NAME`/`CLOUDINARY_API_KEY`/`CLOUDINARY_API_SECRET` đã đặt trên Cloudflare (cùng cloud với family-app) thì bước chuyển mới chạy; thiếu thì báo cáo ghi rõ còn bao nhiêu ảnh chờ và lý do.

## Cập nhật — 02/01/2027 (mốc riêng của ảnh khi đồng bộ, migration `0014`)
- Sửa lỗi up ảnh mới ở giaphatree mà family-app vẫn ảnh cũ sau **Đồng bộ toàn bộ**: trước đây `image` bị last-writer-wins theo toàn bản ghi (`sync_updated_at`) nên bản ghi family-app mới hơn về thời gian thắng cả ảnh cũ, kéo về còn đè mất ảnh mới; avatar `member_media` cũ cũng che link mới khi hiển thị.
- Nay entry đồng bộ mang **`imageUpdatedAt`** riêng so với cột mới **`members.image_updated_at`**: bản ghi cũ hơn nhưng ảnh mới hơn thì chỉ áp ảnh (+thay avatar `member_media` kể cả khi `members.image` đã trùng link), bản ghi mới hơn nhưng ảnh cũ/không rõ mốc thì áp trường khác và giữ ảnh hiện tại. Khi gửi, avatar `member_media` không cũ hơn mốc thì `created_at` của avatar làm `imageUpdatedAt` nên ảnh đã up trước bản sửa tự được cứu ở lần đồng bộ sau. Up/gỡ ảnh (Admin, Thành viên qua RPC, nhận qua `/api/member-image-sync`) đều đóng dấu `image_updated_at`; hiển thị chọn ảnh mới hơn giữa `members.image` và avatar `member_media`.
- Migration `0014_moc_rieng_cua_anh.sql` đã gộp vào `supabase/schema.sql` (nay gom `0001`–`0014`): **chạy lại toàn bộ `supabase/schema.sql` một lần trên Supabase** kèm lần deploy này, rồi bấm Đồng bộ toàn bộ để ảnh mới sang family-app.

## Cập nhật — 02/01/2027 (đồng bộ toàn bộ chia lô, hết lỗi Too many subrequests)
- Bấm **Đồng bộ toàn bộ với family-app** với 992 người từng bị Cloudflare Workers Free chặn "Too many subrequests by single Worker invocation" (giới hạn 50 subrequest/lần gọi) vì máy chủ đóng dấu đồng bộ từng người một, và báo "đã xếp hàng" mà hàng đợi 0 sự kiện.
- Nay gửi sang family-app theo **lô 200 người** (992 người = 5 lô), ghi/xóa/avatar/bia mộ trên Supabase **hàng loạt theo lô**, đóng dấu push hàng loạt theo lô id; ước lượng toàn bộ nút đồng bộ ~28 subrequest, dưới giới hạn 50. Hụt giữa chừng báo tiến độ đã gửi mấy người/mấy lô.
- Nút đồng bộ toàn bộ **xếp hàng `sync_outbox` trước khi gửi**; đã xếp hàng thì `pending` không bao giờ báo 0, xếp hàng hụt (chưa chạy schema `0013`) báo rõ chưa xếp hàng được. Báo cáo dưới nút thêm số người/số lô đã gửi.

## Cập nhật — 02/01/2027 (báo cáo đồng bộ toàn bộ hiện ngay dưới nút)
- Nút **Đồng bộ toàn bộ với family-app**: kết quả thành công/chờ thử lại/lỗi nay hiện cố định ngay dưới nút kèm số sự kiện `pending` trong hàng đợi và tự cuộn tới báo cáo; trước đây lỗi chỉ hiện ở thông báo phía trên hộp Xuất file, báo cáo thành công nằm khuất dưới màn hình nên bấm xong trông như không có gì xảy ra.

## Cập nhật — 02/01/2027 (đồng bộ tất cả trường giaphatree ↔ family-app, migration `0013`)
- Thêm `POST /api/member-sync`: đồng bộ **tất cả trường dùng chung** giữa giaphatree (Supabase) và family-app (MongoDB) theo mã người, giao thức hai phía y hệt (`x-sync-secret`/`x-image-sync-secret` = `IMAGE_SYNC_SECRET`, mode `upsert/delete/pull/full`). Family-app Render + Vercel **cùng code, cùng một MongoDB** nên giaphatree chỉ gửi tới **một đầu mối chính** (mặc định Render, đổi bằng `FAMILY_APP_SYNC_URL`/`SYNC_PEERS` một địa chỉ); đầu Vercel tự thấy dữ liệu, sửa ở đâu family-app cũng báo về giaphatree.
- Xung đột **bên sửa sau thắng** theo `members.sync_updated_at` (+ `sync_source`, `sync_event_id` idempotent), nhận từ peer không báo ngược; xóa chỉ khi `confirmed:true` và mới hơn, bảng `member_sync_tombstones` chặn bản cũ hồi sinh; `full` thiếu người không xóa ai. Ảnh đổi thì thay luôn avatar `member_media`.
- Lưu/sửa/xóa/nhập hàng loạt tự đồng bộ ngay (lỗi hiện toast, không chặn thao tác chính); nút **Đồng bộ toàn bộ với family-app** trong Xuất nhập file dữ liệu hiện báo cáo khớp/chỉ-giaphatree/chỉ-family-app/đã áp dụng/xung đột. Trường riêng giaphatree (`thong_tin_chong`, `hoc_vi`, `xac_nhan*`…) giữ cục bộ.
- Migration `0013_dong_bo_tat_ca_truong.sql` đã gộp vào `supabase/schema.sql` (nay gom `0001`–`0013`): chạy lại toàn bộ file một lần trên Supabase, đặt `IMAGE_SYNC_SECRET` cùng giá trị ở Cloudflare/Render/Vercel và `GIAPHATREE_SYNC_URL` ở Render+Vercel.

## Cập nhật — 02/01/2027 (schema đầy đủ đổi về tên gốc `schema.sql`)
- File SQL chính thức duy nhất nay là **`supabase/schema.sql`** (tên gốc đầu tiên), đã bổ sung đầy đủ gom migration `0001`–`0012` (gồm cột Data/dData + `members.image`, `save_members` ghi đủ cột mở rộng, Thành viên tải ảnh Cloudinary ghi `members.image` để đồng bộ family-app). File `supabase/schema-chinh-thuc.sql` đã xóa để không còn hai file lệch nhau; mọi tham chiếu trong README, code, test và instruction đã đổi sang `schema.sql`. Cài mới/nâng cấp: chạy lại toàn bộ `supabase/schema.sql` một lần trên Supabase (idempotent, không xóa dữ liệu), không chạy lẻ từng migration.

## Cập nhật mở rộng — 31/12/2026 (Cổng di sản, Đợt 1–5, Đồng bộ Supabase `0007`, Tìm kiếm & Nhãn phái)
- **Nhãn ô cây & thanh tìm kiếm**:
  - Bỏ chữ "Thứ" trên nhãn ô cây, hiển thị nhãn **Phái Nhất / Nhì / Ba / Bốn** từ đời 5 (`1284d8c`).
  - Thanh tìm kiếm hiển thị cả ở chế độ đầy đủ và thu gọn; thu hẹp ngang ô người trên cây cho gọn hơn (`b249326`).
- **Đồng bộ Supabase cả họ (`src/features/dong-bo/`, migration `0007`)**:
  - Thêm bảng `fund_entries` (sổ quỹ họ) và bật RLS cho `article_categories`, `articles`, `events`, `fund_entries` (`supabase/migrations/0007_dong_bo_quan_tri_quy.sql`) (`6af347a`).
  - Khi chưa chạy `0006`/`0007` hoặc mất mạng, app tự giữ dữ liệu trên máy (`localStorage`) và gộp khi kết nối lại.
- **Đợt 5 — Quản lý nâng cao (`src/features/dot-nam/`)** (`dbd50e0`): khôi phục từng giá trị trong lịch sử thay đổi (Admin, xác nhận 2 bước, ghi nhật ký), bật/tắt tiện ích công khai–thành viên, danh mục chi phái, nhập học vấn thủ công.
- **Đợt 4 — Việc họ (`src/features/dot-bon/`)** (`0dfb455`): tra xưng hô hai chiều, mộ phần & chỉ đường, sổ quỹ họ & bảng vàng công đức, nhắc giỗ email & mừng thọ, thống kê tổng hợp.
- **Đợt 3 — Hồ sơ & xác nhận (`src/features/ho-so/`)** (`a0287f4`): gom xác nhận cả họ từng người, kho ảnh tư liệu, ký ức lời kể, lịch sử thay đổi, lịch sử ấn bản in.
- **Đợt 2 — Thuốc Nam & Trang quản trị (`src/features/quan-tri/`, migration `0006`)** (`43b696f`): tra cứu bài thuốc Nam; trang quản trị thành viên & nhập Excel, bài viết & duyệt, chuyên mục, sự kiện tin nóng, album ảnh, phân quyền mật khẩu, sao lưu; Thành viên gửi bài chờ duyệt, xem sự kiện và album.
- **Đợt 1 — Cổng di sản (`src/features/cong-di-san/`)** (`be5372f`): trang chủ cổng di sản (tin nóng, giới thiệu, tộc ước, sự kiện từ lịch giỗ thật), thống kê dòng tộc mở rộng, tiện ích lịch âm–dương, can chi và văn khấn.
- **Phả đồ một tờ (`src/features/in-moi/pha-do-mot-to/`)** (30–31/12/2026, `854b2e9` → `9141a55`): luồng in thứ tư một tờ ngang toàn họ, vợ chồng chung ô, đời 1–5 ô ngang, đời 6+ ô dọc tô màu 4 phái từ đời 5; khổ mặc định **176×480 cm**; chữ cuốn thư cong đều, ô dọc cao theo số từ, đường nối cha mẹ xuống con thẳng đứng tối đa và căn giữa cụm con.
- **Rà soát toàn diện & vá lỗi cao (31/12/2026)**:
  - **Service Worker (`public/sw.js`, v4)**: loại trừ `/api/*` và chỉ lưu cache khi `res.ok` (tránh lưu chết lỗi `404`/`500`).
  - **Đồng bộ bài viết/sự kiện/sổ quỹ (`dongBo.ts`, `QuanTri.tsx`, `DotBon.tsx`)**: thêm cờ đồng bộ lần đầu (`KHOA_DA_DONG_BO_*`) để sau khi đã đồng bộ với Supabase thì lấy Supabase làm nguồn chuẩn, không đẩy ngược bản ghi đã bị xóa trên thiết bị khác.
  - **Sao lưu & khôi phục (`0008_sao_luu_mo_rong.sql`, `saoLuu.ts`)**: mở rộng từ 9 bảng lên **13 bảng** (thêm `article_categories`, `articles`, `events`, `fund_entries`), tương thích ngược với file sao lưu cũ (v1/v2, 9 bảng).
  - **4 test lỗi CRLF trên Windows**: chuẩn hóa `\r\n` → `\n` khi đọc file trong `test-anh-mo-027.ts`, `test-thay-anh-nam-028.ts`, `test-doi-cho-gio-029.ts`, `test-tien-do-dang-nhap-037.ts` để `npm run kiem` pass trên cả Windows/macOS/Linux.
- **Tài liệu (31/12/2026)**: rà soát và cập nhật `README.md`, `supabase/migrations/README.md` và `CHANGELOG.md` (gỡ link ảnh hỏng `docs/menu-truot-mau.png`, bổ sung Cloudflare Workers, biến môi trường, API server, cấu trúc thư mục và migration `0005`–`0008`).

## v1.6.2 — 30/12/2026 (Menu trượt gọn cho trang chính, nút X tròn to ở mọi màn)
- **Thanh đầu trang chính gọn lại**: chỉ còn nút **☰ Menu**, huy hiệu, tên gia phả, nút sổ xuống và 2 nút luôn hiện **Xác nhận: x / tổng** (mọi người) và **Thêm người** (chỉ Thành viên). Admin có việc chờ duyệt thì nút ☰ hiện số đỏ.
- Bấm **☰**: menu trượt từ trái, rộng 2/3 màn hình (máy tính 360px). Mỗi mục có tên và một dòng giải thích, chia nhóm **Màn hình** (Admin: Sơ đồ gia phả chính, Sửa thông tin & Nối nhánh), **Xem** (Lọc người trên cây, Lịch giỗ âm lịch, Thống kê dòng họ, Tra xưng hô), **Xác nhận & đóng góp**, **In & xuất**, **Quản trị** (Admin: Duyệt đề xuất, Đổi mật khẩu, Lịch sử thay đổi), **Khác** (Hướng dẫn, Cài app, Tài khoản). Đóng menu bằng bấm nền tối, vuốt sang trái, nút X hoặc chọn một mục.
- Bấm nút sổ xuống ở thanh đầu: chỉ còn giải thích **màu thẻ** (Cụ Tổ / Suất đinh đỏ, Vợ / Con dâu đen, Con gái xanh) và **ký hiệu** (M, sao, hoa đỏ, hoa xanh, ?).
- **Nút X tròn to (48px) ở góc trên bên phải mọi màn chức năng**: Lịch giỗ, Thống kê, Tra xưng hô, Xác nhận, Tiến độ xác nhận, Đề xuất / Thêm người, In ấn, Duyệt / Đổi mật khẩu, Đăng nhập, Xuất nhập dữ liệu, Cài app, Lịch sử thay đổi, Admin sửa trực tiếp, thông tin một người. Thêm X cho Hướng dẫn dùng app, tab Sửa thông tin & Nối nhánh và thanh Lọc (trước đây không có). Bấm X là đóng màn, về cây gia phả.
- **Không thêm, không bớt chức năng**: mỗi mục gọi đúng chức năng nút cũ, mục chỉ Admin vẫn chỉ Admin thấy.
- Code mới nằm riêng ở `src/features/menu-truot/`; `App.tsx` bỏ các nút cũ ở thanh đầu (mỏng đi khoảng 330 dòng), các hộp chỉ đổi đúng nút đóng sang `NutDongTron`.
- Chỉ đổi code, **không có migration, không đổi dữ liệu, không thêm biến Vercel, không thêm gói npm**.
- Nâng cấp từ v1.6.1: lấy code mới, Redeploy. Họ đã sửa giao diện thanh đầu theo ý riêng thì so lại trước khi lấy `src/App.tsx`.

## v1.6.1 — 27/12/2026 (Sửa lỗi hiện họ Mẫu khi đã có dữ liệu, màn trắng khi mất mạng)
- **Không còn hiện họ "Mẫu"** khi app đã nối Supabase: trước đây lúc mới mở, hoặc khi chưa tải được dữ liệu (mạng chậm, project Supabase tạm dừng), app hiện 44 người họ Mẫu thay cho họ mình. Nay app hiện màn **"Đang tải dữ liệu gia phả…"** cho tới khi có dữ liệu thật.
- Tải không được thì hiện màn **"Chưa tải được dữ liệu gia phả"** có nút **Thử lại** và cách xử lý: kiểm mạng; project Supabase đang Paused thì Admin bấm Restore; mới cài thì kiểm đã chạy `supabase/schema.sql` và 2 biến `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Có mạng lại thì app tự tải lại sau khoảng 2 giây.
- **Không còn màn trắng khi mở app lúc mất mạng**: Service Worker lưu vỏ app mới nhất mỗi lần mở có mạng (đổi tên bộ nhớ đệm sang `-v3`), mất mạng thì dùng vỏ đó; trang cũng có sẵn chữ chờ tĩnh trước khi app chạy.
- App **chưa nối Supabase** (chưa đặt biến) vẫn hiện họ Mẫu để xem thử như cũ. Project mới cài, bảng còn trống vẫn hiện họ Mẫu và nút nạp thành viên mẫu như cũ.
- Code mới nằm riêng ở `src/features/tai-du-lieu/`; `App.tsx` thêm 2 dòng, `useGenealogyStore.ts` sửa 2 dòng, `public/sw.js` và `index.html` sửa nhỏ.
- Chỉ đổi code, **không có migration, không đổi dữ liệu, không thêm biến Vercel, không thêm gói npm**.
- Nâng cấp từ v1.6.0: lấy code mới, Redeploy. Lần đầu mở sau khi cập nhật, trình duyệt có thể còn giữ bản cũ một lượt: tải lại trang (Ctrl+Shift+R trên máy tính) là dùng bản mới.
## Bộ tranh theo chi: hết 3 vệt trắng câu đối bên phải, cuốn thư hai hàng — 28/12/2026
- Mép ngoài vùng phủ câu đối dừng đúng viền diềm, không phủ mờ tràn lên đường diềm; chỉ mờ mép trong + trên + dưới, dải mờ 64 bước không chồng nhau (trước chồng 0,5mm làm alpha cộng dồn thành vệt sáng, câu đối phải lộ rõ 3 đường màu trắng).
- Cuốn thư hai hàng: hàng trên "HỌ LÊ CÔNG", hàng dưới phái của tờ (Phái Nhất/Nhì/Ba/Bốn; tờ tổng ghi "TỜ TỔNG"), to rõ lớp trên.

## Bộ tranh theo chi: chữ họ trên cuốn thư to rõ, nhãn phái gọn — 28/12/2026
- Chữ tên họ trên cuốn thư (vd "HỌ LÊ CÔNG") phóng to **21,5mm**, giãn ~260mm, nằm lớp trên ở vùng giấy vàng trống dưới "GIA PHẢ DÒNG TỘC", không còn nhỏ/khuất sau tiêu đề gốc.
- Nhãn phái chỉ còn **Phái Nhất / Phái Nhì / Phái Ba / Phái Bốn** (vd "Phái Bốn (Đời 5 trở xuống)") ở giao diện, nhãn tờ, ô phạm vi trên tranh và dòng tổng kết — bỏ dấu gạch và họ tên cụ đứng đầu phái.

## Bộ tranh theo chi: ô ngang mở rộng cho thoáng — 28/12/2026
- Ô ngang đời 5–6 mở rộng tối thiểu **48mm** cho mọi người (kể cả đã mất), tên gọn ít dòng; bỏ hẳn cách bó ô hẹp 12–18mm để lấy chỗ trải nhánh. Tờ đông thì khổ tờ tự tăng dài ra tới khi đường nối thẳng (lệch tâm cha–con ≤ 40mm).
- Họ Lê Công 1.000 người, chọn **Đời 5**: vẫn **5 tờ**, đủ 1.000/1.000 — Phái Nhất 493 người một tờ **135×420** (lệch ~23mm), tờ tổng và Phái Nhì/Ba/Bốn 120×240.

## Bộ tranh theo chi: tên/thứ tự phái họ Lê Công — 28/12/2026
- Bốn phái Đời 5 gọi và xếp đúng thứ tự: **Phái Nhất → Phái Nhì → Phái Ba → Phái Bốn** (nhãn tờ và dòng tổng kết chỉ ghi Phái Nhất/Nhì/Ba/Bốn, không dấu gạch, không họ tên cụ đứng đầu phái), thay vì xếp theo thứ tự anh em trong dữ liệu. Các mục khác giữ nguyên: 5 tờ, 1 phái gọn 1 tờ.

## Bộ tranh theo chi: 1 phái gọn 1 tờ — 28/12/2026
- Mỗi phái in gọn đúng **một tờ**: phái quá đông cho khổ 120×240 thì tờ của phái đó tự lên khổ lớn hơn (135×240, 150×240…) cho vừa, chữ giữ nguyên sàn, không tách phái thành 2 tờ. Danh sách tờ ghi rõ khổ từng tờ, PDF đúng khổ đó.
- Họ Lê Công 1.000 người, chọn **Đời 5**: **5 tờ**, đủ 1.000/1.000 — tờ tổng Đời 1–5 (120×240), phái Phú 489 người một tờ **135×240**, Sinh/Lại/Nhơn mỗi phái một tờ 120×240.

## Bộ tranh theo chi: đúng 6 tờ như bảng hướng dẫn — 28/12/2026
- Bộ tranh xếp chỗ theo **bố cục Vr6 gốc** (gom anh em không con thành cột, vợ chung ô chồng) đúng INSTRUCTION-in-theo-chi-ho-dong-nguoi, thay vì bố cục "mỗi người một ô" của hai luồng in chính (mỗi tờ chứa ít người hơn). Hai luồng in chính giữ nguyên.
- Họ Lê Công 1.000 người, chọn **Đời 5**: **6 tờ 120×240**, đủ 1.000/1.000 người — tờ tổng Đời 1–5, phái Phú 2 tờ, Sinh 1 tờ, Lại 1 tờ, Nhơn 1 tờ. Trước đây ra 8 tờ.

## Bộ tranh theo chi: chọn đời chia phái — 28/12/2026
- Thẻ **Bộ tranh theo chi** có thêm ô **"Bắt đầu chia chi từ"**: **Tự động** (app tự tìm đời tổng lớn nhất còn vừa) hoặc một đời cụ thể — mỗi suất đinh đời đó có cháu là một **phái**, tờ tổng gồm các đời trên và các nhánh ngoài phái (kể cả người chưa nối vào cây), mỗi phái in riêng, phái quá to chia tiếp trong phái với nhãn "Phái … (tờ k/n)". Họ Lê Công mặc định **Đời 5** (4 phái Phú, Sinh, Lại, Nhơn). Lựa chọn lưu trên máy.
- Kiểm với dữ liệu họ Lê Công 1.000 người: chọn Đời 5 ra 8 tờ 120×240, đủ 1.000/1.000 người (tờ tổng 63 người). Hai luồng in cũ giữ nguyên, không đổi dữ liệu.

## Bộ tranh theo chi — 28/12/2026
- Hộp **In ấn** → mục Kiểu in mới có thêm thẻ **Bộ tranh theo chi (họ đông người)**: bấm **Chia bộ tranh**, app tự chia một tờ tổng tới đời còn vừa khổ 120×240 cộng mỗi chi một tờ có đường lên tổ; chi quá to tự chia xuống chi con, chi nhỏ gộp chung một tờ nếu vừa. Mỗi tờ tải một file PDF vector đúng khổ 2400×1200mm, có nút **Tải tất cả** và dòng kiểm phủ số người.
- Chỉ thêm module mới `src/features/in-moi/bo-tranh-theo-chi/`; hai luồng in cũ giữ nguyên. Không đổi dữ liệu, không thêm biến môi trường, không thêm gói npm.

## v1.6.0 — 25/12/2026 (Bản in 120×240 mới: file PDF nét, line gọn, ô ngang)
- Hộp **In ấn** → mục 5 có thêm thẻ **Bản in 120×240 mới (file PDF nét)**: nút **Tải PDF in 120×240** cho file PDF đúng khổ 1200×2400mm, chữ và line là nét vector nên phóng to vẫn sắc, mang thẳng ra tiệm in (~1MB); nút **Tải ảnh xem trước** cho JPEG 4800×2400 để gửi Zalo. Có 2 ô Người lập, Người thu thập (để trống thì không in, lưu trên máy).
- **Thẻ "Xuất bản in gia phả" (mục 1) đổi sang kiểu mới**, vẫn xuất JPEG 9600×4800 như trước. Không còn kiểu vẽ cũ. Thẻ "Xuất phả đồ trực quan" không đổi.
- Kiểu mới: line nối con nằm sát đầu ô con, mỗi nhà một line dọc lên cha, ít đoạn dọc dài; suất đinh còn sống đời 5–6 được ô ngang khi còn chỗ (có con, có vợ, sinh trước được ưu tiên), từ đời 7 ô dọc; nhãn đời tròn to trong viền trái; ô chú thích tự tìm chỗ trống (ngày in dương và âm, người lập, tổng người, đã mất, liệt sỹ, chú giải màu chữ kèm số người); chữ tên nhỏ nhất không nhỏ hơn bản cũ.
- Người đã mất chưa có năm mất: có ngày giỗ ghi "Giỗ 24/01"; có năm sinh mà không có ngày giỗ ghi "1937 – Đã mất"; không có gì ghi "Đã mất". Người có năm mất vẫn "1937 – 1995". Không sửa dữ liệu.
- PDF in thử A4/A3 (mục 5) khi chọn bản in gia phả cũng ra kiểu mới.
- Có file `public/images/print-frame-hd.jpg` (ảnh khung ≥9600px) thì bản in tự dùng cho viền và rồng nét hơn; chưa có thì dùng `print-frame.webp` như cũ.
- Code mới nằm riêng ở `src/features/in-moi/ban-in-vr6/`; `posterRowLayout.ts` thêm 1 tham số tùy chọn (không truyền thì xếp như cũ), `printExport.ts` chỉ còn gọi sang module mới cho bản in gia phả.
- Chỉ đổi code, **không có migration, không đổi dữ liệu, không thêm biến Vercel, không thêm gói npm**.
- Nâng cấp từ v1.5.1: chỉ lấy code mới, Redeploy. Lần đầu mở bản in gia phả chờ thêm vài giây để xếp chỗ.

## v1.5.1 — 24/12/2026 (thứ tự anh chị em, màu vai trò, thêm con chọn mẹ, chặn đường dẫn ảnh)
- **Ẩn mẹ vẫn giữ thứ tự con**: bỏ tích hiển thị cho mẹ thì con vợ cả không còn bị đẩy xuống cuối nhà, trên cây online lẫn bản in. Thứ tự vợ của mẹ chỉ giữ trong bản hiển thị, không lưu vào dữ liệu.
- **Thứ tự anh chị em một quy tắc cho mọi nhà**: cả nhà đã gán mẹ thì gom con theo mẹ (con vợ cả trái, con vợ hai phải), trong cùng mẹ xếp từ lớn đến bé; còn người chưa gán mẹ thì cả hàng con xếp theo tuổi. Chỉ xếp theo tuổi khi nhà có từ 2 năm sinh trở lên, không thì giữ thứ tự giấy. Nhãn "Thứ N" khớp vị trí trái → phải trên phả đồ, bản in, bảng thông tin và Xem theo nhánh. **Bản in theo cùng quy tắc này.**
- Bảng **Kiểm tra gia phả** có thêm cảnh báo "Chưa gán đủ bố mẹ" (trừ Cụ Tổ): bấm để mở người đó; gợi ý mẹ chỉ để hỏi, không tự điền, không chặn lưu.
- **Màu theo vai trò khớp phả đồ**: suất đinh và Cụ Tổ đỏ, vợ/con dâu đen, con gái xanh; dùng chung cho thẻ phả đồ, bảng thông tin và Xem theo nhánh.
- **Thêm con phải chọn mẹ**: ô "Mẹ của con" trong form thêm con. Bố 1 vợ thì chọn sẵn, bố nhiều vợ phải chọn đúng mẹ, chưa biết thì chọn rõ "Chưa rõ mẹ" (người đó vào danh sách cảnh báo). Admin duyệt đề xuất thì mẹ được ghi vào dữ liệu.
- Lưu ý: khi Admin sửa năm sinh hoặc thứ tự một người con, app đánh lại "Thứ" cả nhà đó theo quy tắc trên và ghi vào Nhật ký sửa như trước.
- **An toàn ảnh đại diện**: migration mới `supabase/migrations/0005_kiem_quyen_004.sql` chặn đường dẫn ảnh đại diện nằm ngoài thư mục `avatars/<mã người>/`; tự kiểm hàm lưu chỉ cho Admin và không còn cột mật khẩu dạng chữ, thiếu thì báo `DUNG:` và không đổi gì. Người dùng không thấy khác.
- Nâng cấp từ v1.5.0: lấy code mới, chạy `0005_kiem_quyen_004.sql` trong SQL Editor (sau 0004), Redeploy. Không chạy 0005 thì app vẫn chạy như cũ. Không thêm biến Vercel.

## v1.5.0 — 24/12/2026 (Xem theo nhánh, link tới một người, Tôi là ai, đường nối)
- **Xem theo nhánh** (bảng thông tin một người → "Xem theo nhánh"): người được chọn ở trên cùng, nam có vợ cùng ô; hàng con xếp từ lớn đến bé; dưới mỗi con là dải cháu thu nhỏ (kèm số con) và tên chắt; chọn 2/3/4 đời, mặc định 4. Thanh trên cùng là dòng trực hệ Cụ Tổ → người đang xem. Bấm ai thì người đó lên trên cùng; lên bố bằng nút ^, lăn chuột lên, vuốt xuống hoặc phím mũi tên lên; nút quay lại người vừa xem; nút "Về cây đầy đủ".
- **Link tới một người**: nút "Sao chép link" cho link dạng `…/#nguoi=<mã>`; mở link (sau khi đăng nhập) là vào thẳng Xem theo nhánh tại người đó.
- **Tôi là ai**: chọn "Đây là tôi" trong bảng thông tin (lưu trên máy, không lưu máy chủ, không cấp quyền); bảng thông tin người khác hiện "Bạn gọi người này là … · Người này gọi bạn là …"; nút "Đổi tôi là ai".
- **Con gái liên tiếp gộp hết vào 1 ô** trên phả đồ online (cây và Xem theo nhánh; trước đây tối đa 3 người một ô); con gái có con nối theo vẫn ô riêng. **Bản in không đổi** (vẫn luật cũ).
- **Đường nối hai người trên cây**: từ "Tôi là ai" hoặc hộp Xưng hô, cây sáng các ô và đoạn nối từ hai người lên tới tổ chung, các ô khác mờ; thanh dưới có nút Tắt.
- Code mới nằm riêng ở `src/features/xem-cay/`; các file tổng chỉ thêm điểm nối (App 18 dòng, cây 14, bảng thông tin 6, hộp xưng hô 4); luật gộp con gái thêm 1 tham số trong `treeLayout.ts` (mặc định giữ như cũ cho bản in).
- Chỉ đổi cách xem, **không có migration, không đổi dữ liệu, không thêm biến Vercel**.
- Nâng cấp từ v1.4.0: chỉ lấy code mới, Redeploy.

## v1.4.0 — 24/12/2026 (Kiểu in mới: Phả ký theo đời + PDF in thử A4/A3)
- Hộp **In ấn** có thêm mục **5. Kiểu in mới (lựa chọn thêm)**, đứng riêng. **Hai lựa chọn in 120×240 hiện có (bản in gia phả, phả đồ trực quan) giữ nguyên**, không đổi bố cục, cách vẽ hay nút tải ảnh.
- **Phả ký theo đời**: cả gia phả thành sách A4 có bìa, mục lục, mỗi đời một trang; mỗi người ghi năm sinh, năm mất, ngày giỗ âm, bố mẹ, vợ, các con; dòng "Còn thiếu" cho người thiếu năm sinh, năm mất hoặc ngày giỗ. In hoặc lưu PDF bằng nút In của trình duyệt. Chỉ ghi năm, không ghi nghề nghiệp, địa chỉ, số điện thoại.
- **PDF in thử A4/A3**: chọn một trong 2 bản in hiện có, cắt thành nhiều tờ để in ở nhà soát chữ trước khi ra tiệm; giấy A4/A3, cỡ 25%, 50% hoặc đúng khổ; mỗi tờ có lề máy in, nét đứt chỗ dán chồng 10mm, nhãn hàng/cột. Máy không vẽ nổi khổ đầy đủ (iPhone) thì PDF tự hạ độ nét. Không thêm gói npm.
- Code mới nằm riêng ở `src/features/in-moi/`; hộp In ấn chỉ thêm 4 dòng để gắn vào.
- Chỉ đổi code, **không có migration, không đổi dữ liệu, không thêm biến Vercel**.
- Nâng cấp từ v1.3.1: chỉ lấy code mới, Redeploy.

## v1.3.1 — 23/12/2026
- Cụ Tổ đời 1 hiện "Cụ Tổ", vợ hiện "Vợ Cụ Tổ", không còn "Con thứ 1".
- Thống kê có hàng Tổng/Đã mất/Còn sống; thống kê, xác nhận và số đầu trang chỉ tính người hiển thị.
- Chỉ đổi cách hiển thị, **không có migration, không đổi dữ liệu**.
- Nâng cấp từ v1.3.0: chỉ lấy code mới, Redeploy.

## v1.3.0 — 23/12/2026 (bản cập nhật lớn: Sao lưu 1 chạm + Khôi phục)
- Khung mới **Sao lưu đầy đủ (dữ liệu + ảnh)** trong Xuất nhập file dữ liệu (chỉ Admin):
  - **Sao lưu lên Google Drive**: app tự tạo thư mục "Sao lưu gia phả" trong Drive người bấm, tải file lên, kiểm mã sha256 trên Drive. Chỉ xin quyền `drive.file` (app chỉ thấy file do chính app tạo). Cần biến tùy chọn `VITE_GOOGLE_CLIENT_ID`.
  - **Tải file sao lưu về máy**: luôn có, dùng khi chưa có khóa Google hoặc đăng nhập Google lỗi.
  - Mỗi bản là 1 file `.zip`: 9 bảng dữ liệu (người, nhật ký sửa, xác nhận, đề xuất chờ duyệt, ảnh/ký ức, cài đặt, ấn bản in, lần xuất), toàn bộ ảnh trong kho, 1 file CSV theo mẫu Excel đơn giản (mở bằng Excel, nhập lại được), số kiểm. **Không chứa mật khẩu** (bỏ hẳn cột mật khẩu chữ cũ nếu còn).
  - **Khôi phục từ bản sao lưu**: kiểm file trước (sửa một chữ là từ chối), app đang có người thì phải gõ `GHI DE <số người>` và app tự tải bản hiện tại về máy trước khi thay; thay 9 bảng trong một lần, lỗi là hủy hết, dữ liệu cũ giữ nguyên; giữ email nhắc giỗ của app đích; đẩy lại ảnh.
  - Cùng định dạng với script sao lưu của người quản trị (lệnh 041/042), nên hai bên khôi phục được file của nhau.
- Migration mới `supabase/migrations/0004_sao_luu_khoi_phuc.sql` (chỉ thêm 2 hàm, không đổi dữ liệu). `schema.sql` đã gộp sẵn cho cài mới.
- Nâng cấp từ v1.2.4: **sao lưu trước** (bằng cách cũ), lấy code mới, chạy `0004_sao_luu_khoi_phuc.sql` trong SQL Editor, deploy lại. Không chạy 0004 thì nút Sao lưu/Khôi phục báo "Database chưa có hàm sao lưu", phần khác vẫn chạy. Muốn nút Drive thì thêm `VITE_GOOGLE_CLIENT_ID` (README mục "Sao lưu lên Google Drive") rồi Redeploy.

## v1.2.4 — 21/12/2026
- Bảo mật nhắc giỗ: `/api/remind-gio` bắt buộc biến `CRON_SECRET`. Thiếu biến thì link từ chối, không đọc dữ liệu, không gửi email. Phản hồi không còn trả email người nhận.
- Nâng cấp từ v1.2.3: không migration, không đổi dữ liệu. Họ bật nhắc giỗ qua email phải có `CRON_SECRET` trên Vercel (chưa có thì đặt chuỗi ngẫu nhiên dài) rồi Redeploy, nếu không nhắc giỗ sẽ dừng. Họ không dùng nhắc giỗ email không phải làm gì.

## Tài liệu 21/12/2026 (không đổi code, không migration)
- README bước 4: thêm 2 dòng SQL bắt buộc gán vai trò `admin`/`member` và câu kiểm lại; nhắc tích Auto Confirm User. Thiếu bước này thì gõ đúng mật khẩu vẫn báo sai.
- README bước 5–6: thêm biến `VITE_KHUNG_IN_CO_SAN_CHU=1` cho Vercel vì ảnh khung in kèm theo đã có sẵn chữ; thiếu biến thì bản in chữ chồng chữ.
- Họ đã cài v1.0.0–v1.2.3: thêm biến đó trên Vercel rồi Redeploy; không cần chạy SQL.

## v1.2.3 — 19/12/2026
- Màn cover đỏ tươi ánh vàng kim: 100 câu châm ngôn đạo hiếu thư pháp đen đổi mỗi lần mở, tiêu đề 2 dòng như chiếu thư chữ vàng kim viền đen, nút Vào xem gia phả.
- Lịch giỗ đồng bộ điện thoại chọn theo từng người; giỗ sắp tới giữ banner bên trong app.
- Xuất Excel theo chi chọn người đầu chi, xuất tổng đủ người kể cả chi chưa nối; chống file trống.
- Sửa Excel Repairs: thứ tự XML đúng chuẩn Microsoft Excel, mở thẳng sheet dữ liệu.
- Nâng cấp từ v1.2.2: sao lưu trước, không migration mới, deploy lại, dữ liệu/xác nhận/custom giữ nguyên.

## v1.2.2 — 19/12/2026
- Giới tính tự nhảy theo Vai trò và khóa xanh trong Excel/Bảng Excel nhanh: Cụ Tổ/Con trai Nam, Con gái/Vợ/Con dâu Nữ.
- Cột Kiểm tra tự báo trùng thứ tự vợ/con, ID bố/mẹ/chồng sai giới tính/vai trò/đời, khai bố/chồng sau con/vợ, năm mất trước năm sinh, năm tương lai, ngày giỗ âm sai.
- Hướng dẫn khai theo từng nhà chồng → vợ → con; app tự sắp con theo mẹ rồi theo tuổi.
- Dòng trống file mẫu bổ sung công thức Đời tự nhảy.

# Nhật ký cập nhật

## v1.2.1 — 19/12/2026
- Excel chống nhầm theo Vai trò: chọn Cụ Tổ/Vợ/Con trai/Con gái/Con dâu chưa rõ chồng thì ô ID bố/mẹ/chồng không thuộc vai trò tự đỏ và khóa, không bấm chọn/gán được; ô thuộc vai trò mở vàng. Áp dụng file xuất Excel, Bảng Excel nhanh và tab Huong_dan.
- Nâng cấp từ v1.2.0: sao lưu trước, không migration mới, deploy lại, dữ liệu/xác nhận/custom giữ nguyên.

## v1.2.0 — 19/12/2026
- Nối chi đơn giản: đầu chi chưa nối, chọn bố/mẹ, xem trước, hoàn tác, cảnh báo trùng; người xác nhận ngay trong panel nối.
- Nhập Excel mẫu vàng/xanh (Đời bắt đầu nhánh), xuất Excel theo chi/đời và tổng gia phả; màn Xuất nhập file dữ liệu gọn, Excel trên 5MB lưu CSV.
- Xếp con mẹ cả bên trái, mẹ thứ bên phải (online + bản in).
- Màu ô tích hiển thị cam/X → xanh lá/V.
- Chống nhầm quan hệ: vợ/con dâu để trống Bố/Mẹ, con trai/con gái để trống Chồng, Cụ Tổ để trống cả ba; Bảng Excel nhanh khóa trống, công thức Kiểm tra và nhập Excel báo/bỏ qua ô điền nhầm.
- Nâng cấp từ v1.1.0: sao lưu trước, không migration mới, deploy lại, dữ liệu/xác nhận giữ nguyên.

## v1.1.0 — 17/12/2026
- Xếp thứ tự vợ lên/xuống, tự đánh số lại.
- Bỏ tích hiển thị: ẩn cả phả đồ online và bản in, chỉ còn chi tiết quan hệ; danh sách ẩn trong In ấn.
- Tiến độ xác nhận: Hiển thị danh sách Tất cả/Đã/Chưa, XÁC NHẬN một chạm; bỏ Copy link chi.
- Nâng cấp từ v1.0: sao lưu trước, chạy migration còn thiếu theo thứ tự `0001` → `0002` → `0003` trong `supabase/migrations/` (chạy lại không lỗi), deploy lại, dữ liệu/xác nhận giữ nguyên.

## v1.0.0 — 16/12/2026
- Bản chia sẻ đầu tiên: phả đồ online, bản in 120x240, xác nhận họ hàng, Auth Admin/Thành viên.
