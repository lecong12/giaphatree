// Đợt 1 (31/12/2026, anh Lê: "lần lượt làm tất cả" theo video app họ Mã):
// dữ liệu thuần cho Cổng di sản — thống kê dòng tộc mở rộng, tra can chi,
// văn khấn mẫu. Không React để test được; số liệu tính từ dữ liệu thật,
// không ghi cứng. Không đụng 4 luồng in, không đụng đối lưu.
import type { Member } from '../../types/genealogy';
import { isPrintVisible } from '../../utils/printVisibility';
import { boDau } from '../../utils/lineage';

// ---------- Phái (họ Lê Công chia từ đời 5) ----------
export const CAC_PHAI = [
  { ma: 'nhat', ten: 'Phái Nhất', cu: 'Lê Công Phú' },
  { ma: 'nhi', ten: 'Phái Nhì', cu: 'Lê Công Sinh' },
  { ma: 'ba', ten: 'Phái Ba', cu: 'Lê Công Lại' },
  { ma: 'bon', ten: 'Phái Bốn', cu: 'Lê Công Nhơn' },
] as const;
export type MaPhai = (typeof CAC_PHAI)[number]['ma'] | 'chung';

/** Cụ đời 5 đầu phái của một người (đi ngược id_bo / id_chong), null nếu chưa nối được. */
export function phaiCua(m: Member, byId: Map<string, Member>): MaPhai {
  let cur: Member | undefined = m;
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    if (cur.doi === 5) {
      const ten = boDau(cur.ho_ten).toLowerCase();
      for (const p of CAC_PHAI) {
        if (ten.includes(boDau(p.cu).toLowerCase())) return p.ma;
      }
      return 'chung';
    }
    if (cur.doi < 5) return 'chung';
    const parentId: string = cur.id_bo || cur.id_chong;
    cur = parentId ? byId.get(parentId) : undefined;
  }
  return 'chung';
}

/** Tên phái hiện trên ô cây: đời 1-4 chưa phân phái -> null; từ đời 5
 *  theo cụ đầu phái, chưa nối được phái -> null (không hiện). */
export function tenPhaiCua(m: Member, byId: Map<string, Member>): string | null {
  if (m.doi < 5) return null;
  const ma = phaiCua(m, byId);
  return CAC_PHAI.find((p) => p.ma === ma)?.ten ?? null;
}

// ---------- Học vấn ----------
export const MUC_HOC_VAN = [
  'Tiến sĩ',
  'Thạc sĩ',
  'Đại học / Cử nhân / Kỹ sư / Bác sĩ',
  'Cao đẳng / Trung cấp',
  'Phổ thông',
  'Chưa ghi học vấn',
] as const;
export type MucHocVan = (typeof MUC_HOC_VAN)[number];

export function mucHocVan(m: Member): MucHocVan {
  const s = boDau(`${m.hoc_vi} ${m.hoc_ham} ${m.nghe_nghiep} ${m.ghi_chu}`).toLowerCase();
  if (/tien si|ph\.?d|doctor/.test(s)) return 'Tiến sĩ';
  if (/thac si|master|m\.?sc|m\.?a\b/.test(s)) return 'Thạc sĩ';
  if (/dai hoc|cu nhan|ky su|bac si|duoc si|kien truc su|luat su/.test(s))
    return 'Đại học / Cử nhân / Kỹ sư / Bác sĩ';
  if (/cao dang|trung cap|trung hoc chuyen nghiep/.test(s)) return 'Cao đẳng / Trung cấp';
  if (/pho thong|trung hoc|tieu hoc|thpt|thcs/.test(s)) return 'Phổ thông';
  return 'Chưa ghi học vấn';
}

// ---------- Thống kê mở rộng ----------
export interface ThongKePhai {
  ma: MaPhai;
  ten: string;
  tong: number;
  conSong: number;
  daMat: number;
  nam: number;
  nu: number;
  conDau: number;
  hocVan: Record<MucHocVan, number>;
}

export interface ThongKeDongToc {
  tong: number;
  conSong: number;
  daMat: number;
  nam: number;
  nu: number;
  conDau: number;
  conGai: number;
  conRe: number;
  xuatDinh: number;
  soDoi: number;
  doiDau: number;
  doiCuoi: number;
  daXacNhan: number;
  theoPhai: ThongKePhai[];
  hocVanToanHo: Record<MucHocVan, number>;
}

