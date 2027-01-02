// In sổ gia phả (theo family-app) — luồng in độc lập thứ 6, port cấu trúc sổ
// của lecong12/family-app (public/js/clan-book-pdf-export.jsx +
// pdf-clan-book-options.mjs + utils/clan-book-content.js) sang giaphatree:
// bìa nâu sẫm, mục lục, lời nói đầu / phả ký / ngoại phả / phụ khảo (nội dung
// sửa được), thống kê, sơ đồ phả hệ, cây thư mục, phả hệ theo đời (đời >
// phái > gia đình "Con của…" > thẻ người, vợ trong mục chồng), dâu và rể,
// hồ sơ thành viên, phụ lục người đã khuất. Khác family-app: xuất qua hộp in
// trình duyệt (như luồng cuốn gia phả) thay vì @react-pdf/renderer, dữ liệu
// thật họ Lê Công (NGÀI ĐẦU HỌ, phái Nhất/Nhì/Ba/Bốn từ đời 5).
// File này chỉ tính toán (không React) để test chạy thẳng bằng Node.
import type { Member } from '../../../types/genealogy';
import { chiNam, tenHienThiIn } from '../../../utils/genealogyRules';
import { membersForPrint } from '../../../utils/printVisibility';
import { buildPhaKy, dongNam, type PhaKy, type PhaKyMuc } from '../phaKy';
import { CAC_PHAI, phaiCua, tenPhaiCua, thongKeDongToc, type ThongKeDongToc } from '../../cong-di-san/duLieuCong';

// ---------- Nội dung sổ sửa được (port clan-book-content.js) ----------
export interface NoiDungSo {
  preface: string;
  history: string;
  ngoaiPha: string;
  phuKhao: string;
  familyName: string;
  location: string;
  ancestralHall: string;
  ancestorAnniversary: string;
  chiefName: string;
  compilers: string;
  compiledYear: string;
}

/** Giới hạn ký tự đúng như CLAN_BOOK_CONTENT_LIMITS của family-app. */
export const GIOI_HAN_NOI_DUNG: Record<keyof NoiDungSo, number> = {
  preface: 6000,
  history: 12000,
  ngoaiPha: 12000,
  phuKhao: 12000,
  familyName: 100,
  location: 200,
  ancestralHall: 200,
  ancestorAnniversary: 100,
  chiefName: 160,
  compilers: 500,
  compiledYear: 12,
};

export const NOI_DUNG_MAC_DINH: NoiDungSo = {
  preface: '',
  history: '',
  ngoaiPha: '',
  phuKhao: '',
  familyName: 'HỌ LÊ CÔNG',
  location: '',
  ancestralHall: '',
  ancestorAnniversary: '',
  chiefName: '',
  compilers: '',
  compiledYear: '',
};

/** Chuẩn hoá như normalizeClanBookContent: bỏ ký tự NUL, cắt theo giới hạn. */
export function chuanHoaNoiDung(input: Partial<NoiDungSo> | null | undefined): NoiDungSo {
  const out = { ...NOI_DUNG_MAC_DINH };
  if (!input || typeof input !== 'object') return out;
  for (const key of Object.keys(GIOI_HAN_NOI_DUNG) as (keyof NoiDungSo)[]) {
    const v = input[key];
    if (typeof v === 'string') out[key] = v.replace(/\0/g, '').trim().slice(0, GIOI_HAN_NOI_DUNG[key]);
  }
  return out;
}

// ---------- Các phần của sổ (port SECTIONS + tùy chọn bật/tắt) ----------
export type PhanSoId =
  | 'bia' | 'muc-luc' | 'gioi-thieu' | 'thong-ke' | 'so-do'
  | 'cay-thu-muc' | 'pha-he' | 'dau-re' | 'ho-so' | 'phu-luc';

