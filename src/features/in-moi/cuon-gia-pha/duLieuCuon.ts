// Cuốn gia phả PDF (31/12/2026): dữ liệu thuần cho 5 mẫu sách A4, không React
// để test chạy thẳng bằng Node. Số liệu tính từ dữ liệu thật (buildPhaKy +
// thongKeDongToc), không bịa sự kiện; chương truyện/mốc chỉ dùng thống kê
// suy ra từ hồ sơ. Không đụng 4 luồng in phả đồ khổ lớn.
import type { Member } from '../../../types/genealogy';
import { chiNam, tenHienThiIn } from '../../../utils/genealogyRules';
import { membersForPrint } from '../../../utils/printVisibility';
import { buildPhaKy, type PhaKy } from '../phaKy';
import { CAC_PHAI, phaiCua, tenPhaiCua, thongKeDongToc, type ThongKeDongToc } from '../../cong-di-san/duLieuCong';

// ---------- 5 mẫu ----------
export type MauCuonId = 'co-dien' | 'hien-dai' | 'tap-chi' | 'tra-cuu' | 'ky-niem';

export interface MauCuon {
  id: MauCuonId;
  ten: string;
  moTa: string;
  huong: 'portrait' | 'landscape';
  /** Lề đóng sách bên trái (mm) khi in dọc; mẫu ngang dùng lề đều. */
  leTraiMm: number;
  mauChinh: string;
  mauPhu: string;
  nen: string;
  chu: string;
  fontTieuDe: string;
  fontThan: string;
}

export const CAC_MAU_CUON: MauCuon[] = [
  {
    id: 'co-dien', ten: 'Mẫu 1 · Cổ điển trang trọng',
    moTa: 'A4 dọc, lề đóng sách 22mm, đỏ son – vàng đồng trên nền kem, viền sen/Đông Sơn tối giản, lời văn truyền thống (Thủy tổ, Trưởng nam, Chính thất…).',
    huong: 'portrait', leTraiMm: 22, mauChinh: '#8B1E1E', mauPhu: '#B89242', nen: '#FAF4E6', chu: '#2B2118',
    fontTieuDe: "'Playfair Display', 'Noto Serif', serif", fontThan: "'Noto Serif', Georgia, serif",
  },
  {
    id: 'hien-dai', ten: 'Mẫu 2 · Hiện đại tối giản',
    moTa: 'A4 dọc, nhiều khoảng trắng, than chì – xanh rêu, thẻ thành viên gọn gàng dễ đọc.',
    huong: 'portrait', leTraiMm: 18, mauChinh: '#2F3A33', mauPhu: '#5B7553', nen: '#FFFFFF', chu: '#23272B',
    fontTieuDe: "'Be Vietnam Pro', system-ui, sans-serif", fontThan: "'Be Vietnam Pro', system-ui, sans-serif",
  },
  {
    id: 'tap-chi', ten: 'Mẫu 3 · Tạp chí di sản',
    moTa: 'A4 dọc, ngà – nâu đất, kể chuyện dòng họ bằng số liệu thật: các mốc đời, phái, người trường thọ.',
    huong: 'portrait', leTraiMm: 18, mauChinh: '#6B4226', mauPhu: '#A97C50', nen: '#FBF6EC', chu: '#33261A',
    fontTieuDe: "'Lora', 'Noto Serif', serif", fontThan: "'Be Vietnam Pro', system-ui, sans-serif",
  },
  {
    id: 'tra-cuu', ten: 'Mẫu 4 · Tóm tắt tra cứu nhanh',
    moTa: 'A4 dọc đen trắng tiết kiệm mực, bảng danh mục gọn, đánh dấu người thiếu tên/năm sinh/năm mất, phụ lục lịch giỗ âm.',
    huong: 'portrait', leTraiMm: 14, mauChinh: '#111111', mauPhu: '#555555', nen: '#FFFFFF', chu: '#111111',
    fontTieuDe: "'Be Vietnam Pro', system-ui, sans-serif", fontThan: "'Be Vietnam Pro', system-ui, sans-serif",
  },
  {
    id: 'ky-niem', ten: 'Mẫu 5 · Ấn phẩm kỷ niệm song hành Phả đồ',
    moTa: 'A4 ngang, bìa xanh navy – vàng cát, sơ đồ cây ngang theo phái đặt cạnh tiểu sử từng phái.',
    huong: 'landscape', leTraiMm: 16, mauChinh: '#1B2A4A', mauPhu: '#C9A96E', nen: '#F7F3EA', chu: '#1E2430',
    fontTieuDe: "'Merriweather', 'Noto Serif', serif", fontThan: "'Inter', 'Be Vietnam Pro', system-ui, sans-serif",
  },
];