function hocVanTrong(): Record<MucHocVan, number> {
  return Object.fromEntries(MUC_HOC_VAN.map((m) => [m, 0])) as Record<MucHocVan, number>;
}

export function thongKeDongToc(members: Member[]): ThongKeDongToc {
  const visible = members.filter(isPrintVisible);
  const byId = new Map(members.map((m) => [m.id, m]));
  const phaiMap = new Map<MaPhai, ThongKePhai>();
  for (const p of CAC_PHAI) {
    phaiMap.set(p.ma, {
      ma: p.ma, ten: p.ten, tong: 0, conSong: 0, daMat: 0,
      nam: 0, nu: 0, conDau: 0, hocVan: hocVanTrong(),
    });
  }
  phaiMap.set('chung', {
    ma: 'chung', ten: 'Đời 1–4 & chưa nối phái', tong: 0, conSong: 0, daMat: 0,
    nam: 0, nu: 0, conDau: 0, hocVan: hocVanTrong(),
  });

  const tk: ThongKeDongToc = {
    tong: visible.length, conSong: 0, daMat: 0, nam: 0, nu: 0,
    conDau: 0, conGai: 0, conRe: 0, xuatDinh: 0, soDoi: 0, doiDau: 0, doiCuoi: 0,
    daXacNhan: 0, theoPhai: [], hocVanToanHo: hocVanTrong(),
  };
  const dois = new Set<number>();
  for (const m of visible) {
    dois.add(m.doi);
    const song = m.trang_thai === 'con_song';
    if (song) tk.conSong++; else tk.daMat++;
    if (m.gioi_tinh === 'Nam') tk.nam++; else tk.nu++;
    if (m.vai_tro === 'vo_dau') tk.conDau++;
    else if (m.vai_tro === 'con_gai') tk.conGai++;
    else if (m.vai_tro === 'con_re') tk.conRe++;
    else tk.xuatDinh++;
    if (m.xac_nhan === 'da_xac_nhan') tk.daXacNhan++;
    const hv = mucHocVan(m);
    tk.hocVanToanHo[hv]++;

    const p = phaiMap.get(phaiCua(m, byId))!;
    p.tong++;
    if (song) p.conSong++; else p.daMat++;
    if (m.gioi_tinh === 'Nam') p.nam++; else p.nu++;
    if (m.vai_tro === 'vo_dau') p.conDau++;
    p.hocVan[hv]++;
  }
  tk.soDoi = dois.size;
  tk.doiDau = dois.size ? Math.min(...dois) : 0;
  tk.doiCuoi = dois.size ? Math.max(...dois) : 0;
  tk.theoPhai = [...phaiMap.values()];
  return tk;
}

// ---------- Can chi ----------
export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
const MENH_NAP_AM = [
  'Hải Trung Kim', 'Lư Trung Hỏa', 'Đại Lâm Mộc', 'Lộ Bàng Thổ', 'Kiếm Phong Kim', 'Sơn Đầu Hỏa',
  'Giản Hạ Thủy', 'Thành Đầu Thổ', 'Bạch Lạp Kim', 'Dương Liễu Mộc', 'Tuyền Trung Thủy', 'Ốc Thượng Thổ',
  'Tích Lịch Hỏa', 'Tùng Bách Mộc', 'Trường Lưu Thủy', 'Sa Trung Kim', 'Sơn Hạ Hỏa', 'Bình Địa Mộc',
  'Bích Thượng Thổ', 'Kim Bạch Kim', 'Phú Đăng Hỏa', 'Thiên Hà Thủy', 'Đại Trạch Thổ', 'Thoa Xuyến Kim',
  'Tang Đố Mộc', 'Đại Khê Thủy', 'Sa Trung Thổ', 'Thiên Thượng Hỏa', 'Thạch Lựu Mộc', 'Đại Hải Thủy',
];

/** Can chi của một năm âm lịch (năm 4 = Giáp Tý). Kèm mệnh nạp âm. */
export function canChiNam(namAm: number): { canChi: string; menh: string } {
  const i = ((namAm - 4) % 60 + 60) % 60;
  return { canChi: `${CAN[i % 10]} ${CHI[i % 12]}`, menh: MENH_NAP_AM[Math.floor(i / 2)] };
}

