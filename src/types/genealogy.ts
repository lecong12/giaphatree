export const CSV_COLUMNS = [
  'id',
  'ho_ten',
  'vai_tro',
  'gioi_tinh',
  'doi',
  'id_bo',
  'id_chong',
  'thu_tu',
  'trang_thai',
  'nam_sinh',
  'ngay_mat',
  'ngay_gio_am',
  'thong_tin_chong',
  'nghe_nghiep',
  'noi_cong_tac',
  'hoc_vi',
  'hoc_ham',
  'giai_thuong',
  'so_dien_thoai',
  'dia_chi',
  'ghi_chu',
  'chua_xac_minh',
  'id_me',
  // Lệnh 013 (15/12/2026): 3 cột mới, đặt cuối để file CSV 23 cột cũ vẫn nhập được.
  'biet_danh',
  'noi_an_tang',
  'link_ban_do',
  // 16/12/2026: mặc định hiển thị trong file in; bỏ tích chỉ ẩn khỏi bản in.
  'hien_thi_in',
] as const;

/** Lệnh 013: các cột mới, file cũ thiếu vẫn nhập được (để trống). */
export const OPTIONAL_CSV_COLUMNS = ['id_me', 'biet_danh', 'noi_an_tang', 'link_ban_do', 'hien_thi_in'] as const;

export type CsvColumnKey = (typeof CSV_COLUMNS)[number];

/** 41 cột sheet Data của file chuẩn (dData 40 cột: pid thay fid/mid). */
export const DATA_CSV_COLUMNS = [
  'id','full_name','gender','fid','mid','birth_date','death_date','is_live','branch','generation','order','phone','address','job','note','image','biography','user','timestamp','check_pid','birth_calendar','birth_lunar_year','birth_lunar_month','birth_lunar_day','birth_lunar_is_leap','death_calendar','death_lunar_year','death_lunar_month','death_lunar_day','death_lunar_is_leap','death_anniv_lunar_month','death_anniv_lunar_day','death_anniv_lunar_is_leap','latitude','longitude','gps_province','gps_province_code','gps_ward','gps_ward_code','gps_hamlet','gps_precision',
] as const;
/** Cột phụ app ghi sau 41 cột Data để nhập lại không mất vai trò/con rể. */
export const CSV_APP_COLUMNS = ['pid','nguon_sheet','vai_tro','id_chong','trang_thai','ngay_gio_am','thong_tin_chong','noi_cong_tac','hoc_vi','hoc_ham','giai_thuong','chua_xac_minh','biet_danh','noi_an_tang','link_ban_do','hien_thi_in'] as const;
export const FULL_CSV_COLUMNS = [...DATA_CSV_COLUMNS, ...CSV_APP_COLUMNS] as const;
/** Trường phụ Data/dData lưu kèm người (chuỗi, giữ nguyên văn file chuẩn). */
export const MEMBER_EXTRA_FIELDS = ['branch','image','biography','user','timestamp','check_pid','birth_calendar','birth_lunar_year','birth_lunar_month','birth_lunar_day','birth_lunar_is_leap','death_calendar','death_lunar_year','death_lunar_month','death_lunar_day','death_lunar_is_leap','death_anniv_lunar_month','death_anniv_lunar_day','death_anniv_lunar_is_leap','latitude','longitude','gps_province','gps_province_code','gps_ward','gps_ward_code','gps_hamlet','gps_precision'] as const;
export type MemberExtraField = (typeof MEMBER_EXTRA_FIELDS)[number];

/** con_re: chồng của con_gai trong họ; id_chong lưu mã VỢ (con_gai), doi = đời vợ, không cần id_bo. */
export type VaiTro = 'xuat_dinh' | 'vo_dau' | 'con_gai' | 'con_re';

/** Mục 4 (12/12/2026): trạng thái xác nhận cả họ của một người. */
export type XacNhanStatus = 'chua' | 'cho_duyet' | 'da_xac_nhan' | 'tranh_chap';