export const MAU_MAC_DINH: MauCuonId = 'co-dien';
export const mauTheoId = (id: MauCuonId): MauCuon => CAC_MAU_CUON.find((m) => m.id === id) ?? CAC_MAU_CUON[0];

// ---------- Bìa (mặc định đúng lời anh Lê chốt, sửa được trên giao diện) ----------
export interface BiaCuon { tieuDe: string; phuDe: string }
export const BIA_MAC_DINH: BiaCuon = {
  tieuDe: 'CUỐN GIA PHẢ DÒNG TỘC HỌ MÃ',
  phuDe: 'Thôn Khuổi Phầy, Hải Yến, Cao Lộc, Lạng Sơn',
};

// ---------- Chương ----------
export type ChuongId = 'bia' | 'loi-tua' | 'thong-ke' | 'danh-sach' | 'chi-tiet' | 'lich-gio';
export const CAC_CHUONG: { id: ChuongId; ten: string; moTa: string }[] = [
  { id: 'bia', ten: 'Trang bìa', moTa: 'Tiêu đề và địa danh sửa được ở cột tùy chỉnh.' },
  { id: 'loi-tua', ten: 'Lời tựa / Giới thiệu', moTa: 'Giới thiệu cuốn sách và mục lục các chương đã bật.' },
  { id: 'thong-ke', ten: 'Thống kê dòng tộc', moTa: 'Tổng số người, các đời, từng phái, người trường thọ (tính từ dữ liệu).' },
  { id: 'danh-sach', ten: 'Danh sách theo đời / phái', moTa: 'Bảng danh mục toàn bộ người trong sách.' },
  { id: 'chi-tiet', ten: 'Chi tiết thành viên', moTa: 'Từng người theo đời: bố mẹ, vợ/chồng, con, năm sinh/mất, ngày giỗ.' },
  { id: 'lich-gio', ten: 'Lịch giỗ / Phụ lục', moTa: 'Ngày giỗ âm lịch xếp theo tháng và danh sách thông tin còn thiếu.' },
];
export type ChonChuong = Record<ChuongId, boolean>;
export const CHUONG_MAC_DINH: ChonChuong = {
  bia: true, 'loi-tua': true, 'thong-ke': true, 'danh-sach': true, 'chi-tiet': true, 'lich-gio': true,
};

// ---------- Dòng dữ liệu của cuốn sách ----------
export interface DongDanhMuc {
  stt: number; id: string; ten: string; doi: number; phai: string;
  namSinh: string; namMat: string; gio: string; daMat: boolean;
  /** Mục còn thiếu: "tên", "năm sinh", "năm mất". */
  thieu: string[];
}

export interface DongGio {
  id: string; ten: string; doi: number; ngay: number; thang: number; gio: string; namMat: string;
}

export interface NguoiTruongTho { id: string; ten: string; doi: number; namSinh: number; namMat: number | null; tuoi: number; conSong: boolean }

export interface DuLieuCuon {
  sach: PhaKy;
  tk: ThongKeDongToc;
  danhMuc: DongDanhMuc[];
  lichGio: DongGio[];
  thieuThongTin: DongDanhMuc[];
  truongTho: NguoiTruongTho[];
  /** Các mốc suy từ dữ liệu thật (không bịa sự kiện ngoài hồ sơ). */
  cacMoc: string[];
  soCoDiaChi: number;
  theoId: Map<string, Member>;
}

