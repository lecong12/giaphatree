-- 0014: Mốc riêng của trường ảnh (members.image_updated_at) cho đồng bộ
-- giaphatree (Supabase) ↔ family-app (MongoDB) qua /api/member-sync.
-- Bối cảnh 02/01/2027: up ảnh mới ở giaphatree, bấm Đồng bộ toàn bộ
-- (992 khớp) mà family-app vẫn ảnh cũ, vì image bị last-writer-wins
-- theo TOÀN bản ghi (sync_updated_at): bản ghi family-app mới hơn về
-- thời gian (sửa trường khác/import) thắng cả image cũ, kéo về còn đè
-- mất ảnh mới. Nay entry đồng bộ mang imageUpdatedAt riêng, so với
-- cột này để quyết định chỉ riêng ảnh.
-- - members.image_updated_at: mốc lần cuối image đổi (up/gỡ/nhận đồng
--   bộ); null = chưa rõ mốc (ảnh có từ trước migration này, khi gửi đi
--   app lấy created_at của avatar member_media làm mốc cứu).
-- - set_member_avatar (bản cuối, kế thừa 0012): ghi Cloudinary vào
--   members.image thì đóng dấu image_updated_at = now() cùng lúc.
-- Đã gộp vào supabase/schema.sql (gom 0001–0014); cài mới/nâng cấp chỉ
-- chạy file chính thức một lần, không chạy lẻ file này.
begin;

alter table public.members add column if not exists image_updated_at timestamptz;

create or replace function public.set_member_avatar(p_member_id text, p_avatar_url text, p_ten_nguoi_tai text)
returns void language plpgsql security definer set search_path = public as $$
declare v_old text;
begin
  if public.current_role_name() not in ('admin','member') then
    raise exception 'Chua dang nhap';
  end if;
  if coalesce(trim(p_ten_nguoi_tai),'') = '' then
    raise exception 'Phai dien ten nguoi tai anh';
  end if;
  if coalesce(trim(p_avatar_url),'') = '' then
    raise exception 'Anh dai dien khong duoc de trong';
  end if;
  if coalesce(p_member_id,'') = ''
     or position('..' in p_avatar_url) > 0
     or not (
       (left(p_avatar_url, length('avatars/' || p_member_id || '/')) = 'avatars/' || p_member_id || '/'
        and length(p_avatar_url) > length('avatars/' || p_member_id || '/'))
       or p_avatar_url ~ '^https://res\.cloudinary\.com/[^/]+/image/upload/([^/]+/)*family-app/members/[^/]+$'
     ) then
    raise exception 'Duong dan anh dai dien khong hop le';
  end if;
  if not exists (select 1 from public.members where id = p_member_id) then
    raise exception 'Khong co nguoi nay';
  end if;
  if exists (select 1 from public.member_media
              where member_media.member_id = p_member_id and kind = 'avatar'
                and coalesce(xoa_de_xuat_boi,'') <> '') then
    raise exception 'Anh dang cho duyet xoa';
  end if;
  select url into v_old from public.member_media
   where member_media.member_id = p_member_id and kind = 'avatar'
   order by created_at desc limit 1;
  delete from public.member_media
   where member_media.member_id = p_member_id and kind = 'avatar';
  insert into public.member_media(member_id, kind, url, caption)
  values (p_member_id, 'avatar', p_avatar_url, '');
  if p_avatar_url like 'https://res.cloudinary.com/%' then
    update public.members
       set image = p_avatar_url, image_updated_at = now()
     where id = p_member_id;
  end if;
  insert into public.member_changes(member_id, field, old_value, new_value, changed_by, source)
  values (p_member_id, 'avatar_url', v_old, p_avatar_url,
          p_ten_nguoi_tai, 'avatar-' || public.current_role_name());
end $$;

revoke execute on function public.set_member_avatar(text,text,text) from anon, public;
grant execute on function public.set_member_avatar(text,text,text) to authenticated;

commit;
