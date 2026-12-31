-- Migration 0008: Mở rộng Sao lưu & Khôi phục cho 4 bảng quản trị / quỹ họ
-- (article_categories, articles, events, fund_entries — từ 0006 & 0007).
-- Chạy sau 0004 (và nên chạy sau 0006, 0007). Chạy lại nhiều lần an toàn,
-- không xóa hay sửa dữ liệu nào.
--
-- Tương thích ngược:
-- - File sao lưu mới (phien_ban = 3) chứa 9 bảng gốc + 4 bảng mở rộng nào
--   đang có trên Supabase (tổng 13 bảng).
-- - File sao lưu cũ (phien_ban 1/2, chỉ có 9 bảng gốc) vẫn khôi phục bình
--   thường và giữ nguyên dữ liệu 4 bảng mở rộng hiện có.

begin;

do $$
begin
  if to_regprocedure('public.sao_luu_du_lieu()') is null
     or to_regprocedure('public.khoi_phuc_du_lieu(jsonb,text)') is null
     or to_regprocedure('public._sl_quyen_ok()') is null then
    raise exception 'DUNG: chua co ham sao luu 0004. Chay schema.sql hoac 0004_sao_luu_khoi_phuc.sql truoc.';
  end if;
end $$;

create or replace function public.sao_luu_du_lieu() returns jsonb
language plpgsql stable security definer
set search_path = public set timezone = 'UTC' as $$
declare
  bang_goc text[] := array['members','pending_requests','app_settings','print_editions','member_media',
                           'member_stories','member_changes','member_confirmations','exports'];
  bang_mo_rong text[] := array['article_categories','articles','events','fund_entries'];
  bang text[];
  t text;
  du_lieu jsonb := '{}'::jsonb;
  kiem_bang jsonb := '{}'::jsonb;
  rows jsonb;
  n bigint;
  h text;
  co_mo_rong boolean := false;
