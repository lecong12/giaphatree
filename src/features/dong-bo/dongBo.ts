// Đồng bộ cả họ (31/12/2026): bài viết/chuyên mục/sự kiện (bảng 0006) và
// sổ quỹ họ (bảng fund_entries ở 0007) lưu trên Supabase, mọi máy đăng nhập
// đều thấy chung. Chưa chạy 0007 / lỗi mạng thì trả null/false để giao diện
// giữ bản lưu trên máy (localStorage) như trước, không mất dữ liệu.
// Không chạm 4 luồng in.
import { supabase } from '../../lib/supabase';
import type {
  BaiViet, ChuyenMuc, DuLieuQuanTri, SuKien, TrangThaiBai,
} from '../quan-tri/duLieuQuanTri';
import { CHUYEN_MUC_MAC_DINH } from '../quan-tri/duLieuQuanTri';
import type { KhoanQuy } from '../dot-bon/duLieuDotBon';

type Hang = Record<string, unknown>;
const chuoi = (v: unknown): string => (typeof v === 'string' ? v : '');

/* ---------- Chuyển đổi hàng Supabase <-> dữ liệu app ---------- */
export function hangChuyenMuc(c: ChuyenMuc): Hang {
  return { id: c.ma, name: c.ten, description: c.moTa };
}
export function chuyenMucTuHang(r: Hang): ChuyenMuc {
  return { ma: chuoi(r.id), ten: chuoi(r.name), moTa: chuoi(r.description) };
}
export function hangBaiViet(b: BaiViet): Hang {
  return {
    id: b.ma, title: b.tieuDe, category_id: b.chuyenMuc, content: b.noiDung,
    author: b.tacGia, status: b.trangThai,
    ...(b.taoLuc ? { created_at: b.taoLuc } : {}),
    updated_at: new Date().toISOString(),
  };
}
export function baiVietTuHang(r: Hang): BaiViet {
  const tt = chuoi(r.status);
  return {
    ma: chuoi(r.id), tieuDe: chuoi(r.title),
    chuyenMuc: chuoi(r.category_id) || 'tin-tuc', noiDung: chuoi(r.content),
    tacGia: chuoi(r.author),
    trangThai: (['cho_duyet', 'da_dang', 'tu_choi'].includes(tt) ? tt : 'cho_duyet') as TrangThaiBai,
    taoLuc: chuoi(r.created_at),
  };
}
export function hangSuKien(s: SuKien): Hang {
  return {
    id: s.ma, title: s.tieuDe, event_date: s.ngay || null, place: s.diaDiem,
    content: s.noiDung, is_hot: s.tinNong,
    ...(s.taoLuc ? { created_at: s.taoLuc } : {}),
  };
}
export function suKienTuHang(r: Hang): SuKien {
  return {
    ma: chuoi(r.id), tieuDe: chuoi(r.title), ngay: chuoi(r.event_date).slice(0, 10),
    diaDiem: chuoi(r.place), noiDung: chuoi(r.content),
    tinNong: r.is_hot === true, taoLuc: chuoi(r.created_at),
  };
}
export function hangKhoanQuy(x: KhoanQuy): Hang {
  return {
    id: x.id, entry_date: x.ngay || null, kind: x.loai, category: x.muc,
    person: x.nguoi, amount: x.soTien, note: x.ghiChu,
  };
}
export function khoanQuyTuHang(r: Hang): KhoanQuy {
  return {
    id: chuoi(r.id), ngay: chuoi(r.entry_date).slice(0, 10),
    loai: chuoi(r.kind) === 'chi' ? 'chi' : 'thu',
    muc: chuoi(r.category) || 'Khác', nguoi: chuoi(r.person),
    soTien: Number(r.amount) || 0, ghiChu: chuoi(r.note),
  };
}

