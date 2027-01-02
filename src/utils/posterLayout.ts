// Lệnh CL 011 — xếp phả đồ khổ 120×240 theo cành (contour), đơn vị mm.
// Hàm thuần: không DOM/canvas. renderPosterCanvas chỉ vẽ theo kết quả này.
// Lần 2 (nhận xét CL 13/12): bề ngang đo bằng xếp thật contour từng đời,
// không phải số cột lá × bề rộng ô. Anh em liền nhau không con gom thành
// khối dọc; khối nằm trong dải đời của nó nếu vừa, chỉ kéo xuống dải dưới
// khi cao hơn dải, và contour của khối tính ở mọi đời mà nó chiếm.
import type { Member } from '../types/genealogy';
import { siblingComparator, tenHienThiIn } from './genealogyRules';
import { POSTER_FONTS, type PosterFontKey } from './posterFonts';

export type { PosterFontKey };

export const POSTER_MM = { w: 2400, h: 1200, pxPerMm: 4 } as const;
// Vùng cấm đo theo ảnh nền print-frame.webp 2880×1440px = khổ 2400×1200mm
// (1,2px/mm): viền hoa văn ~15mm; cột câu đối trái/phải ~110mm; rồng+cuộn
// thư chiếm tới y~265mm (đáy hoa văn cuộn thư) nên vùng cây bắt đầu 265.
// Lệnh 032: bản -Ocach dùng khung Gemini đã in sẵn tiêu đề và câu đối
// (chữ câu đối đo trên ảnh: trái x 85-165mm, phải x 2260-2340mm, tới y ~475mm).
// Bật bằng VITE_KHUNG_IN_CO_SAN_CHU=1 thì vùng cây chừa rộng hơn để ô và
// nhãn Đời không đè lên chữ in sẵn. Không bật thì giữ nguyên số đo khung 017.
function docCoKhungCoSanChu(): boolean {
  let v: unknown;
  try { v = import.meta.env.VITE_KHUNG_IN_CO_SAN_CHU; } catch { v = undefined; }
  if (v == null) v = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITE_KHUNG_IN_CO_SAN_CHU;
  const t = String(v ?? '').trim().toLowerCase();
  return t === '1' || t === 'true';
}
export const KHUNG_IN_CO_SAN_CHU = docCoKhungCoSanChu();
export const POSTER_ZONES = {
  border: 15,
  coupletLeft: 110,
  coupletRight: 110,
  labelLane: 20, // làn nhãn Đời N 2 dòng (lần 3 mục 4: 42 -> 20mm)
  titleH: 265,
  footerH: 34,
} as const;
// Phần giấy trơn giữa hai trục cuộn thư (đo trên ảnh nền, nhận xét CL 017
// mục 1): chữ tiêu đề chỉ nằm trong ô này, rộng tối đa 190mm, hai dòng
// tâm y 145/180mm. posterDraw vẽ đúng hằng số này, script kiểm dùng chung.
export const POSTER_TITLE_ZONE = {
  x0: 1110, x1: 1310, y0: 125, y1: 195, maxTextW: 190, line1Y: 145, line2Y: 180,
} as const;
// Chữ câu đối dọc (CL 017 mục 2): rộng tối đa 62mm, tâm x 74 / 2400-74,
// chữ nằm trong x 42-106 (phải 2294-2358) để nhãn Đời cách mép chữ ≥3mm.
export const POSTER_COUPLET_ZONE = {
  leftCx: 74, rightCx: 2326, maxTextW: 62,
  leftTextX0: 42, leftTextX1: 106, rightTextX0: 2294, rightTextX1: 2358,
} as const;
// Khung Gemini mới 16/12/2026 (4096×2048): rồng+chiếu thư tới y ~255mm,
// câu đối + triện trái x ~70-126mm, phải x ~2274-2330mm, đáy y ~370mm.
// Ô, line và nhãn Đời không vào hai ô chữ này (đã cộng ~3mm hở mỗi phía).
export const POSTER_KHUNG_GEMINI_CAM = [
  { x0: 67, x1: 129, y0: 0, y1: 373 },
  { x0: 2271, x1: 2333, y0: 0, y1: 373 },
] as const;
/** Khổ in chọn được (cao×rộng cm). Mặc định 120×240;
 *  họ đông (vd 1.000 người) chọn khổ lớn hơn, cỡ chữ mm thật giữ nguyên. */
export const POSTER_SIZES = [
  { id: '120x240', label: '120×240 cm', wMm: 2400, hMm: 1200 },
  { id: '150x300', label: '150×300 cm', wMm: 3000, hMm: 1500 },
  // Khổ tiết kiệm giấy (28/12/2026): giảm khe đời xong cây chỉ cần
  // ~90cm chiều cao vùng vẽ ở bề rộng 480cm, khổ 2:1 dư trống phía
  // dưới rất nhiều. Khổ ngắn giữ nguyên bề rộng/cỡ chữ, cắt bớt chiều
  // cao; khung cắt ở phần giấy trống giữa trang (veKhungIn) nên hoa
  // văn cuốn thư/câu đối không bị bóp méo.
  { id: '120x360', label: '120×360 cm', wMm: 3600, hMm: 1200 },
  { id: '180x360', label: '180×360 cm', wMm: 3600, hMm: 1800 },
  { id: '150x480', label: '150×480 cm', wMm: 4800, hMm: 1500 },
  { id: '180x480', label: '180×480 cm', wMm: 4800, hMm: 1800 },
  { id: '240x480', label: '240×480 cm', wMm: 4800, hMm: 2400 },
  // Khổ ngắn rộng hơn (28/12/2026): giữ thủy tổ đúng giữa trang thì
  // họ lệch nhánh trái cần thêm bề ngang mà chiều cao vẫn ngắn; tăng
  // ngang từng nấc 510/540/600/720 thay vì nhảy thẳng khổ cao tốn giấy.
  { id: '150x510', label: '150×510 cm', wMm: 5100, hMm: 1500 },
  { id: '150x540', label: '150×540 cm', wMm: 5400, hMm: 1500 },
  { id: '180x540', label: '180×540 cm', wMm: 5400, hMm: 1800 },
  { id: '150x600', label: '150×600 cm', wMm: 6000, hMm: 1500 },
  { id: '180x600', label: '180×600 cm', wMm: 6000, hMm: 1800 },
  { id: '190x600', label: '190×600 cm', wMm: 6000, hMm: 1900 },
  { id: '225x600', label: '225×600 cm', wMm: 6000, hMm: 2250 },
  { id: '300x600', label: '300×600 cm', wMm: 6000, hMm: 3000 },
  { id: '225x720', label: '225×720 cm', wMm: 7200, hMm: 2250 },
  { id: '270x720', label: '270×720 cm', wMm: 7200, hMm: 2700 },
  { id: '360x720', label: '360×720 cm', wMm: 7200, hMm: 3600 },
  { id: '210x840', label: '210×840 cm', wMm: 8400, hMm: 2100 },
  { id: '240x840', label: '240×840 cm', wMm: 8400, hMm: 2400 },
  { id: '300x840', label: '300×840 cm', wMm: 8400, hMm: 3000 },
  { id: '420x840', label: '420×840 cm', wMm: 8400, hMm: 4200 },
  { id: '240x960', label: '240×960 cm', wMm: 9600, hMm: 2400 },
  { id: '270x960', label: '270×960 cm', wMm: 9600, hMm: 2700 },
  { id: '480x960', label: '480×960 cm', wMm: 9600, hMm: 4800 },
  // Họ lệch nhánh trái mạnh (họ Lê Công ~1.000 người: từ tâm thủy tổ
  // sang trái ~460–510cm ở ô cứng 12–13,5mm, sang phải chỉ ~290–310cm)
  // giữ thủy tổ đúng giữa thì phải tăng ngang tới 1020–1200cm, chiều
  // cao chỉ cần ~225–300cm (đầu trang phóng theo bề rộng).
  { id: '225x1020', label: '225×1020 cm', wMm: 10200, hMm: 2250 },
  { id: '240x1020', label: '240×1020 cm', wMm: 10200, hMm: 2400 },
  { id: '225x1080', label: '225×1080 cm', wMm: 10800, hMm: 2250 },
  { id: '240x1080', label: '240×1080 cm', wMm: 10800, hMm: 2400 },
  { id: '240x1140', label: '240×1140 cm', wMm: 11400, hMm: 2400 },
  { id: '270x1140', label: '270×1140 cm', wMm: 11400, hMm: 2700 },
  { id: '270x1200', label: '270×1200 cm', wMm: 12000, hMm: 2700 },
  { id: '300x1200', label: '300×1200 cm', wMm: 12000, hMm: 3000 },
  // Cỡ chữ thống nhất tuyệt đối (28/12/2026): ô tự nới cho từ dài
  // nhất vừa nguyên từ ở cỡ chung, họ lệch nhánh cần ngang lớn hơn
  // nữa — khổ gợi ý tự tăng tới các khổ này thay vì co chữ từng ô.
  { id: '270x1440', label: '270×1440 cm', wMm: 14400, hMm: 2700 },
  { id: '300x1440', label: '300×1440 cm', wMm: 14400, hMm: 3000 },
  // 270×1680 bỏ: đầu trang phóng theo bề rộng, vùng cây quá thấp cho chữ dọc thoáng; dùng 300×1680.
  { id: '300x1680', label: '300×1680 cm', wMm: 16800, hMm: 3000 },
] as const;
export type PosterSizeId = typeof POSTER_SIZES[number]['id'];
export const posterSizeById = (id?: string) => POSTER_SIZES.find((x) => x.id === id) ?? POSTER_SIZES[0];
export const posterSizeLabel = (wMm: number, hMm: number) => `${Math.round(hMm / 10)}×${Math.round(wMm / 10)}`;

/** Hình học khổ in: lề/khung co giãn theo tỉ lệ khổ so với 2400×1200 gốc
 *  (ảnh khung kéo giãn cùng tỉ lệ), chữ/ô giữ mm thật. */
export interface PosterGeom {
  w: number; h: number; kx: number; ky: number;
  border: number; coupletLeft: number; coupletRight: number; labelLane: number;
  titleH: number; footerH: number;
  titleZone: { [K in keyof typeof POSTER_TITLE_ZONE]: number };
  coupletZone: { [K in keyof typeof POSTER_COUPLET_ZONE]: number };
  geminiCam: { x0: number; x1: number; y0: number; y1: number }[];
  treeZone: { x: number; y: number; w: number; h: number };
}
export function posterGeom(o?: { posterWmm?: number; posterHmm?: number }): PosterGeom {
  const w = o?.posterWmm ?? POSTER_MM.w, h = o?.posterHmm ?? POSTER_MM.h;
  const kx = w / POSTER_MM.w;
  // Khổ ngắn tiết kiệm giấy: đầu trang (cuốn thư, câu đối) và chân
  // trang giữ đúng tỉ lệ theo bề rộng như khung gốc (ky = kx), chỉ
  // vùng cây ngắn lại; không bóp méo hoa văn theo chiều cao khổ.
  const ky = kx;
  const coupletLeft = POSTER_ZONES.coupletLeft * kx, coupletRight = POSTER_ZONES.coupletRight * kx;
  const labelLane = POSTER_ZONES.labelLane * kx, titleH = POSTER_ZONES.titleH * ky;
  const footerH = POSTER_ZONES.footerH * ky, border = POSTER_ZONES.border * ky;
  return {
    w, h, kx, ky, border, coupletLeft, coupletRight, labelLane, titleH, footerH,
    titleZone: {
      x0: POSTER_TITLE_ZONE.x0 * kx, x1: POSTER_TITLE_ZONE.x1 * kx,
      y0: POSTER_TITLE_ZONE.y0 * ky, y1: POSTER_TITLE_ZONE.y1 * ky,
      maxTextW: POSTER_TITLE_ZONE.maxTextW * kx,
      line1Y: POSTER_TITLE_ZONE.line1Y * ky, line2Y: POSTER_TITLE_ZONE.line2Y * ky,
    },
    coupletZone: {
      leftCx: POSTER_COUPLET_ZONE.leftCx * kx, rightCx: w - 74 * kx,
      maxTextW: POSTER_COUPLET_ZONE.maxTextW * kx,
      leftTextX0: POSTER_COUPLET_ZONE.leftTextX0 * kx, leftTextX1: POSTER_COUPLET_ZONE.leftTextX1 * kx,
      rightTextX0: w - 106 * kx, rightTextX1: w - 42 * kx,
    },
    geminiCam: POSTER_KHUNG_GEMINI_CAM.map((c, i) => i === 0
      ? { x0: c.x0 * kx, x1: c.x1 * kx, y0: 0, y1: c.y1 * ky }
      : { x0: w - (POSTER_MM.w - c.x0) * kx, x1: w - (POSTER_MM.w - c.x1) * kx, y0: 0, y1: c.y1 * ky }),
    treeZone: {
      x: coupletLeft + labelLane, y: titleH,
      w: w - coupletLeft - labelLane - coupletRight,
      h: h - titleH - footerH - border,
    },
  };
}
/** Tâm x nhãn Đời: thường ở giữa làn trái; khung Gemini mà nhãn còn ở tầm chữ
 *  câu đối in sẵn thì dời sang ngay phải chữ (lệnh 032). */
export function genLabelCx(cy: number, g: PosterGeom = posterGeom()): number {
  const lane = g.coupletLeft + g.labelLane / 2;
  if (!KHUNG_IN_CO_SAN_CHU) return lane;
  const cam = g.geminiCam[0];
  return cy - GEN_LABEL.h / 2 < cam.y1 ? cam.x1 + GEN_LABEL.w / 2 : lane;
}
export const treeZone = (o?: { posterWmm?: number; posterHmm?: number }) => posterGeom(o).treeZone;