export const CAC_PHAN_SO: { id: PhanSoId; ten: string; moTa: string }[] = [
  { id: 'bia', ten: 'Bìa', moTa: 'Bìa nâu sẫm “PHẢ HỆ DÒNG HỌ — GIA PHẢ …” như family-app.' },
  { id: 'muc-luc', ten: 'Mục lục', moTa: 'Mục lục sổ gia phả kèm số trang ước tính từng phần.' },
  { id: 'gioi-thieu', ten: 'Lời nói đầu, phả ký, ngoại phả, phụ khảo', moTa: 'Bốn bài viết sửa được ở cột Nội dung sổ; để trống thì in lời nói đầu mặc định từ số liệu thật.' },
  { id: 'thong-ke', ten: 'Thống kê', moTa: 'Tổng thành viên, thế hệ, chi/phái, nam/nữ, người có ngày mất.' },
  { id: 'so-do', ten: 'Sơ đồ phả hệ', moTa: 'Sơ đồ rút gọn NGÀI ĐẦU HỌ → đời 1–4 → 4 phái từ đời 5 (cây đầy đủ xem 4 bản in phả đồ khổ lớn).' },
  { id: 'cay-thu-muc', ten: 'Cây thư mục', moTa: 'Danh sách theo đời > phái > gia đình, thụt lề theo đời, vợ ghi dưới chồng.' },
  { id: 'pha-he', ten: 'Phả hệ theo đời', moTa: 'Thẻ từng người theo đời > phái > gia đình: giới tính, phái, sinh/mất, con, vợ trong mục chồng.' },
  { id: 'dau-re', ten: 'Dâu và rể', moTa: 'Các cặp vợ chồng ghi trong phả: dâu về họ và rể của con gái.' },
  { id: 'ho-so', ten: 'Hồ sơ thành viên', moTa: 'Hồ sơ cuộc đời của người có ghi chú/nghề nghiệp/học vị/thành tích (không in điện thoại, địa chỉ).' },
  { id: 'phu-luc', ten: 'Phụ lục người đã khuất', moTa: 'Danh sách người đã mất kèm năm sinh/mất và ngày giỗ âm.' },
];

export type ChonPhanSo = Record<PhanSoId, boolean>;
export const PHAN_MAC_DINH: ChonPhanSo = {
  bia: true, 'muc-luc': true, 'gioi-thieu': true, 'thong-ke': true, 'so-do': true,
  'cay-thu-muc': true, 'pha-he': true, 'dau-re': true, 'ho-so': true, 'phu-luc': true,
};

export type FontSo = 'serif' | 'sans';

// ---------- Hàm trình bày port từ family-app ----------
const SO_LA_MA: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
  [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

/** "ĐỜI THỨ V" (port formatRegisterGenerationHeading). */
export function tieuDeDoi(doi: number, tiep = false): string {
  if (!doi || doi < 1 || doi > 3999) return tiep ? 'CHƯA RÕ ĐỜI (TIẾP)' : 'CHƯA RÕ ĐỜI';
  let n = doi;
  let roman = '';
  for (const [v, s] of SO_LA_MA) while (n >= v) { roman += s; n -= v; }
  return `ĐỜI THỨ ${roman}${tiep ? ' (TIẾP)' : ''}`;
}

/** "trưởng Lê Công A; thứ 2 Lê Công B" (port formatRegisterChildren). */
export function dinhDangCon(con: { hoTen: string; thuTu: number }[]): string {
  return con
    .map((c, i) => {
      const order = Number.isFinite(c.thuTu) && c.thuTu > 0 ? c.thuTu : i + 1;
      return `${order === 1 ? 'trưởng' : `thứ ${order}`} ${c.hoTen || 'Chưa rõ tên'}`;
    })
    .join('; ');
}

/** Cắt bài viết dài thành đoạn ~1800 ký tự (port chunkText). */
export function catDoanVan(text: string, maxLength = 1800): string[] {
  const remaining = String(text || '').trim();
  const chunks: string[] = [];
  let offset = 0;
  while (offset < remaining.length) {
    let end = Math.min(offset + maxLength, remaining.length);
    if (end < remaining.length) {
      const boundary = remaining.lastIndexOf(' ', end);
      if (boundary > offset + maxLength * 0.6) end = boundary;
    }
    chunks.push(remaining.slice(offset, end).trim());
    offset = end;
    while (remaining[offset] === ' ') offset += 1;
  }
  return chunks;
}

export interface TrangGioiThieu { tieuDe: string; doan: string[] }

/** Bốn bài mở đầu (port createIntroductionPages); trống hết thì 1 trang lời nói đầu mặc định. */
export function cacTrangGioiThieu(noiDung: NoiDungSo): TrangGioiThieu[] {
  const trang: TrangGioiThieu[] = [];
  const bai: [string, string][] = [
    ['LỜI NÓI ĐẦU', noiDung.preface],
    ['PHẢ KÝ - LỊCH SỬ DÒNG HỌ', noiDung.history],
    ['NGOẠI PHẢ', noiDung.ngoaiPha],
    ['PHỤ KHẢO', noiDung.phuKhao],
  ];
  for (const [tieuDe, text] of bai) {
    for (const chunk of catDoanVan(text)) {
      trang.push({
        tieuDe,
        doan: chunk.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean),
      });
    }
  }
  if (!trang.length) trang.push({ tieuDe: 'LỜI NÓI ĐẦU', doan: [] });
  return trang;
}