/* ---------- Gộp bản trên máy vào bản chung (lần đầu nối) ---------- */
export interface GopQuanTri {
  duLieu: DuLieuQuanTri;
  canDay: DuLieuQuanTri;
}
export function gopQuanTri(chung: DuLieuQuanTri, may: DuLieuQuanTri): GopQuanTri {
  const thieu = <T extends { ma: string }>(chungDs: T[], mayDs: T[]): T[] => {
    const co = new Set(chungDs.map((x) => x.ma));
    return mayDs.filter((x) => x.ma && !co.has(x.ma));
  };
  const canDay: DuLieuQuanTri = {
    chuyenMuc: thieu(chung.chuyenMuc, may.chuyenMuc),
    baiViet: thieu(chung.baiViet, may.baiViet),
    suKien: thieu(chung.suKien, may.suKien),
  };
  const chuyenMuc = [...chung.chuyenMuc, ...canDay.chuyenMuc];
  return {
    canDay,
    duLieu: {
      chuyenMuc: chuyenMuc.length ? chuyenMuc : [...CHUYEN_MUC_MAC_DINH],
      baiViet: [...canDay.baiViet, ...chung.baiViet],
      suKien: [...chung.suKien, ...canDay.suKien],
    },
  };
}
export function gopQuy(
  chung: KhoanQuy[], may: KhoanQuy[],
): { duLieu: KhoanQuy[]; canDay: KhoanQuy[] } {
  const co = new Set(chung.map((x) => x.id));
  const canDay = may.filter((x) => x.id && x.soTien > 0 && !co.has(x.id));
  return { canDay, duLieu: [...canDay, ...chung] };
}

/* ---------- Đọc/ghi Supabase (lỗi -> null/false, giữ bản trên máy) ---------- */
export async function taiQuanTri(): Promise<DuLieuQuanTri | null> {
  if (!supabase) return null;
  const [cm, bv, sk] = await Promise.all([
    supabase.from('article_categories').select('*').order('created_at', { ascending: true }),
    supabase.from('articles').select('*').order('created_at', { ascending: false }).limit(1000),
    supabase.from('events').select('*').order('created_at', { ascending: true }).limit(1000),
  ]);
  if (cm.error || bv.error || sk.error) return null;
  return {
    chuyenMuc: (cm.data as Hang[]).map(chuyenMucTuHang).filter((c) => c.ma),
    baiViet: (bv.data as Hang[]).map(baiVietTuHang).filter((b) => b.ma),
    suKien: (sk.data as Hang[]).map(suKienTuHang).filter((s) => s.ma),
  };
}

async function ghi(bang: string, hang: Hang[]): Promise<boolean> {
  if (!supabase || hang.length === 0) return hang.length === 0 && Boolean(supabase);
  const { error } = await supabase.from(bang).upsert(hang, { onConflict: 'id' });
  return !error;
}
async function xoa(bang: string, ma: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from(bang).delete().eq('id', ma);
  return !error;
}

export const luuChuyenMuc = (ds: ChuyenMuc[]) => ghi('article_categories', ds.map(hangChuyenMuc));
export const xoaChuyenMuc = (ma: string) => xoa('article_categories', ma);
export const luuBaiViet = (ds: BaiViet[]) => ghi('articles', ds.map(hangBaiViet));
export const xoaBaiViet = (ma: string) => xoa('articles', ma);
export const luuSuKien = (ds: SuKien[]) => ghi('events', ds.map(hangSuKien));
export const xoaSuKien = (ma: string) => xoa('events', ma);

export async function dayQuanTri(d: DuLieuQuanTri): Promise<boolean> {
  const kq = await Promise.all([
    luuChuyenMuc(d.chuyenMuc), luuBaiViet(d.baiViet), luuSuKien(d.suKien),
  ]);
  return kq.every(Boolean);
}

export async function taiQuy(): Promise<KhoanQuy[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('fund_entries')
    .select('*').order('created_at', { ascending: false }).limit(5000);
  if (error) return null;
  return (data as Hang[]).map(khoanQuyTuHang).filter((x) => x.id && x.soTien > 0);
}
export const luuKhoanQuy = (ds: KhoanQuy[]) => ghi('fund_entries', ds.map(hangKhoanQuy));
export const xoaKhoanQuy = (ma: string) => xoa('fund_entries', ma);

/* ---------- Cờ đồng bộ lần đầu (tránh hồi sinh bản ghi đã xóa trên máy khác) ---------- */
export const KHOA_DA_DONG_BO_QUAN_TRI = 'giaphatree-da-dong-bo-quan-tri-v1';
export const KHOA_DA_DONG_BO_QUY = 'giaphatree-da-dong-bo-quy-v1';

export function daDongBoLanDau(khoa: string): boolean {
  try { return localStorage.getItem(khoa) === '1'; } catch { return false; }
}
export function danhDauDaDongBo(khoa: string): void {
  try { localStorage.setItem(khoa, '1'); } catch { /* đầy bộ nhớ: bỏ qua */ }
}