begin
  if not public._sl_quyen_ok() then raise exception 'Chi Admin duoc sao luu'; end if;
  bang := bang_goc;
  foreach t in array bang_mo_rong loop
    if to_regclass(format('public.%I', t)) is not null then
      bang := array_append(bang, t);
      co_mo_rong := true;
    end if;
  end loop;
  foreach t in array bang loop
    execute format(
      'select coalesce(jsonb_agg(public._sl_bo_khoa(%L, to_jsonb(x))), ''[]''::jsonb), count(*),
              md5(coalesce(string_agg(public._sl_md5_khoa(%L, to_jsonb(x))::text, ''|''
                  order by public._sl_md5_khoa(%L, to_jsonb(x))::text), ''''))
         from public.%I x', t, t, t, t)
      into rows, n, h;
    du_lieu := du_lieu || jsonb_build_object(t, rows);
    kiem_bang := kiem_bang || jsonb_build_object(t, jsonb_build_object('so_dong', n, 'md5', h));
  end loop;
  return jsonb_build_object(
    'loai', 'sao-luu-gia-pha',
    'phien_ban', case when co_mo_rong then 3 else 2 end,
    'luc', now(),
    'kiem', jsonb_build_object(
      'bang', kiem_bang,
      'anh', (select coalesce(jsonb_agg(jsonb_build_object('ten', name, 'byte', (metadata->>'size')::bigint) order by name), '[]'::jsonb)
                from storage.objects where bucket_id = 'gia-pha-media'),
      'tai_khoan', (select coalesce(jsonb_object_agg(vt, c), '{}'::jsonb)
                      from (select coalesce(raw_app_meta_data->>'role', '(trong)') vt, count(*) c from auth.users group by 1) a)),
    'tai_khoan', (select coalesce(jsonb_agg(jsonb_build_object('email', email, 'vai_tro', raw_app_meta_data->>'role') order by email), '[]'::jsonb)
                    from auth.users),
    'du_lieu', du_lieu);
end $$;

create or replace function public.khoi_phuc_du_lieu(p jsonb, p_xac_nhan text) returns jsonb
language plpgsql volatile security definer
set search_path = public set timezone = 'UTC' as $$
declare
  bang_goc text[] := array['members','pending_requests','app_settings','print_editions','member_media',
                           'member_stories','member_changes','member_confirmations','exports'];
  bang_mo_rong text[] := array['article_categories','articles','events','fund_entries'];
  bang_nap text[];
  t text;
  cols text[];
  mang jsonb;
  dich jsonb;
  n_hien_co bigint;
  n bigint;
  ket_qua jsonb := '{}'::jsonb;
begin
  if not public._sl_quyen_ok() then raise exception 'Chi Admin duoc khoi phuc'; end if;
  if p is null or p->>'loai' is distinct from 'sao-luu-gia-pha' then
    raise exception 'File khong phai ban sao luu gia pha';
  end if;

  bang_nap := bang_goc;
  foreach t in array bang_mo_rong loop
    if to_regclass(format('public.%I', t)) is not null and (p->'du_lieu') ? t then
      bang_nap := array_append(bang_nap, t);
    end if;
  end loop;

  -- Kiểm file TRƯỚC khi đụng vào dữ liệu: đủ dòng, đúng md5 lúc sao lưu.
  foreach t in array bang_nap loop
    mang := p->'du_lieu'->t;
    if jsonb_typeof(mang) is distinct from 'array'
       or jsonb_array_length(mang) <> (p->'kiem'->'bang'->t->>'so_dong')::bigint then
      raise exception 'File hong: bang % khong du dong', t;
    end if;
    if not (t = 'app_settings' and coalesce((p->>'phien_ban')::int, 1) < 2)
       and public._sl_md5_mang(t, mang, null) is distinct from p->'kiem'->'bang'->t->>'md5' then
      raise exception 'File hong hoac da bi sua: bang % sai so kiem md5', t;
    end if;
  end loop;

  select count(*) into n_hien_co from public.members;
  if n_hien_co > 0 and coalesce(trim(p_xac_nhan), '') <> 'GHI DE ' || n_hien_co then
    raise exception 'Chua go dung xac nhan: phai go GHI DE %', n_hien_co;
  end if;

  create temp table _sl_giu on commit drop as
    select id, reminder_email, reminder_days_before from public.app_settings
     where coalesce(reminder_email, '') <> '';

  alter table public.members disable trigger members_log_change;
  truncate public.members, public.pending_requests, public.app_settings, public.print_editions,
           public.member_media, public.member_stories, public.member_changes,
           public.member_confirmations, public.exports;
  foreach t in array bang_mo_rong loop
    if t = any(bang_nap) then
      execute format('truncate public.%I', t);
    end if;
  end loop;

  foreach t in array bang_nap loop
    mang := public._sl_bo_khoa_mang(t, p->'du_lieu'->t);
    select array_agg(c.column_name::text order by c.ordinal_position) into cols
      from information_schema.columns c
     where c.table_schema = 'public' and c.table_name = t
       and exists (select 1 from jsonb_array_elements(mang) e where e ? c.column_name);
    if cols is not null then
      execute format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I, $1)',
                     t, (select string_agg(format('%I', x), ',') from unnest(cols) x))
        using mang;
    end if;
    execute format('select count(*), coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t)
      into n, dich;
    if n <> jsonb_array_length(mang) then
      raise exception 'Bang % nap % dong, file co %', t, n, jsonb_array_length(mang);
    end if;
    if n > 0 and public._sl_md5_mang(t, dich, cols) is distinct from public._sl_md5_mang(t, mang, cols) then
      raise exception 'Bang % nap xong nhung noi dung khac file', t;
    end if;
    ket_qua := ket_qua || jsonb_build_object(t, n);
  end loop;

  update public.app_settings a set reminder_email = g.reminder_email, reminder_days_before = g.reminder_days_before
    from _sl_giu g where g.id = a.id;
  alter table public.members enable trigger members_log_change;
  return jsonb_build_object('so_dong', ket_qua, 'ghi_de', n_hien_co);
end $$;

revoke execute on function public.sao_luu_du_lieu() from anon, public;
grant execute on function public.sao_luu_du_lieu() to authenticated;
revoke execute on function public.khoi_phuc_du_lieu(jsonb, text) from anon, public;
grant execute on function public.khoi_phuc_du_lieu(jsonb, text) to authenticated;

commit;