// ---------- Dữ liệu sổ ----------
export interface MucSo {
  muc: PhaKyMuc;
  phai: string;
  gioiTinh: string;
  /** Số thứ tự anh chị em trong gia đình (huy hiệu tròn như family-app). */
  thuTuAnhEm: number;
  /** Dòng "Con: trưởng …; thứ 2 …" hoặc ''. */
  conNhan: string;
}

export interface NhomGiaDinhSo { nhan: string; tongCon: number; muc: MucSo[] }
export interface NhomPhaiSo { ten: string; tong: number; giaDinh: NhomGiaDinhSo[] }
export interface NhomDoiSo { doi: number; tieuDe: string; tong: number; nhanh: NhomPhaiSo[] }

export interface CapDauRe { id: string; trai: string; gai: string; loai: 'dau' | 're'; doi: number }
export interface HoSoSo {
  id: string; ten: string; doi: number; phai: string; sinhMat: string;
  chaMe: string; voChong: string; ngheNghiep: string; noiDung: string[];
}
export interface DongPhuLuc { id: string; ten: string; doi: number; phai: string; sinhMat: string; gio: string }
export interface SoDoPhaiSo { ten: string; cu: string; tong: number; theoDoi: [number, number][] }

export interface DuLieuSo {
  sach: PhaKy;
  tk: ThongKeDongToc;
  /** Nhóm đời > phái > gia đình dùng chung cho Cây thư mục và Phả hệ. */
  nhom: NhomDoiSo[];
  tongMuc: number;
  /** Mỗi suất (mục) một trang notebook như getSortedBookPages family-app:
      đời tăng dần > phái Nhất→Bốn > gia đình > thứ tự anh em. Gần 800 trang. */
  trangSuot: MucSo[];
  /** Suất sổ Phục lục Phụ ý như getSortedBookPages family-app: chỉ nam
      huyết thống (xuat_dinh, Nam, đời 1 hoặc có Cha/mẹ; con rể/vợ/con gái
      không có trang riêng), sắp Đời > Phái > chuỗi thứ tự tổ tiên.
      Dữ liệu 999 người: 464 suất + bìa + bìa sau = 466 trang như video. */
  trangSuat: MucSo[];
  dauRe: CapDauRe[];
  hoSo: HoSoSo[];
  phuLuc: DongPhuLuc[];
  soDoPhai: SoDoPhaiSo[];
  /** Tên NGÀI ĐẦU HỌ (mục đời 1 đầu tiên) và số người đời 1–4. */
  tenDauHo: string;
  soNguoiDoi14: number;
  thongKe: [string, number][];
  theoId: Map<string, Member>;
}

const nhanPhai = (m: Member, byId: Map<string, Member>): string =>
  tenPhaiCua(m, byId) ?? (m.doi >= 5 ? 'Chưa nối phái' : 'Chưa phân phái');

