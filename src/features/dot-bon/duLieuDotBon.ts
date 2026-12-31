// Đợt 4 (31/12/2026): chức năng hay học từ các app gia phả khác
// (Gia Phả Số, Dòng Họ Việt, Gia Phả Việt Online): tra xưng hô hai chiều,
// mộ phần có chỉ đường, sổ quỹ họ + bảng vàng công đức, nhắc giỗ email,
// mừng thọ. Chỉ đọc dữ liệu thật; sổ quỹ lưu trên máy, ghi rõ chưa đồng bộ.
// Không chạm 4 luồng in.
import type { Member, MemberMedia } from '../../types/genealogy';

export function boDau(s: string): string {
  return s.toLocaleLowerCase('vi-VN').normalize('NFD')
    .replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
}

/* ---------- Mộ phần ---------- */
export interface MoPhan {
  nguoi: Member;
  noiAnTang: string;
  linkBanDo: string;
  anhMo: string[];
}
export function danhSachMo(members: Member[], media: MemberMedia[]): MoPhan[] {
  const anh = new Map<string, string[]>();
  for (const x of media) {
    if (x.kind === 'mo' && x.url) anh.set(x.member_id, [...(anh.get(x.member_id) ?? []), x.url]);
  }
  return members
    .filter((m) => m.trang_thai === 'da_mat')
    .map((m) => ({
      nguoi: m,
      noiAnTang: m.noi_an_tang.trim(),
      linkBanDo: /^https:\/\//.test(m.link_ban_do.trim()) ? m.link_ban_do.trim() : '',
      anhMo: anh.get(m.id) ?? [],
    }))
    .sort((a, b) => a.nguoi.doi - b.nguoi.doi || a.nguoi.thu_tu - b.nguoi.thu_tu);
}
export function locMo(ds: MoPhan[], tuKhoa: string, chiCoViTri: boolean): MoPhan[] {
  const q = boDau(tuKhoa.trim());
  return ds.filter((x) => (!chiCoViTri || x.noiAnTang || x.linkBanDo || x.anhMo.length)
    && (!q || boDau(`${x.nguoi.ho_ten} ${x.noiAnTang}`).includes(q)));
}
export function thongKeMo(ds: MoPhan[]) {
  return {
    tong: ds.length,
    coNoi: ds.filter((x) => x.noiAnTang).length,
    coBanDo: ds.filter((x) => x.linkBanDo).length,
    coAnh: ds.filter((x) => x.anhMo.length).length,
    chuaGhi: ds.filter((x) => !x.noiAnTang && !x.linkBanDo && !x.anhMo.length).length,
  };
}

/* ---------- Sổ quỹ họ & bảng vàng công đức (đồng bộ Supabase, đệm trên máy) ---------- */
export interface KhoanQuy {
  id: string;
  ngay: string;
  loai: 'thu' | 'chi';
  muc: string;
  nguoi: string;
  soTien: number;
  ghiChu: string;
}
export const MUC_QUY = [
  'Đóng góp công đức', 'Giỗ tổ / giỗ chạp', 'Nhà thờ họ', 'Khuyến học',
  'Mừng thọ', 'Thăm hỏi / hiếu hỉ', 'Mộ phần / tảo mộ', 'Khác',
] as const;
export function tongQuy(ds: KhoanQuy[]) {
  const thu = ds.filter((x) => x.loai === 'thu').reduce((s, x) => s + x.soTien, 0);
  const chi = ds.filter((x) => x.loai === 'chi').reduce((s, x) => s + x.soTien, 0);
  return { thu, chi, ton: thu - chi };
}
export function bangVang(ds: KhoanQuy[], top = 10): { nguoi: string; tong: number; soLan: number }[] {
  const map = new Map<string, { tong: number; soLan: number }>();
  for (const x of ds) {
    if (x.loai !== 'thu' || !x.nguoi.trim()) continue;
    const o = map.get(x.nguoi.trim()) ?? { tong: 0, soLan: 0 };
    o.tong += x.soTien; o.soLan += 1;
    map.set(x.nguoi.trim(), o);
  }
  return [...map.entries()].map(([nguoi, v]) => ({ nguoi, ...v }))
    .sort((a, b) => b.tong - a.tong).slice(0, top);
}
export function dinhDangTien(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
}
const SO = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function docBaSo(n: number, dayDu: boolean): string {
  const tram = Math.floor(n / 100); const chuc = Math.floor((n % 100) / 10); const donVi = n % 10;
  const phan: string[] = [];
  if (tram > 0 || dayDu) phan.push(`${SO[tram]} trăm`);
  if (chuc > 1) {
    phan.push(`${SO[chuc]} mươi`);
    if (donVi === 1) phan.push('mốt');
    else if (donVi === 5) phan.push('lăm');
    else if (donVi > 0) phan.push(SO[donVi]);
  } else if (chuc === 1) {
    phan.push('mười');
    if (donVi === 5) phan.push('lăm');
    else if (donVi > 0) phan.push(SO[donVi]);
  } else if (donVi > 0) {
    if (tram > 0 || dayDu) phan.push('lẻ');
    phan.push(SO[donVi]);
  }
  return phan.join(' ');
}
/** Đọc số tiền thành chữ để chép biên bản họp họ khỏi sai chữ số. */
export function docTienChu(n: number): string {
  const so = Math.round(Math.abs(n));
  if (so === 0) return 'không đồng';
  const donVi = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  const nhom: number[] = [];
  let x = so;
  while (x > 0) { nhom.push(x % 1000); x = Math.floor(x / 1000); }
  const phan: string[] = [];
  for (let i = nhom.length - 1; i >= 0; i -= 1) {
    if (nhom[i] === 0) continue;
    phan.push(`${docBaSo(nhom[i], i < nhom.length - 1)}${donVi[i] ? ` ${donVi[i]}` : ''}`);
  }
  const chu = `${phan.join(' ')} đồng`;
  return (n < 0 ? 'âm ' : '') + chu.charAt(0).toUpperCase() + chu.slice(1);
}

