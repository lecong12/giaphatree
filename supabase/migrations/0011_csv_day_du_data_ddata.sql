-- 0011: cột Data/dData đầy đủ cho xuất/nhập CSV (41 cột). Idempotent.
alter table public.members add column if not exists branch text not null default '';
alter table public.members add column if not exists image text not null default '';
alter table public.members add column if not exists biography text not null default '';
alter table public.members add column if not exists "user" text not null default '';
alter table public.members add column if not exists timestamp text not null default '';
alter table public.members add column if not exists check_pid text not null default '';
alter table public.members add column if not exists birth_calendar text not null default '';
alter table public.members add column if not exists birth_lunar_year text not null default '';
alter table public.members add column if not exists birth_lunar_month text not null default '';
alter table public.members add column if not exists birth_lunar_day text not null default '';
alter table public.members add column if not exists birth_lunar_is_leap text not null default '';
alter table public.members add column if not exists death_calendar text not null default '';
alter table public.members add column if not exists death_lunar_year text not null default '';
alter table public.members add column if not exists death_lunar_month text not null default '';
alter table public.members add column if not exists death_lunar_day text not null default '';
alter table public.members add column if not exists death_lunar_is_leap text not null default '';
alter table public.members add column if not exists death_anniv_lunar_month text not null default '';
alter table public.members add column if not exists death_anniv_lunar_day text not null default '';
alter table public.members add column if not exists death_anniv_lunar_is_leap text not null default '';
alter table public.members add column if not exists latitude text not null default '';
alter table public.members add column if not exists longitude text not null default '';
alter table public.members add column if not exists gps_province text not null default '';
alter table public.members add column if not exists gps_province_code text not null default '';
alter table public.members add column if not exists gps_ward text not null default '';
alter table public.members add column if not exists gps_ward_code text not null default '';
alter table public.members add column if not exists gps_hamlet text not null default '';
alter table public.members add column if not exists gps_precision text not null default '';

