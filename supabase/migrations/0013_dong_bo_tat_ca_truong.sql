-- 0013: Đồng bộ TẤT CẢ trường dùng chung giaphatree (Supabase) ↔
-- family-app (MongoDB) qua POST /api/member-sync.
-- Bối cảnh: family-app Render + Vercel CÙNG code, CÙNG một MongoDB nên
-- chỉ có 2 database thật; giaphatree chỉ gửi tới một đầu mối family-app
-- chính (mặc định Render) để tránh ghi trùng.
-- - members.sync_updated_at: mốc last-writer-wins của bản ghi.
-- - members.sync_source: 'giaphatree' | 'family-app' (nơi sửa lần cuối).
-- - members.sync_event_id: eventId của lần đồng bộ gần nhất (idempotent).
-- - member_sync_tombstones: bia mộ người đã xóa, chặn upsert cũ hồi sinh.
-- - sync_outbox: hàng đợi thử lại bền vững khi Render (family-app) ngủ.
-- Chỉ service role (máy chủ giaphatree) đọc/ghi hai bảng này: bật RLS,
-- không tạo policy nào cho anon/authenticated.
-- Đã gộp vào supabase/schema.sql (Phần 8); cài mới chỉ chạy file đó.
begin;

alter table public.members add column if not exists sync_updated_at timestamptz;
alter table public.members add column if not exists sync_source text not null default '';
alter table public.members add column if not exists sync_event_id text not null default '';

create table if not exists public.member_sync_tombstones (
  member_id text primary key,
  deleted_at timestamptz not null,
  source text not null default '',
  event_id text not null default '',
  created_at timestamptz not null default now()
);

alter table public.member_sync_tombstones enable row level security;
-- Không policy cho anon/authenticated: chỉ service role bỏ qua RLS mới
-- đọc/ghi được (endpoint /api/member-sync phía server).

-- Hàng đợi thử lại bền vững: family-app Render miễn phí ngủ khi lâu
-- không mở, lần gửi đầu có thể chậm/hụt. Sự kiện push/full ghi vào đây
-- trước khi gửi, hụt thì thử lại với backoff (cron Worker mỗi 5 phút,
-- lần push sau, hoặc khi family-app gọi về). Gửi xong mới xóa hàng.
-- Gộp sự kiện cùng người, luôn đọc bản mới nhất từ DB lúc gửi.
create table if not exists public.sync_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  kind text not null default 'push' check (kind in ('push', 'full')),
  payload jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sync_outbox_due_idx
  on public.sync_outbox (next_attempt_at, created_at);

alter table public.sync_outbox enable row level security;
-- Không policy cho anon/authenticated: chỉ service role đọc/ghi.

commit;