const namSo = (v: string): number | null => {
  const m = /(\d{4})/.exec(chiNam(v));
  return m ? Number(m[1]) : null;
};

/** Mục còn thiếu cho mẫu tra cứu: tên trống, thiếu năm sinh, đã mất mà thiếu năm mất. */
export function thieuCuaDong(m: Pick<Member, 'ho_ten' | 'nam_sinh' | 'ngay_mat' | 'trang_thai'>): string[] {
  const thieu: string[] = [];
  if (!String(m.ho_ten || '').trim()) thieu.push('tên');
  if (!namSo(m.nam_sinh)) thieu.push('năm sinh');
  if (m.trang_thai === 'da_mat' && !namSo(m.ngay_mat)) thieu.push('năm mất');
  return thieu;
}

/** Ngày giỗ âm "12/3" (có thể kèm năm) -> {ngay, thang}; không đọc được -> null. */
export function docNgayGioAm(v: string): { ngay: number; thang: number } | null {
  const m = /(\d{1,2})\s*[/-]\s*(\d{1,2})/.exec(String(v || ''));
  if (!m) return null;
  const ngay = Number(m[1]); const thang = Number(m[2]);
  if (ngay < 1 || ngay > 30 || thang < 1 || thang > 12) return null;
  return { ngay, thang };
}

/** Nhãn truyền thống mẫu 1, chỉ khi dữ liệu cho phép xác định. */
export function nhanTruyenThong(m: Member): string {
  if (m.vai_tro === 'xuat_dinh' && m.doi === 1) return 'Thủy tổ';
  if (m.vai_tro === 'vo_dau' && m.doi === 1 && m.id_chong) return 'Phu nhân Thủy tổ';
  if (m.vai_tro === 'vo_dau') return (m.thu_tu || 1) <= 1 ? 'Chính thất' : 'Kế thất';
  if (m.gioi_tinh === 'Nam') return (m.thu_tu || 0) === 1 ? 'Trưởng nam' : 'Thứ nam';
  return (m.thu_tu || 0) === 1 ? 'Trưởng nữ' : 'Thứ nữ';
}