export const XAC_NHAN_LABELS: Record<XacNhanStatus, string> = {
  chua: 'Chưa xác nhận',
  cho_duyet: 'Chờ Admin duyệt xác nhận',
  da_xac_nhan: 'Đã xác nhận',
  tranh_chap: 'Tranh chấp — chờ Admin phân xử',
};
export type GioiTinh = 'Nam' | 'Nu';
export type TrangThai = 'con_song' | 'da_mat';

export interface Member {
  id: string;
  ho_ten: string;
  vai_tro: VaiTro;
  gioi_tinh: GioiTinh;
  doi: number;
  id_bo: string;
  id_chong: string;
  thu_tu: number;
  trang_thai: TrangThai;
  nam_sinh: string;
  ngay_mat: string;
  ngay_gio_am: string;
  thong_tin_chong: string;
  nghe_nghiep: string;
  noi_cong_tac: string;
  hoc_vi: string;
  hoc_ham: string;
  giai_thuong: string;
  so_dien_thoai: string;
  dia_chi: string;
  ghi_chu: string;
  /** Chưa xác minh (hiện dấu "?" — mặc định cho đời 1–3, Admin tắt khi đã xác nhận). */
  chua_xac_minh: boolean;
  /** Mã mẹ (id_me): vợ của Cha, hoặc mẹ con_gai trong trường hợp nối theo mẹ. Trống = chưa gán/chưa rõ. */
  id_me: string;
  /** Lệnh 013: tên thường gọi / tên tự / tên ở nhà. Tìm kiếm được. */
  biet_danh: string;
  /** Lệnh 013: nơi an táng (người đã mất). */
  noi_an_tang: string;
  /** Lệnh 013: link bản đồ vị trí mộ (chỉ https://). */
  link_ban_do: string;
  /** Hiển thị trên phả đồ + file in (mặc định true; false chỉ còn chi tiết quan hệ). */
  hien_thi_in: boolean;
  /** Mục 4: xác nhận cả họ. Khác chua_xac_minh (dấu "?" trên cây/in). */
  xac_nhan: XacNhanStatus;
  /** Admin đã duyệt da_xac_nhan (trống nếu chưa). */
  xac_nhan_boi: string;
  /** Thời điểm Admin duyệt da_xac_nhan (ISO) hoặc null. */
  xac_nhan_luc: string | null;
  version: number;
  updated_at?: string;
  /**
   * Chỉ có trong bản sao hiển thị (membersForDisplay) khi mẹ bị ẩn:
   * thứ tự vợ của mẹ, để con vẫn xếp đúng nhóm mẹ (con vợ cả trái…)
   * dù ô của mẹ không vẽ. Không lưu DB/CSV/Excel.
   */
  hang_me?: number;
  /** Chỉ khi nhập file: trạng thái ghi rõ trong file (is_live/Trạng thái/DEAT), để chế độ Thêm cập nhật người trùng; không lưu DB. */
  trang_thai_tu_file?: boolean;
  /** Chỉ khi nhập file: thu_tu ghi rõ trong file (cột order/Thứ tự/_THU_TU hoặc dãy CHIL), để chế độ Thêm cập nhật order người trùng; không lưu DB. */
  thu_tu_tu_file?: boolean;
  /** Chỉ khi nhập file mẫu STT: hạng order gốc trong file theo từng mẹ/chồng, tách khỏi thu_tu cấp nối tiếp cho người mới; không lưu DB. */
  thu_tu_goc_file?: number;
  branch?: string; image?: string;
  /** Mốc riêng của trường image (ISO) cho đồng bộ ảnh với family-app; null = chưa rõ mốc. */
  image_updated_at?: string | null;
  biography?: string; user?: string; timestamp?: string; check_pid?: string;
  birth_calendar?: string; birth_lunar_year?: string; birth_lunar_month?: string; birth_lunar_day?: string; birth_lunar_is_leap?: string;
  death_calendar?: string; death_lunar_year?: string; death_lunar_month?: string; death_lunar_day?: string; death_lunar_is_leap?: string;
  death_anniv_lunar_month?: string; death_anniv_lunar_day?: string; death_anniv_lunar_is_leap?: string;
  latitude?: string; longitude?: string; gps_province?: string; gps_province_code?: string; gps_ward?: string; gps_ward_code?: string; gps_hamlet?: string; gps_precision?: string;
}