export interface PosterLayoutOptions {
  /** Font chữ trong ô. Mặc định 'bevn'. 'semi'/'cond' = Barlow hẹp (font hẹp, giấy phép OFL). */
  font?: PosterFontKey;
  /** Cỡ chữ tên đời 5+ (mm, theo thang Be Vietnam Pro). Mặc định tối thiểu lệnh 011: 5,6. */
  mainFont5?: number;
  /** Cỡ chữ dòng phụ đời 5+ (mm, theo thang Be Vietnam Pro). Mặc định 4,2. */
  subFont5?: number;
  /** Đệm trong ô mỗi bên (mm). Mặc định 1,5 (lần 3 mục 4). */
  padMm?: number;
  /** Phương án B: gấp đời này thành 2 hàng so le. null = không gấp. */
  foldDoi?: number | null;
  /** Khe ngang tối thiểu giữa hai ô cùng dải (mm). */
  gapMm?: number;
  /** Khe dọc giữa hai dải đời cho đường line (mm). */
  lineGapMm?: number;
  /** Khe dọc riêng từng khe đời (nhận xét CL 012 lần 2 mục 3). */
  lineGapByDoi?: Record<number, number>;
  /** Dãn khe cho kín khổ khi đã vừa (bước 3.6). Đo bề ngang cần thì tắt. */
  stretch?: boolean;
  /** Số dòng tên tối đa ô đời 3–4 (bề rộng theo nội dung). Mặc định 3. */
  earlyNameLines?: number;
  /** Khối dọc cao hơn mức này (mm) thì chia 2 cột (bước 3.4). */
  blockSplitHeightMm?: number;
  /** Lệnh 023 "ô dọc sang ô ngang": tên in một dòng (ô ngang).
   *  'early' = đời 1–5 (28/12/2026: 5 đời đầu ít người, ô ngang;
   *  đời 6+ giữ nguyên); 'all' = mọi đời.
   *  Bộ chọn phương án chỉ dùng khi vẫn vừa khổ, không thì giữ ô cũ. */
  oneLineNames?: 'early' | 'all';
  /** Lệnh 023: phóng chữ mọi đời (≥1) khi họ ít người, cây còn thừa khổ. */
  textScale?: number;
  /** Anh Hán 16/12: ô ngang đời 1–4, tận dụng bề ngang phóng chữ riêng
   *  4 đời đầu (≥1). Khoảng cách dòng giữ nguyên (lineHeightMm) nên
   *  chiều cao ô không đổi so với ô ngang cỡ chữ thường. */
  earlyTextScale?: number;
  /** Khổ in (mm). Mặc định 2400×1200 (120×240cm). */
  posterWmm?: number;
  posterHmm?: number;
  /** Mỗi người một ô: vợ là ô riêng bên phải chồng (vợ 1 trước vợ 2),
   *  nối đường ngang; không gom anh em không con thành khối dọc. */
  moiNguoiMotO?: boolean;
  /** Người đời 5+ được ô ngang riêng (tên một dòng) — bản in gia phả Vr6. */
  wideIds?: ReadonlySet<string>;
  /** Ô hẹp theo khổ in (28/12/2026): bề rộng tối đa ô đời 5+ (mm). Ô rộng
   *  theo từ dài nhất của chính người đó, không theo người dài nhất cả họ;
   *  tên xuống nhiều dòng, ô cao thêm (chiều cao khổ in đang thừa nhiều).
   *  Bộ chọn phương án chỉ dùng khi ô chuẩn không vừa khổ lớn nhất. */
  hepOMm?: number;
  /** Khe ngang giữa ô chồng và ô vợ (mm). Mặc định SPOUSE_GAP_MM. */
  spouseGapMm?: number;
  /** Đã bỏ (28/12/2026): đóng gói hàng dồn sát làm cha lệch khỏi con,
   *  đường nối phải gấp khúc. Nay luôn xếp contour nhánh thẳng xuống;
   *  tuỳ chọn này giữ lại để tương thích nhưng không còn tác dụng. */
  dongGoiHang?: boolean;
  /** Bề rộng ô ngang đời 1–5 dùng chung cả nhóm (nội bộ, layout tự tính
   *  theo tên dài nhất để họ tên một dòng — 29/12/2026). */
  earlyBoxWmm?: number;
  /** Bộ tranh (29/12/2026, "thu hẹp bề ngang các ô"): ô gọn — đo từ
   *  dài nhất có tách ngoặc, đệm/khoảng thở ít hơn, sàn ô ngang thấp
   *  hơn; họ tên ô ngang vẫn một dòng. Mặc định tắt: hai luồng in
   *  chính giữ nguyên bề ngang cũ. */
  oGon?: boolean;
}
/** Khe ngang giữa ô chồng và ô vợ (mm) khi mỗi người một ô. */
export const SPOUSE_GAP_MM = 4.25; // khoảng hở cứng giữa ô vợ/chồng, đường phối ngẫu hiện rõ trong khe
/** Kích thước ô cứng (28/12/2026): đời 1–5 ô ngang một cỡ, đời 6+ ô dọc
 *  một cỡ theo phương án (hepOMm hoặc ô chuẩn); tên dài xuống dòng/co chữ
 *  trong ô, tên ngắn ô vẫn nguyên cỡ, không co giãn theo độ dài tên. */
export const O_CUNG_NGANG_W_MM = 52;
/** Thu hẹp chiều cao ô (28/12/2026): khoảng cách dòng 1,25→1,12 lần cỡ
 *  chữ, đệm dọc trong ô 4→2,4mm, bớt dòng dự trữ thừa. Chữ dài vẫn
 *  xuống dòng/co vừa trong ô, không cắt chữ. */
export const HE_SO_CAO_DONG = 0.98; // giãn chữ theo chiều đứng cho thoáng trong ô dọc (28/12/2026)
export const DEM_DOC_O_MM = 2.2;
export const KHE_O_TOI_THIEU_MM = 1.5;

/** Đường cha mẹ → con vuông góc chuẩn phả đồ (27/12/2026): từ điểm giữa
 *  đoạn ngang vợ chồng thả dọc xuống một mức chung (elbowY), đi ngang tới
 *  trên trung điểm thanh ngang các con, rồi dọc xuống chạm trung điểm.
 *  Tuyệt đối không đường chéo xiên khắp trang. */
export function duongVuongGoc(
  px: number, py: number, busMidX: number, busY: number, elbowY: number,
): { x1: number; y1: number; x2: number; y2: number }[] {
  const ey = Math.max(py, Math.min(busY, elbowY));
  if (Math.abs(px - busMidX) < 0.01) return [{ x1: px, y1: py, x2: busMidX, y2: busY }];
  return [
    { x1: px, y1: py, x2: px, y2: ey },
    { x1: px, y1: ey, x2: busMidX, y2: ey },
    { x1: busMidX, y1: ey, x2: busMidX, y2: busY },
  ];
}

// Giữ chiều cao chữ hoa như Be Vietnam Pro: cỡ em nhân capHeight(BeVN)/capHeight(font).
// Barlow cap 0,70em, BeVN 0,74em -> nhân 0,74/0,70 (tên đời 5+: 5,6 -> 5,92mm; phụ 4,2 -> 4,44mm).
export const fontScale = (o?: PosterLayoutOptions) =>
  POSTER_FONTS.bevn.capHeightEm / POSTER_FONTS[o?.font ?? 'bevn'].capHeightEm;
/** Lệnh 023: phóng chữ theo textScale; đời trên vốn chữ to nên phóng ít hơn
 *  (đời 1–2 tối đa 1,2 lần, đời 3–4 tối đa 1,5 lần) để các đời cân nhau. */
const textGrow = (doi: number, o?: PosterLayoutOptions) => {
  const t = o?.textScale ?? 1;
  const base = doi <= 2 ? Math.min(t, 1.2) : doi <= 4 ? Math.min(t, 1.5) : t;
  return doi <= 4 ? base * (o?.earlyTextScale ?? 1) : base;
};
// Lệnh 028 (mang từ -Ocach 015 lần 3 sửa 2, anh Hán đã duyệt): cỡ chữ các đời
// gần đều. Đời 1–2 chỉ lớn hơn đời 5+ khoảng 1/3, đời 3–4 khoảng 1/6 (trước
// là 15/10mm, gấp 2,7 lần) nên hàng đời trên thấp lại, 385 người vừa 120×240.
export const fontMainMm = (doi: number, o?: PosterLayoutOptions) => {
  const base = o?.mainFont5 ?? 5.6;
  return (doi <= 2 ? base * 4 / 3 : doi <= 4 ? base * 7 / 6 : base) * fontScale(o) * textGrow(doi, o);
};
export const fontSubMm = (doi: number, o?: PosterLayoutOptions) => {
  const base = o?.subFont5 ?? 4.2;
  return (doi <= 2 ? base * 5 / 4 : doi <= 4 ? base * 9 / 8 : base) * fontScale(o) * textGrow(doi, o);
};
// Cỡ chữ tối thiểu (mm chiều cao em) theo lệnh 011 bước 4. Không vẽ nhỏ hơn
// (trừ phương án D truyền qua PosterLayoutOptions).
export const FONT_MM = {
  main: (doi: number) => fontMainMm(doi),
  sub: (doi: number) => fontSubMm(doi),
} as const;
export const MIN_GAP_MM = 7; // khoảng cách tối thiểu giữa hai ô kề nhau, cách nhau một chút cho dễ phân biệt
export const PAD_MM = 1.5; // đệm trong ô mỗi bên (lần 3 mục 4: 2 -> 1,5mm)
export const MIN_LINE_GAP_MM = 14; // khe line giữa hai đời: giảm mạnh 28/12/2026 (30→14), bus giữa khe, đoạn trên đầu ô con ~7mm
// Trần khe dọc khi dãn kín khổ: khổ lớn không dồn hết chiều cao dư vào
// khe đời (đời cách nhau quá xa), phần dư để dồn khối cây lên phía trên.
export const MAX_LINE_GAP_MM = 18; // trần dãn khe (54→18): không kéo dài đoạn dọc trên đầu ô con
const FOLD_ROW_GAP_MM = 12; // khe giữa 2 hàng khi gấp một đời (phương án B)
const LINE_HALF_RESERVE_MM = 2.5; // cột dự trữ cho đường dọc xuyên dải khi gấp

// Đo chữ bằng bảng advance width của font thật (posterFonts.ts, trích bằng
// opentype.js từ đúng file font canvas vẽ). Bỏ CHAR_W ước lượng (lần 3 mục 1).
export function textWidthMm(text: string, fontMm: number, o?: PosterLayoutOptions): number {
  const spec = POSTER_FONTS[o?.font ?? 'bevn'];
  let em = 0;
  for (const ch of text) em += spec.widths[ch] ?? spec.widths[ch.toUpperCase()] ?? spec.defaultEm;
  return em * fontMm;
}
/** Tách từ để xuống dòng: khoảng trắng và trước dấu ngoặc mở
 *  ("TRƯƠNG(DỤNG)" xuống dòng được thành "TRƯƠNG" / "(DỤNG)"). */
export const tachTu = (text: string) =>
  text.trim().split(/\s+/).filter(Boolean).flatMap((w) => w.split(/(?=\()/).filter(Boolean));

export function wrapWords(text: string, fontMm: number, innerW: number, o?: PosterLayoutOptions): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of tachTu(text)) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && textWidthMm(next, fontMm, o) > innerW) { lines.push(cur); cur = word; }
    else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export const isStandaloneDau = (m: Member) =>
  m.vai_tro === 'vo_dau' && !String(m.id_chong || '').trim() && Boolean(String(m.id_bo || '').trim());
const isMain = (m: Member) => m.vai_tro !== 'vo_dau' || isStandaloneDau(m);

const yearOf = (v: string) => String(v || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/)?.[1] ?? '';
/** Lệnh 028 (anh 15/12: "Bản in cũng chỉ năm"): chỉ in năm mất, không in ngày/tháng.
 *  Ngày mất âm lịch đã ở pill ngày giỗ. */
function deathText(v: string): string {
  return yearOf(String(v || '').trim());
}
/** Lệnh 028: chỉ dùng để ĐO bề rộng ô, giữ đúng khổ ô đã chốt (trước 028 ô rộng
 *  theo ngày mất đủ "19/8/1903"). Nếu đo theo năm thì ô hẹp lại, tên xuống dòng
 *  nhiều hơn và cây cao vượt khổ. Không in chuỗi này. */