export function dungDuLieuCuon(allMembers: Member[], namNay = new Date().getFullYear()): DuLieuCuon {
  const members = membersForPrint(allMembers);
  const theoId = new Map(members.map((m) => [m.id, m]));
  const sach = buildPhaKy(allMembers);
  const tk = thongKeDongToc(allMembers);

  const xep = [...members].sort((a, b) =>
    (a.doi || 999) - (b.doi || 999) || (a.thu_tu || 999) - (b.thu_tu || 999) || a.ho_ten.localeCompare(b.ho_ten, 'vi'));
  const danhMuc: DongDanhMuc[] = xep.map((m, i) => ({
    stt: i + 1,
    id: m.id,
    ten: tenHienThiIn(m.ho_ten, m.doi) || '(chưa ghi tên)',
    doi: m.doi,
    phai: tenPhaiCua(m, theoId) ?? (m.doi >= 5 ? 'Chưa nối phái' : '—'),
    namSinh: chiNam(m.nam_sinh),
    namMat: chiNam(m.ngay_mat),
    gio: String(m.ngay_gio_am || '').trim(),
    daMat: m.trang_thai === 'da_mat',
    thieu: thieuCuaDong(m),
  }));

  const lichGio: DongGio[] = members
    .flatMap((m) => {
      const g = docNgayGioAm(m.ngay_gio_am);
      return g ? [{
        id: m.id, ten: tenHienThiIn(m.ho_ten, m.doi), doi: m.doi,
        ngay: g.ngay, thang: g.thang, gio: `${g.ngay}/${g.thang}`, namMat: chiNam(m.ngay_mat),
      }] : [];
    })
    .sort((a, b) => a.thang - b.thang || a.ngay - b.ngay || a.doi - b.doi || a.ten.localeCompare(b.ten, 'vi'));

  const truongTho: NguoiTruongTho[] = members
    .flatMap((m) => {
      const ns = namSo(m.nam_sinh);
      if (!ns) return [];
      const nm = namSo(m.ngay_mat);
      const conSong = m.trang_thai !== 'da_mat';
      const tuoi = (conSong ? namNay : nm ?? 0) - ns;
      if (tuoi < 80 || tuoi > 125) return [];
      return [{ id: m.id, ten: tenHienThiIn(m.ho_ten, m.doi), doi: m.doi, namSinh: ns, namMat: conSong ? null : nm, tuoi, conSong }];
    })
    .sort((a, b) => b.tuoi - a.tuoi)
    .slice(0, 12);

  const cacMoc: string[] = [];
  const somNhat = members
    .map((m) => ({ m, ns: namSo(m.nam_sinh) }))
    .filter((x): x is { m: Member; ns: number } => x.ns !== null)
    .sort((a, b) => a.ns - b.ns)[0];
  if (somNhat) cacMoc.push(`Năm sinh sớm nhất ghi trong phả: ${somNhat.ns} (${tenHienThiIn(somNhat.m.ho_ten, somNhat.m.doi)}, đời ${somNhat.m.doi}).`);
  if (tk.soDoi > 0) cacMoc.push(`Dòng tộc hiện ghi ${tk.soDoi} đời (đời ${tk.doiDau} đến đời ${tk.doiCuoi}), tổng ${tk.tong} người: ${tk.conSong} còn sống, ${tk.daMat} đã mất.`);
  const phaiLon = [...tk.theoPhai].filter((p) => p.ma !== 'chung').sort((a, b) => b.tong - a.tong)[0];
  if (phaiLon && phaiLon.tong > 0) {
    const cu = CAC_PHAI.find((p) => p.ma === phaiLon.ma);
    cacMoc.push(`Từ đời 5 dòng họ chia ${CAC_PHAI.length} phái (${CAC_PHAI.map((p) => p.ten).join(', ')}); ${phaiLon.ten}${cu ? ` (cụ ${cu.cu})` : ''} đông nhất với ${phaiLon.tong} người.`);
  }
  if (truongTho.length > 0) cacMoc.push(`Người trường thọ nhất ghi trong phả: ${truongTho[0].ten} (đời ${truongTho[0].doi}), ${truongTho[0].tuoi} tuổi${truongTho[0].conSong ? ' và còn sống' : ''}.`);
  if (lichGio.length > 0) cacMoc.push(`Phả ghi ${lichGio.length} ngày giỗ âm lịch; lịch giỗ đầy đủ ở phụ lục cuối sách.`);
  const soCoDiaChi = members.filter((m) => String(m.dia_chi || '').trim()).length;
  cacMoc.push(soCoDiaChi > 0
    ? `Hồ sơ có ghi nơi cư trú của ${soCoDiaChi} người; cuốn sách không in địa chỉ riêng từng nhà, con cháu tra trong ứng dụng khi cần liên hệ.`
    : 'Hồ sơ chưa ghi nơi cư trú/di cư của con cháu; chương này chỉ kể bằng số liệu đời – phái – trường thọ đã có trong phả, không suy đoán thêm.');

  return {
    sach, tk, danhMuc, lichGio,
    thieuThongTin: danhMuc.filter((d) => d.thieu.length > 0),
    truongTho, cacMoc, soCoDiaChi, theoId,
  };
}

/** Số người từng phái theo đời (cho sơ đồ ngang mẫu 5 và bảng thống kê). */
export function demPhaiTheoDoi(members: Member[]): { ten: string; cu: string; tong: number; theoDoi: Map<number, number> }[] {
  const ms = membersForPrint(members);
  const byId = new Map(ms.map((m) => [m.id, m]));
  return CAC_PHAI.map((p) => {
    const theoDoi = new Map<number, number>();
    let tong = 0;
    for (const m of ms) {
      if (phaiCua(m, byId) !== p.ma) continue;
      tong += 1;
      theoDoi.set(m.doi, (theoDoi.get(m.doi) ?? 0) + 1);
    }
    return { ten: p.ten, cu: p.cu, tong, theoDoi };
  });
}