/** Can chi ngày dương lịch (Julian day; mốc kiểm: 1/1/2000 = Mậu Ngọ). */
export function canChiNgay(dd: number, mm: number, yy: number): string {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  const jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4)
    - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  return `${CAN[(jd + 9) % 10]} ${CHI[(jd + 1) % 12]}`;
}

/** Can chi tháng âm lịch: tháng Giêng năm Giáp/Kỷ là Bính Dần, cứ thế tiến. */
export function canChiThangAm(thangAm: number, namAm: number): string {
  const canNam = ((namAm - 4) % 10 + 10) % 10; // 0 = Giáp
  const canThangGieng = (canNam * 2 + 2) % 10;
  const can = (canThangGieng + thangAm - 1) % 10;
  const chi = (2 + thangAm - 1) % 12; // tháng Giêng = Dần
  return `${CAN[can]} ${CHI[chi]}`;
}

// ---------- Văn khấn mẫu (tham khảo, gia đình tự điền tên/địa chỉ) ----------
export interface BaiVanKhan {
  ma: string;
  ten: string;
  khiDung: string;
  noiDung: string;
}

export const VAN_KHAN: BaiVanKhan[] = [
  {
    ma: 'gia-tien',
    ten: 'Văn khấn gia tiên (ngày giỗ, ngày Tết)',
    khiDung: 'Cúng giỗ tổ tiên, ông bà cha mẹ tại nhà / nhà thờ họ',
    noiDung:
      'Nam mô A Di Đà Phật! (3 lần)\n' +
      'Con lạy chín phương Trời, mười phương Chư Phật, Chư Phật mười phương.\n' +
      'Con kính lạy Hoàng Thiên Hậu Thổ, chư vị Tôn thần.\n' +
      'Con kính lạy ngài Bản cảnh Thành hoàng chư vị Đại vương.\n' +
      'Con kính lạy ngài Bản gia Táo quân cùng chư vị Tôn thần.\n' +
      'Con kính lạy Tổ tiên, ông bà, cha mẹ nội ngoại họ [……].\n' +
      'Hôm nay là ngày … tháng … năm … (âm lịch). Tín chủ con là: [họ tên], ngụ tại: [địa chỉ].\n' +
      'Nhân ngày [giỗ … / Tết Nguyên đán], con cháu thành tâm sửa biện hương hoa, lễ vật, kính dâng trước án.\n' +
      'Cúi xin Tổ tiên, ông bà, cha mẹ chứng giám lòng thành, phù hộ độ trì cho con cháu mạnh khỏe, bình an, học hành tấn tới, công việc hanh thông, gia đạo yên vui, trên dưới thuận hòa.\n' +
      'Chúng con lễ bạc tâm thành, cúi xin được phù hộ độ trì. Nam mô A Di Đà Phật! (3 lần)',
  },
  {
    ma: 'ram-mung-mot',
    ten: 'Văn khấn mùng Một, ngày Rằm',
    khiDung: 'Cúng gia tiên ngày mùng Một và Rằm hằng tháng',
    noiDung:
      'Nam mô A Di Đà Phật! (3 lần)\n' +
      'Con kính lạy Hoàng Thiên Hậu Thổ, chư vị Tôn thần; ngài Bản cảnh Thành hoàng; ngài Bản gia Táo quân.\n' +
      'Con kính lạy Tổ tiên, ông bà, cha mẹ họ [……].\n' +
      'Hôm nay là ngày [mùng Một / Rằm] tháng … năm … (âm lịch). Tín chủ con là: [họ tên], ngụ tại: [địa chỉ].\n' +
      'Con thành tâm sắm sửa hương hoa, lễ vật, kính dâng trước án, cúi xin Tổ tiên chứng giám, phù hộ cho gia đình bình an, mạnh khỏe, vạn sự tốt lành.\n' +
      'Nam mô A Di Đà Phật! (3 lần)',
  },
  {
    ma: 'tat-nien',
    ten: 'Văn khấn Tất niên (chiều 30 Tết)',
    khiDung: 'Cúng Tất niên, tiễn năm cũ đón năm mới',
    noiDung:
      'Nam mô A Di Đà Phật! (3 lần)\n' +
      'Con kính lạy Hoàng Thiên Hậu Thổ, chư vị Tôn thần; ngài Bản cảnh Thành hoàng; ngài Bản gia Táo quân.\n' +
      'Con kính lạy Tổ tiên, ông bà, cha mẹ họ [……].\n' +
      'Hôm nay là ngày 30 tháng Chạp năm …, tiết Tất niên. Tín chủ con là: [họ tên], ngụ tại: [địa chỉ].\n' +
      'Một năm qua nhờ hồng phúc Tổ tiên, gia đình con được bình an. Nay nhân buổi Tất niên, con cháu sửa biện lễ vật, thành tâm kính cáo, cúi xin Tổ tiên về vui Tết cùng con cháu, phù hộ năm mới an khang, thịnh vượng.\n' +
      'Nam mô A Di Đà Phật! (3 lần)',
  },
  {
    ma: 'thanh-minh',
    ten: 'Văn khấn Thanh minh, tảo mộ',
    khiDung: 'Tảo mộ, cúng tại mộ phần dịp Thanh minh',
    noiDung:
      'Nam mô A Di Đà Phật! (3 lần)\n' +
      'Con kính lạy Hoàng Thiên Hậu Thổ, chư vị Tôn thần cai quản xứ này.\n' +
      'Con kính lạy hương linh [cụ ông / cụ bà …] họ [……], cùng chư vị hương linh an táng tại đây.\n' +
      'Hôm nay là ngày … tháng … năm … (âm lịch), tiết Thanh minh. Con cháu là: [họ tên], thành tâm sửa biện hương hoa, lễ vật, đến trước mộ phần kính lễ.\n' +
      'Cúi xin hương linh chứng giám lòng thành của con cháu, an yên nơi chín suối, phù hộ độ trì cho con cháu bình an, mạnh khỏe, làm ăn phát đạt.\n' +
      'Nam mô A Di Đà Phật! (3 lần)',
  },
  {
    ma: 'nha-tho-ho',
    ten: 'Văn khấn tại nhà thờ họ (giỗ Tổ, họp họ)',
    khiDung: 'Giỗ Tổ, ngày họp họ, khánh thành / sửa sang nhà thờ họ',
    noiDung:
      'Nam mô A Di Đà Phật! (3 lần)\n' +
      'Con kính lạy Hoàng Thiên Hậu Thổ, chư vị Tôn thần; ngài Bản cảnh Thành hoàng chư vị Đại vương.\n' +
      'Con kính lạy Thủy tổ, các vị Tổ tiên, chư vị tiên linh họ [……] qua các đời.\n' +
      'Hôm nay là ngày … tháng … năm … (âm lịch). Con cháu họ [……] tề tựu tại nhà thờ họ, nhân ngày [giỗ Tổ / họp họ], thành tâm sửa biện hương hoa, lễ vật kính dâng trước án.\n' +
      'Cúi xin Tổ tiên chứng giám, phù hộ cho toàn thể con cháu trong họ mạnh khỏe, đoàn kết, hiếu thuận, học hành đỗ đạt, công danh thành toại, dòng họ ngày càng hưng thịnh.\n' +
      'Chúng con lễ bạc tâm thành, cúi xin được phù hộ độ trì. Nam mô A Di Đà Phật! (3 lần)',
  },
];

// ---------- Nội dung cổng (giới thiệu, tộc ước) ----------
export const TOC_UOC: string[] = [
  'Kính tổ tiên, giữ gìn nhà thờ họ, mồ mả và gia phả của dòng họ.',
  'Hiếu thuận với ông bà, cha mẹ; anh em hòa thuận, trên kính dưới nhường.',
  'Đoàn kết, giúp đỡ lẫn nhau trong họ; việc họ cùng bàn, cùng lo.',
  'Khuyến học, khuyến tài; con cháu chăm học, rèn đức, lập thân lập nghiệp.',
  'Giữ gìn thuần phong mỹ tục, nếp sống văn minh; không làm điều trái đạo lý, pháp luật.',
  'Đóng góp công sức, của cải theo khả năng để xây dựng, tu bổ việc họ; minh bạch thu chi.',
  'Cập nhật gia phả: sinh, hôn, tử, thành đạt của con cháu báo về ban quản trị họ để ghi vào phả.',
];
