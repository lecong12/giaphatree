// Đợt 3 (31/12/2026): dữ liệu thuần cho trang Hồ sơ & xác nhận — xác nhận
// cả họ từng người, ảnh đại diện/kho ảnh tư liệu, ký ức lời kể, lịch sử
// thay đổi, xuất JPEG + lịch sử ấn bản. Chỉ đọc dữ liệu thật đã có
// (members/member_media/member_stories/member_confirmations/
// member_changes/print_editions), không chạy SQL, không chạm luồng in.
import type {
  Member, MemberChange, MemberConfirmation, MemberMedia, MemberStory,
  MemberMediaKind, XacNhanStatus,
} from '../../types/genealogy';

export function boDauHoSo(s: string): string {
  return s.toLocaleLowerCase('vi-VN').normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
}

export interface ThongKeXacNhan {
  tong: number;
  daXacNhan: number;
  chua: number;
  choDuyet: number;
  tranhChap: number;
  phanTram: number;
  luotDung: number;
  luotSai: number;
}

export function thongKeXacNhan(
  members: Member[], confirmations: MemberConfirmation[],
): ThongKeXacNhan {
  const dem = (st: XacNhanStatus) => members.filter((m) => m.xac_nhan === st).length;
  const da = dem('da_xac_nhan');
  return {
    tong: members.length,
    daXacNhan: da,
    chua: dem('chua'),
    choDuyet: dem('cho_duyet'),
    tranhChap: dem('tranh_chap'),
    phanTram: members.length ? Math.round((da / members.length) * 100) : 0,
    luotDung: confirmations.filter((c) => c.verdict === 'dung').length,
    luotSai: confirmations.filter((c) => c.verdict === 'sai').length,
  };
}

/** Số lượt Đúng/Sai của từng người, khóa theo member_id. */
export function luotTheoNguoi(
  confirmations: MemberConfirmation[],
): Map<string, { dung: number; sai: number }> {
  const map = new Map<string, { dung: number; sai: number }>();
  for (const c of confirmations) {
    const o = map.get(c.member_id) ?? { dung: 0, sai: 0 };
    if (c.verdict === 'dung') o.dung += 1; else o.sai += 1;
    map.set(c.member_id, o);
  }
  return map;
}

export function locXacNhan(
  members: Member[], tuKhoa: string, trangThai: XacNhanStatus | 'tat-ca', doi: number,
): Member[] {
  const q = boDauHoSo(tuKhoa.trim());
  return members
    .filter((m) => (trangThai === 'tat-ca' || m.xac_nhan === trangThai)
      && (doi === 0 || m.doi === doi)
      && (!q || boDauHoSo(`${m.ho_ten} ${m.biet_danh} ${m.id} ${m.xac_nhan_boi}`).includes(q)))
    .sort((a, b) => a.doi - b.doi || a.thu_tu - b.thu_tu || a.ho_ten.localeCompare(b.ho_ten, 'vi'));
}

export const NHAN_KIND_ANH: Record<MemberMediaKind, string> = {
  avatar: 'Ảnh đại diện',
  photo: 'Ảnh tư liệu',
  mo: 'Ảnh mộ / bia mộ',
  audio: 'Ghi âm',
};

export interface ThongKeKhoAnh {
  avatar: number; photo: number; mo: number; audio: number;
  nguoiCoAnhDaiDien: number; tongNguoi: number; kyUc: number; kyUcCoGhiAm: number;
}

export function thongKeKhoAnh(
  media: MemberMedia[], stories: MemberStory[], tongNguoi: number,
): ThongKeKhoAnh {
  const dem = (k: MemberMediaKind) => media.filter((x) => x.kind === k && x.url).length;
  return {
    avatar: dem('avatar'), photo: dem('photo'), mo: dem('mo'), audio: dem('audio'),
    nguoiCoAnhDaiDien: new Set(media.filter((x) => x.kind === 'avatar' && x.url)
      .map((x) => x.member_id)).size,
    tongNguoi,
    kyUc: stories.length,
    kyUcCoGhiAm: stories.filter((s) => s.audio_url).length,
  };
}

export interface AnhTrongKho extends MemberMedia { tenNguoi: string; doi: number }

export function locKhoAnh(
  media: MemberMedia[], members: Member[], tuKhoa: string,
  kind: MemberMediaKind | 'tat-ca',
): AnhTrongKho[] {
  const theoId = new Map(members.map((m) => [m.id, m]));
  const q = boDauHoSo(tuKhoa.trim());
  return media
    .filter((x) => x.url && (kind === 'tat-ca' || x.kind === kind))
    .map((x) => ({
      ...x,
      tenNguoi: theoId.get(x.member_id)?.ho_ten ?? '(không rõ người)',
      doi: theoId.get(x.member_id)?.doi ?? 0,
    }))
    .filter((x) => !q || boDauHoSo(`${x.tenNguoi} ${x.caption}`).includes(q))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export interface KyUcTrongKho extends MemberStory { tenNguoi: string; doi: number }

export function locKyUc(
  stories: MemberStory[], members: Member[], tuKhoa: string,
): KyUcTrongKho[] {
  const theoId = new Map(members.map((m) => [m.id, m]));
  const q = boDauHoSo(tuKhoa.trim());
  return stories
    .map((s) => ({
      ...s,
      tenNguoi: theoId.get(s.member_id)?.ho_ten ?? '(không rõ người)',
      doi: theoId.get(s.member_id)?.doi ?? 0,
    }))
    .filter((s) => !q || boDauHoSo(`${s.tenNguoi} ${s.title} ${s.content}`).includes(q))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function locLichSu(
  rows: MemberChange[], members: Member[], tuKhoa: string, nguon: string,
): (MemberChange & { tenNguoi: string })[] {
  const theoId = new Map(members.map((m) => [m.id, m.ho_ten]));
  const q = boDauHoSo(tuKhoa.trim());
  return rows
    .map((r) => ({ ...r, tenNguoi: theoId.get(r.member_id) ?? r.member_id }))
    .filter((r) => (nguon === 'tat-ca' || r.source === nguon)
      && (!q || boDauHoSo(
        `${r.tenNguoi} ${r.field} ${r.old_value ?? ''} ${r.new_value ?? ''} ${r.changed_by} ${r.confirmed_by}`,
      ).includes(q)));
}

/** 4 luồng in hiện có + xuất JPEG của từng luồng (chỉ mô tả, không sửa luồng in). */
export const LUONG_IN_JPEG = [
  {
    ma: 'ban-in', ten: 'Xuất bản in gia phả',
    moTa: 'Tải ảnh JPEG khổ lớn nét cao hoặc file PDF; Admin còn xuất bản cuối JPEG đủ đời.',
  },
  {
    ma: 'pha-do', ten: 'Xuất phả đồ trực quan',
    moTa: 'Tải ảnh JPEG khổ lớn nét cao hoặc file PDF theo phạm vi đã chọn.',
  },
  {
    ma: 'bo-tranh', ten: 'Bộ tranh theo phái (5 tờ)',
    moTa: 'Mỗi phái một tờ; tải PDF vector từng tờ, ảnh xem trước để gửi họ hàng xem.',
  },
  {
    ma: 'mot-to', ten: 'Phả đồ một tờ',
    moTa: 'Một tờ ngang toàn họ; tải ảnh JPEG hoặc PDF vector 1:1.',
  },
] as const;

export interface AnBan {
  id: string; created_at: string; scope_kind: string;
  scope_label: string; people_count: number; file_name: string;
}

export function dinhDangNgay(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}