/**
 * Thứ tự sắp xếp trên từng trang in, áp dụng giống hệt comparePdfMembers của
 * family-app (public/js/pdf-family-data.mjs): đời tăng dần (chưa rõ đời xếp
 * cuối) > phái (comparePdfBranches, phái Nhất→Bốn, chưa nối xếp cuối) >
 * thứ tự anh em (có thứ tự xếp trước, thiếu thứ tự xếp cuối) > họ tên A–Z
 * tiếng Việt. Dùng cho mọi trang: cây thư mục, phả hệ, dâu/rể, hồ sơ, phụ lục.
 */
export function soSanhThanhVienSo(a: Member, b: Member, byId: Map<string, Member>): number {
  const doiA = a.doi > 0 ? a.doi : Number.MAX_SAFE_INTEGER;
  const doiB = b.doi > 0 ? b.doi : Number.MAX_SAFE_INTEGER;
  if (doiA !== doiB) return doiA - doiB;
  const rankPhai = (m: Member) => {
    const i = CAC_PHAI.findIndex((x) => x.ten === nhanPhai(m, byId));
    return i === -1 ? CAC_PHAI.length : i;
  };
  const phaiOrder = rankPhai(a) - rankPhai(b);
  if (phaiOrder) return phaiOrder;
  const thuTuA = Number.isFinite(a.thu_tu) && a.thu_tu > 0 ? a.thu_tu : null;
  const thuTuB = Number.isFinite(b.thu_tu) && b.thu_tu > 0 ? b.thu_tu : null;
  if (thuTuA !== null || thuTuB !== null) {
    if (thuTuA === null) return 1;
    if (thuTuB === null) return -1;
    if (thuTuA !== thuTuB) return thuTuA - thuTuB;
  }
  return String(a.ho_ten || '').localeCompare(String(b.ho_ten || ''), 'vi');
}

