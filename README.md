# Gia Phả Dòng Tộc LC

Ứng dụng web quản lý, tra cứu và in ấn gia phả dạng cây cho một dòng họ. Bản gốc là bản chia sẻ miễn phí (dữ liệu mẫu họ "Mẫu", 44 người, 9 đời); repo này đã bổ sung thêm các phân hệ mở rộng (Cổng di sản, Tiện ích, Quản trị, Hồ sơ & xác nhận, Việc họ, Quản lý nâng cao), đồng bộ Supabase cho bài viết/sự kiện/quỹ họ, **6 luồng in độc lập** (4 luồng phả đồ khổ lớn, Xuất cuốn gia phả PDF và In sổ gia phả — Phục lục Phụ ý), nối **con rể** với vợ, SQL Supabase chính thức chạy một lần (`supabase/schema.sql`) và adapter triển khai trên **Cloudflare Workers** bên cạnh **Vercel**.

## Tính năng chính

### Cây gia phả & tra cứu
- Xem cây theo đời (không giới hạn số đời trên web), chạm/rê chuột vào ô để hiện đường kim vàng về NGÀI ĐẦU HỌ.
- **Nhãn ô cây** bỏ chữ "Thứ", hiện nhãn phái (**Phái Nhất / Nhì / Ba / Bốn**) từ đời 5; **thanh tìm kiếm** không dấu hoạt động ở cả chế độ đầy đủ và thu gọn.
- **Mỗi người một ô trên cây màn hình**: phối ngẫu có **ô riêng bên phải** người chính (vợ bên phải chồng, con rể bên phải vợ), nối đường ngang; ô người chính **không lặp tên phối ngẫu** bên trong nữa (vd Tịnh Bà chỉ hiện ở ô tím riêng, không hiện thêm trong ô Lê Công Mao). Chế độ ô gia đình của bản in vẫn giữ dòng vợ trong ô chồng như cũ.
- **Xem theo nhánh** (bảng thông tin → *Xem theo nhánh*), link mở thẳng tới một người (`#nguoi=<mã>`), **Tôi là ai** và **đường nối hai người** lên tổ chung.
- **Menu trượt gọn (v1.6.2)** trong nút **☰ Menu** trên đầu trang (luôn hiện cả chữ; không nút Menu nổi góc dưới trái vì che nội dung), nút **X tròn to (48px)** ở góc trên phải mọi màn; đầu trang nền đỏ trên điện thoại thu gọn thành thanh mỏng, chú thích màu thẻ ẩn mặc định; chống hiện họ "Mẫu" khi đã nối Supabase và có màn chờ khi mất mạng (**v1.6.1**).
- Tra xưng hô, lịch giỗ âm lịch, nhắc ngày giỗ (email tùy chọn), ảnh đại diện/ảnh mộ, biệt danh, nơi an táng, link bản đồ.
- **Ảnh đồng thời Cloudinary + up trực tiếp**: link ảnh Cloudinary trong cột `image` (CSV/Data/dData) hiện ngay trên cây, chi tiết và bản in (hai app family-app/giaphatree dùng chung một link khi thông tin người giống nhau); up ảnh mới từ thiết bị được đẩy lên Cloudinary (thư mục `family-app/members`), link trả về lưu vào Supabase `members.image` — không tốn dung lượng Supabase. Chưa cấu hình Cloudinary thì tự lưu Supabase Storage như cũ; có cả hai thì ảnh up trực tiếp ưu tiên.
- **Đồng bộ link ảnh hai chiều giaphatree ↔ family-app** (02/01/2027): chung tài khoản Cloudinary chỉ là chung nơi chứa file; giaphatree giữ link ở Supabase `members.image`, family-app giữ ở MongoDB `Member.image`, khớp theo **mã người**. Up/đổi/gỡ ảnh ở app nào thì app đó báo link mới sang app kia qua `POST /api/member-image-sync` kèm khóa chung `IMAGE_SYNC_SECRET`, nên ảnh hiện ở cả hai app. Family-app chạy cùng code, cùng một MongoDB ở Render https://family-app-a02b.onrender.com/ (đầu mối chính mặc định) và Vercel https://holecong.vercel.app/ (khi deploy lại); giaphatree chỉ gửi tới một đầu mối chính, mặc định `https://family-app-a02b.onrender.com/api/member-image-sync`, đổi đầu mối bằng biến `FAMILY_APP_SYNC_URL` (hoặc `SYNC_PEERS` một địa chỉ) trên Cloudflare. Phía family-app ở **cả Render và Vercel** đặt `GIAPHATREE_SYNC_URL` trỏ về `https://giaphatree.lecong12.workers.dev/api/member-image-sync` để báo ngược. `IMAGE_SYNC_SECRET` tự đặt **cùng một giá trị** ở Cloudflare (giaphatree), Render và Vercel (family-app), không gửi giá trị vào chat/repo. Sau khi sửa RPC trong schema (vd `save_members`, `set_member_avatar`) phải chạy lại toàn bộ `supabase/schema.sql` một lần trên Supabase rồi mới up/nhập lại ảnh.
- **Chi tiết người**: các con và anh chị em hiện **"1. Tên, 2. Tên…"** căn cứ **order chung từ Cha** (chốt 02/01/2027 08:21: gộp các mẹ theo thứ tự vợ, trong từng mẹ theo cột `order` Data/dData, đánh số liên tục cả nhà — vd nhà Lê Công Biên con vợ cả 1..8, Thanh 9, Nhàn 10, Thuý 11, Kỷ 12), không sắp lại theo tuổi; tên trong ô Các con/Anh chị em **viết hoa toàn bộ** (vd "1. LÊ THỊ THIỂU", chốt 02/01/2027 11:17). Áp dụng toàn diện mọi nhà/mọi đường: chi tiết, cây, bản in, form thêm/nối con và nhập CSV/Excel/GEDCOM đều đổi về order chung từ Cha, sửa năm sinh không tự sắp lại theo tuổi. **Order ghi rõ trong file nguồn là nguồn sự thật** (CSV đầy đủ cột `order`/`thu_tu`, Excel cột Thứ tự hoặc hạng dòng chung từ Cha ở mẫu STT, GEDCOM `_ORDER`/`_THU_TU` — ưu tiên hơn dãy `CHIL`): mọi đường nhập Thêm/thay toàn bộ giữ nguyên đúng số gốc kể cả hở số, khớp người trùng theo **cùng mã trước** nên anh em ruột trùng tên (vd nhiều Lê HVVD) không khớp nhầm khi `thu_tu` trên cây đang sai; sửa ghi chú/năm sinh không đánh số lại cả nhà, chỉ thêm mới/sửa tay Thứ N mới chèn/dịch. Nhập **Thêm** cập nhật cả `thu_tu`/Cha/mẹ/chồng cho người trùng qua màn So sánh (mặc định chọn mọi ô thay đổi), nên dữ liệu cũ đã sai order chỉ cần nhập lại file nguồn là khôi phục, không cần thay toàn bộ. Riêng bộ họ Lê Công 992 người: Admin mở **Xuất nhập file dữ liệu → Việc phụ → Khôi phục thứ tự theo order gốc**, app tự nạp `scripts/sua-thu-tu-order-goc-992-nguoi.sql` từ repo, kiểm tra tổng (992 người, tổng thứ tự 3540, tổng mã×thứ tự 2376184) rồi mở màn So sánh chỉ đổi cột Thứ tự — không chép SQL tay vào Supabase SQL Editor (chép tay từng làm dãy order dịch vị trí mà SQL vẫn tự báo khớp).