export interface NewMemberInput {
  ho_ten: string;
  vai_tro: VaiTro;
  gioi_tinh: GioiTinh;
  doi: number;
  id_bo: string;
  id_chong: string;
  thu_tu: number;
  trang_thai: TrangThai;
  nam_sinh: string;
  ngay_mat: string;
  ngay_gio_am: string;
  thong_tin_chong: string;
  nghe_nghiep: string;
  noi_cong_tac: string;
  hoc_vi: string;
  hoc_ham: string;
  giai_thuong: string;
  so_dien_thoai: string;
  dia_chi: string;
  ghi_chu: string;
  chua_xac_minh: boolean;
  id_me: string;
  biet_danh?: string;
  noi_an_tang?: string;
  link_ban_do?: string;
  hien_thi_in?: boolean;
}

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
  newMembers: Member[];
}

export type RequestType = 'CAP_NHAT_MOI' | 'THEM_NGUOI';

export const REQUEST_TYPE_LABELS: Record<string, string> = {
  CAP_NHAT_MOI: 'Cập nhật thông tin',
  THEM_NGUOI: 'Thêm người mới',
  xac_nhan: 'Xác nhận cả họ — đề xuất sửa',
  gan_me: 'Đề xuất chọn con của mẹ',
  doi_thu_tu_vo: 'Đề xuất đổi thứ tự vợ',
};

/** One field change inside a pending request. The field name is the map key. */
export interface FieldDelta {
  old: string | number | null;
  new: string | number | null;
}

export interface PendingRequest {
  req_id: string;
  ts: number;
  target_id: string;
  base_version: number;
  type: string;
  note: string;
  by: string;
  changes: Record<string, FieldDelta>;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
}

export type UserRole = 'guest' | 'member' | 'admin';

export interface AppSettings {
  id: string;
  // Không còn cột mật khẩu chữ thường (lệnh 004): đăng nhập dùng Supabase Auth.
  /** Email nhận nhắc giỗ tự động (bản Nâng cấp; trống = chỉ nhắc trong app). */
  reminder_email?: string;
  /** Nhắc trước ngày giỗ bao nhiêu ngày (mặc định 3). */
  reminder_days_before?: number;
  /** Tên họ in trên cuộn thư bản in (trống = lấy họ NGÀI ĐẦU HỌ). */
  ten_ho?: string;
  cau_doi_trai?: string;
  cau_doi_phai?: string;
  updated_at?: string;
}

/** Bản Nâng cấp: ảnh đại diện / ảnh tư liệu / ghi âm của một người (bảng member_media). */
/** Lệnh 013: 'mo' = ảnh mộ. Lệnh 024: tối đa 2 ảnh/người (Ảnh mộ, Ảnh bia mộ). */
export type MemberMediaKind = 'avatar' | 'photo' | 'audio' | 'mo';

export interface MemberMedia {
  id: string;
  member_id: string;
  kind: MemberMediaKind;
  url: string;
  caption: string;
  created_at: string;
  /** Lệnh 031: thành viên đề xuất xóa ảnh (ảnh mộ, ảnh đại diện) — tên người đề xuất, rỗng = không chờ xóa. */
  xoa_de_xuat_boi?: string;
  /** Lệnh 031: lúc gửi đề xuất xóa. */
  xoa_de_xuat_luc?: string;
}

/** Bản Nâng cấp: bài ký ức / lời kể của một người (bảng member_stories). */
export interface MemberStory {
  id: string;
  member_id: string;
  title: string;
  content: string;
  audio_url: string;
  created_at: string;
}

export interface DataWarning {
  id: string;
  category: 'broken_link' | 'generation_mismatch' | 'ocr_warning';
  memberId: string;
  memberName: string;
  doi: number;
  vaiTro: VaiTro;
  message: string;
}

export interface UndoAction {
  label: string;
  timestamp: number;
  previousMembers: Member[];
}

/**
 * Lệnh 025: 5 trường nghề nghiệp/học vị không hiện và không nhập trên giao diện
 * nữa. Dữ liệu cũ vẫn giữ trong DB, file sao lưu và CSV (không đổi cấu trúc).
 */