function deathTextDo(v: string): string {
  const t = String(v || '').trim();
  let m = t.match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(1[6-9]\d{2}|20\d{2})/);
  if (m) return `${Number(m[1])}/${Number(m[2])}/${m[3]}`;
  m = t.match(/(1[6-9]\d{2}|20\d{2})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${Number(m[3])}/${Number(m[2])}/${m[1]}`;
  return yearOf(t);
}
/** Ngày giỗ âm "24/01" (2 chữ số ngày/tháng), rỗng nếu không rõ. */
export function posterGioText(v: string): string {
  const m = String(v || '').match(/(\d{1,2})\s*[/.-]\s*(\d{1,2})/);
  if (!m) return '';
  const d = Number(m[1]), mo = Number(m[2]);
  if (!d || !mo || d > 30 || mo > 12) return '';
  return `${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}`;
}

/**
 * Dòng ngày tháng trên bản in:
 * "1868 – 1903" (năm sinh – năm mất; lệnh 028: ngày mất đủ cũng chỉ in năm),
 * "1975 –" (còn sống / chưa rõ năm mất), "– 1903" (thiếu năm sinh).
 * Không có năm nào: ngày giỗ âm "24/01". Không có gì: rỗng, không ghi "?".
 */
export function posterLifeParts(m: Member, deDo = false): string[] {
  const yB = yearOf(m.nam_sinh);
  const dM = deDo ? deathTextDo(m.ngay_mat) : deathText(m.ngay_mat);
  if (yB && dM) return [`${yB} –`, dM];
  if (yB) return [`${yB} –`];
  if (dM) return [`– ${dM}`];
  const gio = m.trang_thai === 'con_song' ? '' : posterGioText(m.ngay_gio_am);
  return gio ? [gio] : [];
}
export function posterLifeText(m: Member, deDo = false): string {
  const p = posterLifeParts(m, deDo);
  return p.length === 2 ? `${p[0]} ${p[1]}` : (p[0] ?? '');
}
const isMartyr = (m: Member) => /LIỆT\s*S[ỸĨ]/i.test(String(m.ghi_chu || '').normalize('NFC').toUpperCase());
/** Dòng nhà chồng của con gái ("Lấy chồng bên nhà ông …"), lấy nguyên văn. */
const husbandNote = (m: Member) =>
  m.vai_tro === 'con_gai' ? String(m.thong_tin_chong || '').trim() : '';

export interface PosterTextLine {
  text: string;
  fontMm: number;
  kind: 'main' | 'wife' | 'life' | 'placeholder' | 'note' | 'martyr';
  memberId: string;
  /** Khoảng trống thêm phía trên dòng này (mm), vd ngăn cách vợ / người trong khối. */
  gapBeforeMm: number;
  /** Chiều cao dòng (mm). Mặc định fontMm × 1,12; đời 1–4 phóng chữ
   *  (earlyTextScale) thì giữ bằng cỡ thường để ô không cao thêm. */
  lineHeightMm?: number;
}

/** Chiều cao ô chuẩn cố định (mm): tên 2 dòng + dòng phụ 1 dòng + đệm.
 *  Ô nhiều chữ hơn thì co chữ lại, không nới ô cao thêm (27/12/2026). */
export function boxHeightChuanMm(m: Member, wives: Member[], o?: PosterLayoutOptions): number {
  // Cao cứng theo nhóm đời: mọi ô đời 1–5 bằng nhau, mọi ô đời 6+ bằng
  // nhau (tính theo cỡ chữ lớn nhất của nhóm), bất kể tên dài/ngắn.
  const early = m.doi <= 5;
  const oH = early ? { ...o, textScale: Math.min(1, o?.textScale ?? 1) } : o;
  const fm = fontMainMm(early ? 5 : 6, oH);
  const fs = fontSubMm(early ? 5 : 6, oH);
  const earlyScale = early ? 1.3 : 1;
  const lh = (f: number) => (f * HE_SO_CAO_DONG) / earlyScale;
  const nameLines = early ? 3 : (o?.hepOMm ? (fm <= 5.9 ? 7 : 5) : 3);
  const subLines = early ? 1 : (o?.hepOMm ? 2 : 1);
  // Vợ trong ô ngang nằm ngang một dòng (29/12/2026) nên chỉ tính
  // một dòng vợ, không tính 3 dòng dọc như ô dọc.
  const voMotDong = early || o?.oneLineNames === 'all' || !!o?.wideIds?.has(m.id);
  return DEM_DOC_O_MM + nameLines * lh(fm) + subLines * lh(fs) + 0.3 + (o?.hepOMm ? 0 : 0.8) + (early ? 2.4 : 0)
    + wives.length * (3.5 + (voMotDong ? 1 : 3) * lh(fs) + 0.3);
}

const linesHeightMm = (lines: PosterTextLine[]) =>
  DEM_DOC_O_MM + lines.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * HE_SO_CAO_DONG) + l.gapBeforeMm, 0);

/** Các dòng chữ trong ô; nội dung nhiều thì tự co cỡ chữ (xuống dòng lại
 *  ở cỡ nhỏ hơn) vừa chiều cao ô chuẩn và bề ngang ô, không cắt chữ.
 *  Co tối đa 0,45 lần; tên cực dài có thể dưới sàn cap 3,4mm. */
export function personTextLines(m: Member, wives: Member[], innerW: number, o?: PosterLayoutOptions): PosterTextLine[] {
  // Cỡ chữ thống nhất theo nhóm đời (28/12/2026): đời 1–5 một cỡ,
  // đời 6+ một cỡ; không co riêng từng ô làm ô chữ to ô chữ nhỏ.
  const fm0 = fontMainMm(m.doi <= 5 ? 5 : 6, o);
  const fs0 = fontSubMm(m.doi <= 5 ? 5 : 6, o);
  const generate = (scale: number): PosterTextLine[] => {
    const fm = fm0 * scale;
    const fs = fs0 * scale;
    const lines: PosterTextLine[] = [];
    // Ô dọc đời 6+ chữ dọc thống nhất (28/12/2026): mỗi từ một dòng
    // dọc từ trên xuống, căn giữa; không ô chữ ngang ô chữ dọc lẫn
    // lộn. Ô ngang đời 1–5 / ô ngang riêng (wideIds) giữ tên ngang.
    // Tên dài co chữ vừa ô cứng (vòng co phía dưới), không cắt chữ.
    // Ô ngang (đời 1–5 / ô ngang riêng wideIds / tên một dòng mọi
    // đời): họ tên chồng nằm ngang thì tên vợ trong ô cũng nằm ngang
    // một dòng luôn (29/12/2026: vợ "LÊ THỊ HỘT" bị xếp dọc từng chữ
    // trong ô ngang vì wideIds chỉ chứa id chồng, đời vợ ≥6).
    const oNgang = m.doi <= 5 || o?.oneLineNames === 'all' || !!o?.wideIds?.has(m.id);
    const docThang = (p: Member) =>
      p.doi >= 6 && !oNgang && !o?.wideIds?.has(p.id);
    // Từ quá dài: co CẢ TÊN xuống một cỡ chung cho mọi từ trong ô
    // (28/12/2026: không chữ to chữ nhỏ ngay trong một ô — LÊ to,
    // CÔNG nhỏ, ĐA to). Hiện nguyên từ một dòng, không cắt từ xuống
    // dòng lung tung (THAN/H). Ưu tiên đều chữ trong ô hơn đều giữa
    // các ô khi tên dài.
    const dongTen = (p: Member, text: string, fontMm: number, laTen = false) => {
      // Cỡ chữ họ tên vợ bằng chồng (29/12/2026); chỉ khi tên quá dài
      // không vừa bề ngang ô ở cỡ chung mới co nhỏ riêng tên đó vừa
      // một dòng (ô ngang) / vừa từ dài nhất (ô dọc), sàn 0,55×.
      let f = fontMm;
      if (laTen && innerW > 0) {
        const can = docThang(p)
          ? Math.max(...tachTu(text.toUpperCase()).map((t) => textWidthMm(t, f, o)), 0)
          : textWidthMm(text.toUpperCase(), f, o);
        if (can > innerW) f = Math.max(f * 0.55, (f * innerW) / can);
      }
      const tu = docThang(p) ? tachTu(text.toUpperCase())
        : wrapWords(text.toUpperCase(), f, innerW, o);
      // Giãn cách từ CHỈ ở ô dọc ít chữ (29/12/2026, anh đính chính:
      // "ai bảo giãn ô ngang này, hãy giãn ô dọc, nhưng khoảng cách
      // vừa phải thôi"). Ô ngang giữ khoảng cách từ tự nhiên. Ô dọc
      // tên ≤3 từ cao dòng 1,10× cỡ chữ (so với 0,98 thường), 4 từ
      // 1,04× — thoáng vừa phải, không cách xa nhau. Cùng một font,
      // một size cho mọi họ tên trong nhóm ô như chốt cũ.
      const heSoDoc = laTen && docThang(p)
        ? (tu.length <= 3 ? 1.10 : tu.length === 4 ? 1.04 : HE_SO_CAO_DONG)
        : HE_SO_CAO_DONG;
      // KHÔNG co riêng từng ô (28/12/2026): mọi ô cùng nhóm đời một cỡ
      // chữ duy nhất. Từ dài nhất vừa nguyên từ nhờ ô tự nới bề rộng
      // (boxWidthMm) / khổ gợi ý tự tăng, không phải nhờ thu nhỏ chữ
      // của riêng ô đó (NGUYỄN THỊ DIỄN nhỏ hơn LÊ THỊ MỸ).
      return tu.map((t) => ({ text: t, fontMm: f, lineHeightMm: f * heSoDoc }));
    };
    if (isStandaloneDau(m)) {
      for (const t of wrapWords('- CHƯA RÕ CHỒNG', fm, innerW, o))
        lines.push({ text: t, fontMm: fm, kind: 'placeholder', memberId: m.id, gapBeforeMm: 0 });
      dongTen(m, tenHienThiIn(m.ho_ten, m.doi), fm, true).forEach((t, i) =>
        lines.push({ text: t.text, fontMm: t.fontMm, lineHeightMm: t.lineHeightMm, kind: 'wife', memberId: m.id, gapBeforeMm: i === 0 ? 1 : 0 }));
    } else {
      const kind = o?.moiNguoiMotO && m.vai_tro === 'vo_dau' ? 'wife' : 'main';
      for (const t of dongTen(m, tenHienThiIn(m.ho_ten, m.doi), fm, true))
        lines.push({ text: t.text, fontMm: t.fontMm, lineHeightMm: t.lineHeightMm, kind, memberId: m.id, gapBeforeMm: 0 });
    }
    const pushLife = (p: Member) => {
      const whole = posterLifeText(p);
      if (!whole) return;
      const parts = textWidthMm(whole, fs, o) <= innerW + 0.01 ? [whole] : posterLifeParts(p);
      parts.forEach((t, i) =>
        lines.push({ text: t, fontMm: fs, kind: 'life', memberId: p.id, gapBeforeMm: 0 }));
    };
    pushLife(m);
    if (isMartyr(m))
      dongTen(m, 'LIỆT SỸ', fs).forEach((t, i) =>
        lines.push({ text: t.text, fontMm: t.fontMm, lineHeightMm: t.lineHeightMm, kind: 'martyr', memberId: m.id, gapBeforeMm: 0 }));
    const note = husbandNote(m);
    if (note)
      dongTen(m, note, fs).forEach((t, i) =>
        lines.push({ text: t.text, fontMm: t.fontMm, lineHeightMm: t.lineHeightMm, kind: 'note', memberId: m.id, gapBeforeMm: 0 }));
    // Khoảng cách dòng chồng–vợ tăng 1,5→3,2mm (29/12/2026: hai
    // dòng sát nhau quá), mọi luồng in ô chung vợ chồng.
    for (const wife of wives) {
      dongTen(wife, tenHienThiIn(wife.ho_ten, wife.doi), fm, true).forEach((t, i) =>
        lines.push({ text: t.text, fontMm: t.fontMm, lineHeightMm: t.lineHeightMm, kind: 'wife', memberId: wife.id, gapBeforeMm: i === 0 ? 3.2 : 0 }));
      pushLife(wife);
    }
    const early = m.doi <= 5 ? (o?.earlyTextScale ?? 1.3) : 1;
    if (early !== 1) for (const l of lines) l.lineHeightMm = (l.fontMm * HE_SO_CAO_DONG) / early;
    return lines;
  };
  // Một cỡ chữ duy nhất cho mọi ô cùng nhóm đời: không vòng co chữ
  // theo chiều cao nữa. Tên nhiều dòng thì ô tự cao thêm
  // (boxHeightMm), khổ gợi ý tự tăng theo bố cục thật.
  return generate(1);
}

export function buildPosterTree(members: Member[]) {
  const allIds = new Set(members.map((m) => m.id));
  // Con rể có vợ trong phạm vi in: hiện trong ô vợ, không thành ô gốc riêng
  // (tránh nhân đôi). Vợ ngoài phạm vi thì giữ ô riêng để không mất người.
  const main = members.filter(
    (m) => isMain(m) && !(m.vai_tro === 'con_re' && m.id_chong && allIds.has(m.id_chong)),
  );
  const ids = new Set(main.map((m) => m.id));
  const byId = new Map(members.map((m) => [m.id, m]));
  const wivesOf = new Map<string, Member[]>();
  for (const m of members) {
    if ((m.vai_tro === 'vo_dau' || m.vai_tro === 'con_re') && m.id_chong && ids.has(m.id_chong)) {
      const a = wivesOf.get(m.id_chong) ?? []; a.push(m); wivesOf.set(m.id_chong, a);
    }
  }
  for (const a of wivesOf.values()) a.sort((x, y) => x.thu_tu - y.thu_tu || x.id.localeCompare(y.id));
  const childrenOf = new Map<string, Member[]>();
  for (const m of main) {
    if (m.id_bo && ids.has(m.id_bo) && m.id_bo !== m.id) {
      const a = childrenOf.get(m.id_bo) ?? []; a.push(m); childrenOf.set(m.id_bo, a);
    }
  }
  // Anh chị em: gom theo mẹ theo thứ tự vợ (vợ cả trái, vợ hai phải, chưa
  // rõ mẹ cuối), trong mẹ theo thu_tu/tuổi; con dâu chưa rõ chồng cuối.
  const bySiblingOrder = siblingComparator(members);
  for (const a of childrenOf.values()) a.sort(bySiblingOrder);
  const roots = main
    .filter((m) => !m.id_bo || !ids.has(m.id_bo))
    .sort((a, b) => a.doi - b.doi || a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));
  return { main, wivesOf, childrenOf, roots, byId };
}

/** Từ/dòng dài nhất quyết định ô chuẩn đời 5+ (đo font thật). */
export function longestStdWord(members: Member[], o?: PosterLayoutOptions) {
  let word = '', mm = 0;
  const consider = (t: string, f: number) => {
    const w = textWidthMm(t, f, o);
    if (w > mm) { mm = w; word = t; }
  };
  const pieces = (t: string) => (o?.oneLineNames === 'all' ? [t.toUpperCase()] : o?.oGon ? tachTu(t.toUpperCase()) : t.toUpperCase().split(/\s+/));
  for (const m of members) {
    if (m.doi < 5) continue;
    if (m.vai_tro !== 'vo_dau' || isStandaloneDau(m))
      for (const w of pieces(tenHienThiIn(m.ho_ten, m.doi))) consider(w, fontMainMm(5, o));
    if (m.vai_tro === 'vo_dau')
      for (const w of pieces(tenHienThiIn(m.ho_ten, m.doi))) consider(w, fontMainMm(5, o)); // tên vợ cỡ bằng chồng
    for (const part of o?.oneLineNames === 'all' ? [posterLifeText(m, true)] : posterLifeParts(m, true)) if (part) consider(part, fontSubMm(5, o)); // 028: đo như cũ
    for (const w of husbandNote(m).toUpperCase().split(/\s+/)) if (w) consider(w, fontSubMm(5, o));
    if (isMartyr(m)) consider('LIỆT SỸ', fontSubMm(5, o));
  }
  return { word, mm };
}

/** Bề rộng ô chuẩn đời 5+: từ dài nhất ở cỡ chữ đang xét + đệm mỗi bên, làm tròn lên 0,5mm. */
export function stdBoxWidth5(members: Member[], o?: PosterLayoutOptions): number {
  return Math.ceil((longestStdWord(members, o).mm + 2 * (o?.padMm ?? PAD_MM)) * 2) / 2;
}

/** Bề rộng ô một người: đời 6+ dùng ô chuẩn; đời 1–5 rộng theo nội dung
 *  (ô ngang, 28/12/2026). Ô hẹp (hepOMm): đời 6+ rộng theo từ dài nhất
 *  của chính người đó, trần hepOMm, tên xuống nhiều dòng; đời 1–5 ít
 *  người nên ô ngang rộng đủ toàn bộ tên một dòng, không trần hepOMm. */
/** Bề rộng tối thiểu để từ dài nhất trong ô vừa nguyên từ ở cỡ chữ
 *  chung của nhóm đời (+ đệm hai bên, + khoảng thở giãn chữ). */
export function beRongVuaTuDaiNhat(m: Member, wives: Member[], o?: PosterLayoutOptions): number {
  const fm = fontMainMm(m.doi <= 5 ? 5 : 6, o);
  const fs = fontSubMm(m.doi <= 5 ? 5 : 6, o);
  let mm = 0;
  const consider = (t: string, f: number) => { mm = Math.max(mm, textWidthMm(t, f, o)); };
  const ten = (p: Member, f: number) => { for (const w of tachTu(tenHienThiIn(p.ho_ten, p.doi).toUpperCase())) consider(w, f); };
  ten(m, fm);
  if (isStandaloneDau(m)) for (const w of tachTu('- CHƯA RÕ CHỒNG')) consider(w, fm);
  for (const part of posterLifeParts(m, true)) consider(part, fs);
  for (const w of tachTu(husbandNote(m).toUpperCase())) consider(w, fs);
  if (isMartyr(m)) consider('LIỆT SỸ', fs);
  for (const wife of wives) {
    ten(wife, fm);
    for (const part of posterLifeParts(wife, true)) consider(part, fs);
  }
  return mm / (o?.oGon ? 0.97 : 0.92) + 2 * (o?.padMm ?? PAD_MM);
}

/** Bề rộng để họ tên (và tên vợ trong ô) nằm MỘT dòng, không xuống
 *  dòng (29/12/2026: "kéo rộng ô ngang ra để khỏi xuống dòng"). */
export function beRongONgangMotDong(m: Member, wives: Member[], o?: PosterLayoutOptions): number {
  const fm = fontMainMm(m.doi <= 5 ? 5 : 6, o);
  let mm = textWidthMm(tenHienThiIn(m.ho_ten, m.doi).toUpperCase(), fm, o);
  for (const wife of wives) mm = Math.max(mm, textWidthMm(tenHienThiIn(wife.ho_ten, wife.doi).toUpperCase(), fm, o));
  return mm / (o?.oGon ? 0.97 : 0.92) + 2 * (o?.padMm ?? PAD_MM) + (o?.oGon ? 0.5 : 2);
}

export function boxWidthMm(m: Member, wives: Member[], stdW: number, o?: PosterLayoutOptions): number {
  // Ô cứng một cỡ, nhưng tự nới rộng khi từ dài nhất không vừa ở cỡ
  // chữ chung (28/12/2026) — thay vì co chữ riêng của ô đó. Bố cục
  // thật dùng bề rộng này nên khổ gợi ý tự tăng khi cần.
  const can = beRongVuaTuDaiNhat(m, wives, o);
  // Ô ngang đời 1–5: kéo rộng đủ họ tên một dòng, mọi ô cùng nhóm một
  // cỡ theo người cần rộng nhất (earlyBoxWmm layout tính), chữ vợ
  // không lấn mép ô (29/12/2026).
  if (m.doi <= 5) return Math.max(o?.oGon ? 44 : O_CUNG_NGANG_W_MM, can, o?.earlyBoxWmm ?? beRongONgangMotDong(m, wives, o));
  if (o?.wideIds?.has(m.id)) return Math.max(stdW, o?.oGon ? 40 : 48, can, beRongONgangMotDong(m, wives, o));
  if (o?.hepOMm) return Math.max(o.hepOMm, can);
  return Math.max(stdW, can);
}

export function boxHeightMm(m: Member, wives: Member[], w: number, o?: PosterLayoutOptions): number {
  const chuan = boxHeightChuanMm(m, wives, o);
  const innerW = Math.max(1, w - 2 * (o?.padMm ?? PAD_MM));
  const thuc = linesHeightMm(personTextLines(m, wives, innerW, o)) + 0.3;
  return Math.max(chuan, thuc);
}

/** Số cột lá: trước gom và sau gom anh em liền nhau không con thành khối dọc. */
export function leafColumns(members: Member[], group: boolean): number {
  const { childrenOf, roots, wivesOf } = buildPosterTree(members);
  const width = (m: Member): number => {
    const ch = childrenOf.get(m.id) ?? [];
    if (!ch.length) return 1;
    let total = 0, i = 0;
    while (i < ch.length) {
      // Suất đinh đời 1–4 luôn ô riêng; đời 5+ giữ gom anh em không con
      // như chuẩn cũ để vừa khổ (tách hết suất đinh: needW 291,7cm > 216cm).
      // (vd hai suất đinh đời 4 không gộp chung khung);
      // con dâu chưa rõ chồng cũng ô riêng cuối (chuẩn 13/12).
      if (group && (ch[i].vai_tro === 'con_gai' || (ch[i].doi >= 5 && !isStandaloneDau(ch[i]))) && !(childrenOf.get(ch[i].id)?.length) && !(wivesOf.get(ch[i].id)?.length)) {
        let j = i;
        while (j < ch.length && (ch[j].vai_tro === 'con_gai' || (ch[j].doi >= 5 && !isStandaloneDau(ch[j]))) && !(childrenOf.get(ch[j].id)?.length) && !(wivesOf.get(ch[j].id)?.length)) j++;
        total += 1; i = j;
      } else { total += width(ch[i]); i++; }
    }
    return total;
  };
  return roots.reduce((s, r) => s + width(r), 0);
}

// ---------------------------------------------------------------------------
// Xếp thật contour từng dải đời (bước 3 lệnh 011, lần 2).
// ---------------------------------------------------------------------------

export interface PosterBox {
  /** id người chính đầu tiên của ô/khối. */
  id: string;
  member: Member;
  wives: Member[];
  /** Mọi người chính trong ô/khối (khối dọc: nhiều người, theo thu_tu). */
  persons: { member: Member; wives: Member[] }[];
  kind: 'box' | 'block';
  x: number; y: number; w: number; h: number; doi: number;
  /** Hàng khi gấp đời (0/1); 0 nếu không gấp. */
  foldRow: number;
  parentId: string | null;
  /** Ô vợ: id của chồng (mỗi người một ô). */
  spouseOf?: string;
  textLines: PosterTextLine[];
  /** Y bắt đầu của từng người trong khối (mm, tuyệt đối trên khổ). */
  personTops: number[];
}
export interface PosterLine {
  parentId: string;
  childIds: string[];
  /** Đoạn gấp khúc: [dọc cha, ngang bus, dọc từng con]. */
  segments: { x1: number; y1: number; x2: number; y2: number }[];
  busY: number;
  busX0: number;
  busX1: number;
  /** Con nối theo mẹ (cha/mẹ là con_gai): vẽ đứt nét cam như màn hình. */
  motherLink: boolean;
}
export interface PosterBand { doi: number; foldRow: number; y: number; h: number }
/** Vòng nhãn "Đời N" (bán kính 9mm) — toạ độ dùng chung vẽ + script kiểm. */
/** Nhãn đời ô ngang một dòng "ĐỜI N" (lệnh 023): rộng w, cao h, tâm (cx,cy).
 *  r = w/2 giữ cho script kiểm cũ đo khoảng hở với câu đối. */
export interface PosterLabel { doi: number; cx: number; cy: number; r: number; w: number; h: number }
/** Kích thước nhãn đời ô ngang (mm), dùng chung bản in và phả đồ. */
export const GEN_LABEL = { w: 18, h: 9, fontMm: 4.6, radiusMm: 2 } as const;

/** Nhãn đời (hình chữ nhật) có chạm ô hay đoạn line nào không. */
export function genLabelHits(
  cx: number, cy: number,
  boxes: { x: number; y: number; w: number; h: number }[],
  segs: { x1: number; y1: number; x2: number; y2: number }[],
): { box: number; line: number } {
  const x0 = cx - GEN_LABEL.w / 2, x1 = cx + GEN_LABEL.w / 2;
  const y0 = cy - GEN_LABEL.h / 2, y1 = cy + GEN_LABEL.h / 2;
  const box = boxes.filter((b) => b.x < x1 - 0.01 && b.x + b.w > x0 + 0.01 && b.y < y1 - 0.01 && b.y + b.h > y0 + 0.01).length;
  const line = segs.filter((sg) => {
    const n = Math.max(2, Math.ceil(Math.hypot(sg.x2 - sg.x1, sg.y2 - sg.y1) / 0.5));
    for (let i = 0; i <= n; i++) {
      const px = sg.x1 + ((sg.x2 - sg.x1) * i) / n, py = sg.y1 + ((sg.y2 - sg.y1) * i) / n;
      if (px > x0 - 0.5 && px < x1 + 0.5 && py > y0 - 0.5 && py < y1 + 0.5) return true;
    }
    return false;
  }).length;
  return { box, line };
}
/**
 * Huy hiệu số đời trên đầu mỗi khung phả đồ trực quan (bổ sung 012):
 * tròn đỏ đường kính 5mm, chỉ ghi số đời; tâm cách mép trái khung 2,5mm,
 * đáy cách mép trên khung 0,5mm. Khối xếp chồng chỉ một huy hiệu.
 * Toạ độ suy từ khung, không đổi bố cục/line/khổ/cỡ chữ.
 */
export const POSTER_BADGE = { r: 2.5, cxFromLeftMm: 2.5, bottomGapMm: 0.5 } as const;
export interface PosterBadge { boxId: string; doi: number; cx: number; cy: number; r: number }
export interface PosterLayout {
  boxes: PosterBox[];
  lines: PosterLine[];
  /** Đường ngang nối vợ chồng (mỗi người một ô). */
  spouseSegments: { x1: number; y1: number; x2: number; y2: number }[];
  bands: PosterBand[];
  labels: PosterLabel[];
  badges: PosterBadge[];
  zone: ReturnType<typeof treeZone>;
  geom: PosterGeom;
  stdBoxW5: number;
  /** Bề ngang thật của cây sau xếp: maxX − minX của mọi ô/khối (mm). */
  needW: number;
  haveW: number;
  needH: number;
  haveH: number;
  fits: boolean;
  minX: number;
  maxX: number;
  /** Bề rộng cây tính từ tâm cặp thủy tổ sang trái/phải (mm): giữ thủy
   *  tổ đúng giữa trang thì khổ phải đủ cả hai phía này + lề câu đối,
   *  không chỉ đủ tổng needW (nhánh trái đông hơn thì tràn lề trái). */
  needLeftMm: number;
  needRightMm: number;
  /** Lề thật còn lại hai phía vùng cây sau khi căn thủy tổ giữa trang. */
  leTraiMm: number;
  lePhaiMm: number;
  /** Số ô/khối theo đời (khối dọc tính 1 cột). */
  colsByDoi: Record<number, number>;
  /** Số cột chiếm chỗ ở dải đời đó, kể cả khối đời trên kéo xuống. */
  occupiedByDoi: Record<number, number>;
  /** Bề ngang span (maxX−minX) của riêng các ô/khối thuộc đời đó. */
  spanByDoi: Record<number, number>;
  /** Đời quyết định bề ngang: số cột chiếm dải nhiều nhất (span tổ tiên trải
   * khắp cây nên không dùng span); kèm đời chạm mép trái/phải nhất. */
  decidingDoi: number;
  minXDoi: number;
  maxXDoi: number;
  blockCount: number;
  maxBlockPersons: number;
  gapMm: number;
  lineGapMm: number;
  lineGapByDoi: Record<number, number>;
  font: PosterFontKey;
  /** Từ dài nhất quyết định ô chuẩn đời 5+ (đo font thật). */
  longestWord: { word: string; mm: number };
  /** Đời chặn bề ngang (lần 3 mục 2): mỗi lần ghép anh em, dải cho shift lớn
   * nhất được ghi 1 lần chặn + số mm biên nó ép vượt mọi dải khác. */
  blocking: { doi: number; count: number; mm: number }[];
  /** Ô/khối ở mép trái/phải nhất của cây (không ghi tên). */
  edgeLeft: { doi: number; kind: 'box' | 'block'; w: number; persons: number; hasChildren: boolean };
  edgeRight: { doi: number; kind: 'box' | 'block'; w: number; persons: number; hasChildren: boolean };
}

interface Node {
  persons: { member: Member; wives: Member[] }[];
  /** Ô từng người trong đơn vị (chồng + vợ khi mỗi người một ô; khối dọc: chồng chéo dọc). */
  unit: { member: Member; wives: Member[]; w: number; h: number; dx: number; spouseOf?: string }[];
  kind: 'box' | 'block';
  doi: number;
  foldRow: number;
  w: number;
  h: number;
  children: Node[];
  parent: Node | null;
  /** Tâm ngang tương đối trong cây con của chính nó (gốc cây con = 0).
   *  Điểm neo là TÂM Ô người chính (con), không phải tâm cả đơn vị vợ
   *  chồng: đường rơi từ cha mẹ chạm trực tiếp nóc ô con (28/12/2026). */
  relCx: number;
  /** Khoảng từ mép trái đơn vị tới tâm ô người chính. */
  headDx: number;
  /** Contour trái/phải theo chỉ số dải tuyệt đối, tương đối relCx; null = không chiếm. */
  left: (number | null)[];
  right: (number | null)[];
}

function layoutOnce(members: Member[], o: PosterLayoutOptions): PosterLayout {
  const gap = Math.max(KHE_O_TOI_THIEU_MM, o.gapMm ?? MIN_GAP_MM);
  const lineGap = o.lineGapMm ?? MIN_LINE_GAP_MM;
  const lineGapFor = (doi: number) => o.lineGapByDoi?.[doi] ?? lineGap;
  const foldDoi = o.foldDoi ?? null;
  const geom = posterGeom(o);
  const zone = geom.treeZone;
  const { main, wivesOf, childrenOf, roots } = buildPosterTree(members);
  const stdW = stdBoxWidth5(members, o);
  const maxDoi = Math.max(...main.map((m) => m.doi));
  const minDoi = Math.min(...main.map((m) => m.doi));

  const motO = Boolean(o.moiNguoiMotO);
  if (!o.earlyBoxWmm) {
    let ew = O_CUNG_NGANG_W_MM;
    for (const m of main) if (m.doi <= 5) ew = Math.max(ew, beRongONgangMotDong(m, motO ? [] : wivesOf.get(m.id) ?? [], o));
    if (motO) for (const m of members) if (m.doi <= 5 && m.vai_tro === 'vo_dau') ew = Math.max(ew, beRongONgangMotDong(m, [], o));
    o = { ...o, earlyBoxWmm: Math.ceil(ew * 2) / 2 };
  }
  const personBox = (m: Member) => {
    const wives = motO ? [] : wivesOf.get(m.id) ?? [];
    const w = boxWidthMm(m, wives, stdW, o);
    const h = boxHeightMm(m, wives, w, o);
    if (!motO) return { member: m, wives, w, h };
    // Đơn vị vợ chồng: chồng trái, vợ 1, vợ 2... phải, mỗi người một ô.
    const unit: { member: Member; wives: Member[]; w: number; h: number; dx: number; spouseOf?: string }[] = [{ member: m, wives: [], w, h, dx: 0 }];
    let dx = w;
    for (const wife of wivesOf.get(m.id) ?? []) {
      const ww = boxWidthMm(wife, [], stdW, o);
      const wh = boxHeightMm(wife, [], ww, o);
      dx += Math.max(SPOUSE_GAP_MM, o.spouseGapMm ?? SPOUSE_GAP_MM);
      unit.push({ member: wife, wives: [], w: ww, h: wh, dx, spouseOf: m.id });
      dx += ww;
    }
    return { member: m, wives, w: dx, h: Math.max(...unit.map((u) => u.h)), unit };
  };
  const cache = new Map<string, ReturnType<typeof personBox>>();
  const pb = (m: Member) => {
    let v = cache.get(m.id);
    if (!v) { v = personBox(m); cache.set(m.id, v); }
    return v;
  };
  const hasKids = (m: Member) => (childrenOf.get(m.id)?.length ?? 0) > 0;

  // Gom anh em liền nhau không con thành khối dọc (không đảo thứ tự).
  // Khối 1 người = ô thường. Trả danh sách nhóm con của một cha.
  // Con dâu chưa rõ chồng KHÔNG bao giờ gom: luôn ô riêng "- CHƯA RÕ CHỒNG"
  // xếp cuối anh chị em (chuẩn 13/12) — sửa lỗi gộp chung với chị gái kề
  // (con dâu chưa rõ chồng đời 3 bị gộp vào ô người khác).
  const childGroups = (parent: Member): Member[][] => {
    const kids = childrenOf.get(parent.id) ?? [];
    const groups: Member[][] = [];
    let i = 0;
    while (i < kids.length) {
      // Suất đinh đời 1–4 ô riêng; đời 5+ gom như cũ.
      if (!motO && (kids[i].vai_tro === 'con_gai' || (kids[i].doi >= 5 && !isStandaloneDau(kids[i]))) && !hasKids(kids[i]) && !(wivesOf.get(kids[i].id)?.length)) {
        let j = i;
        while (j < kids.length && (kids[j].vai_tro === 'con_gai' || (kids[j].doi >= 5 && !isStandaloneDau(kids[j]))) && !hasKids(kids[j]) && !(wivesOf.get(kids[j].id)?.length)) j++;
        groups.push(kids.slice(i, j));
        i = j;
      } else { groups.push([kids[i]]); i++; }
    }
    return groups;
  };
  const blockHeight = (group: Member[]) =>
    group.reduce((s, m) => s + pb(m).h, 0) + (group.length - 1) * 2;
  const blockWidth = (group: Member[]) => Math.max(...group.map((m) => pb(m).w));

  // Dải đời: cao = ô cao nhất của đời (không tính khối dọc) + khe line.
  // Gấp đời: thêm một dải hàng 2 cùng chiều cao ngay dưới hàng 1.
  // Người nằm trong khối dọc nhiều người không tính vào chiều cao dải đời.
  const inBlock = new Set<string>();
  for (const parent of main)
    for (const g of childGroups(parent))
      if (g.length > 1) for (const m of g) inBlock.add(m.id);
  const bandH = new Map<number, number>();
  for (let d = minDoi; d <= maxDoi; d++) {
    const singles = main.filter((m) => m.doi === d && !inBlock.has(m.id));
    const pool = singles.length ? singles : main.filter((m) => m.doi === d);
    bandH.set(d, Math.max(10, ...pool.map((m) => pb(m).h)));
  }
  interface Slot { doi: number; foldRow: number; y: number; h: number }
  const slots: Slot[] = [];
  {
    let y = 0;
    for (let d = minDoi; d <= maxDoi; d++) {
      slots.push({ doi: d, foldRow: 0, y, h: bandH.get(d)! });
      y += bandH.get(d)!;
      if (d === foldDoi) {
        y += FOLD_ROW_GAP_MM;
        slots.push({ doi: d, foldRow: 1, y, h: bandH.get(d)! });
        y += bandH.get(d)!;
      }
      if (d < maxDoi) y += lineGapFor(d);
    }
  }
  const slotIndex = (doi: number, foldRow: number) =>
    slots.findIndex((s) => s.doi === doi && s.foldRow === foldRow);
  const bandsTotalH = slots.length ? slots[slots.length - 1].y + slots[slots.length - 1].h : 0;
  const blockingMap = new Map<number, { count: number; mm: number }>();
  const recordBlocking = (slotIdx: number, marginalMm: number) => {
    const doi = slots[slotIdx].doi;
    const cur = blockingMap.get(doi) ?? { count: 0, mm: 0 };
    cur.count += 1;
    cur.mm += Math.max(0, marginalMm);
    blockingMap.set(doi, cur);
  };

  // Khối quá dài (kéo tới gần chân vùng cây) chia 2 cột cạnh nhau.
  const splitGroup = (group: Member[]): Member[][] => {
    if (group.length < 2) return [group];
    const doi = group[0].doi;
    const avail = zone.h - slots[slotIndex(doi, 0)].y;
    if (blockHeight(group) <= avail && blockHeight(group) <= (o.blockSplitHeightMm ?? Infinity)) return [group];
    const half = Math.ceil(group.length / 2);
    return [group.slice(0, half), group.slice(half)];
  };

  const buildNode = (group: Member[], parent: Node | null, foldRow: number): Node => {
    const head = group[0];
    const kind: Node['kind'] = group.length > 1 ? 'block' : 'box';
    const w = blockWidth(group);
    const h = kind === 'block' ? blockHeight(group) : pb(head).h;
    const node: Node = {
      persons: group.map((m) => ({ member: m, wives: motO ? [] : wivesOf.get(m.id) ?? [] })),
      unit: motO && group.length === 1
        ? (pb(head).unit ?? [{ member: head, wives: [], w: pb(head).w, h: pb(head).h, dx: 0 }])
        : group.map((m) => ({ member: m, wives: wivesOf.get(m.id) ?? [], w: pb(m).w, h: pb(m).h, dx: 0 })),
      kind, doi: head.doi, foldRow, w, h,
      children: [], parent, relCx: 0,
      headDx: 0,
      left: new Array(slots.length).fill(null),
      right: new Array(slots.length).fill(null),
    };
    if (kind === 'box' && hasKids(head)) {
      let childIdx = 0;
      for (const g of childGroups(head)) {
        for (const sub of splitGroup(g)) {
          const row = sub[0].doi === foldDoi ? childIdx % 2 : 0;
          node.children.push(buildNode(sub, node, row));
          childIdx++;
        }
      }
    }
    node.headDx = kind === 'block' ? w / 2 : node.unit[0].dx + node.unit[0].w / 2;
    // Contour của chính ô/khối: mọi dải mà nó chiếm (khối kéo xuống tính đủ).
    const mySlot = slotIndex(node.doi, foldRow);
    const top = slots[mySlot].y;
    const bottom = top + h;
    for (let s = 0; s < slots.length; s++) {
      const sl = slots[s];
      // Chiếm dải nếu thân ô/khối cắt dải, hoặc đáy khối lấn quá giữa khe
      // line phía trên dải (bus ngang ở giữa khe không được cắt khối).
      const expandedTop = sl.y - (s > 0 ? (sl.y - (slots[s - 1].y + slots[s - 1].h)) / 2 : 0);
      if (bottom > expandedTop && top < sl.y + sl.h) {
        node.left[s] = -node.headDx;
        node.right[s] = w - node.headDx;
      }
    }
    // Gấp đời: đường dọc xuyên dải kề phải có cột dự trữ để ô hàng kia
    // không đè lên line (con hàng 2: line từ bus trên xuyên hàng 1;
    // cha hàng 1 có con: line xuống bus dưới xuyên hàng 2).
    if (foldDoi !== null && node.doi === foldDoi) {
      if (foldRow === 1) {
        const s = slotIndex(foldDoi, 0);
        node.left[s] = Math.min(node.left[s] ?? Infinity, -LINE_HALF_RESERVE_MM);
        node.right[s] = Math.max(node.right[s] ?? -Infinity, LINE_HALF_RESERVE_MM);
      } else if (node.children.length) {
        const s = slotIndex(foldDoi, 1);
        node.left[s] = Math.min(node.left[s] ?? Infinity, -LINE_HALF_RESERVE_MM);
        node.right[s] = Math.max(node.right[s] ?? -Infinity, LINE_HALF_RESERVE_MM);
      }
    }
    if (!node.children.length) return node;

    // Con gom theo mẹ (vợ 1 trước vợ 2) để mỗi nhóm con nằm thẳng dưới
    // mẹ của mình; trong nhóm giữ nguyên thứ tự anh chị em.
    if (motO) {
      const wives0 = wivesOf.get(head.id) ?? [];
      if (wives0.length > 1) {
        const rank = (c: Node) => {
          const wi = wives0.findIndex((w) => w.id === (c.persons[0].member.id_me || ''));
          return wi >= 0 ? wi : 0;
        };
        node.children = node.children
          .map((c, i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c) || a.i - b.i)
          .map((x) => x.c);
      }
    }
    // Xếp con trái→phải bằng contour từng dải: con sau dịch phải vừa đủ
    // để contour trái của nó cách contour phải đã xếp ≥ khe tối thiểu
    // ở MỌI dải cả hai cùng chiếm. Nhờ vậy lá đời nông chỉ chiếm bề ngang
    // ở đời của nó, nhánh bên cạnh dàn con cháu vào chỗ trống bên dưới.
    const offsets: number[] = [0];
    const mergedL: (number | null)[] = node.children[0].left.slice();
    const mergedR: (number | null)[] = node.children[0].right.slice();
    for (let i = 1; i < node.children.length; i++) {
      const child = node.children[i];
      let shift = -Infinity, second = -Infinity, argSlot = -1;
      for (let s = 0; s < slots.length; s++) {
        if (mergedR[s] !== null && child.left[s] !== null) {
          const need = mergedR[s]! + gap - child.left[s]!;
          if (need > shift) { second = shift; shift = need; argSlot = s; }
          else if (need > second) second = need;
        }
      }
      if (argSlot >= 0) recordBlocking(argSlot, Number.isFinite(second) ? shift - second : 0);
      if (!Number.isFinite(shift)) shift = offsets[i - 1] + gap;
      offsets.push(shift);
      for (let s = 0; s < slots.length; s++) {
        if (child.left[s] !== null)
          mergedL[s] = mergedL[s] === null ? child.left[s]! + shift : Math.min(mergedL[s]!, child.left[s]! + shift);
        if (child.right[s] !== null)
          mergedR[s] = mergedR[s] === null ? child.right[s]! + shift : Math.max(mergedR[s]!, child.right[s]! + shift);
      }
    }
    // Nhánh nào thẳng xuống nhánh đó (28/12/2026): điểm giữa đoạn vợ
    // chồng của đúng người mẹ phải nằm ngay trên trung điểm thanh ngang
    // con của mẹ đó, đường xuống là một đoạn dọc thẳng, không gấp khúc
    // ngang. Một vợ: cả đơn vị căn giữa trên nhóm con. Nhiều vợ có con:
    // các vợ giãn ra, mỗi vợ nằm trên nhóm con của mình (đoạn nối vợ
    // chồng dài ra), thay vì dồn con liên tục rồi bẻ đường nối.
    const wives = motO ? wivesOf.get(head.id) ?? [] : [];
    if (!wives.length) {
      const mid = (offsets[0] + offsets[offsets.length - 1]) / 2;
      node.children.forEach((c, i) => { c.relCx = offsets[i] - mid; });
      for (let s = 0; s < slots.length; s++) {
        if (mergedL[s] !== null)
          node.left[s] = node.left[s] === null ? mergedL[s]! - mid : Math.min(node.left[s]!, mergedL[s]! - mid);
        if (mergedR[s] !== null)
          node.right[s] = node.right[s] === null ? mergedR[s]! - mid : Math.max(node.right[s]!, mergedR[s]! - mid);
      }
      return node;
    }
    // Nhóm con theo mẹ (chưa rõ mẹ theo vợ đầu, như khi vẽ line).
    const groupOf = node.children.map((c) => {
      const me = c.persons[0].member.id_me || '';
      const wi = wives.findIndex((w) => w.id === me);
      return wi >= 0 ? wi : 0;
    });
    const groupMid = (wi: number) => {
      const idx = groupOf.map((g, i) => (g === wi ? i : -1)).filter((i) => i >= 0);
      return idx.length ? (offsets[idx[0]] + offsets[idx[idx.length - 1]]) / 2 : null;
    };
    const unit = node.unit;
    const spouseGap = Math.max(SPOUSE_GAP_MM, o.spouseGapMm ?? SPOUSE_GAP_MM);
    const minDist = (i: number) => (unit[i - 1].w + unit[i].w) / 2 + spouseGap;
    const centers: number[] = new Array(unit.length).fill(0);
    const midAll = (offsets[0] + offsets[offsets.length - 1]) / 2;
    const g0 = groupMid(0);
    centers[0] = g0 !== null ? g0 - minDist(1) / 2 : midAll - node.w / 2 + unit[0].w / 2;
    for (let i = 1; i < unit.length; i++) {
      const g = groupMid(i - 1);
      if (g === null) { centers[i] = centers[i - 1] + minDist(i); continue; }
      // Cần (centers[i-1]+centers[i])/2 = g và centers[i] cách người
      // trước ít nhất minDist; nhóm con quá sát thì dịch nhóm con của
      // mẹ này (và mọi nhóm sau) sang phải cho đủ chỗ, không bẻ line.
      const needG = centers[i - 1] + minDist(i) / 2;
      if (g < needG) {
        const delta = needG - g;
        node.children.forEach((c, j) => { if (groupOf[j] >= i - 1) offsets[j] += delta; });
      }
      centers[i] = 2 * Math.max(g, needG) - centers[i - 1];
    }
    const unitLeft = Math.min(...centers.map((c, i) => c - unit[i].w / 2));
    const unitRight = Math.max(...centers.map((c, i) => c + unit[i].w / 2));
    // Điểm neo = tâm ô người chính; điểm giữa đoạn vợ chồng nằm lệch
    // phải tâm ô chính đúng nửa khoảng hai tâm, và trung điểm tâm ô
    // con đầu–cuối của từng mẹ nằm ngay dưới điểm giữa đoạn đó.
    const anchor = centers[0];
    node.w = unitRight - unitLeft;
    node.headDx = anchor - unitLeft;
    unit.forEach((u, i) => { u.dx = centers[i] - u.w / 2 - unitLeft; });
    node.children.forEach((c, i) => { c.relCx = offsets[i] - anchor; });
    // Contour: hợp contour con (đã dịch) với span đơn vị cha mẹ; gốc
    // toạ độ là tâm ô người chính.
    for (let s = 0; s < slots.length; s++) {
      let l: number | null = null, r: number | null = null;
      node.children.forEach((c, i) => {
        if (c.left[s] !== null) l = l === null ? c.left[s]! + offsets[i] : Math.min(l, c.left[s]! + offsets[i]);
        if (c.right[s] !== null) r = r === null ? c.right[s]! + offsets[i] : Math.max(r, c.right[s]! + offsets[i]);
      });
      if (l !== null) node.left[s] = node.left[s] === null ? l - anchor : Math.min(node.left[s]!, l - anchor);
      if (r !== null) node.right[s] = node.right[s] === null ? r - anchor : Math.max(node.right[s]!, r - anchor);
    }
    node.left[mySlot] = Math.min(node.left[mySlot] ?? Infinity, unitLeft - anchor);
    node.right[mySlot] = Math.max(node.right[mySlot] ?? -Infinity, unitRight - anchor);
    return node;
  };

  // Gốc: thường chỉ NGÀI ĐẦU HỌ; gốc phụ (con dâu chưa rõ chồng Cha ngoài phạm vi…)
  // xếp cạnh nhau bằng contour như anh em.
  const rootNodes = roots.map((r) => buildNode([r], null, 0));
  const rootOffsets: number[] = [0];
  if (rootNodes.length) {
    const accR: (number | null)[] = rootNodes[0].right.slice();
    for (let i = 1; i < rootNodes.length; i++) {
      const rt = rootNodes[i];
      let shift = -Infinity, second = -Infinity, argSlot = -1;
      for (let s = 0; s < slots.length; s++)
        if (accR[s] !== null && rt.left[s] !== null) {
          const need = accR[s]! + gap * 2 - rt.left[s]!;
          if (need > shift) { second = shift; shift = need; argSlot = s; }
          else if (need > second) second = need;
        }
      if (argSlot >= 0) recordBlocking(argSlot, Number.isFinite(second) ? shift - second : 0);
      if (!Number.isFinite(shift)) shift = rootOffsets[i - 1] + gap * 2;
      rootOffsets.push(shift);
      for (let s = 0; s < slots.length; s++)
        if (rt.right[s] !== null)
          accR[s] = accR[s] === null ? rt.right[s]! + shift : Math.max(accR[s]!, rt.right[s]! + shift);
    }
  }

  // Đặt toạ độ tuyệt đối (tạm, gốc cây tại 0), rồi dịch vào vùng cây.
  interface Placed { node: Node; cx: number }
  const placed: Placed[] = [];
  const place = (node: Node, cx: number) => {
    placed.push({ node, cx });
    for (const c of node.children) place(c, cx + c.relCx);
  };
  rootNodes.forEach((r, i) => place(r, rootOffsets[i]));

  // Không đóng gói hàng dồn sát nữa (28/12/2026): cha mẹ phải nằm ngay
  // trên nhóm con, đường xuống thẳng dọc, nhánh nào thẳng xuống nhánh đó.

  let minX = Infinity, maxX = -Infinity, maxBottom = 0;
  for (const { node, cx } of placed) {
    minX = Math.min(minX, cx - node.headDx);
    maxX = Math.max(maxX, cx - node.headDx + node.w);
    maxBottom = Math.max(maxBottom, slots[slotIndex(node.doi, node.foldRow)].y + node.h);
  }
  const needW = maxX - minX;
  const needH = Math.max(bandsTotalH, maxBottom);
  // Ông bà thủy tổ (đời 1) luôn nằm giữa trang, ngay dưới cuốn thư
  // (28/12/2026): dịch toàn cây theo ngang sao cho điểm giữa đoạn nối
  // vợ chồng của cặp đời 1 trùng đúng tâm trang; các đời dưới giữ
  // nguyên quan hệ cha–con nên đường nối vẫn thẳng, không gấp khúc.
  // Không căn giữa theo khung bao toàn cây nữa (cây lệch nhánh làm
  // cặp thủy tổ lệch khỏi cuốn thư).
  // Vừa khổ phải tính theo hai phía từ tâm thủy tổ: nhánh trái đông
  // hơn thì tổng bề rộng vừa vùng cây vẫn tràn lề trái, phải còn dư
  // (28/12/2026, người dùng chọn giữ thủy tổ giữa + tăng khổ giấy).
  const goc = placed.find(({ node }) => node.doi === Math.min(...placed.map((x) => x.node.doi)));
  let tamCap = (minX + maxX) / 2;
  if (goc) {
    const u = goc.node.unit;
    const x0 = goc.cx - goc.node.headDx;
    tamCap = u.length >= 2
      ? x0 + (u[0].dx + u[0].w + u[1].dx) / 2
      : x0 + goc.node.w / 2;
  }
  const needLeftMm = tamCap - minX;
  const needRightMm = maxX - tamCap;
  const leTraiMm = geom.w / 2 - needLeftMm - zone.x;
  const lePhaiMm = zone.x + zone.w - (geom.w / 2 + needRightMm);
  const fits = leTraiMm >= -0.01 && lePhaiMm >= -0.01 && needH <= zone.h;
  const ox = geom.w / 2 - tamCap;
  // Dồn khối cây lên phía trên một chút: chỉ để khoảng trống phía trên
  // bằng ~22% phần dư (không căn giữa hẳn gây trống nóc), phần dư còn
  // lại nằm phía dưới; vẫn cách cuốn thư một khoảng rõ.
  const oy = zone.y + (o.stretch && fits ? Math.min(40, Math.max(0, (zone.h - 30 - needH) * 0.05)) : 0); // dồn cây lên trên, khe ngắn nên không căn giữa
  // Không căn lại riêng từng hàng đời — chỉ dịch toàn cây một lần để
  // cặp thủy tổ giữa trang; điểm giữa đoạn vợ chồng cha mẹ vẫn nằm
  // trên trung điểm tâm ô con đầu–con cuối.
  const boxes: PosterBox[] = [];
  const headBoxOf = new Map<Node, PosterBox>();
  for (const { node, cx } of placed) {
    const x0 = cx - node.headDx + ox;
    const y = slots[slotIndex(node.doi, node.foldRow)].y + oy;
    if (motO) {
      // Mỗi người một ô: chồng trái, vợ phải, cùng hàng đời.
      node.unit.forEach((u, i) => {
        const lines = personTextLines(u.member, [], u.w - 2 * (o.padMm ?? PAD_MM), o);
        const box: PosterBox = {
          id: u.member.id, member: u.member, wives: [],
          persons: [{ member: u.member, wives: [] }],
          kind: 'box', x: x0 + u.dx, y, w: u.w, h: u.h, doi: node.doi, foldRow: node.foldRow,
          parentId: i === 0 && node.parent ? node.parent.persons[0].member.id : null,
          spouseOf: u.spouseOf, textLines: lines, personTops: [y],
        };
        boxes.push(box);
        if (i === 0) headBoxOf.set(node, box);
      });
      continue;
    }
    const textLines: PosterTextLine[] = [];
    const personTops: number[] = [];
    let cursor = y;
    node.persons.forEach((p, i) => {
      if (i > 0) cursor += 2;
      personTops.push(cursor);
      const lines = personTextLines(p.member, p.wives, node.w - 2 * (o.padMm ?? PAD_MM), o);
      textLines.push(...lines);
      cursor += boxHeightMm(p.member, p.wives, node.w, o);
    });
    const box: PosterBox = {
      id: node.persons[0].member.id,
      member: node.persons[0].member,
      wives: node.persons[0].wives,
      persons: node.persons,
      kind: node.kind,
      x: x0, y, w: node.w, h: node.h, doi: node.doi, foldRow: node.foldRow,
      parentId: node.parent ? node.parent.persons[0].member.id : null,
      textLines, personTops,
    };
    boxes.push(box);
    headBoxOf.set(node, box);
  }
  const boxByNode = headBoxOf;

  // Đường ngang nối vợ chồng (mỗi người một ô).
  const spouseSegments: PosterLayout['spouseSegments'] = [];
  if (motO) {
    const byIdBox = new Map(boxes.map((b) => [b.id, b]));
    const prevOf = new Map<string, PosterBox>();
    for (const b of boxes) {
      if (!b.spouseOf) continue;
      const prev = prevOf.get(b.spouseOf) ?? byIdBox.get(b.spouseOf)!;
      const y = b.y + Math.min(prev.h, b.h) / 2;
      spouseSegments.push({ x1: prev.x + prev.w, y1: y, x2: b.x, y2: y });
      prevOf.set(b.spouseOf, b);
    }
  }
  // Line thẳng: điểm giữa đoạn ngang nối vợ chồng (theo mẹ của con) →
  // trung điểm thanh ngang nối con → đỉnh từng con. Không có vợ thì thả
  // từ đáy ô cha/mẹ như cũ.
  const lines: PosterLine[] = [];
  // Tra vợ/tâm đơn vị theo id sẵn, tránh quét toàn bộ ô cho từng nhà
  // (họ 1.000 người, bộ chọn phương án xếp thử nhiều lần).
  const wivesByHead = new Map<string, PosterBox[]>();
  if (motO) {
    for (const b of boxes) if (b.spouseOf) {
      const a = wivesByHead.get(b.spouseOf) ?? [];
      a.push(b);
      wivesByHead.set(b.spouseOf, a);
    }
  }
  for (const { node } of placed) {
    if (!node.children.length) continue;
    const pBox = boxByNode.get(node)!;
    const kidBoxesAll = node.children.map((c) => boxByNode.get(c)!);
    const wifeBoxes = motO ? wivesByHead.get(pBox.id) ?? [] : [];
    const groups: { kidBoxes: PosterBox[]; parentCx: number; parentY: number }[] = [];
    if (motO && wifeBoxes.length) {
      const byMother = new Map<string, PosterBox[]>();
      node.children.forEach((c, i) => {
        const me = c.persons[0].member.id_me || '';
        const key = wifeBoxes.some((w) => w.id === me) ? me : wifeBoxes[0].id;
        const a = byMother.get(key) ?? []; a.push(kidBoxesAll[i]); byMother.set(key, a);
      });
      for (const [me, kidBoxes] of byMother) {
        const wi = wifeBoxes.findIndex((x) => x.id === me);
        const w = wifeBoxes[wi];
        // Điểm giữa đoạn ngang nối vợ chồng của đúng người mẹ: vợ 1 nối
        // với chồng, vợ 2 nối tiếp sau vợ 1 (đoạn kề), tránh thả line
        // từ giữa ô vợ trước. Đường con bắt đầu ngay trên đoạn ngang này.
        const prev = wi === 0 ? pBox : wifeBoxes[wi - 1];
        groups.push({
          kidBoxes,
          parentCx: (prev.x + prev.w / 2 + w.x + w.w / 2) / 2,
          parentY: w.y + Math.min(prev.h, w.h) / 2,
        });
      }
    } else groups.push({ kidBoxes: kidBoxesAll, parentCx: pBox.x + pBox.w / 2, parentY: pBox.y + pBox.h });
    for (const { kidBoxes, parentCx, parentY } of groups) {
    const parentBottom = parentY;
    // Bus nằm giữa khe ngay trên dải con đầu tiên (con gấp hàng 2: bus vẫn
    // trên hàng 1, đường dọc xuyên hàng 1 qua cột đã dự trữ).
    const firstKidSlot = slots[slotIndex(kidBoxes[0].doi, 0)];
    const kidTop = oy + firstKidSlot.y;
    // Đường rơi chạm trực tiếp tâm nóc ô người con, không nối vào
    // đường ngang phối ngẫu của cặp vợ chồng con (28/12/2026).
    const kidCxs = kidBoxes.map((b) => b.x + b.w / 2);
    const busX0 = Math.min(...kidCxs);
    const busX1 = Math.max(...kidCxs);
    const busMidX = (busX0 + busX1) / 2;
    // Mục 3 nhận xét CL 012 lần 2: khối cao hơn ô bên cạnh kéo đáy xuống
    // gần bus; hạ bus xuống dưới đáy khối cao nhất chồng khoảng ngang
    // của bus ít nhất 6mm (khe đời được chia lại ở layoutPoster để bus
    // vẫn cách nóc hàng con ≥6mm).
    let busY = (pBox.y + pBox.h + kidTop) / 2; // giữa khe đời như màn hình chính
    for (const b of boxes) {
      if (b.y >= kidTop || b.doi < kidBoxes[0].doi - 2) continue;
      if (Math.min(b.x + b.w, busX1) - Math.max(b.x, busX0) <= 0.01) continue;
      if (b.y + b.h > busY - 6) busY = Math.max(busY, b.y + b.h + 6);
    }
    // Bus luôn nằm trong khe đời: không lơ lửng dưới nóc ô con hay trên đáy ô cha.
    busY = Math.max(pBox.y + pBox.h + 2, Math.min(kidTop - 2, busY));
    const parentRowBottom = pBox.y + pBox.h;
    const elbowY = busY > parentRowBottom
      ? parentRowBottom + (busY - parentRowBottom) / 2
      : (parentBottom + busY) / 2;
    const segments: PosterLine['segments'] = [
      ...duongVuongGoc(parentCx, parentBottom, busMidX, busY, elbowY),
      ...(busX1 - busX0 > 0.5 ? [{ x1: busX0, y1: busY, x2: busX1, y2: busY }] : []),
      // Đầu dưới đường rơi = nóc ô con; đường phối ngẫu ngang của con
      // vẽ riêng trong khe giữa hai ô, không nối vào đường rơi.
      ...kidBoxes.map((b, i) => ({ x1: kidCxs[i], y1: busY, x2: kidCxs[i], y2: b.y })),
    ];
    lines.push({
      parentId: pBox.id,
      childIds: kidBoxes.map((b) => b.id),
      segments, busY, busX0, busX1,
      motherLink: pBox.member.vai_tro === 'con_gai',
    });
    }
  }

  const colsByDoi: Record<number, number> = {};
  const spanByDoi: Record<number, number> = {};
  const occupiedByDoi: Record<number, number> = {};
  let minXDoi = minDoi, maxXDoi = minDoi;
  for (const b of boxes) {
    colsByDoi[b.doi] = (colsByDoi[b.doi] ?? 0) + 1;
    if (b.x <= minX + ox + 0.01) minXDoi = b.doi;
    if (b.x + b.w >= maxX + ox - 0.01) maxXDoi = b.doi;
  }
  for (let d = minDoi; d <= maxDoi; d++) {
    const inDoi = boxes.filter((b) => b.doi === d);
    spanByDoi[d] = inDoi.length
      ? Math.max(...inDoi.map((b) => b.x + b.w)) - Math.min(...inDoi.map((b) => b.x))
      : 0;
    const slot = slots[slotIndex(d, 0)];
    occupiedByDoi[d] = boxes.filter(
      (b) => b.y < oy + slot.y + slot.h && b.y + b.h > oy + slot.y,
    ).length;
  }
  // Nhãn đời (lệnh 023): ô ngang một dòng "ĐỜI N", mọi đời cùng một cột
  // giữa làn 20mm (câu đối trái – vùng cây), tâm dọc theo dải đời. Chạm
  // ô/line thì dời lên từng 1mm như trước (nhận xét CL lần 3 mục 2).
  const allSegs = lines.flatMap((ln) => ln.segments);
  const labelFree = (cx: number, cy: number) => {
    const h = genLabelHits(cx, cy, boxes, allSegs);
    return h.box === 0 && h.line === 0;
  };
  const labels: PosterLabel[] = slots
    .filter((s) => s.foldRow === 0)
    .map((s) => {
      const bandY = s.y + oy;
      let cy = bandY + Math.min(s.h, 44) / 2;
      let cx = genLabelCx(cy, geom);
      if (!labelFree(cx, cy)) {
        const floor = Math.max(geom.titleH - GEN_LABEL.h / 2 - 2, bandY - 60);
        for (let y = bandY - GEN_LABEL.h / 2 - 1; y >= floor; y -= 1) {
          if (labelFree(genLabelCx(y, geom), y)) { cy = y; cx = genLabelCx(y, geom); break; }
        }
      }
      return { doi: s.doi, cx, cy, r: GEN_LABEL.w / 2, w: GEN_LABEL.w, h: GEN_LABEL.h };
    });

  const decidingDoi = Object.entries(occupiedByDoi)
    .sort((a, b) => b[1] - a[1] || (spanByDoi[Number(b[0])] ?? 0) - (spanByDoi[Number(a[0])] ?? 0))[0]?.[0];

  // Huy hiệu số đời: đúng một cái cho mỗi ô/khối (bổ sung 012).
  const badges: PosterBadge[] = boxes.map((b) => ({
    boxId: b.id,
    doi: b.doi,
    cx: b.x + POSTER_BADGE.cxFromLeftMm,
    cy: b.y - POSTER_BADGE.bottomGapMm - POSTER_BADGE.r,
    r: POSTER_BADGE.r,
  }));

  return {
    boxes, lines, spouseSegments, labels, badges,
    bands: slots.map((s) => ({ doi: s.doi, foldRow: s.foldRow, y: s.y + oy, h: s.h })),
    zone, geom, stdBoxW5: stdW,
    needW, haveW: zone.w, needH, haveH: zone.h, fits,
    minX: minX + ox, maxX: maxX + ox,
    needLeftMm, needRightMm, leTraiMm, lePhaiMm,
    colsByDoi, occupiedByDoi, spanByDoi,
    decidingDoi: Number(decidingDoi ?? minDoi), minXDoi, maxXDoi,
    blockCount: boxes.filter((b) => b.kind === 'block').length,
    maxBlockPersons: Math.max(0, ...boxes.map((b) => b.persons.length)),
    gapMm: gap, lineGapMm: lineGap,
    lineGapByDoi: Object.fromEntries(
      Array.from({ length: Math.max(0, maxDoi - minDoi) }, (_, i) => [minDoi + i, lineGapFor(minDoi + i)]),
    ),
    font: o.font ?? 'cond',
    longestWord: longestStdWord(members, o),
    blocking: [...blockingMap.entries()]
      .map(([doi, v]) => ({ doi, count: v.count, mm: v.mm }))
      .sort((a, b) => b.mm - a.mm || b.count - a.count),
    edgeLeft: (() => { const b = boxes.reduce((a, x) => (x.x < a.x ? x : a), boxes[0]);
      return { doi: b.doi, kind: b.kind, w: b.w, persons: b.persons.length,
        hasChildren: b.persons.some((pp) => (childrenOf.get(pp.member.id)?.length ?? 0) > 0) }; })(),
    edgeRight: (() => { const b = boxes.reduce((a, x) => (x.x + x.w > a.x + a.w ? x : a), boxes[0]);
      return { doi: b.doi, kind: b.kind, w: b.w, persons: b.persons.length,
        hasChildren: b.persons.some((pp) => (childrenOf.get(pp.member.id)?.length ?? 0) > 0) }; })(),
  };
}

/**
 * Xếp cây phả đồ. Mặc định đo ở khe tối thiểu (needW thật).
 * stretch=true và đã vừa: dãn khe dọc rồi khe ngang cho kín khổ (bước 3.6),
 * không phóng chữ quá cỡ đã chọn.
 */
export function layoutPoster(members: Member[], o: PosterLayoutOptions = {}): PosterLayout {
  const base = layoutOnce(members, o);
  if (!o.stretch || !base.fits) return base;
  // Dãn khe dọc: giới hạn bởi đáy khối kéo xuống không vượt chân vùng cây.
  const slotsCount = base.bands.length;
  let lineGap = base.lineGapMm;
  if (slotsCount > 1 && base.needH < base.haveH) {
    let dg = (base.haveH - 30 - base.needH) / (slotsCount - 1); // chừa 30mm đáy
    for (const b of base.boxes) {
      const bandIdx = base.bands.findIndex((s) => s.doi === b.doi && s.foldRow === b.foldRow);
      if (bandIdx > 0) {
        const slack = base.zone.y + base.haveH - 30 - (b.y + b.h);
        dg = Math.min(dg, slack / bandIdx);
      }
    }
    // Trần khe dọc co giãn theo khổ: khổ 480×960 (ky=4) khe đời được
    // dãn gấp 4 khổ gốc thì cây mới lấp đầy chiều cao, không trống nửa
    // trang; tỉ lệ khe/chiều cao khổ giữ như khổ gốc nên không xa quá.
    dg = Math.min(dg, MAX_LINE_GAP_MM * base.geom.ky - base.lineGapMm);
    if (dg > 0.1) lineGap += dg;
  }
  let cur = layoutOnce(members, { ...o, lineGapMm: lineGap });
  if (!cur.fits) cur = base;
  // Mục 3: chia lại khe dọc từng đời — khe nào có khối kéo đáy xuống sâu
  // thì nhận đủ để bus cách đáy khối ≥4mm và cách nóc hàng con ≥4mm,
  // phần còn lại chia đều (tổng chiều cao không đổi).
  {
    const dois = cur.bands.filter((b) => b.foldRow === 0).map((b) => b.doi);
    const gapDois = dois.slice(0, -1);
    if (gapDois.length && !o.foldDoi) {
      const budget = gapDois.length * cur.lineGapMm;
      const required = new Map<number, number>();
      for (const d of gapDois) {
        const band = cur.bands.find((b) => b.doi === d && b.foldRow === 0)!;
        const excess = Math.max(0, ...cur.boxes.filter((b) => b.doi === d)
          .map((b) => b.y + b.h - (band.y + band.h)));
        required.set(d, Math.max(MIN_LINE_GAP_MM, excess + 8));
      }
      const reqTotal = [...required.values()].reduce((a, b) => a + b, 0);
      if (reqTotal <= budget + 0.01) {
        const share = (budget - reqTotal) / gapDois.length;
        const byDoi = Object.fromEntries(gapDois.map((d) => [d, required.get(d)! + share]));
        const redistributed = layoutOnce(members, { ...o, lineGapMm: cur.lineGapMm, lineGapByDoi: byDoi });
        if (redistributed.fits) cur = redistributed;
      }
    }
  }
  // Dãn khe ngang lặp vài vòng cho tới khi gần kín bề ngang có.
  let gap = cur.gapMm;
  for (let i = 0; i < 6 && cur.haveW - cur.needW > 2; i++) {
    const step = Math.max(0.2, (cur.haveW - cur.needW) / 60);
    const next = layoutOnce(members, { ...o, lineGapMm: cur.lineGapMm, lineGapByDoi: cur.lineGapByDoi, gapMm: gap + step });
    if (!next.fits) break;
    gap += step;
    cur = next;
  }
  return cur;
}

export interface PosterMeasure {
  total: number; mainByDoi: Record<number, number>; wivesByDoi: Record<number, number>;
  leafColsBefore: number; leafColsAfter: number;
  stdBoxW5: number; needW: number; haveW: number; needH: number; haveH: number;
  fits: boolean; shortWcm: number; shortHcm: number;
  colsByDoi: Record<number, number>;
  occupiedByDoi: Record<number, number>;
  spanByDoi: Record<number, number>;
  decidingDoi: number; minXDoi: number; maxXDoi: number;
  blockCount: number; maxBlockPersons: number;
  blocking: PosterLayout['blocking'];
  edgeLeft: PosterLayout['edgeLeft'];
  edgeRight: PosterLayout['edgeRight'];
  longestWord: { word: string; mm: number };
  font: PosterFontKey;
  /** Bảng 5 phương án lần 3 mục 5.3 (đo font thật + nới mục 4). */
  alternatives: {
    key: string;
    label: string;
    font: PosterFontKey;
    foldDoi: number | null;
    needWcm: number; haveWcm: number; fits: boolean; shortWcm: number; spareWcm: number;
    needLeftCm: number; needRightCm: number; leTraiCm: number; lePhaiCm: number;
    needHcm: number; haveHcm: number; spareHcm: number; stdBoxW5: number;
    longestWord: { word: string; mm: number };
    blocking: PosterLayout['blocking'];
  }[];
  /** Dòng VỪA đầu tiên theo thứ tự mục 5.3, null nếu cả 5 không vừa. */
  chosenKey: string | null;
}

export function membersSignature(members: Member[]): string {
  let h = members.length;
  for (const m of members) {
    const t = `${m.id}|${m.ho_ten}|${m.doi}|${m.id_bo}|${m.id_chong}|${m.id_me}|${m.thu_tu};`;
    for (let i = 0; i < t.length; i++) h = ((h * 31) + t.charCodeAt(i)) | 0;
  }
  return String(h);
}
const measureCache = new Map<string, PosterMeasure>();
export function measurePoster(members: Member[], o: PosterLayoutOptions = {}): PosterMeasure {
  const ck = `${membersSignature(members)}|${o.posterWmm ?? 0}x${o.posterHmm ?? 0}|${o.moiNguoiMotO ? 1 : 0}`;
  const hit = measureCache.get(ck);
  if (hit) return hit;
  const result = measurePosterInner(members, o);
  if (measureCache.size > 40) measureCache.clear();
  measureCache.set(ck, result);
  return result;
}
function measurePosterInner(members: Member[], o: PosterLayoutOptions = {}): PosterMeasure {
  const { main } = buildPosterTree(members);
  const mainByDoi: Record<number, number> = {}, wivesByDoi: Record<number, number> = {};
  for (const m of main) mainByDoi[m.doi] = (mainByDoi[m.doi] ?? 0) + 1;
  for (const m of members)
    if (m.vai_tro === 'vo_dau' && m.id_chong) wivesByDoi[m.doi] = (wivesByDoi[m.doi] ?? 0) + 1;
  const layout = layoutPoster(members, o);
  // Bảng 5 phương án (lần 3 mục 5.3): nới mục 4 đã là mặc định (khe ô 6mm,
  // đệm 1,5mm, làn nhãn 20mm); B gấp đời chặn nhiều nhất + khe line 26mm.
  const alternatives: PosterMeasure['alternatives'] = [];
  const rowDefs: { key: string; label: string; font: PosterFontKey; fold: boolean }[] = [
    { key: 'cond', label: 'Barlow Condensed + nới mục 4', font: 'cond', fold: false },
    { key: 'cond+B', label: 'Barlow Condensed + nới mục 4 + B (gấp đời chặn nhất)', font: 'cond', fold: true },
  ];
  const baseByFont = new Map<PosterFontKey, PosterLayout>();
  for (const d of rowDefs) {
    let l: PosterLayout;
    let foldDoi: number | null = null;
    if (!d.fold) {
      l = layoutPoster(members, { ...o, font: d.font, foldDoi: null });
      baseByFont.set(d.font, l);
    } else {
      const base = baseByFont.get(d.font) ?? layoutPoster(members, { ...o, font: d.font, foldDoi: null });
      foldDoi = base.blocking[0]?.doi ?? null;
      l = layoutPoster(members, { ...o, font: d.font, foldDoi, lineGapMm: 26 });
    }
    alternatives.push({
      key: d.key, label: d.label, font: d.font, foldDoi,
      needWcm: l.needW / 10, haveWcm: l.haveW / 10, fits: l.fits,
      shortWcm: Math.max(0, (l.needW - l.haveW) / 10),
      spareWcm: Math.max(0, (l.haveW - l.needW) / 10),
      needLeftCm: l.needLeftMm / 10, needRightCm: l.needRightMm / 10,
      leTraiCm: l.leTraiMm / 10, lePhaiCm: l.lePhaiMm / 10,
      needHcm: l.needH / 10, haveHcm: l.haveH / 10, spareHcm: (l.haveH - l.needH) / 10,
      stdBoxW5: l.stdBoxW5, longestWord: l.longestWord, blocking: l.blocking,
    });
  }
  const chosenKey = alternatives.find((a) => a.fits)?.key ?? null;
  return {
    total: members.length, mainByDoi, wivesByDoi,
    leafColsBefore: leafColumns(members, false),
    leafColsAfter: leafColumns(members, true),
    stdBoxW5: layout.stdBoxW5,
    needW: layout.needW, haveW: layout.haveW, needH: layout.needH, haveH: layout.haveH,
    fits: layout.fits,
    shortWcm: Math.max(0, (layout.needW - layout.haveW) / 10),
    shortHcm: Math.max(0, (layout.needH - layout.haveH) / 10),
    colsByDoi: layout.colsByDoi,
    occupiedByDoi: layout.occupiedByDoi,
    spanByDoi: layout.spanByDoi,
    decidingDoi: layout.decidingDoi, minXDoi: layout.minXDoi, maxXDoi: layout.maxXDoi,
    blockCount: layout.blockCount, maxBlockPersons: layout.maxBlockPersons,
    blocking: layout.blocking, edgeLeft: layout.edgeLeft, edgeRight: layout.edgeRight,
    longestWord: layout.longestWord, font: layout.font,
    alternatives, chosenKey,
  };
}

/** Lệnh 023 "cân đối, giữa khung": họ ít người thì cây chỉ chiếm giữa khổ,
 *  chữ nhỏ. Phóng chữ đều mọi đời (tối đa 2,5 lần) tới khi vừa sát khổ. */
export function growText<O extends PosterLayoutOptions>(
  members: Member[], o: O, layout: (m: Member[], o: O) => { fits: boolean },
): O {
  if (!layout(members, { ...o, textScale: 1.05 }).fits) return o;
  let lo = 1.05, hi = 2.5;
  if (layout(members, { ...o, textScale: hi }).fits) return { ...o, textScale: hi };
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (layout(members, { ...o, textScale: mid }).fits) lo = mid; else hi = mid;
  }
  return { ...o, textScale: Math.floor(lo * 100) / 100 };
}

const boxesOverlap = (boxes: PosterBox[]) => {
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 &&
          a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01) return true;
    }
  return false;
};

/** Sàn cỡ chữ ô hẹp: chữ hoa tên 3,4mm, phụ 2,8mm (Barlow cap 0,70em). */
export const SAN_MAIN5 = (3.4 / 0.7) * (0.7 / 0.74);
export const SAN_SUB5 = (2.8 / 0.7) * (0.7 / 0.74);

/** Tìm phương án ô hẹp vừa khổ (28/12/2026): họ ~1.000 người, ô chuẩn
 *  rộng theo từ dài nhất cả họ (29mm) làm cây cần 1313cm, không vừa cả
 *  khổ lớn nhất 480×960 (vùng cây 864cm) dù chiều cao chỉ dùng 66/354cm.
 *  Ô hẹp theo từng người + tên xuống dòng + ô cao thêm dùng phần chiều
 *  cao thừa đó. Ưu tiên chữ to trước, rồi ô rộng trước; chữ không dưới
 *  sàn cap tên 3,4mm. Null nếu khổ quá nhỏ thật sự không vừa. */
export function chonOHep(members: Member[], size: PosterLayoutOptions = {}): PosterLayoutOptions | null {
  // Chữ thật sau co trong ô: không chấp nhận phương án làm nhiều tên
  // co dưới sàn cap 3,4mm (ô quá hẹp so với cỡ chữ danh nghĩa).
  const chuDat = (l: PosterLayout, o: PosterLayoutOptions) => {
    // Cỡ chữ thống nhất tuyệt đối (28/12/2026): 100% dòng tên cùng
    // nhóm đời phải đúng một cỡ danh nghĩa; ô tự nới/khổ tự tăng
    // thay vì co riêng từng ô. Trả tỉ lệ dòng lệch cỡ (phải bằng 0).
    let tong = 0, lech = 0;
    for (const b of l.boxes)
      for (const x of b.textLines)
        if (x.kind === 'main' || x.kind === 'wife') {
          tong++;
          const nhom = b.doi <= 5 ? 5 : 6;
          const dung = Math.abs(x.fontMm - fontMainMm(nhom, o)) <= 0.001
            || Math.abs(x.fontMm - fontSubMm(nhom, o)) <= 0.001;
          if (!dung) lech++;
        }
    return tong ? lech / tong : 0;
  };
  // Nhớ kết quả theo mảng thành viên + khổ: hộp thoại in đo nhiều lần.
  const cacheKey = `${membersSignature(members)}|${size.posterWmm ?? 0}x${size.posterHmm ?? 0}|${size.moiNguoiMotO ? 1 : 0}`;
  const cached = hepCache.get(cacheKey);
  if (cached !== undefined) return cached;
  let best: PosterLayoutOptions | null = null;
  // Chỉ xếp contour nhánh thẳng xuống (không đóng gói hàng): cần thêm
  // phương án đệm/khe nhỏ hơn để vẫn vừa khổ mà chữ không dưới sàn.
  const presets = [
    { gapMm: 3.5, padMm: 0.5, spouseGapMm: SPOUSE_GAP_MM },
    { gapMm: 2.5, padMm: 0.5, spouseGapMm: SPOUSE_GAP_MM },
    { gapMm: 2, padMm: 0.5, spouseGapMm: SPOUSE_GAP_MM },
    { gapMm: 1.5, padMm: 0.5, spouseGapMm: SPOUSE_GAP_MM },
    { gapMm: 1.2, padMm: 0.5, spouseGapMm: 3.8 },
  ];
  const density = members.length / ((size.posterWmm ?? 4800) / 1000);
  const tList = [2, 1.4, 1, 0.6, 0.3, 0].filter((t) => density <= 130 || t <= (density > 180 ? 0.6 : 1.4));
  const hepList = [24, 21, 19, 17, 18, 15, 13.5, 13, 12.5, 12, 11].filter((v) => density <= 130 || v <= (density > 180 ? 17 : 19)); // ô đủ rộng để cả tên một cỡ chung không dưới sàn
  // Loại nhanh khổ chắc chắn không vừa: xếp một lần ở hình học nhỏ
  // nhất (ô hẹp nhất, chữ sàn, khe nhỏ nhất) mà vẫn tràn lề hai phía
  // từ tâm thủy tổ hoặc quá cao thì mọi phương án lớn hơn cũng tràn.
  // Không có bước này, gợi ý khổ phải dò hàng chục phương án cho mỗi
  // khổ không vừa, họ 1.000 người treo hộp in nhiều phút.
  {
    const nhoNhat: PosterLayoutOptions = {
      ...size, font: 'cond', mainFont5: SAN_MAIN5, subFont5: SAN_SUB5,
      hepOMm: Math.min(...hepList), ...presets[presets.length - 1],
      foldDoi: null, dongGoiHang: false,
    };
    if (!layoutPoster(members, nhoNhat).fits) {
      if (hepCache.size > 40) hepCache.clear();
      hepCache.set(cacheKey, null);
      return null;
    }
  }
  // Ô rộng này mà tràn ngang ở khe nhỏ nhất thì ô rộng hơn cũng tràn
  // (bề ngang hai phía từ tâm thủy tổ không phụ thuộc cỡ chữ t), khỏi
  // dò lại ở các mức chữ sau.
  let hepTranNgang = Infinity;
  let bestScore = Infinity;
  for (const t of tList) {
    const mainFont5 = SAN_MAIN5 + (5.6 - SAN_MAIN5) * t;
    const subFont5 = SAN_SUB5 + (4.2 - SAN_SUB5) * t;
    for (const hepOMm of hepList) {
      if (hepOMm >= hepTranNgang) continue;
      for (const preset of presets) {
        const o: PosterLayoutOptions = {
          ...size, font: 'cond', mainFont5, subFont5, hepOMm, ...preset,
          foldDoi: null, dongGoiHang: false,
        };
        const l = layoutPoster(members, o);
        if (l.fits) {
          const score = chuDat(l, o);
          // Chỉ chốt phương án chữ đều 100% một cỡ.
          if (score < bestScore) { bestScore = score; best = o; }
          // Khe/đệm không đổi cỡ chữ từng dòng nên điểm lệch cỡ như
          // nhau ở mọi preset: vừa ở preset khe lớn nhất là chốt,
          // khỏi dò preset khe nhỏ hơn (30/12/2026 chống treo trang).
          break;
        }
        if (!l.fits && preset === presets[presets.length - 1]
          && (l.leTraiMm < -0.01 || l.lePhaiMm < -0.01))
          hepTranNgang = Math.min(hepTranNgang, hepOMm);
      }
      if (bestScore === 0) break;
    }
    if (bestScore === 0) break;
  }
  if (hepCache.size > 40) hepCache.clear();
  hepCache.set(cacheKey, best);
  return best;
}
const hepCache = new Map<string, PosterLayoutOptions | null>();

/** Chọn phương án phả đồ: ưu tiên ô ngang (tên một dòng); họ đông thì
 *  ô ngang đời 1–5 + phóng chữ 4 đời đầu (earlyTextScale, chiều cao ô
 *  giữ nguyên), thử font hẹp dần tới khi vừa khổ. Không vừa thì giữ
 *  phương án cũ đầu tiên vừa (mục 5.3). Null nếu không phương án nào vừa. */
const chosenCache = new Map<string, PosterLayoutOptions | null>();
export function posterChosenOptions(members: Member[], size: PosterLayoutOptions = {}): PosterLayoutOptions | null {
  const ck = `${membersSignature(members)}|${size.posterWmm ?? 0}x${size.posterHmm ?? 0}|${size.moiNguoiMotO ? 1 : 0}`;
  if (chosenCache.has(ck)) return chosenCache.get(ck)!;
  const result = posterChosenInner(members, size);
  if (chosenCache.size > 40) chosenCache.clear();
  chosenCache.set(ck, result);
  return result;
}
function posterChosenInner(members: Member[], size: PosterLayoutOptions = {}): PosterLayoutOptions | null {
  if (members.length > 600) {
    const hep = chonOHep(members, size);
    if (hep) return { ...hep, stretch: true };
  }
  const m = measurePoster(members, size);
  const row = m.alternatives.find((a) => a.key === m.chosenKey);
  if (!row) {
    // Họ đông: ô chuẩn không vừa kể cả khổ lớn nhất thì ô hẹp theo khổ.
    const hep = chonOHep(members, size);
    return hep ? { ...hep, stretch: true } : null;
  }
  const base: PosterLayoutOptions = {
    ...size, font: row.font, foldDoi: row.foldDoi, lineGapMm: row.foldDoi ? 26 : undefined,
  };
  for (const v of ['all', 'early'] as const) {
    if (layoutPoster(members, { ...base, oneLineNames: v }).fits)
      return { ...growText(members, { ...base, oneLineNames: v }, layoutPoster), stretch: true };
  }
  // Ô ngang đời 1–5, chữ 4 đời đầu to lên, cao ô không đổi.
  for (const font of ['cond'] as const) {
    for (const earlyTextScale of [1.35, 1.3, 1.25, 1.2, 1.15, 1.1, 1]) {
      const o: PosterLayoutOptions = { ...size, font, oneLineNames: 'early', earlyTextScale };
      const l = layoutPoster(members, o);
      if (l.fits && !boxesOverlap(l.boxes)) return { ...o, stretch: true };
    }
  }
  return { ...base, stretch: true };
}
