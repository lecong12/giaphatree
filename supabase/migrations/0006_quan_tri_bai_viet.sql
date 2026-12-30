-- Đợt 2 (31/12/2026): bảng cho Quản trị — bài viết & duyệt, chuyên mục,
-- sự kiện tin nóng. CHƯA chạy tự động: Admin tự chạy file này trên Supabase
-- (SQL Editor) khi sẵn sàng đồng bộ bài viết/sự kiện cho cả họ.
-- Trước khi chạy, app lưu các mục này trên máy của người dùng.

create table if not exists public.article_categories (
  id text primary key,
  name text not null default '',
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.articles (
  id text primary key,
  title text not null default '',
  category_id text not null default 'tin-tuc',
  content text not null default '',
  author text not null default '',
  status text not null default 'cho_duyet'
    check (status in ('cho_duyet', 'da_dang', 'tu_choi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists articles_status_idx on public.articles (status, created_at desc);

create table if not exists public.events (
  id text primary key,
  title text not null default '',
  event_date date,
  place text not null default '',
  content text not null default '',
  is_hot boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists events_date_idx on public.events (event_date);

insert into public.article_categories (id, name, description) values
  ('tin-tuc', 'Tin tức dòng họ', 'Tin mới của họ, của các phái/chi'),
  ('su-kien', 'Sự kiện & giỗ chạp', 'Giỗ tổ, họp họ, khánh thành, mừng thọ'),
  ('tu-lieu', 'Tư liệu & ký ức', 'Ảnh cũ, lời kể, văn bia, sắc phong'),
  ('khuyen-hoc', 'Khuyến học', 'Học bổng, đỗ đạt, gương học tập'),
  ('thong-bao', 'Thông báo ban quản trị', 'Thông báo chính thức của ban quản trị họ')
on conflict (id) do nothing;