export const HIDDEN_PROFILE_FIELDS: readonly CsvColumnKey[] = [
  'nghe_nghiep', 'noi_cong_tac', 'hoc_vi', 'hoc_ham', 'giai_thuong',
];
export const isHiddenProfileField = (col: string) =>
  (HIDDEN_PROFILE_FIELDS as readonly string[]).includes(col);
/** "Thông tin nhà chồng" chỉ dành cho con gái trong họ (không nam, không con dâu). */
export const showsHusbandInfo = (m: { vai_tro: string }) => m.vai_tro === 'con_gai';
/** Lệnh 025: SĐT và địa chỉ cư trú chỉ cho người còn sống; người đã mất ẩn ô, dữ liệu cũ giữ nguyên. */
export const CONTACT_FIELDS: readonly CsvColumnKey[] = ['so_dien_thoai', 'dia_chi'];
export const isContactField = (col: string) => (CONTACT_FIELDS as readonly string[]).includes(col);
export const showsContactInfo = (m: { trang_thai?: string | null }) => m.trang_thai !== 'da_mat';

export const FIELD_LABELS: Record<CsvColumnKey, string> = {
  id: 'Hồ sơ',
  ho_ten: 'Họ và tên',
  vai_tro: 'Vai trò',
  gioi_tinh: 'Giới tính',
  doi: 'Đời thứ',
  id_bo: 'Cha',
  id_chong: 'Chồng / Vợ (con rể)',
  thu_tu: 'Thứ tự',
  trang_thai: 'Trạng thái',
  // Lệnh 028: gia phả chỉ cần năm sinh, năm mất (ngày giỗ ở ô riêng).
  nam_sinh: 'Năm sinh',
  ngay_mat: 'Năm mất',
  ngay_gio_am: 'Ngày giỗ Âm lịch (DD/MM)',
  thong_tin_chong: 'Thông tin nhà chồng (với con gái)',
  nghe_nghiep: 'Nghề nghiệp',
  noi_cong_tac: 'Nơi công tác',
  hoc_vi: 'Học vị',
  hoc_ham: 'Học hàm',
  giai_thuong: 'Giải thưởng / Danh hiệu',
  so_dien_thoai: 'Số điện thoại',
  dia_chi: 'Địa chỉ cư trú',
  ghi_chu: 'Ghi chú',
  chua_xac_minh: 'Chưa xác minh (hiện dấu "?")',
  id_me: 'Mẹ',
  biet_danh: 'Biệt danh (tên thường gọi)',
  noi_an_tang: 'Nơi an táng',
  link_ban_do: 'Link Google Maps vị trí mộ',
  hien_thi_in: 'Hiển thị trên phả đồ và file in',
};

export const VAI_TRO_LABELS: Record<VaiTro, string> = {
  xuat_dinh: 'Suất đinh',
  vo_dau: 'Vợ / Con dâu',
  con_gai: 'Con gái',
  con_re: 'Con rể',
};

/** NGÀI ĐẦU HỌ: người suất đinh đời 1 (gốc dòng tộc, không phải "con thứ" của ai). */
export function isCuTo(m: Pick<Member, 'vai_tro' | 'doi'>): boolean {
  return m.vai_tro === 'xuat_dinh' && m.doi === 1;
}

/** Vợ của NGÀI ĐẦU HỌ: vợ đời 1 có chồng. */
export function isVoCuTo(m: Pick<Member, 'vai_tro' | 'doi' | 'id_chong'>): boolean {
  return m.vai_tro === 'vo_dau' && m.doi === 1 && Boolean(m.id_chong);
}

/**
 * Nhãn vai trò hiển thị cho người dùng: NGÀI ĐẦU HỌ đời 1 hiện "NGÀI ĐẦU HỌ"
 * (không hiện "Suất đinh"), vợ NGÀI ĐẦU HỌ hiện "Vợ NGÀI ĐẦU HỌ".
 * Dữ liệu nội bộ vẫn là xuat_dinh/vo_dau nên đếm màu/thống kê không đổi.
 */
export function vaiTroHienThi(m: Pick<Member, 'vai_tro' | 'doi' | 'id_chong'>): string {
  if (isCuTo(m)) return 'NGÀI ĐẦU HỌ';
  if (isVoCuTo(m)) return 'Vợ NGÀI ĐẦU HỌ';
  return VAI_TRO_LABELS[m.vai_tro];
}