/* ---------- Mừng thọ & nhắc giỗ ---------- */
export interface MungTho { nguoi: Member; tuoi: number; moc: number }
export function danhSachMungTho(members: Member[], namNay: number): MungTho[] {
  return members
    .filter((m) => m.trang_thai === 'con_song' && /^\d{4}/.test(m.nam_sinh.trim()))
    .map((m) => {
      const tuoi = namNay - Number(m.nam_sinh.trim().slice(0, 4));
      const moc = [100, 95, 90, 85, 80, 75, 70].find((x) => tuoi >= x) ?? 0;
      return { nguoi: m, tuoi, moc };
    })
    .filter((x) => x.moc > 0 && x.tuoi <= 120)
    .sort((a, b) => b.tuoi - a.tuoi);
}
export const BIEN_NHAC_GIO = [
  { ten: 'CRON_SECRET', moTa: 'Khóa bí mật để lịch tự động gọi nhắc giỗ (bắt buộc). Tự đặt một chuỗi dài khó đoán.' },
  { ten: 'RESEND_API_KEY', moTa: 'Khóa gửi email của Resend (bắt buộc để gửi thư nhắc giỗ).' },
  { ten: 'REMINDER_FROM_EMAIL', moTa: 'Địa chỉ email gửi đã xác thực trên Resend, ví dụ: Gia phả họ Lê Công <nhac-gio@ten-mien-cua-ho.vn>.' },
] as const;
export function demNgayGio(members: Member[]): number {
  return members.filter((m) => m.trang_thai === 'da_mat' && m.ngay_gio_am.trim()).length;
}

/* ---------- Thống kê tổng hợp đa tiêu chí (họ Mã) ---------- */
export interface TongHop {
  tong: number; dangLamViec: number; dauReDuyNhat: number; cuocHonNhan: number;
  theoNghe: { nhan: string; so: number }[];
  theoDoi: { doi: number; tong: number; song: number; mat: number; nam: number; nu: number; dau: number }[];
}
export function thongKeTongHop(members: Member[]): TongHop {
  const nghe = new Map<string, number>();
  for (const m of members) {
    const k = m.nghe_nghiep.trim() || '(chưa ghi nghề)';
    nghe.set(k, (nghe.get(k) ?? 0) + 1);
  }
  const doiLon = Math.max(0, ...members.map((m) => m.doi));
  return {
    tong: members.length,
    dangLamViec: members.filter((m) => m.trang_thai === 'con_song'
      && (m.nghe_nghiep.trim() || m.noi_cong_tac.trim())).length,
    dauReDuyNhat: members.filter((m) => m.vai_tro === 'vo_dau').length,
    cuocHonNhan: new Set(members.filter((m) => m.vai_tro === 'vo_dau' && m.id_chong)
      .map((m) => m.id_chong)).size,
    theoNghe: [...nghe.entries()].map(([nhan, so]) => ({ nhan, so }))
      .sort((a, b) => b.so - a.so).slice(0, 15),
    theoDoi: Array.from({ length: doiLon }, (_, i) => i + 1).map((doi) => {
      const ds = members.filter((m) => m.doi === doi);
      return {
        doi, tong: ds.length,
        song: ds.filter((m) => m.trang_thai === 'con_song').length,
        mat: ds.filter((m) => m.trang_thai === 'da_mat').length,
        nam: ds.filter((m) => m.gioi_tinh === 'Nam').length,
        nu: ds.filter((m) => m.gioi_tinh === 'Nu').length,
        dau: ds.filter((m) => m.vai_tro === 'vo_dau').length,
      };
    }).filter((x) => x.tong > 0),
  };
}