### Xác nhận, nhập liệu & an toàn dữ liệu
- **Tiến độ xác nhận** theo chi (Tất cả / Đã / Chưa, nút **XÁC NHẬN** một chạm).
- Đề xuất sửa thông tin và đề xuất xóa ảnh có phê duyệt của Admin; **nhật ký sửa kể cả Admin** và kiểm tra dữ liệu tự động.
- **Sắp xếp thứ tự vợ** lên/xuống (tự đánh số lại); thứ tự anh chị em ở chi tiết, cây và bản in theo **order gốc từng mẹ**; form **Thêm con** chọn mẹ.
- Tích **"Hiển thị trên phả đồ và file in"** cho từng người; xem **Danh sách ẩn** trong mục In ấn.
- Nhập/xuất **CSV đầy đủ 41 cột Data/dData** (kèm pid/nguồn sheet + cột riêng app, tổng 57 cột; file CSV cũ 22–27 cột vẫn nhập được). Nút **"Xuất CSV một file duy nhất (gộp Data + dData)"** tải thẳng một file `.csv` gộp cả hai sheet (không zip, không tách hai file; CSV trong gói sao lưu zip cũng là một file gộp này), **Excel** (mẫu khóa ô theo vai trò) và **GEDCOM (.ged)**; hộp Xuất nhập xếp theo bước **1 Sao lưu → 2 Chọn cách nhập (Thêm người mới, bỏ qua trùng / Thay thế toàn bộ dữ liệu cũ) → 3 Chọn file**, chống nhập trùng, tải dữ liệu theo trang nên họ đông người (khoảng 1.000 người) không bị cắt ở 1.000 dòng.
- **Nối con rể với vợ** (vai trò `con_re`): con rể hiện trong ô của vợ là con gái trong họ, hết hàng "Chưa nối"; sửa thông tin có ô chọn Vợ và gợi ý nối một chạm. Vợ thuộc họ khác nên không cần nối Cha mẹ.
- **Đồng bộ TẤT CẢ trường giaphatree ↔ family-app** (02/01/2027, migration `0013` + mốc ảnh riêng `0014`): family-app chạy ở hai nơi — Render https://family-app-a02b.onrender.com/ và Vercel https://holecong.vercel.app/ — nhưng **cùng code, cùng một MongoDB** (anh Lê xác nhận), nên thật ra chỉ có 2 database: Supabase (giaphatree) ↔ MongoDB chung. Giaphatree chỉ gửi tới **một đầu mối family-app chính** (mặc định Render; đổi bằng `FAMILY_APP_SYNC_URL` hoặc `SYNC_PEERS` một địa chỉ trên Cloudflare) để tránh ghi trùng vào cùng MongoDB; đầu Vercel tự thấy dữ liệu vì chung MongoDB, và sửa ở Render hay Vercel thì family-app đều tự báo về `POST /api/member-sync` của giaphatree. Giao thức hai phía y hệt: header `x-sync-secret` (hoặc `x-image-sync-secret`) = `IMAGE_SYNC_SECRET` (**cùng một giá trị đặt ở Cloudflare, Render và Vercel**; ở Render+Vercel đặt thêm `GIAPHATREE_SYNC_URL` trỏ về giaphatree), body `{source, eventId, sentAt, mode: upsert/delete/pull/full, members:[{id, updatedAt, imageUpdatedAt?, fields}], deleted:[{id, updatedAt, confirmed:true}]}`. Xung đột giải quyết **bên sửa sau thắng** theo `members.sync_updated_at` (bản cũ hơn bỏ qua tính conflict, gửi lại cùng `eventId` là idempotent), nhận từ peer không báo ngược nên không vòng lặp; riêng `image` quyết định theo mốc riêng `imageUpdatedAt` ↔ `members.image_updated_at` (migration `0014`): bản ghi cũ hơn nhưng ảnh mới hơn thì chỉ áp ảnh + thay avatar `member_media`, bản ghi mới hơn nhưng ảnh cũ/không rõ mốc thì áp trường khác và giữ ảnh hiện tại, khi gửi avatar `member_media` không cũ hơn mốc thì `created_at` của avatar làm `imageUpdatedAt` (cứu ảnh up trước `0014`); avatar đang hiển thị mà nằm trong kho Supabase Storage riêng tư `gia-pha-media` (fallback khi Cloudinary chưa cấu hình lúc up, vd ảnh quân phục Lê Công Sang đời 11 vẫn ảnh cũ bên family-app sau Đồng bộ toàn bộ 15:33 ngày 02/01/2027) thì khi push/full/pull máy chủ tự chuyển file sang Cloudinary `family-app/members` bằng `CLOUDINARY_*` + `SUPABASE_SERVICE_ROLE_KEY`, cập nhật `members.image`/`member_media.url` với mốc đủ mới để thắng mốc ảnh cũ đã bị bump rồi mới gửi kèm `imageUpdatedAt` — không cần up lại ảnh; mỗi lần gọi chuyển tối đa theo ngân sách subrequest (full 992 người: 5 ảnh, nền ~28 subrequest, tổng dưới giới hạn 50 của Workers Free), còn lại xếp hàng `sync_outbox` thử lại tự động và báo cáo dưới nút Đồng bộ toàn bộ hiện số ảnh đã chuyển/còn chờ; chưa chuyển được (thiếu Cloudinary/lỗi/quá giới hạn) thì không gửi `members.image` cũ sang family-app (bỏ trường `image`) để không đóng dấu mới cho ảnh cũ, và up ảnh fallback Storage không còn báo đã đồng bộ; hiển thị cũng chọn ảnh mới hơn giữa `members.image` và avatar `member_media`; xóa chỉ khi `confirmed:true` và mới hơn, ghi tombstone `member_sync_tombstones` chặn bản cũ hồi sinh người đã xóa; `full` thiếu người không xóa ai. Lưu/sửa/xóa/hoàn tác/gán mẹ/đổi-gỡ ảnh/nhập hàng loạt ở giaphatree tự đồng bộ ngay trong chính request (không chặn thao tác chính, không chờ cron, không phải bấm Đồng bộ toàn bộ; toast báo “Đã đồng bộ sang family-app” khi qua, kỳ vọng 0,8–2,5 giây khi Render thức nhờ đọc members/avatar và đóng dấu/bia mộ song song, bỏ đếm hàng đợi khi thành công, xóa hàng đợi chạy nền; Render ngủ quá 10 giây thì toast báo đã xếp hàng trong khoảng 10 giây và việc gửi chạy nền tiếp); Render miễn phí ngủ khi lâu không mở nên lần gửi đầu có thể chậm/hụt — sự kiện được ghi bền vào hàng đợi `sync_outbox` trước khi gửi làm lưới an toàn (timeout 55s cho Render thức dậy, thử lại trong request một lần; gửi thành công xóa hàng), hụt thì tự thử lại với backoff 30s→30 phút qua cron Worker mỗi 5 phút (cần `CRON_SECRET` trên Cloudflare), lần push sau hoặc khi family-app gọi về, toast báo rõ đang chờ; sự kiện cùng người được gộp và luôn đọc bản mới nhất từ DB nên sửa không mất, trạng thái chờ hiện trên toast và trong báo cáo nút đồng bộ; chưa chạy schema `0013` thì chưa có hàng đợi, hụt phải bấm Đồng bộ toàn bộ bù; nút **Đồng bộ toàn bộ với family-app** trong Xuất nhập file dữ liệu gửi toàn bộ + kéo về áp dụng và hiện báo cáo khớp/chỉ-giaphatree/chỉ-family-app/đã áp dụng/xung đột. Đồng bộ toàn bộ **chia lô 200 người** gửi sang family-app và ghi Supabase hàng loạt theo lô để không vượt giới hạn **50 subrequest/lần gọi của Cloudflare Workers Free** (992 người = 5 lô, ước lượng ~39 subrequest; tuyệt đối không đóng dấu/ghi từng người một), xếp hàng `sync_outbox` trước khi gửi nên đã xếp hàng thì `pending` không bao giờ báo 0, báo cáo dưới nút hiện số người/số lô đã gửi và tiến độ nếu hụt giữa chừng. Trường đồng bộ (canonical ↔ cột giaphatree): `full_name`↔`ho_ten`, `other_names`↔`biet_danh`, `gender` (Nam/Nữ)↔`gioi_tinh` (Nam/Nu), `birth_date`↔`nam_sinh`, `death_date`↔`ngay_mat`, `is_live`↔`trang_thai`, `fid`↔`id_bo`, `mid`↔`id_me`, `pid`↔`id_chong` (vợ/con rể), `sheet_source` Data/dData suy từ `vai_tro` (chỉ `vo_dau` là dData, còn lại Data — đúng cách xuất CSV Data/dData; nhận về không phá `con_re`/`con_gai` đã có), `generation`↔`doi`, `order`↔`thu_tu`, `address`↔`dia_chi`, `phone`↔`so_dien_thoai`, `job`↔`nghe_nghiep`, `note`↔`ghi_chu`, `branch`/`biography`/`image` cùng tên, và các cột mở rộng cùng tên `birth_calendar`, `birth_lunar_year/month/day/is_leap`, `death_calendar`, `death_lunar_year/month/day/is_leap`, `death_anniv_lunar_month/day/is_leap`, `latitude`, `longitude`, `gps_province(_code)`, `gps_ward(_code)`, `gps_hamlet`, `gps_precision` (Supabase lưu text, đồng bộ chuyển số/boolean). Trường **chỉ giaphatree, giữ cục bộ không đồng bộ**: `thong_tin_chong`, `noi_cong_tac`, `hoc_vi`, `hoc_ham`, `giai_thuong`, `ngay_gio_am` (suy lại từ `death_anniv_lunar_day/month` khi nhận), `chua_xac_minh`, `hien_thi_in`, `xac_nhan*`, `noi_an_tang`, `link_ban_do`, `last_change_*`. Cần chạy lại `supabase/schema.sql` một lần (gom tới `0014`) và đặt `SUPABASE_SERVICE_ROLE_KEY` + `IMAGE_SYNC_SECRET` phía server thì đồng bộ mới chạy.
- **Nhập Excel/GEDCOM chế độ Thêm cập nhật người trùng**: người đã có trên cây không bị bỏ qua hẳn mà được cập nhật thông tin bổ sung từ file qua màn So sánh (trạng thái `is_live` 0 = đã mất/1 = còn sống và cột Trạng thái, năm sinh/mất, ngày giỗ, ghi chú... điền chỗ còn trống, nối quan hệ còn thiếu); tự nối con rể theo ghi chú "Con rể, chồng của X (mã vợ)" là quy tắc chung cho mọi trường hợp, không hardcode tên — kể cả người đã có trên cây chưa nối. Chế độ Thay thế toàn bộ xóa sạch dữ liệu cũ rồi nhập đủ file. Nhập GEDCOM đọc link ảnh `OBJE/FILE` vào `members.image`; link ảnh nằm trong `NOTE`/`note`/`ghi_chu` dạng `image` xuống dòng/tab/`:` rồi tới URL Cloudinary (dữ liệu cũ Google Sheet/family-app, cột `image` trống) cũng được trích vào `members.image` ở cả GEDCOM, CSV đầy đủ Data/dData và Excel, phần ghi chú còn lại giữ nguyên, kể cả nhập lại trùng mã vào cây đã có (điền chỗ trống, không ghi đè ảnh đã có); xuất GEDCOM ghi lại `OBJE/FILE`. Hàm lưu `save_members` trong schema chính thức ghi đủ cột mở rộng Data/dData gồm `image` (bản 0011 đầu chỉ thêm cột nên link ảnh từng bị RPC cũ nuốt mất); **Sau khi sửa `save_members`, bắt buộc chạy lại `supabase/schema.sql` một lần trên Supabase (SQL Editor → Run) rồi mới nhập lại file, link ảnh mới vào `members.image`** — đã kiểm chứng tối 01/01/2027: trước khi chạy lại, nhập GEDCOM/Excel bao nhiêu lần Supabase vẫn 0 link; anh chạy lại schema xong, nhập lại là có ảnh ngay. Đừng nói "không cần chạy lại schema" khi vừa sửa hàm RPC. App còn đọc lại sau khi lưu và ghi thẳng cột mở rộng làm dự phòng, nhưng dự phòng không thay được việc chạy lại schema.
- **Quy tắc soát lỗi R1–R9** khi sửa từng người và phía máy chủ (trùng mã, nối sai người thân, sai đời, chưa đủ Cha mẹ, tuổi thọ, nối vòng…); nhập hàng loạt GEDCOM/Excel chỉ chặn lỗi nguy hiểm thật, thiếu thông tin chỉ cảnh báo vàng.
- **Sao lưu đầy đủ `.zip`** (dữ liệu + ảnh) về máy hoặc lên **Google Drive**, kèm khôi phục kiểm tra toàn vẹn.