/** Dòng thứ tự trong chi tiết: NGÀI ĐẦU HỌ không có "Con thứ", vợ NGÀI ĐẦU HỌ ghi rõ. */
export function thuTuHienThi(m: Pick<Member, 'vai_tro' | 'doi' | 'id_chong' | 'thu_tu'>, tongSoVo?: number): string {
  if (isCuTo(m)) return 'NGÀI ĐẦU HỌ dòng tộc';
  if (isVoCuTo(m)) {
    if (tongSoVo !== undefined && tongSoVo <= 1) return 'Vợ NGÀI ĐẦU HỌ';
    if (m.thu_tu <= 1) return tongSoVo !== undefined && tongSoVo > 1 ? 'Vợ cả của NGÀI ĐẦU HỌ' : 'Vợ NGÀI ĐẦU HỌ';
    return `Vợ thứ ${m.thu_tu} của NGÀI ĐẦU HỌ`;
  }
  if (m.vai_tro === 'vo_dau' && m.id_chong) {
    // Chốt 02/01/2027 10:58: 1 vợ chỉ ghi "Vợ"; từ 2 vợ mới vợ cả/vợ thứ.
    if (tongSoVo !== undefined && tongSoVo <= 1) return 'Vợ';
    if (m.thu_tu <= 1) return 'Vợ cả';
    if (tongSoVo === 2) return 'Vợ thứ';
    const thu = ['hai', 'ba', 'tư', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười'][m.thu_tu - 2];
    return thu ? `Vợ thứ ${thu}` : `Vợ thứ ${m.thu_tu}`;
  }
  if (m.vai_tro === 'vo_dau') return 'Con dâu chưa rõ chồng';
  if (m.vai_tro === 'con_re') return 'Con rể';
  return `Con thứ ${m.thu_tu}`;
}

export const TRANG_THAI_LABELS: Record<TrangThai, string> = {
  con_song: 'Còn sống',
  da_mat: 'Đã mất',
};

/** Nhật ký sửa (member_changes): nguồn của một lần ghi members. */
export type ChangeSource =
  | 'admin_direct'
  | 'approve_request'
  | 'import_csv'
  | 'undo'
  | 'create'
  | 'delete'
  | 'xac_nhan'
  | 'member_confirm'
  | 'sync_family_app';

export const CHANGE_SOURCE_LABELS: Record<ChangeSource, string> = {
  admin_direct: 'Admin sửa trực tiếp',
  approve_request: 'Duyệt đề xuất',
  import_csv: 'Nhập CSV',
  undo: 'Hoàn tác',
  create: 'Thêm người mới',
  delete: 'Xóa người',
  xac_nhan: 'Xác nhận cả họ',
  member_confirm: 'Thành viên xác nhận',
  sync_family_app: 'Đồng bộ từ family-app',
};

/**
 * Ngữ cảnh ghi kèm mỗi lần ghi members (5 cột last_* trên bảng members).
 * Trigger trên Supabase chép sang member_changes. `confirmedBy` lưu ở cột
 * last_change_note, `requestId` ở last_request_id.
 */
export interface ChangeContext {
  changedBy: string;
  source: ChangeSource;
  confirmedBy: string;
  batchId: string;
  requestId?: string;
}

/** Một dòng nhật ký sửa (bảng member_changes, chỉ đọc từ app). */
export interface MemberChange {
  id: string;
  member_id: string;
  field: string;
  old_value: string | null;
  new_value: string | null;
  changed_by: string;
  source: string;
  request_id: string | null;
  confirmed_by: string;
  batch_id: string | null;
  created_at: string;
}

/** Mục 4: một lượt xác nhận "Đúng/Sai" (bảng member_confirmations, chỉ thêm + đọc). */
export interface MemberConfirmation {
  id: string;
  member_id: string;
  /** Tên người xác nhận TỰ KHAI — là gợi ý, không phải bằng chứng. */
  by_name: string;
  /** Quan hệ tự khai với người được xác nhận. */
  relation: string;
  verdict: 'dung' | 'sai';
  note: string;
  created_at: string;
}