-- 0011 (bổ sung 01/01/2027): save_members ghi đủ cột mở rộng Data/dData
-- gồm link ảnh image. Trước đây 0011 chỉ thêm cột mà không tạo lại RPC,
-- nên client gửi image lên vẫn bị RPC cũ nuốt mất (Supabase giữ image='').
-- App cũ không gửi cột nào thì giữ nguyên giá trị đang có (UPDATE);
-- người mới không gửi thì để trống. Idempotent, không xóa dữ liệu.
create or replace function public.save_members(rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r jsonb;
  r_id text;
  r_expected_version integer;
  v_new_version integer;
  v_current_version integer;
  v_ord bigint;
  v_doi integer;
  v_vai_tro text;
  v_id_bo text;
  v_id_chong text;
  v_id_me text;
  v_note text;
  v_rule text;
  v_msg text;
  ref_vai_tro text;
  ref_doi integer;
  v_seen text[];
  v_cur text;
  v_next text;
  v_guard integer;
  results jsonb := '[]'::jsonb;
begin
  if public.current_role_name() <> 'admin' then
    raise exception 'Chi Admin duoc luu';
  end if;
  -- rows null / không phải mảng -> không có gì để lưu.
  if rows is null or jsonb_typeof(rows) <> 'array' then
    return results;
  end if;

  for r, v_ord in
    select elem.value, elem.ord
    from jsonb_array_elements(rows) with ordinality as elem(value, ord)
    order by elem.ord
  loop
    r_id := coalesce(r ->> 'id', '');
    r_expected_version := nullif(r ->> 'expected_version', '')::integer;
    v_new_version := null;
    v_current_version := null;

    -- Mục 3: kiểm tra R1/R2/R3/R7 phía máy chủ. Vi phạm -> không ghi
    -- dòng này, trả reason='data_rule' kèm rule + message. Admin bỏ qua
    -- có lý do: last_change_note chứa tiền tố "[Bỏ qua R3 <id>: ...]"
    -- (app ghi) thì cho qua đúng quy tắc đó, lý do nằm trong nhật ký.
    v_doi := coalesce(nullif(r ->> 'doi', '')::integer, 1);
    v_vai_tro := coalesce(r ->> 'vai_tro', 'xuat_dinh');
    v_id_bo := coalesce(r ->> 'id_bo', '');
    v_id_chong := coalesce(r ->> 'id_chong', '');
    v_id_me := coalesce(r ->> 'id_me', '');
    v_note := coalesce(r ->> 'last_change_note', '');
    v_rule := null;
    v_msg := null;

    -- R1: thiếu id / trùng id trong cùng đợt ghi.
    if r_id = '' then
      v_rule := 'R1'; v_msg := 'Thiếu id.';
    elsif v_id_bo = r_id and r_id <> '' then
      v_rule := 'R7'; v_msg := 'Tự làm bố/mẹ của chính mình (vòng lặp bố-con).';
    end if;

    -- R2/R3: chồng (vợ) hoặc bố (con). Tra người tham chiếu trong đợt
    -- ghi trước (nhập CSV thêm cả bố lẫn con), không có mới tra bảng.
    -- R5a: đời 1-3 không được ghi còn sống (khôi phục 31/12/2026).
    if v_rule is null and v_doi between 1 and 3
       and coalesce(r ->> 'trang_thai', '') = 'con_song' then
      v_rule := 'R5a'; v_msg := 'Đời ' || v_doi || ' không được ghi còn sống.';
    end if;

    if v_rule is null and v_vai_tro = 'vo_dau' then
      -- Vợ họ khác: không cần nối bố mẹ; chưa rõ chồng không chặn lưu.
      if v_id_chong = '' then
        null;
      else
        select e.value ->> 'vai_tro', nullif(e.value ->> 'doi', '')::integer
          into ref_vai_tro, ref_doi
          from jsonb_array_elements(rows) as e(value)
          where e.value ->> 'id' = v_id_chong limit 1;
        if not found then
          select vai_tro, doi into ref_vai_tro, ref_doi
            from public.members where id = v_id_chong;
        end if;
        if ref_vai_tro is null then
          v_rule := 'R2'; v_msg := 'id_chong "' || v_id_chong || '" không tồn tại.';
        elsif ref_vai_tro <> 'xuat_dinh' then
          v_rule := 'R2'; v_msg := 'Chồng "' || v_id_chong || '" không phải xuat_dinh.';
        elsif ref_doi <> v_doi then
          v_rule := 'R3'; v_msg := 'Đời vợ (' || v_doi || ') lệch đời chồng (' || ref_doi || ').';
        end if;
      end if;
    elsif v_rule is null and v_vai_tro = 'con_re' then
      -- Con rể: id_chong = mã vợ (con_gai cùng đời), không cần bố mẹ.
      if v_id_chong = '' then
        v_rule := 'R2'; v_msg := 'Con rể chưa gắn mã vợ (id_chong).';
      else
        select e.value ->> 'vai_tro', nullif(e.value ->> 'doi', '')::integer
          into ref_vai_tro, ref_doi
          from jsonb_array_elements(rows) as e(value)
          where e.value ->> 'id' = v_id_chong limit 1;
        if not found then
          select vai_tro, doi into ref_vai_tro, ref_doi
            from public.members where id = v_id_chong;
        end if;
        if ref_vai_tro is null then
          v_rule := 'R2'; v_msg := 'Mã vợ "' || v_id_chong || '" không tồn tại.';
        elsif ref_vai_tro <> 'con_gai' then
          v_rule := 'R2'; v_msg := 'Vợ "' || v_id_chong || '" không phải con_gai.';
        elsif ref_doi <> v_doi then
          v_rule := 'R3'; v_msg := 'Đời con rể (' || v_doi || ') lệch đời vợ (' || ref_doi || ').';
        end if;
      end if;
    elsif v_rule is null and v_doi > 1 then
      if v_id_bo = '' then
        v_rule := 'R2'; v_msg := 'Đời ' || v_doi || ' chưa gắn id_bo.';
      else
        select e.value ->> 'vai_tro', nullif(e.value ->> 'doi', '')::integer
          into ref_vai_tro, ref_doi
          from jsonb_array_elements(rows) as e(value)
          where e.value ->> 'id' = v_id_bo limit 1;
        if not found then
          select vai_tro, doi into ref_vai_tro, ref_doi
            from public.members where id = v_id_bo;
        end if;
        if ref_vai_tro is null then
          v_rule := 'R2'; v_msg := 'id_bo "' || v_id_bo || '" không tồn tại.';
        elsif ref_vai_tro = 'vo_dau' or ref_vai_tro = 'con_re' then
          v_rule := 'R2'; v_msg := 'Bố "' || v_id_bo || '" là ' || ref_vai_tro || ', sai vai trò.';
        elsif ref_doi <> v_doi - 1 then
          -- bố con_gai = nối theo mẹ (HỢI-HOA): hợp lệ, vẫn kiểm đời.
          v_rule := 'R3';
          v_msg := 'Đời con (' || v_doi || ') khác đời bố/mẹ + 1 (' || (ref_doi + 1) || ').';
        end if;
      end if;
    end if;

    -- R2/R3: mẹ (id_me). Mẹ không phải vợ của bố chỉ cảnh báo phía app,
    -- máy chủ không chặn.
    if v_rule is null and v_id_me <> '' and v_vai_tro <> 'vo_dau' and v_vai_tro <> 'con_re' then
      if v_id_me = r_id then
        v_rule := 'R2'; v_msg := 'id_me trỏ về chính mình.';
      else
        select e.value ->> 'vai_tro', nullif(e.value ->> 'doi', '')::integer
          into ref_vai_tro, ref_doi
          from jsonb_array_elements(rows) as e(value)
          where e.value ->> 'id' = v_id_me limit 1;
        if not found then
          select vai_tro, doi into ref_vai_tro, ref_doi
            from public.members where id = v_id_me;
        end if;
        if ref_vai_tro is null then
          v_rule := 'R2'; v_msg := 'id_me "' || v_id_me || '" không tồn tại.';
        elsif ref_vai_tro = 'vo_dau' or (ref_vai_tro = 'con_gai' and v_id_bo = v_id_me) then
          if ref_doi <> v_doi - 1 then
            v_rule := 'R3';
            v_msg := 'Đời con (' || v_doi || ') khác đời mẹ + 1 (' || (ref_doi + 1) || ').';
          end if;
        else
          v_rule := 'R2';
          v_msg := 'Mẹ "' || v_id_me || '" phải là vo_dau hoặc mẹ con_gai nối theo mẹ.';
        end if;
      end if;
    end if;

    -- R7: vòng lặp bố-con (đi theo id_bo trong đợt ghi + bảng).
    if v_rule is null and v_id_bo <> '' and v_vai_tro <> 'vo_dau' and v_vai_tro <> 'con_re' then
      v_seen := array[r_id];
      v_cur := v_id_bo;
      v_guard := 0;
      while v_cur <> '' and v_guard < 200 loop
        v_guard := v_guard + 1;
        if v_cur = any(v_seen) then
          v_rule := 'R7';
          v_msg := 'Vòng lặp bố-con qua "' || v_cur || '".';
          exit;
        end if;
        v_seen := v_seen || v_cur;
        select coalesce(e.value ->> 'id_bo', '') into v_next
          from jsonb_array_elements(rows) as e(value)
          where e.value ->> 'id' = v_cur limit 1;
        if not found then
          select coalesce(id_bo, '') into v_next
            from public.members where id = v_cur;
        end if;
        v_cur := coalesce(v_next, '');
        v_next := null;
      end loop;
    end if;

    if v_rule is not null
       and v_note not like '%[Bỏ qua ' || v_rule || ' %' then
      results := results || jsonb_build_object(
        'id', r_id, 'ok', false, 'reason', 'data_rule',
        'rule', v_rule, 'message', v_msg);
      continue;
    end if;

    if r_expected_version is null then
      -- Người mới: trùng id thì ON CONFLICT bỏ qua, không ghi đè.
      insert into public.members (
        id, ho_ten, vai_tro, gioi_tinh, doi, id_bo, id_chong, thu_tu,
        trang_thai, nam_sinh, ngay_mat, ngay_gio_am, thong_tin_chong,
        nghe_nghiep, noi_cong_tac, hoc_vi, hoc_ham, giai_thuong,
        so_dien_thoai, dia_chi, ghi_chu, chua_xac_minh, id_me, hien_thi_in,
        biet_danh, noi_an_tang, link_ban_do,
        branch, image, biography, "user", "timestamp", check_pid, birth_calendar, birth_lunar_year, birth_lunar_month, birth_lunar_day, birth_lunar_is_leap, death_calendar, death_lunar_year, death_lunar_month, death_lunar_day, death_lunar_is_leap, death_anniv_lunar_month, death_anniv_lunar_day, death_anniv_lunar_is_leap, latitude, longitude, gps_province, gps_province_code, gps_ward, gps_ward_code, gps_hamlet, gps_precision,
        xac_nhan, xac_nhan_boi, xac_nhan_luc,
        last_changed_by, last_change_source, last_change_note,
        last_batch_id, last_request_id,
        version, updated_at
      ) values (
        r_id,
        coalesce(r ->> 'ho_ten', ''),
        coalesce(r ->> 'vai_tro', 'xuat_dinh'),
        coalesce(r ->> 'gioi_tinh', 'Nam'),
        coalesce(nullif(r ->> 'doi', '')::integer, 1),
        coalesce(r ->> 'id_bo', ''),
        coalesce(r ->> 'id_chong', ''),
        coalesce(nullif(r ->> 'thu_tu', '')::integer, 1),
        coalesce(r ->> 'trang_thai', 'con_song'),
        coalesce(r ->> 'nam_sinh', ''),
        coalesce(r ->> 'ngay_mat', ''),
        coalesce(r ->> 'ngay_gio_am', ''),
        coalesce(r ->> 'thong_tin_chong', ''),
        coalesce(r ->> 'nghe_nghiep', ''),
        coalesce(r ->> 'noi_cong_tac', ''),
        coalesce(r ->> 'hoc_vi', ''),
        coalesce(r ->> 'hoc_ham', ''),
        coalesce(r ->> 'giai_thuong', ''),
        coalesce(r ->> 'so_dien_thoai', ''),
        coalesce(r ->> 'dia_chi', ''),
        coalesce(r ->> 'ghi_chu', ''),
        coalesce(lower(r ->> 'chua_xac_minh') in ('true', 't', '1', 'yes'), false),
        coalesce(r ->> 'id_me', ''),
        case when r ? 'hien_thi_in' then coalesce(lower(r ->> 'hien_thi_in') not in ('false', 'f', '0', 'no'), true) else true end,
        left(coalesce(r ->> 'biet_danh', ''), 200),
        left(coalesce(r ->> 'noi_an_tang', ''), 500),
        case when coalesce(r ->> 'link_ban_do', '') ~* '^https://[^[:space:]]+$'
             then left(r ->> 'link_ban_do', 1000) else '' end,
        coalesce(r ->> 'branch', ''),
        coalesce(r ->> 'image', ''),
        coalesce(r ->> 'biography', ''),
        coalesce(r ->> 'user', ''),
        coalesce(r ->> 'timestamp', ''),
        coalesce(r ->> 'check_pid', ''),
        coalesce(r ->> 'birth_calendar', ''),
        coalesce(r ->> 'birth_lunar_year', ''),
        coalesce(r ->> 'birth_lunar_month', ''),
        coalesce(r ->> 'birth_lunar_day', ''),
        coalesce(r ->> 'birth_lunar_is_leap', ''),
        coalesce(r ->> 'death_calendar', ''),
        coalesce(r ->> 'death_lunar_year', ''),
        coalesce(r ->> 'death_lunar_month', ''),
        coalesce(r ->> 'death_lunar_day', ''),
        coalesce(r ->> 'death_lunar_is_leap', ''),
        coalesce(r ->> 'death_anniv_lunar_month', ''),
        coalesce(r ->> 'death_anniv_lunar_day', ''),
        coalesce(r ->> 'death_anniv_lunar_is_leap', ''),
        coalesce(r ->> 'latitude', ''),
        coalesce(r ->> 'longitude', ''),
        coalesce(r ->> 'gps_province', ''),
        coalesce(r ->> 'gps_province_code', ''),
        coalesce(r ->> 'gps_ward', ''),
        coalesce(r ->> 'gps_ward_code', ''),
        coalesce(r ->> 'gps_hamlet', ''),
        coalesce(r ->> 'gps_precision', ''),
        case when coalesce(r ->> 'xac_nhan', 'chua') in ('chua', 'cho_duyet', 'da_xac_nhan', 'tranh_chap')
             then r ->> 'xac_nhan' else 'chua' end,
        coalesce(r ->> 'xac_nhan_boi', ''),
        nullif(r ->> 'xac_nhan_luc', '')::timestamptz,
        coalesce(r ->> 'last_changed_by', ''),
        coalesce(r ->> 'last_change_source', ''),
        coalesce(r ->> 'last_change_note', ''),
        coalesce(r ->> 'last_batch_id', ''),
        coalesce(r ->> 'last_request_id', ''),
        1, now()
      )
      on conflict (id) do nothing
      returning version into v_new_version;

      if v_new_version is not null then
        results := results || jsonb_build_object(
          'id', r_id, 'ok', true, 'new_version', v_new_version);
      else
        results := results || jsonb_build_object(
          'id', r_id, 'ok', false, 'reason', 'exists');
      end if;
    else
      -- Người đã có: chỉ cập nhật khi version còn khớp bản app đã đọc.
      update public.members set
        id = r_id,
        ho_ten = coalesce(r ->> 'ho_ten', ''),
        vai_tro = coalesce(r ->> 'vai_tro', 'xuat_dinh'),
        gioi_tinh = coalesce(r ->> 'gioi_tinh', 'Nam'),
        doi = coalesce(nullif(r ->> 'doi', '')::integer, 1),
        id_bo = coalesce(r ->> 'id_bo', ''),
        id_chong = coalesce(r ->> 'id_chong', ''),
        thu_tu = coalesce(nullif(r ->> 'thu_tu', '')::integer, 1),
        trang_thai = coalesce(r ->> 'trang_thai', 'con_song'),
        nam_sinh = coalesce(r ->> 'nam_sinh', ''),
        ngay_mat = coalesce(r ->> 'ngay_mat', ''),
        ngay_gio_am = coalesce(r ->> 'ngay_gio_am', ''),
        thong_tin_chong = coalesce(r ->> 'thong_tin_chong', ''),
        nghe_nghiep = coalesce(r ->> 'nghe_nghiep', ''),
        noi_cong_tac = coalesce(r ->> 'noi_cong_tac', ''),
        hoc_vi = coalesce(r ->> 'hoc_vi', ''),
        hoc_ham = coalesce(r ->> 'hoc_ham', ''),
        giai_thuong = coalesce(r ->> 'giai_thuong', ''),
        so_dien_thoai = coalesce(r ->> 'so_dien_thoai', ''),
        dia_chi = coalesce(r ->> 'dia_chi', ''),
        ghi_chu = coalesce(r ->> 'ghi_chu', ''),
        chua_xac_minh = coalesce(lower(r ->> 'chua_xac_minh') in ('true', 't', '1', 'yes'), false),
        id_me = coalesce(r ->> 'id_me', ''),
        hien_thi_in = case when r ? 'hien_thi_in' then coalesce(lower(r ->> 'hien_thi_in') not in ('false', 'f', '0', 'no'), true) else hien_thi_in end,
        -- Lệnh 013: app cũ (chưa biết 3 cột mới) không gửi thì giữ nguyên.
        biet_danh = case when r ? 'biet_danh' then left(coalesce(r ->> 'biet_danh', ''), 200) else biet_danh end,
        noi_an_tang = case when r ? 'noi_an_tang' then left(coalesce(r ->> 'noi_an_tang', ''), 500) else noi_an_tang end,
        link_ban_do = case
          when not (r ? 'link_ban_do') then link_ban_do
          when coalesce(r ->> 'link_ban_do', '') ~* '^https://[^[:space:]]+$' then left(r ->> 'link_ban_do', 1000)
          else '' end,
        branch = case when r ? 'branch' then coalesce(r ->> 'branch', '') else branch end,
        image = case when r ? 'image' then coalesce(r ->> 'image', '') else image end,
        biography = case when r ? 'biography' then coalesce(r ->> 'biography', '') else biography end,
        "user" = case when r ? 'user' then coalesce(r ->> 'user', '') else "user" end,
        "timestamp" = case when r ? 'timestamp' then coalesce(r ->> 'timestamp', '') else "timestamp" end,
        check_pid = case when r ? 'check_pid' then coalesce(r ->> 'check_pid', '') else check_pid end,
        birth_calendar = case when r ? 'birth_calendar' then coalesce(r ->> 'birth_calendar', '') else birth_calendar end,
        birth_lunar_year = case when r ? 'birth_lunar_year' then coalesce(r ->> 'birth_lunar_year', '') else birth_lunar_year end,
        birth_lunar_month = case when r ? 'birth_lunar_month' then coalesce(r ->> 'birth_lunar_month', '') else birth_lunar_month end,
        birth_lunar_day = case when r ? 'birth_lunar_day' then coalesce(r ->> 'birth_lunar_day', '') else birth_lunar_day end,
        birth_lunar_is_leap = case when r ? 'birth_lunar_is_leap' then coalesce(r ->> 'birth_lunar_is_leap', '') else birth_lunar_is_leap end,
        death_calendar = case when r ? 'death_calendar' then coalesce(r ->> 'death_calendar', '') else death_calendar end,
        death_lunar_year = case when r ? 'death_lunar_year' then coalesce(r ->> 'death_lunar_year', '') else death_lunar_year end,
        death_lunar_month = case when r ? 'death_lunar_month' then coalesce(r ->> 'death_lunar_month', '') else death_lunar_month end,
        death_lunar_day = case when r ? 'death_lunar_day' then coalesce(r ->> 'death_lunar_day', '') else death_lunar_day end,
        death_lunar_is_leap = case when r ? 'death_lunar_is_leap' then coalesce(r ->> 'death_lunar_is_leap', '') else death_lunar_is_leap end,
        death_anniv_lunar_month = case when r ? 'death_anniv_lunar_month' then coalesce(r ->> 'death_anniv_lunar_month', '') else death_anniv_lunar_month end,
        death_anniv_lunar_day = case when r ? 'death_anniv_lunar_day' then coalesce(r ->> 'death_anniv_lunar_day', '') else death_anniv_lunar_day end,
        death_anniv_lunar_is_leap = case when r ? 'death_anniv_lunar_is_leap' then coalesce(r ->> 'death_anniv_lunar_is_leap', '') else death_anniv_lunar_is_leap end,
        latitude = case when r ? 'latitude' then coalesce(r ->> 'latitude', '') else latitude end,
        longitude = case when r ? 'longitude' then coalesce(r ->> 'longitude', '') else longitude end,
        gps_province = case when r ? 'gps_province' then coalesce(r ->> 'gps_province', '') else gps_province end,
        gps_province_code = case when r ? 'gps_province_code' then coalesce(r ->> 'gps_province_code', '') else gps_province_code end,
        gps_ward = case when r ? 'gps_ward' then coalesce(r ->> 'gps_ward', '') else gps_ward end,
        gps_ward_code = case when r ? 'gps_ward_code' then coalesce(r ->> 'gps_ward_code', '') else gps_ward_code end,
        gps_hamlet = case when r ? 'gps_hamlet' then coalesce(r ->> 'gps_hamlet', '') else gps_hamlet end,
        gps_precision = case when r ? 'gps_precision' then coalesce(r ->> 'gps_precision', '') else gps_precision end,
        -- Mục 4: giữ trạng thái xác nhận app gửi kèm; app cũ không gửi
        -- 3 cột này thì giữ nguyên giá trị đang có (không xóa xác nhận).
        xac_nhan = case
          when r ? 'xac_nhan' and coalesce(r ->> 'xac_nhan', 'chua') in ('chua', 'cho_duyet', 'da_xac_nhan', 'tranh_chap')
            then r ->> 'xac_nhan'
          when r ? 'xac_nhan' then 'chua'
          else xac_nhan end,
        xac_nhan_boi = case when r ? 'xac_nhan_boi' then coalesce(r ->> 'xac_nhan_boi', '') else xac_nhan_boi end,
        xac_nhan_luc = case when r ? 'xac_nhan_luc' then nullif(r ->> 'xac_nhan_luc', '')::timestamptz else xac_nhan_luc end,
        last_changed_by = coalesce(r ->> 'last_changed_by', ''),
        last_change_source = coalesce(r ->> 'last_change_source', ''),
        last_change_note = coalesce(r ->> 'last_change_note', ''),
        last_batch_id = coalesce(r ->> 'last_batch_id', ''),
        last_request_id = coalesce(r ->> 'last_request_id', ''),
        version = version + 1,
        updated_at = now()
      where id = r_id and version = r_expected_version
      returning version into v_new_version;

      if v_new_version is not null then
        results := results || jsonb_build_object(
          'id', r_id, 'ok', true, 'new_version', v_new_version);
      else
        select version into v_current_version
        from public.members where id = r_id;
        if v_current_version is not null then
          results := results || jsonb_build_object(
            'id', r_id, 'ok', false, 'reason', 'version_conflict',
            'current_version', v_current_version);
        else
          results := results || jsonb_build_object(
            'id', r_id, 'ok', false, 'reason', 'missing');
        end if;
      end if;
    end if;
  end loop;

  return results;
end;
$$;

revoke execute on function public.save_members(jsonb) from anon, public;
grant execute on function public.save_members(jsonb) to authenticated;