### 6 luồng in ấn độc lập

Trong hộp In ấn gia phả, 6 luồng liền nhau đúng thứ tự 1→6 (kiểu in phụ ở mục "Kiểu in thêm" sau luồng 6). **Mỗi luồng là cơ chế riêng, không gộp chung; sửa luồng này không ảnh hưởng luồng khác.**

1. **Xuất bản in gia phả (hàng ngang kiểu Vr6)**: JPEG nét cao 9600×4800px (máy yếu tự thử khổ nhỏ hơn), JPEG xem trước 4800×2400, bản **PDF vector 120×240** nét ở mọi cỡ mang ra tiệm in; ô ngang suất đinh còn sống đời 5–6, nhãn đời tròn, chú thích ngày in/người lập/số người. Thiết kế khoảng 9 đời.
2. **Xuất phả đồ trực quan**: phả đồ theo cành/nhánh, xem trực quan rồi xuất; dùng bộ asset khung/cuốn thư/câu đối chung của 3 luồng đầu, đường nối cha mẹ–con ưu tiên thẳng.
3. **Bộ tranh theo phái** (cho họ đông người): 5 tờ — 1 tờ tổng (đủ mọi người kể cả chưa nối) + mỗi phái một tờ (Phái Nhất–Nhì–Ba–Bốn từ đời 5, đúng thứ tự trái→phải), PDF vector đúng khổ; chọn đời bắt đầu chia chi/phái hoặc Tự động.
4. **Phả đồ một tờ** (`src/features/in-moi/pha-do-mot-to/`, asset riêng): một tờ ngang toàn họ, vợ chồng chung ô, đời 1–5 ô ngang, đời 6+ ô dọc tô màu theo 4 phái trong dải dọc riêng của phái, đường nối thẳng, cuốn thư "HỌ LÊ CÔNG" cong đều một cung, mặc định khổ **176×480 cm**, PDF vector 1:1 + JPEG.
5. **Xuất cuốn gia phả PDF**: sách PDF độc lập, chọn 1 trong 5 mẫu (Cổ điển trang trọng, Hiện đại tối giản, Tạp chí di sản, Tóm tắt tra cứu nhanh, Ấn phẩm kỷ niệm), tùy chỉnh bìa (mặc định "GIA PHẢ HỌ LÊ CÔNG / Thôn Linh An, xã Nam Cửa Việt, tỉnh Quảng Trị"), bật/tắt 6 chương, xem trước rồi xuất qua hộp in trình duyệt ("Lưu dưới dạng PDF", bật "Đồ họa nền").
6. **In sổ gia phả — Phục lục Phụ ý**: sổ truyền thống theo family-app, chỉ nam huyết thống làm suất, mỗi suất một trang, mặt sau trắng (dữ liệu họ Lê Công 999 người: **464 suất, 466 trang**), thứ tự Đời → Phái → chuỗi tổ tiên; bìa nâu sẫm serif trắng, trang trong giấy kẻ ngang lề đỏ, toàn bộ chữ **font viết tay** (họ tên chỉ hoa đầu mỗi từ), PageFlip mở hai trang **lật xuôi/ngược vuốt/kéo góc giấy**, ô nhập số trang, tìm người, nút Chỉnh sửa/In sổ/Đóng tương phản rõ; khung hộp đồng bộ giao diện app mới (thanh tiêu đề đỏ sẫm viền vàng, nền sáng ấm, nút trắng viền hổ phách, In sổ đỏ chính — không còn thanh đen/tối sao y family-app, chốt 02/01/2027 11:03); in **một mặt A4**.

> Bản in khổ 120×240 thiết kế cho khoảng 9 đời; họ nhiều đời hơn app sẽ báo không vừa khổ thay vì in chữ quá nhỏ (khi đó dùng **Bộ tranh theo chi** hoặc **Phả đồ một tờ**).