export function dungDuLieuSo(allMembers: Member[]): DuLieuSo {
  const members = membersForPrint(allMembers);
  const byId = new Map(members.map((m) => [m.id, m]));
  const sach = buildPhaKy(allMembers);
  const tk = thongKeDongToc(allMembers);

  // Nhóm đời > phái > gia đình (port phần gom registerGroups của family-app,
  // nhưng vợ nằm trong mục chồng theo chốt giaphatree nên không có thẻ riêng).
  const nhom: NhomDoiSo[] = sach.cacDoi.map((d) => {
    const nhanhMap = new Map<string, NhomPhaiSo>();
    const giaDinhMap = new Map<string, NhomGiaDinhSo>();
    for (const muc of d.muc) {
      const goc = byId.get(muc.id);
      const phai = goc ? nhanPhai(goc, byId) : 'Chưa phân phái';
      if (!nhanhMap.has(phai)) nhanhMap.set(phai, { ten: phai, tong: 0, giaDinh: [] });
      const nhanh = nhanhMap.get(phai)!;
      const nhanGiaDinh = muc.bo || muc.me
        ? `Con của ${muc.bo ? `ông ${muc.bo.hoTen}` : 'chưa rõ cha'} và ${muc.me ? `bà ${muc.me.hoTen}` : 'chưa rõ mẹ'}`
        : 'Cha mẹ chưa cập nhật';
      const khoaGiaDinh = `${phai}\u0000${muc.bo?.id ?? ''}\u0000${muc.me?.id ?? ''}\u0000${nhanGiaDinh}`;
      if (!giaDinhMap.has(khoaGiaDinh)) {
        const gd: NhomGiaDinhSo = { nhan: nhanGiaDinh, tongCon: 0, muc: [] };
        giaDinhMap.set(khoaGiaDinh, gd);
        nhanh.giaDinh.push(gd);
      }
      const gd = giaDinhMap.get(khoaGiaDinh)!;
      const con = [...muc.conTrai, ...muc.conGai].map((c) => ({
        hoTen: c.hoTen,
        thuTu: byId.get(c.id)?.thu_tu ?? 0,
      }));
      gd.muc.push({
        muc,
        phai,
        gioiTinh: goc?.gioi_tinh === 'Nu' ? 'Nữ' : 'Nam',
        thuTuAnhEm: goc && goc.thu_tu > 0 ? goc.thu_tu : gd.muc.length + 1,
        conNhan: dinhDangCon(con),
      });
      gd.tongCon = gd.muc.length;
      nhanh.tong += 1 + muc.vo.length;
    }
    // Phái Nhất → Bốn đúng thứ tự, "Chưa phân/nối phái" xuống cuối.
    const thuTuPhai = (ten: string) => {
      const i = CAC_PHAI.findIndex((p) => p.ten === ten);
      return i === -1 ? CAC_PHAI.length : i;
    };
    for (const nhanh of nhanhMap.values()) {
      for (const gd of nhanh.giaDinh) {
        gd.muc.sort((x, y) => {
          const mx = byId.get(x.muc.id); const my = byId.get(y.muc.id);
          return mx && my ? soSanhThanhVienSo(mx, my, byId) : 0;
        });
      }
      nhanh.giaDinh.sort((x, y) => {
        const mx = x.muc[0] && byId.get(x.muc[0].muc.id);
        const my = y.muc[0] && byId.get(y.muc[0].muc.id);
        return mx && my ? soSanhThanhVienSo(mx, my, byId) : 0;
      });
    }
    const nhanh = [...nhanhMap.values()].sort((a, b) => thuTuPhai(a.ten) - thuTuPhai(b.ten));
    return { doi: d.doi, tieuDe: tieuDeDoi(d.doi), tong: d.soNguoi, nhanh };
  });
  const tongMuc = nhom.reduce((s, d) => s + d.nhanh.reduce((x, n) => x + n.giaDinh.reduce((y, g) => y + g.muc.length, 0), 0), 0);
  const trangSuot = nhom.flatMap((d) => d.nhanh.flatMap((n) => n.giaDinh.flatMap((g) => g.muc)));

  // Suất nam huyết thống (getSortedBookPages family-app): gender Nam +
  // (gốc hoặc có fid/mid). Ở giaphatree: vai_tro xuat_dinh (loại con_re,
  // vo_dau, con_gai), gioi_tinh Nam, đời 1 hoặc có id_bo/id_me.
  const chuoiToTien = (m: Member): number[] => {
    const chuoi: number[] = [];
    let cur: Member | undefined = m;
    const daTham = new Set<string>();
    while (cur && chuoi.length < 10 && !daTham.has(cur.id)) {
      daTham.add(cur.id);
      chuoi.unshift(Number.isFinite(cur.thu_tu) && cur.thu_tu > 0 ? cur.thu_tu : 999);
      const chaId: string = cur.id_bo || cur.id_me || '';
      cur = chaId ? byId.get(chaId) : undefined;
    }
    return chuoi;
  };
  const rankPhaiSuat = (m: Member) => {
    const i = CAC_PHAI.findIndex((x) => x.ten === nhanPhai(m, byId));
    return i === -1 ? -1 : i + 1; // gốc/chưa phân phái = 0 như branch '0'
  };
  const mucTheoIdSuat = new Map(trangSuot.map((m) => [m.muc.id, m]));
  const trangSuat = members
    .filter((m) => m.vai_tro === 'xuat_dinh' && m.gioi_tinh === 'Nam'
      && (m.doi === 1 || m.id_bo || m.id_me) && mucTheoIdSuat.has(m.id))
    .sort((a, b) => {
      const doi = (a.doi > 0 ? a.doi : 999) - (b.doi > 0 ? b.doi : 999);
      if (doi) return doi;
      const phai = rankPhaiSuat(a) - rankPhaiSuat(b);
      if (phai) return phai;
      const ca = chuoiToTien(a); const cb = chuoiToTien(b);
      for (let i = 0; i < Math.max(ca.length, cb.length); i += 1) {
        if (ca[i] === undefined) return -1;
        if (cb[i] === undefined) return 1;
        if (ca[i] !== cb[i]) return ca[i] - cb[i];
      }
      return 0;
    })
    .map((m) => mucTheoIdSuat.get(m.id)!);

  // Dâu và rể: dâu là vo_dau có chồng trong phả; rể ghi ở thong_tin_chong của con gái.
  const dauReKemNguoi: { cap: CapDauRe; nguoi: Member }[] = [];
  for (const m of members) {
    if (m.vai_tro === 'vo_dau' && m.id_chong && byId.has(m.id_chong)) {
      dauReKemNguoi.push({ nguoi: byId.get(m.id_chong)!, cap: {
        id: `dau-${m.id}`,
        trai: tenHienThiIn(byId.get(m.id_chong)!.ho_ten, m.doi),
        gai: tenHienThiIn(m.ho_ten, m.doi),
        loai: 'dau',
        doi: m.doi,
      } });
    } else if (m.vai_tro === 'con_gai' && String(m.thong_tin_chong || '').trim()) {
      dauReKemNguoi.push({ nguoi: m, cap: {
        id: `re-${m.id}`,
        trai: String(m.thong_tin_chong).trim(),
        gai: tenHienThiIn(m.ho_ten, m.doi),
        loai: 're',
        doi: m.doi,
      } });
    }
  }
  const dauRe = dauReKemNguoi
    .sort((a, b) => soSanhThanhVienSo(a.nguoi, b.nguoi, byId))
    .map((x) => x.cap);

  // Hồ sơ thành viên: chỉ người có nội dung cuộc đời (port điều kiện profiles).
  const mucTheoId = new Map<string, PhaKyMuc>();
  for (const d of sach.cacDoi) for (const muc of d.muc) mucTheoId.set(muc.id, muc);
  const hoSo: HoSoSo[] = members
    .filter((m) => [m.ghi_chu, m.nghe_nghiep, m.hoc_vi, m.hoc_ham, m.giai_thuong]
      .some((v) => String(v || '').trim()))
    .sort((a, b) => soSanhThanhVienSo(a, b, byId))
    .map((m) => {
      const muc = mucTheoId.get(m.id);
      const noiDung: string[] = [];
      if (String(m.ghi_chu || '').trim()) noiDung.push(String(m.ghi_chu).trim());
      const hocVan = [m.hoc_vi, m.hoc_ham].map((v) => String(v || '').trim()).filter(Boolean).join(' · ');
      if (hocVan) noiDung.push(`Học vấn: ${hocVan}.`);
      if (String(m.giai_thuong || '').trim()) noiDung.push(`Thành tích/giải thưởng: ${String(m.giai_thuong).trim()}.`);
      if (String(m.noi_an_tang || '').trim()) noiDung.push(`An táng tại ${String(m.noi_an_tang).trim()}.`);
      return {
        id: m.id,
        ten: tenHienThiIn(m.ho_ten, m.doi) || 'Chưa rõ tên',
        doi: m.doi,
        phai: nhanPhai(m, byId),
        sinhMat: dongNam({
          namSinh: chiNam(m.nam_sinh), namMat: chiNam(m.ngay_mat), daMat: m.trang_thai === 'da_mat',
        }) || 'Chưa rõ',
        chaMe: muc && (muc.bo || muc.me)
          ? [muc.bo?.hoTen, muc.me?.hoTen].filter(Boolean).join(' / ')
          : 'Chưa cập nhật',
        voChong: muc && muc.vo.length
          ? muc.vo.map((v) => v.hoTen).join(', ')
          : m.vai_tro === 'vo_dau' && m.id_chong && byId.has(m.id_chong)
            ? tenHienThiIn(byId.get(m.id_chong)!.ho_ten, m.doi)
            : String(m.thong_tin_chong || '').trim() || 'Chưa cập nhật',
        ngheNghiep: String(m.nghe_nghiep || '').trim() || 'Chưa cập nhật',
        noiDung,
      };
    });

  const phuLuc: DongPhuLuc[] = members
    .filter((m) => m.trang_thai === 'da_mat')
    .sort((a, b) => soSanhThanhVienSo(a, b, byId))
    .map((m) => ({
      id: m.id,
      ten: tenHienThiIn(m.ho_ten, m.doi) || 'Chưa rõ tên',
      doi: m.doi,
      phai: nhanPhai(m, byId),
      sinhMat: dongNam({
        namSinh: chiNam(m.nam_sinh), namMat: chiNam(m.ngay_mat), daMat: true,
      }) || 'Chưa rõ',
      gio: String(m.ngay_gio_am || '').trim(),
    }));

  const soDoPhai: SoDoPhaiSo[] = CAC_PHAI.map((p) => {
    const theoDoi = new Map<number, number>();
    let tong = 0;
    for (const m of members) {
      if (phaiCua(m, byId) !== p.ma) continue;
      tong += 1;
      theoDoi.set(m.doi, (theoDoi.get(m.doi) ?? 0) + 1);
    }
    return { ten: p.ten, cu: p.cu, tong, theoDoi: [...theoDoi.entries()].sort((a, b) => a[0] - b[0]) };
  });

  const soPhaiCoNguoi = soDoPhai.filter((p) => p.tong > 0).length;
  const coNgayMat = members.filter((m) => m.trang_thai === 'da_mat' && chiNam(m.ngay_mat)).length;
  const thongKe: [string, number][] = [
    ['Tổng số thành viên', tk.tong],
    ['Số thế hệ đã ghi nhận', tk.soDoi],
    ['Số chi/phái đã ghi nhận', soPhaiCoNguoi],
    ['Nam', tk.nam],
    ['Nữ', tk.nu],
    ['Có ngày mất trong hồ sơ', coNgayMat],
  ];

  return {
    sach, tk, nhom, tongMuc, trangSuot, trangSuat, dauRe, hoSo, phuLuc, soDoPhai,
    tenDauHo: sach.cacDoi.find((d) => d.doi === 1)?.muc[0]?.hoTen ?? 'NGÀI ĐẦU HỌ',
    soNguoiDoi14: members.filter((m) => m.doi >= 1 && m.doi <= 4).length,
    thongKe,
    theoId: byId,
  };
}

