-- Đồng bộ cả họ (31/12/2026): policy RLS cho bài viết/chuyên mục/sự kiện
-- (bảng đã tạo ở 0006) + bảng sổ quỹ họ. Admin chạy file này MỘT LẦN trên
-- Supabase (SQL Editor) sau 0006; chạy lại vẫn an toàn (idempotent).
-- Vai trò lấy từ app_metadata.role ('admin' | 'member') như schema chính.
-- Chưa đăng nhập (anon): không đọc, không ghi các bảng này.

create or replace function public.current_role_name() returns text
language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')
$$;
revoke execute on function public.current_role_name() from anon, public;
grant execute on function public.current_role_name() to authenticated;

-- Bảng sổ quỹ họ & công đức (đợt 4 mới có, 0006 chưa gồm).
create table if not exists public.fund_entries (
  id text primary key,
  entry_date date,
  kind text not null default 'thu' check (kind in ('thu', 'chi')),
  category text not null default 'Khác',
  person text not null default '',
  amount numeric not null default 0 check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists fund_entries_date_idx
  on public.fund_entries (entry_date desc, created_at desc);

-- Chuyên mục mặc định (phòng khi 0006 chưa gieo).
insert into public.article_categories (id, name, description) values
  ('tin-tuc', 'Tin tức dòng họ', 'Tin mới của họ, của các phái/chi'),
  ('su-kien', 'Sự kiện & giỗ chạp', 'Giỗ tổ, họp họ, khánh thành, mừng thọ'),
  ('tu-lieu', 'Tư liệu & ký ức', 'Ảnh cũ, lời kể, văn bia, sắc phong'),
  ('khuyen-hoc', 'Khuyến học', 'Học bổng, đỗ đạt, gương học tập'),
  ('thong-bao', 'Thông báo ban quản trị', 'Thông báo chính thức của ban quản trị họ')
on conflict (id) do nothing;

revoke all on public.article_categories, public.articles,
  public.events, public.fund_entries from anon;
grant select, insert, update, delete on public.article_categories,
  public.articles, public.events, public.fund_entries to authenticated;

-- Chuyên mục: Admin/Thành viên đọc, chỉ Admin sửa.
alter table public.article_categories enable row level security;
drop policy if exists ac_read on public.article_categories;
create policy ac_read on public.article_categories for select to authenticated
  using (public.current_role_name() in ('admin','member'));
drop policy if exists ac_admin on public.article_categories;
create policy ac_admin on public.article_categories for all to authenticated
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- Bài viết: Admin/Thành viên đọc; Thành viên chỉ gửi bài chờ duyệt,
-- Admin đăng/duyệt/từ chối/xóa.
alter table public.articles enable row level security;
drop policy if exists art_read on public.articles;
create policy art_read on public.articles for select to authenticated
  using (public.current_role_name() in ('admin','member'));
drop policy if exists art_insert on public.articles;
create policy art_insert on public.articles for insert to authenticated
  with check (
    public.current_role_name() = 'admin'
    or (public.current_role_name() = 'member' and status = 'cho_duyet')
  );
drop policy if exists art_admin on public.articles;
create policy art_admin on public.articles for all to authenticated
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- Sự kiện tin nóng: Admin/Thành viên đọc, chỉ Admin đăng/xóa.
alter table public.events enable row level security;
drop policy if exists ev_read on public.events;
create policy ev_read on public.events for select to authenticated
  using (public.current_role_name() in ('admin','member'));
drop policy if exists ev_admin on public.events;
create policy ev_admin on public.events for all to authenticated
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- Sổ quỹ họ: Admin/Thành viên đọc và ghi khoản mới, chỉ Admin sửa/xóa
-- (giữ sổ minh bạch, tránh xóa khoản đã ghi).
alter table public.fund_entries enable row level security;
drop policy if exists fund_read on public.fund_entries;
create policy fund_read on public.fund_entries for select to authenticated
  using (public.current_role_name() in ('admin','member'));
drop policy if exists fund_insert on public.fund_entries;
create policy fund_insert on public.fund_entries for insert to authenticated
  with check (public.current_role_name() in ('admin','member'));
drop policy if exists fund_admin on public.fund_entries;
create policy fund_admin on public.fund_entries for all to authenticated
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');