### Các phân hệ mở rộng (mở từ menu ☰)
- **Trang chủ cổng di sản & Tiện ích** (`src/features/cong-di-san/`): tin nóng, giới thiệu, tộc ước, sự kiện từ lịch giỗ thật, thống kê dòng tộc mở rộng, đổi lịch âm–dương, can chi, văn khấn và tra cứu **bài thuốc Nam**.
- **Trang quản trị / Bài viết & album ảnh** (`src/features/quan-tri/`): thành viên & nhập Excel, bài viết & duyệt (chờ duyệt / đã đăng / từ chối), chuyên mục, sự kiện tin nóng, album ảnh, phân quyền mật khẩu, sao lưu. Thành viên gửi bài chờ duyệt, xem sự kiện và album.
- **Hồ sơ & xác nhận** (`src/features/ho-so/`): gom xác nhận cả họ từng người, kho ảnh tư liệu, ký ức lời kể, lịch sử thay đổi, lịch sử ấn bản in.
- **Việc họ** (`src/features/dot-bon/`): tra xưng hô hai chiều, mộ phần & chỉ đường, **sổ quỹ họ & bảng vàng công đức**, nhắc giỗ email & mừng thọ, thống kê tổng hợp.
- **Quản lý nâng cao** (`src/features/dot-nam/`): khôi phục từng giá trị trong lịch sử thay đổi (Admin, xác nhận 2 bước, ghi nhật ký), bật/tắt tiện ích, danh mục chi phái, nhập học vấn thủ công.
- **Đồng bộ Supabase cả họ** (`src/features/dong-bo/`): bài viết, chuyên mục, sự kiện và sổ quỹ họ đồng bộ qua các bảng đã gộp trong `supabase/schema.sql`; chưa chạy SQL chính thức hoặc mất mạng thì tự lưu tạm trên máy (`localStorage`), không mất dữ liệu.

Bản gốc kèm dữ liệu giả họ "Mẫu" (`data/gia-pha-mau.csv`, 44 người, 9 đời) có đủ các ca thường gặp: nhiều vợ, con nuôi, con nối theo mẹ, liệt sỹ, chưa rõ còn sống hay đã mất, người ngoài họ lấy vào và nhánh đứt.

## Ảnh chụp màn hình (dữ liệu giả họ Mẫu)

Cây gia phả mở hết 9 đời:

![Cây gia phả họ Mẫu](docs/cay-gia-pha-mau.png)

Chi tiết một người (ca nhiều vợ):

![Chi tiết người họ Mẫu](docs/chi-tiet-nguoi-mau.png)

Bản in gia phả hàng ngang khổ 120×240 cm (họ Mẫu ít người nên cây nằm giữa khổ; họ đông người cây sẽ trải rộng hơn):

![Bản in gia phả họ Mẫu](docs/ban-in-gia-pha-mau.png)

Hộp đăng nhập một nút ĐĂNG NHẬP:

![Đăng nhập họ Mẫu](docs/dang-nhap-mau.png)

Tiến độ xác nhận (Hiển thị danh sách theo chi, XÁC NHẬN một chạm):

![Tiến độ xác nhận họ Mẫu](docs/tien-do-xac-nhan-mau.png)

Sắp xếp thứ tự vợ bằng nút lên/xuống, các vị trí còn lại tự đánh số lại:

![Thứ tự vợ họ Mẫu](docs/thu-tu-vo-mau.png)

Tích "Hiển thị trên phả đồ và file in" trong chi tiết từng người; bỏ tích thì ẩn cả phả đồ online và bản in, chỉ còn trong chi tiết quan hệ:

![Hiển thị phả đồ họ Mẫu](docs/hien-thi-pha-do-mau.png)

Danh sách ẩn trên phả đồ và file in trong mục In ấn:

![Danh sách ẩn họ Mẫu](docs/danh-sach-an-mau.png)

## Cần chuẩn bị