// ---------- Mục lục + ước tính trang (port planClanBookSections) ----------
export interface DongMucLucSo { id: PhanSoId; ten: string; soTrang: number; trangBatDau: number }

/**
 * Số trang từng phần đúng như bản xem trước: phả hệ mỗi suất một trang
 * notebook (gần 800 trang như family-app), cây thư mục 14 mục/trang,
 * dâu-rể/phụ lục 18 dòng/trang, hồ sơ mỗi người một trang.
 */
export function uocTinhMucLuc(dl: DuLieuSo, chon: ChonPhanSo, noiDung: NoiDungSo): DongMucLucSo[] {
  const soTrang: Partial<Record<PhanSoId, number>> = {
    'gioi-thieu': cacTrangGioiThieu(noiDung).length,
    'thong-ke': 1,
    'so-do': 1,
    'cay-thu-muc': Math.max(1, Math.ceil(dl.tongMuc / 14)),
    'pha-he': dl.trangSuot.length,
    'dau-re': Math.ceil(dl.dauRe.length / 18),
    'ho-so': dl.hoSo.length,
    'phu-luc': Math.ceil(dl.phuLuc.length / 18),
  };
  let trangKe = 1 + Number(chon.bia) + Number(chon['muc-luc']);
  const mucLuc: DongMucLucSo[] = [];
  for (const phan of CAC_PHAN_SO) {
    if (phan.id === 'bia' || phan.id === 'muc-luc' || !chon[phan.id]) continue;
    const n = soTrang[phan.id] ?? 0;
    if (!n) continue;
    mucLuc.push({ id: phan.id, ten: phan.ten, soTrang: n, trangBatDau: trangKe });
    trangKe += n;
  }
  return mucLuc;
}

/** Họ tên trong sổ: chỉ viết hoa ký tự đầu mỗi từ (Lê Công Nên), giữ HVVD. */
export function tenVietHoaDauTu(hoTen: unknown): string {
  return String(hoTen ?? '').normalize('NFC').trim().replace(/\s+/g, ' ')
    .split(' ')
    .map((tu) => {
      if (!tu) return tu;
      if (tu.toLocaleUpperCase('vi-VN') === 'HVVD') return 'HVVD';
      const thap = tu.toLocaleLowerCase('vi-VN');
      return thap.replace(/(^|[(\-])(\p{L})/gu, (_m, dau: string, chu: string) => dau + chu.toLocaleUpperCase('vi-VN'));
    })
    .join(' ');
}
