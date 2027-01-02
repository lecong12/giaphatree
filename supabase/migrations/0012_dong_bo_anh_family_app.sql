-- 0012: Thành viên tải ảnh lên Cloudinary được lưu link vào members.image
-- để đồng bộ sang family-app (MongoDB) theo mã người.
-- Trước đây set_member_avatar chỉ nhận đường dẫn avatars/<mã>/ trong
-- Supabase Storage nên link Cloudinary của Thành viên bị RPC từ chối.
-- Bản này nhận thêm link https://res.cloudinary.com/<cloud>/image/upload/
-- .../family-app/members/<file>, đồng thời ghi members.image.
-- Đã gộp vào supabase/schema-chinh-thuc.sql; cài mới chỉ chạy file chính thức.
begin;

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
    update public.members set image = p_avatar_url where id = p_member_id;
  end if;
  insert into public.member_changes(member_id, field, old_value, new_value, changed_by, source)
  values (p_member_id, 'avatar_url', v_old, p_avatar_url,
          p_ten_nguoi_tai, 'avatar-' || public.current_role_name());
end $$;

revoke execute on function public.set_member_avatar(text,text,text) from anon, public;
grant execute on function public.set_member_avatar(text,text,text) to authenticated;

commit;