- Tài khoản [Supabase](https://supabase.com) (gói Free đủ dùng cho một họ).
- Tài khoản [Vercel](https://vercel.com) **hoặc** [Cloudflare Workers](https://workers.cloudflare.com) để triển khai web (gói Free).
- [Node.js](https://nodejs.org) 18 trở lên nếu chạy thử trên máy.

## Cài đặt từng bước

### 1. Lấy mã nguồn

**Họ cài lần đầu:** đăng nhập GitHub, bấm **Use this template** ở góc trên phải, đặt tên repo của họ mình để có bản riêng sạch, rồi nối Vercel/Cloudflare với repo đó. Không dùng GitHub thì bấm **Code → Download ZIP**.

> **Lưu ý:** **Use this template** chỉ dùng cho họ cài lần đầu. Họ đã cài rồi **không** tạo repo mới bằng template vì sẽ mất liên kết với dữ liệu và tùy chỉnh hiện có — cập nhật theo mục [Cập nhật từ bản cũ](#cập-nhật-từ-bản-cũ) bên dưới.

**Token GitHub (nếu dùng trợ lý AI để đẩy code):** chọn hạn **1 năm**, chỉ cấp quyền repo của họ mình (đọc metadata, đọc/ghi code). Token chỉ lưu trong trình quản lý mật khẩu, không gửi qua chat và không ghi vào code/file.

### 2. Tạo project Supabase

Tạo project mới của riêng dòng họ bạn, chọn vùng gần Việt Nam (**Singapore**). Đặt mật khẩu database và lưu lại cẩn thận.

### 3. Chạy file SQL

Mở **SQL Editor → New query**, dán toàn bộ **`supabase/schema.sql`** và chạy **một lần duy nhất**. Đây là file SQL chính thức, đã gom toàn bộ migration **`0001`–`0014`** theo đúng thứ tự phụ thuộc: tạo đủ **13 bảng**, bucket ảnh `gia-pha-media`, hàm lưu chỉ Admin, bật RLS (chưa đăng nhập `anon` không đọc/ghi được; Thành viên chỉ đọc + gửi đề xuất; chỉ Admin ghi dữ liệu chính), bảng bài viết/chuyên mục/sự kiện/sổ quỹ họ, sao lưu/khôi phục 13 bảng, quy tắc soát lỗi R1–R9 phía máy chủ, vai trò con rể `con_re` và cột phụ Data/dData đầy đủ cho CSV (kể cả cột link ảnh `image`; cột tên `user` phải trích dẫn `"user"` vì là từ khóa PostgreSQL).

> **Không chạy lẻ** từng file `supabase/migrations/0001`–`0014` nữa — các file lẻ chỉ giữ làm lịch sử (xem [supabase/migrations/README.md](supabase/migrations/README.md)). File chính thức **idempotent**: chạy lại an toàn, không xóa dữ liệu, nên bản cũ không chắc đã chạy file nào cũng cứ chạy lại toàn bộ file này. **Sau mỗi lần sửa RPC/schema trong file này, bắt buộc chạy lại toàn bộ `supabase/schema.sql` một lần trên Supabase rồi mới nhập/up lại dữ liệu** — không nói "không cần chạy lại schema". Nếu Supabase hỏi Row Level Security, bấm nút xanh **"Run and enable RLS"**. File này không tạo tài khoản — vẫn phải tạo 2 tài khoản Admin/Thành viên và gán vai trò ở bước 4.

### 4. Tạo tài khoản đăng nhập

Trong **Authentication → Sign In / Providers**, tắt **Confirm email** và tắt **Allow new users to sign up**. Trong **Authentication → Users**, tạo hai tài khoản với email tự đặt (email chỉ là tên tài khoản ẩn, không cần hộp thư thật):

- một email cho tài khoản **Admin**
- một email cho tài khoản **Thành viên** dùng chung

Ghi lại hai email này để điền ở bước 5. Hai email nằm trong mã chạy trên trình duyệt (ai mở trang cũng xem được), vì vậy đừng dùng email cá nhân nếu không muốn lộ. Tự đặt mật khẩu riêng: Thành viên tối thiểu 6 ký tự, Admin nên từ 12 ký tự. Khi bấm **Add user → Create new user**, nhớ tích **Auto Confirm User**.

**Gán vai trò (bắt buộc).** Màn hình Users không có ô sửa vai trò, phải chạy SQL. Mở **SQL Editor → New query**, thay 2 email bằng đúng email vừa tạo (giữ dấu nháy đơn) rồi chạy. Mỗi dòng báo `1 row` là đúng:

```sql
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'  where email = 'email-admin-cua-ban';
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"member"}' where email = 'email-thanh-vien-cua-ban';
```

Kiểm lại bằng câu:

```sql
select email, raw_app_meta_data->>'role' as vai_tro from auth.users;
```

Phải thấy đủ `admin` và `member`. Chưa gán vai trò thì gõ đúng mật khẩu app vẫn báo "Mật khẩu không đúng".

### 5. Điền biến môi trường

Sao chép `.env.example` thành `.env` và điền thông tin từ Supabase (**Settings → API Keys**) cùng hai email đã tạo ở bước 4.

**Biến phía trình duyệt (tiền tố `VITE_` — đặt ở Build variables trên Cloudflare hoặc Environment Variables trên Vercel):**

| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `VITE_SUPABASE_URL` | Có | URL project Supabase |
| `VITE_SUPABASE_ANON_KEY` | Có | Anon / publishable key của Supabase |
| `VITE_ADMIN_EMAIL` | Có | Email tài khoản Admin (khớp Supabase Auth) |
| `VITE_MEMBER_EMAIL` | Có | Email tài khoản Thành viên (khớp Supabase Auth) |
| `VITE_KHUNG_IN_CO_SAN_CHU` | Có (với khung mặc định) | Đặt `1` vì `public/images/print-frame.webp` đã in sẵn chữ và câu đối; chỉ để trống khi đổi sang khung trơn không chữ |
| `VITE_CHU_HUY_HIEU` | Tùy chọn | Chữ trên huy hiệu góc trái (ví dụ 1 chữ Hán); để trống = chữ đầu Tên họ |
| `VITE_GOOGLE_CLIENT_ID` | Tùy chọn | OAuth Client ID (Web application) để bật nút **Sao lưu lên Google Drive** |

**Biến phía server (tuyệt đối KHÔNG thêm tiền tố `VITE_`, không đưa vào repo):**

| Biến | Khi nào cần | Mô tả |
|---|---|---|
| `SUPABASE_URL` | Đổi mật khẩu trong app / keep-alive bằng khóa server / nhắc giỗ | URL project Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Đổi mật khẩu trong app / keep-alive / nhắc giỗ / đồng bộ family-app (`/api/member-sync`) | Service role key của Supabase |
| `RESEND_API_KEY` | Nhắc giỗ qua email | API key của Resend |
| `REMINDER_FROM_EMAIL` | Nhắc giỗ qua email | Email người gửi đã xác minh trên Resend |
| `CRON_SECRET` | Nhắc giỗ qua email + cron thử lại hàng đợi đồng bộ family-app mỗi 5 phút | Chuỗi ngẫu nhiên dài tự đặt (ví dụ 32 ký tự); thiếu biến này `/api/remind-gio` từ chối chạy và hàng đợi `sync_outbox` chỉ thử lại khi có lần push sau/family-app gọi về |
| `CLOUDINARY_CLOUD_NAME` | Up ảnh mới lên Cloudinary (tùy chọn) | Tên cloud Cloudinary; thiếu thì ảnh up mới tự lưu Supabase Storage |
| `CLOUDINARY_API_KEY` | Up ảnh mới lên Cloudinary (tùy chọn) | API key Cloudinary (biến bí mật phía server, tự điền giá trị, không gửi vào chat/repo) |
| `CLOUDINARY_API_SECRET` | Up ảnh mới lên Cloudinary (tùy chọn) | API secret Cloudinary (biến bí mật phía server, tự điền giá trị, không gửi vào chat/repo) |
| `IMAGE_SYNC_SECRET` | Đồng bộ ảnh + tất cả trường với family-app | Khóa bí mật tự đặt, **cùng một giá trị** đặt ở Cloudflare (giaphatree), Render và Vercel (family-app); thiếu/lệch khóa thì không đồng bộ được, lỗi hiện rõ trên toast |
| `GIAPHATREE_SYNC_URL` | Đặt ở **family-app trên Render và Vercel** (không phải giaphatree) | Địa chỉ báo ngược về giaphatree, vd `https://giaphatree.lecong12.workers.dev/api/member-sync` (ảnh: `.../api/member-image-sync`) |
| `FAMILY_APP_SYNC_URL` | Đầu mối family-app chính (tùy chọn) | Mặc định Render `https://family-app-a02b.onrender.com`; điền địa chỉ gốc hoặc đầy đủ `.../api/member-image-sync`/`.../api/member-sync`, app tự đổi path đúng endpoint. Render+Vercel chung MongoDB nên chỉ cần một đầu mối |
| `SYNC_PEERS` | Đầu mối family-app chính (tùy chọn, thay `FAMILY_APP_SYNC_URL`) | Danh sách URL cách nhau dấu phẩy nhưng **chỉ lấy địa chỉ đầu tiên** vì Render+Vercel chung một MongoDB, gửi cả hai là ghi trùng; vd muốn chuyển đầu mối chính sang Vercel thì đặt `https://holecong.vercel.app` |
| `SYNC_INSTANCE_ID` | Đặt ở **family-app trên Render và Vercel** (tùy chọn, không phải giaphatree) | Định danh đầu mối family-app để nhận diện nguồn sự kiện đồng bộ, vd `family-app-render` ở Render và `family-app-vercel` ở Vercel; code giaphatree không đọc biến này |
| `SYNC_SELF_URL` | Đặt ở **family-app trên Render và Vercel** (tùy chọn, không phải giaphatree) | Địa chỉ `/api/member-sync` của chính đầu mối family-app đó; family-app loại địa chỉ này khỏi danh sách peer để không tự báo cho chính mình; code giaphatree không đọc biến này |

**Danh sách đủ 21 tên biến** (chỉ tên biến, không ghi giá trị bí mật vào README/repo): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ADMIN_EMAIL`, `VITE_MEMBER_EMAIL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`, `CRON_SECRET`, `VITE_CHU_HUY_HIEU`, `VITE_KHUNG_IN_CO_SAN_CHU`, `VITE_GOOGLE_CLIENT_ID`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `IMAGE_SYNC_SECRET`, `FAMILY_APP_SYNC_URL`, `SYNC_PEERS`, `GIAPHATREE_SYNC_URL`, `SYNC_INSTANCE_ID`, `SYNC_SELF_URL`. Nơi đặt theo vai trò thực tế trong code:

- **Cloudflare (giaphatree):** các biến `VITE_*` ở Build variables; biến server `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`, `CRON_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `IMAGE_SYNC_SECRET` và tùy chọn `FAMILY_APP_SYNC_URL`/`SYNC_PEERS` (đầu mối family-app chính, chỉ lấy một địa chỉ) ở Variables and Secrets. Nếu giaphatree deploy trên Vercel thay Cloudflare thì đặt cùng các biến đó trong Environment Variables của project giaphatree trên Vercel.
- **Render và Vercel (family-app, cùng code cùng MongoDB):** `IMAGE_SYNC_SECRET` (**cùng một giá trị** tự đặt ở cả Cloudflare, Render và Vercel), `GIAPHATREE_SYNC_URL` trỏ về giaphatree, tùy chọn `SYNC_INSTANCE_ID` (mỗi nơi một tên riêng) và `SYNC_SELF_URL`; phía family-app `SYNC_PEERS` nếu dùng thì thay `GIAPHATREE_SYNC_URL` và chỉ chứa địa chỉ giaphatree, không đặt peer Render ↔ Vercel vì hai nơi đã chung một MongoDB. Ba biến `GIAPHATREE_SYNC_URL`, `SYNC_INSTANCE_ID`, `SYNC_SELF_URL` không đặt ở giaphatree (code giaphatree không đọc).
- **Lưu/xuất giá trị biến:** secret đã đặt trên Cloudflare **không xuất lại giá trị được** (`wrangler secret list` chỉ liệt kê tên biến) nên phải tự lưu tay giá trị vào `.env.local` trên máy ngay khi đặt; biến trên Vercel xuất về máy bằng `npx vercel env pull .env.local --environment=production`. Tuyệt đối **không đưa `.env`/`.env.local` lên GitHub** — `.gitignore` của repo đã chặn `.env` và `.env.*` (chỉ chừa `.env.example` chứa tên biến, giá trị trống/mẫu không bí mật); kiểm tra lại `.gitignore` trước khi commit nếu tự sửa file này.

### 6. Chạy thử, kiểm tra và triển khai

#### Các lệnh npm

```bash
npm install
npm run dev       # chạy xem thử trên máy
npm run validate  # kiểm tra CSV mẫu (scripts/validate-csv.mjs)
npm run lint      # ESLint cho src và api
npm run build     # validate-csv + eslint + tsc -b + vite build
npm run test      # chạy bộ test (scripts/run-tests.mjs)
npm run kiem      # build + test (lệnh build mặc định trên Vercel)
npm run preview   # xem trước bản dist đã build
```

#### Cách A: Triển khai trên Vercel

Repo đã có sẵn `vercel.json`:
- Build command: `npm run kiem`
- SPA rewrite: mọi đường dẫn trừ `/api/*` về `/index.html`
- Cron hằng ngày (UTC): `/api/keep-alive` lúc `0 0 * * *` (7h sáng VN) và `/api/remind-gio` lúc `0 1 * * *` (8h sáng VN)

Import repo vào Vercel, khai báo các biến ở bước 5 trong **Environment Variables (Production)** (Vercel không đọc `.env.example`), rồi **Deploy**.

#### Cách B: Triển khai trên Cloudflare Workers

Repo đã có sẵn `wrangler.jsonc` và adapter `worker/index.ts` bọc lại toàn bộ handler trong `api/*.ts` mà không phải sửa code gốc:
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Routing: `/api/*` vào Worker trước (`run_worker_first`), phần còn lại trả file tĩnh từ `dist/` với SPA fallback (`single-page-application`).
- Cron Triggers (`triggers.crons`): `0 0 * * *` (keep-alive) và `0 1 * * *` (remind-gio), khớp `vercel.json`.
- **Biến môi trường trên Cloudflare Dashboard**:
  - `wrangler.jsonc` đã đặt sẵn các biến không bí mật (`VITE_ADMIN_EMAIL`, `VITE_MEMBER_EMAIL`, `VITE_KHUNG_IN_CO_SAN_CHU`) — đổi lại nếu project Supabase của bạn dùng email khác.
  - Đặt `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (và các `VITE_*` tùy chọn) ở **Build variables**.
  - Đặt `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `IMAGE_SYNC_SECRET`, `FAMILY_APP_SYNC_URL` (hoặc `SYNC_PEERS` một địa chỉ) ở **Variables and Secrets** (dạng Secret). `IMAGE_SYNC_SECRET` phải cùng giá trị với biến cùng tên ở family-app trên **Render và Vercel** (hai nơi cùng code, cùng MongoDB); ở Render+Vercel đặt `GIAPHATREE_SYNC_URL` trỏ về `https://giaphatree.lecong12.workers.dev/api/member-sync` để family-app báo ngược. Giaphatree chỉ gửi tới một đầu mối chính (mặc định Render) để tránh ghi trùng vào cùng MongoDB.

> **Lưu ý về Supabase gói Free:** chỉ chạy 2 project cùng lúc và tự tạm dừng sau ~7 ngày ít hoạt động (bấm Resume trong 1 năm sẽ khôi phục nguyên trạng). Lịch `/api/keep-alive` chạy hằng ngày giúp giữ project luôn hoạt động. Gói Free không có sao lưu hằng ngày tự động — Admin cần chủ động sao lưu định kỳ.

### 7. Nạp dữ liệu mẫu, rồi nhập họ của bạn

- Đăng nhập Admin, dùng nút nạp dữ liệu mẫu để xem thử họ "Mẫu" (`data/gia-pha-mau.csv`, 23 cột).
- Khi dùng thật: xóa dữ liệu mẫu, chuẩn bị file CSV đầy đủ 41 cột Data/dData (hoặc CSV cũ 22–27 cột) (hoặc Excel theo mẫu trong app), kiểm tra bằng `node scripts/validate-csv.mjs <file.csv>`, rồi đăng nhập Admin nhập qua giao diện (có màn hình So sánh trước khi lưu).
- Muốn đổi ảnh riêng của dòng họ thì thay trong `public/images/`, `public/icon-192.png`, `public/icon-512.png`. Nếu ảnh khung mới **không** có chữ sẵn thì để trống `VITE_KHUNG_IN_CO_SAN_CHU` và Redeploy.
- Đặt thêm ảnh khung nét cao ≥9600px tên `public/images/print-frame-hd.jpg` thì bản in Vr6 sẽ tự dùng để viền và rồng nét hơn.

## Đăng nhập

Hộp đăng nhập chỉ có ô mật khẩu và một nút **ĐĂNG NHẬP** duy nhất: gõ mật khẩu Thành viên vào tư cách Thành viên, gõ mật khẩu Admin vào tư cách Admin (quyền lấy từ vai trò trong phiên đăng nhập). Khách chưa đăng nhập không xem được dữ liệu. Admin đổi được cả hai mật khẩu bằng nút **Đổi mật khẩu** (bắt buộc xác nhận mật khẩu Admin hiện tại; hai mật khẩu không được trùng nhau). Quên mật khẩu Admin thì đặt lại trong Supabase Dashboard (**Authentication → Users**).

Nếu đăng nhập báo sai mật khẩu dù đã tạo tài khoản, kiểm tra 5 điểm:
1. Đã chạy SQL gán vai trò ở bước 4 chưa (chạy câu `select` kiểm lại, phải thấy `admin` và `member`).
2. `VITE_ADMIN_EMAIL` / `VITE_MEMBER_EMAIL` trên Vercel/Cloudflare phải khớp từng ký tự với Supabase Auth của cùng project.
3. Sửa biến môi trường xong phải **Redeploy** (hoặc rebuild trên Cloudflare) mới có hiệu lực.
4. Mật khẩu gõ phải là mật khẩu của user trong Supabase Auth, không phải mật khẩu đăng nhập Vercel/Supabase.
5. Không nhầm project Supabase/Vercel/Cloudflare.

## Cập nhật từ bản cũ

Đã cài bản trước thì **không bấm Use this template**. Làm theo thứ tự:

1. **Sao lưu** dữ liệu hiện tại trước khi cập nhật.
2. Lấy code mới vào đúng repo hiện có, giữ nguyên dữ liệu/tùy chỉnh riêng.
3. Trong Supabase **SQL Editor → New query**, chạy **một lần** toàn bộ **`supabase/schema.sql`** (file chính thức gom `0001`–`0014`, idempotent, chạy lại an toàn, không xóa dữ liệu). **Không chạy lẻ** từng migration nữa; bảng dưới chỉ để tra lịch sử (xem thêm [supabase/migrations/README.md](supabase/migrations/README.md)):

| Thứ tự | File lịch sử | Nội dung | Đã gộp vào `schema.sql`? |
|---|---|---|---|
| 0001 | `supabase/migrations/0001_nhap_lieu.sql` | Biệt danh, nơi an táng, link bản đồ, ảnh mộ | Có |
| 0002 | `supabase/migrations/0002_xoa_anh.sql` | Đề xuất xóa ảnh chờ Admin duyệt | Có |
| 0003 | `supabase/migrations/0003_hien_thi_pha_do_file_in.sql` | Cột hiển thị trên phả đồ và file in | Có |
| 0004 | `supabase/migrations/0004_sao_luu_khoi_phuc.sql` | Hàm Sao lưu 1 chạm + Khôi phục (v1.3.0) | Có |
| 0005 | `supabase/migrations/0005_kiem_quyen_004.sql` | Chặn đường dẫn ảnh ngoài `avatars/<mã>/`, kiểm quyền hàm (v1.5.1) | Có |
| 0006 | `supabase/migrations/0006_quan_tri_bai_viet.sql` | Bảng `article_categories`, `articles`, `events` | Có |
| 0007 | `supabase/migrations/0007_dong_bo_quan_tri_quy.sql` | Bảng `fund_entries` + RLS cho bài viết/chuyên mục/sự kiện/sổ quỹ | Có |
| 0008 | `supabase/migrations/0008_sao_luu_mo_rong.sql` | Mở rộng sao lưu/khôi phục sang 13 bảng, tương thích ngược v1/v2 | Có |
| 0009 | `supabase/migrations/0009_quy_tac_soat_loi.sql` | Quy tắc soát lỗi R1–R9 phía máy chủ | Có |
| 0010 | `supabase/migrations/0010_con_re.sql` | Vai trò con rể `con_re` nối với vợ | Có |
| 0011 | `supabase/migrations/0011_csv_day_du_data_ddata.sql` | Cột phụ Data/dData đầy đủ cho CSV 41 cột (gồm link ảnh `image`, `"user"` trích dẫn) + tạo lại `save_members` ghi đủ cột mở rộng gồm `image` | Có |
| 0012 | `supabase/migrations/0012_dong_bo_anh_family_app.sql` | Thành viên tải ảnh Cloudinary, ghi `members.image` để đồng bộ link ảnh với family-app | Có |
| 0013 | `supabase/migrations/0013_dong_bo_tat_ca_truong.sql` | Đồng bộ tất cả trường với family-app: cột `sync_updated_at/source/event_id` + bảng tombstone `member_sync_tombstones` | Có |
| 0014 | `supabase/migrations/0014_moc_rieng_cua_anh.sql` | Mốc riêng của ảnh `members.image_updated_at` cho đồng bộ ảnh; `set_member_avatar` đóng dấu khi ghi Cloudinary | Có |

Migration phát sinh sau này: thêm file số tiếp theo (`0015`…) **và gộp luôn vào `supabase/schema.sql`**, ghi CHANGELOG, không sửa/đổi tên file cũ.

4. Kiểm tra các biến môi trường ở bước 5 (đặc biệt `VITE_KHUNG_IN_CO_SAN_CHU=1` nếu nâng từ v1.0.0–v1.2.3 và `CRON_SECRET` nếu bật nhắc giỗ email từ v1.2.4).
5. Deploy lại, sau đó tải lại trang (Ctrl+Shift+R trên máy tính hoặc đóng hẳn app mở lại trên điện thoại) để tránh giữ bản cũ trong Service Worker.
6. Kiểm tra lại số người, số đã xác nhận còn nguyên và tạo ngay một bản sao lưu mới.

Chi tiết lịch sử từng phiên bản xem tại [CHANGELOG.md](CHANGELOG.md).

## Hướng dẫn nhanh các tính năng

- **Tiến độ xác nhận:** chọn Tất cả/Đã/Chưa rồi bấm *Hiển thị danh sách* của từng chi; điền tên người xác nhận ở đầu bảng rồi bấm **XÁC NHẬN** màu cam một chạm. (Nút copy link nằm trong hồ sơ từng người.)
- **Thứ tự vợ & anh chị em:** người chỉ có 1 vợ thì chi tiết chỉ ghi **"Vợ: <tên>"** (không "(1 người, theo thứ tự)", không "Vợ thứ 1"); từ 2 vợ mới ghi **Vợ cả / Vợ thứ** (3 vợ trở lên: Vợ thứ hai, Vợ thứ ba…) — chốt 02/01/2027 10:58; trên cây chính ô vợ của người đa thê cũng ghi nhãn này ở đầu ô cùng Đời/Phái (ví dụ "Đời 7 • Phái Nhất • Vợ cả"), một vợ không ghi. Nhà nhiều vợ mở hồ sơ chồng, chọn vợ rồi bấm lên/xuống (Admin áp dụng ngay, Thành viên gửi đề xuất). Con gom theo mẹ theo thứ tự vợ (con vợ cả bên trái, con vợ hai tiếp theo), trong cùng mẹ theo order gốc tăng dần; chưa gán mẹ xếp sau các nhóm mẹ đã rõ. Không tự sắp lại theo tuổi/năm sinh. Bảng **Kiểm tra gia phả** liệt kê người chưa gán đủ Cha mẹ.
- **Màu chữ theo vai trò:** suất đinh/NGÀI ĐẦU HỌ màu đỏ, vợ/con dâu màu đen, con gái màu xanh.
- **Ẩn khỏi phả đồ & bản in:** bỏ tích *"Hiển thị trên phả đồ và file in"* trong hồ sơ; người đó chỉ còn trong chi tiết mối quan hệ và liệt kê trong *Danh sách ẩn* (mục In ấn).
- **Xem theo nhánh & Tôi là ai:** bấm một người → *Xem theo nhánh* (chọn hiện 2/3/4 đời, mặc định 4; bấm `^`, lăn chuột lên hoặc vuốt xuống để lên Cha; *Sao chép link* gửi link trực tiếp). Chọn *Đây là tôi* (chỉ lưu trên máy) để xem xưng hô trực tiếp và **Xem đường nối với tôi**.
- **In ấn:**
  - *Bản in 120×240 (Vr6)*: JPEG 9600×4800px tải ngay trên điện thoại (máy yếu tự hạ khổ) hoặc **PDF vector 120×240** nét ở mọi cỡ (kèm ảnh xem trước 4800×2400 để gửi Zalo).
  - *Bộ tranh theo chi*: hợp cho họ đông người (~trên 400 người hoặc một đời trên 130 người); chọn đời chia phái (ví dụ **Đời 5**), mỗi phái in gọn một tờ PDF đúng khổ.
  - *Phả đồ một tờ*: toàn họ trên một tờ ngang, vợ chồng chung ô, đời 1–5 ô ngang, đời 6+ ô dọc tô màu 4 phái; khổ mặc định **176×480 cm**.
  - *Xuất cuốn gia phả PDF* (mục 5): 5 mẫu, tùy chỉnh bìa/chương, xem trước rồi xuất PDF.
  - *In sổ gia phả — Phục lục Phụ ý* (mục 6): mỗi suất nam huyết thống một trang viết tay, lật trang vuốt/kéo góc giấy, in một mặt A4.
- **Con rể:** mở hồ sơ con rể, chọn vợ là con gái trong họ (hoặc bấm gợi ý nối một chạm) — con rể hiện cạnh vợ trên cây, không còn ở hàng "Chưa nối". Cần đã chạy `supabase/schema.sql` trước khi lưu con rể đầu tiên.

## Vận hành và sao lưu

- Keep-alive tự chạy hằng ngày khi deploy đúng hướng dẫn trên Vercel hoặc Cloudflare Workers.
- **Sao lưu trong app (Admin → Xuất nhập file dữ liệu → Sao lưu đầy đủ):**
  - **Sao lưu lên Google Drive** (khi đặt `VITE_GOOGLE_CLIENT_ID`): tự tạo thư mục *"Sao lưu gia phả"*, tải file lên và kiểm mã sha256.
  - **Tải file sao lưu về máy**: luôn có sẵn.
  - Mỗi bản là 1 file `.zip`: toàn bộ dữ liệu (**13 bảng**), ảnh, 1 file CSV dễ mở bằng Excel. **Không chứa mật khẩu**, nhưng chứa thông tin liên hệ cả họ — chỉ lưu nơi riêng tư, không giải nén rồi nén lại.
  - Nên sao lưu **mỗi tuần 1 lần**, trước mỗi lần cập nhật app và sau đợt nhập liệu lớn; giữ ít nhất 4 bản tuần + 3 bản cuối tháng.
- **Khôi phục:** chọn nguyên file `.zip`. App kiểm toàn vẹn trước (sai một chữ là từ chối); nếu đang có người thì phải gõ `GHI DE <số người hiện có>` và app tự tải bản hiện tại về máy trước khi thay. Tài khoản đăng nhập không nằm trong file: khôi phục sang project mới cần tạo lại 2 tài khoản ở bước 4.

### Tạo khóa Google Drive (tùy chọn)

1. Vào <https://console.cloud.google.com> bằng tài khoản Google của Admin → tạo project mới (ví dụ `gia-pha-sao-luu`).
2. **APIs & Services → Library** → bật **Google Drive API**.
3. **OAuth consent screen**: chọn **External**, điền tên app và email hỗ trợ; thêm đúng một quyền `.../auth/drive.file`; **Audience → Publish app** (*In production*) để không phải đăng nhập lại sau 7 ngày.
4. **Credentials → Create credentials → OAuth client ID** → **Web application** → *Authorized JavaScript origins*: thêm đúng địa chỉ app (không có dấu `/` cuối), ví dụ `https://ten-app-cua-ho.vercel.app`.
5. Dán **Client ID** (`...apps.googleusercontent.com`) vào biến `VITE_GOOGLE_CLIENT_ID` trên Vercel/Cloudflare rồi Redeploy. Không dán Client secret vào đâu cả.

## Cấu trúc thư mục chính

| Thư mục / file | Vai trò |
|---|---|
| `src/App.tsx` | Giao diện chính và điều phối các màn |
| `src/components/` | Các thành phần giao diện dùng chung (`admin/`, `common/`, `media/`, `modals/`, `print/`, `tree/`) |
| `src/features/menu-truot/` | Menu trượt gọn và nút đóng tròn `NutDongTron` (v1.6.2) |
| `src/features/tai-du-lieu/` | Màn chờ và xử lý mất mạng / chưa tải được dữ liệu (v1.6.1) |
| `src/features/xem-cay/` | Xem theo nhánh, Tôi là ai, đường nối trên cây (v1.5.0) |
| `src/features/in-moi/` | 6 luồng in độc lập: bản in Vr6 (`ban-in-vr6/`), Bộ tranh theo phái, Phả đồ một tờ (`pha-do-mot-to/`), Xuất cuốn gia phả PDF (mục 5), In sổ Phục lục Phụ ý (mục 6) |
| `src/features/cong-di-san/` | Trang chủ cổng di sản, thống kê mở rộng, tiện ích lịch âm/can chi/văn khấn, thuốc Nam |
| `src/features/quan-tri/` | Trang quản trị thành viên, bài viết, chuyên mục, sự kiện, album, phân quyền |
| `src/features/ho-so/` | Hồ sơ & xác nhận, kho ảnh, ký ức, lịch sử thay đổi, lịch sử ấn bản |
| `src/features/dot-bon/` | Việc họ: xưng hô, mộ phần, quỹ họ/công đức, nhắc giỗ, mừng thọ, thống kê tổng hợp |
| `src/features/dot-nam/` | Quản lý nâng cao: khôi phục lịch sử, bật/tắt tiện ích, chi phái, học vấn |
| `src/features/dong-bo/` | Đồng bộ Supabase cho bài viết/chuyên mục/sự kiện/sổ quỹ họ |
| `api/` | Serverless handlers (`keep-alive.ts`, `remind-gio.ts`, `doi-mat-khau.ts`) |
| `public/` | Tài nguyên tĩnh & PWA (`manifest.json`, `sw.js`, `fonts/`, `images/`, `mau/mau-nhap-gia-pha.xlsx`, `icon-192.png`, `icon-512.png`) |
| `worker/index.ts`, `wrangler.jsonc` | Adapter & cấu hình triển khai Cloudflare Workers |
| `vercel.json` | Cấu hình build, rewrite và cron trên Vercel |
| `supabase/` | **`schema.sql`** (SQL chính thức duy nhất, chạy một lần, gom `0001`–`0014`); `migrations/0001`–`0014` chỉ giữ làm lịch sử |
| `scripts/` | Kiểm tra CSV, sinh file mẫu Excel và bộ test (`run-tests.mjs`) |
| `data/` | Dữ liệu giả họ Mẫu (`gia-pha-mau.csv`) |
| `docs/` | Ảnh minh họa dữ liệu mẫu và mã QR ủng hộ dự án |

### Các API phía server (`api/`)

Cả Vercel và Cloudflare Workers (`worker/index.ts`) đều chạy chung các endpoint sau:

| Endpoint | Chức năng | Bảo mật / ghi chú |
|---|---|---|
| `GET /api/keep-alive` | Đọc nhẹ `app_settings` mỗi ngày (`0 0 * * *` UTC) để giữ Supabase Free không tạm dừng | `CRON_SECRET` tùy chọn; ưu tiên `SUPABASE_SERVICE_ROLE_KEY`, chưa đặt thì dùng anon key |
| `GET /api/remind-gio` | Gửi email tổng hợp ngày giỗ sắp tới qua Resend (`0 1 * * *` UTC) | **Bắt buộc** `CRON_SECRET` + `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; thiếu `RESEND_API_KEY` hoặc email nhận thì tự bỏ qua |
| `POST /api/cloudinary-upload` | Up ảnh đại diện lên Cloudinary, trả link lưu `members.image` | Token đăng nhập Supabase; cần `CLOUDINARY_*`, thiếu thì app lưu Supabase Storage |
| `POST /api/member-image-sync` | Đồng bộ link ảnh với family-app (MongoDB) theo mã người, hai chiều | family-app gọi kèm `x-image-sync-secret`; trình duyệt gọi kèm token đăng nhập để máy chủ chuyển tiếp, secret không lộ ra trình duyệt |
| `POST /api/member-sync` | Đồng bộ **tất cả trường** với family-app theo mã người, hai chiều, bên sửa sau thắng (LWW) + tombstone chống hồi sinh | family-app (Render/Vercel) gọi kèm `x-sync-secret`/`x-image-sync-secret`; trình duyệt gọi kèm token đăng nhập (`action: push/full`, full chỉ Admin) để máy chủ đọc Supabase bằng service role rồi gửi sang đầu mối chính, secret không lộ ra trình duyệt |
| `POST /api/doi-mat-khau` | Admin đổi mật khẩu Admin hoặc Thành viên ngay trong app | Yêu cầu token phiên Admin + mật khẩu Admin hiện tại; giới hạn thử sai **5 lần / 15 phút**; cần `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` |

## Đánh đổi mật khẩu chung

App dùng 1 mật khẩu Admin và 1 mật khẩu Thành viên cho cả họ để người lớn tuổi dễ dùng. Đổi lại, không phân biệt được từng người đăng nhập (người có mật khẩu Thành viên có thể gõ tên người khác khi xác nhận hoặc đề xuất); bù lại mọi thay đổi đều ghi vào nhật ký (tên đã gõ, thời gian, giá trị cũ/mới) và Admin hoàn tác được. Chỉ phát mật khẩu Thành viên trong họ, đổi mật khẩu khi nghi bị lộ, và Admin chỉ giao cho người phụ trách gia phả.

## Giấy phép

PolyForm Noncommercial License 1.0.0 — xem file [LICENSE](LICENSE). Miễn phí cho mục đích phi thương mại (dòng họ, gia đình, cộng đồng); không dùng để kinh doanh, bán lại hay thu phí dịch vụ trên bản này. Đây là bản chia sẻ miễn phí, không phải giấy phép nguồn mở chuẩn OSI.

Bản quyền © 2026 NGUYỄN VĂN HÁN - GIA TỘC HỌ NGUYỄN - Ô CÁCH

## Ủng hộ dự án

App gốc miễn phí và sẽ luôn miễn phí cho mọi dòng họ. Tác giả là một người đi làm bình thường, dành nhiều tối và cuối tuần để làm ra nó, chỉ mong con cháu đời sau giữ được cội nguồn.

Nếu app giúp dòng họ anh chị đỡ được công sức, anh chị có thể mời tác giả một ly cà phê. Khoản nào, dù nhỏ, cũng là động lực để tác giả tiếp tục sửa lỗi, thêm tính năng và hỗ trợ các dòng họ khác.

<img src="docs/qr-ung-ho.jpg" alt="Mã QR ủng hộ dự án" width="240">

Vietcombank – 9973987261 – NGUYEN VAN HAN

Không ủng hộ cũng không sao cả. Anh chị dùng app, giới thiệu cho dòng họ khác và báo lỗi giúp tác giả, như vậy là quý lắm rồi. Tác giả xin cảm ơn anh chị.

## Cần hỗ trợ khi cài đặt

Phần mềm miễn phí, cài trên tài khoản của chính dòng họ bạn. Không rành công nghệ thì làm theo mục "Cài đặt từng bước" ở trên cùng một trợ lý AI dẫn từng bước; không gửi mật khẩu, khóa hay mã cho bất kỳ ai, kể cả tác giả. Báo lỗi hoặc góp ý: mục Issues của repo này.

Nếu thấy hữu ích, hãy bấm Star cho repo.

- Chi tiết người trên điện thoại: ô tìm kiếm chữ 16px tránh iOS tự phóng to làm modal lệch trái/mất ảnh; modal rộng tối đa 100dvw. Danh sách con cái/anh chị em dưới 5 người xếp 1 cột, từ 5 người xếp 2 cột, không hiện chú thích số người/số cột. Con gái không sắp riêng: con trai con gái gộp chung trong con cái/anh chị em, xếp theo order chung từ Cha, không có mục Con gái riêng.
