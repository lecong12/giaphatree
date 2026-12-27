// Vẽ phả đồ khổ lớn theo posterLayout (đơn vị mm). Dùng chung cho trình
// duyệt (printExport.renderPosterCanvas) và script xuất PNG bằng Node
// (@napi-rs/canvas) để hai đường vẽ giống hệt nhau. Lệnh CL 011 lần 3.
import type { Member } from '../types/genealogy';
import { posterGeom, posterSizeLabel, GEN_LABEL, type PosterGeom, type PosterLabel, type PosterLayout } from './posterLayout';
import { POSTER_FONTS } from './posterFonts';
import { KHUNG_TRONG_CHU_B64 } from './printAssets';

/** Nhãn đời ô ngang "ĐỜI N" một dòng, chữ trắng căn giữa nền đỏ (lệnh 023). */
export function drawGenLabel(ctx: CanvasRenderingContext2D, label: PosterLabel) {
  const w = label.w ?? GEN_LABEL.w, h = label.h ?? GEN_LABEL.h, r = GEN_LABEL.radiusMm;
  const x = label.cx - w / 2, y = label.cy - h / 2;
  ctx.save();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${GEN_LABEL.fontMm}px "Be Vietnam Pro"`;
  ctx.fillText(`ĐỜI ${label.doi}`, label.cx, label.cy + GEN_LABEL.fontMm * 0.04);
  ctx.restore();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = any;


// Tiêu đề trên dải chiếu thư đỏ của ảnh nền không chữ: vẽ chữ vàng
// "GIA PHẢ DÒNG TỘC HỌ <họ của Cụ Tổ>" để bản chia sẻ không trống tên họ.
export interface PosterTextSettings {
  ten_ho?: string; cau_doi_trai?: string; cau_doi_phai?: string;
  calligraphyLeft?: string; calligraphyRight?: string;
  /** Khung in có sẵn chữ mặc định; chỉ phủ và vẽ lại phần người dùng tùy biến. */
  khungCoSanChu?: boolean;
}
export const DEFAULT_COUPLET_LEFT = 'Phúc Đức Tổ Tiên Gieo Trồng Từ Kiếp Trước';
export const DEFAULT_COUPLET_RIGHT = 'Nhân Tâm Con Cháu Bồi Đắp Mãi Về Sau';

const chuanHoaChuIn = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('vi-VN');
/** Tên họ người dùng tự đặt; "MẪU" là giá trị mặc định của bản chia sẻ. */
function tenHoTuyChinh(text?: PosterTextSettings): string {
  const ten = chuanHoaChuIn(text?.ten_ho).replace(/^HỌ\s+/, '');
  return ten && ten !== 'MẪU' ? ten : '';
}
function cauDoiTuyChinh(giaTri: string | undefined, macDinh: string): string | null {
  if (giaTri === undefined) return null;
  return chuanHoaChuIn(giaTri) === chuanHoaChuIn(macDinh) ? null : giaTri.trim();
}
/**
 * Vẽ một dòng chữ uốn cong theo mặt giấy cuốn thư: mặt giấy võng cong,
 * giữa cao hơn hai đầu (cung lồi lên), nên từng ký tự đặt theo đường
 * parabol y = cy − sag·(1−u²) và xoay theo tiếp tuyến của cung, giống
 * chữ in sẵn trên khung. sag là độ chênh cao giữa giữa dòng và hai đầu.
 * Dùng save/translate/rotate để canvas và PdfCtx vector vẽ giống nhau.
 */
function veDongChuUonCong(ctx: Ctx, dong: string, cx: number, cy: number, sag: number) {
  const kyTu = [...dong];
  const rong = kyTu.map((c) => ctx.measureText(c).width);
  const tong = rong.reduce((s, w) => s + w, 0);
  const nua = Math.max(tong / 2, 1);
  let x = cx - tong / 2;
  kyTu.forEach((c, i) => {
    const tamX = x + rong[i] / 2;
    const u = (tamX - cx) / nua; // −1 ở đầu trái, +1 ở đầu phải
    const y = cy - sag * (1 - u * u);
    // Tiếp tuyến dy/dx của cung tại vị trí ký tự.
    const goc = Math.atan((2 * sag * u) / nua);
    if (c !== ' ') {
      ctx.save();
      ctx.translate(tamX, y);
      ctx.rotate(goc);
      ctx.fillText(c, 0, 0);
      ctx.restore();
    }
    x += rong[i];
  });
}
/** Câu đối thư pháp: viết hoa chữ đầu mỗi từ như chữ gốc trên khung. */
const dangThuPhap = (cau: string) =>
  cau.trim().split(/\s+/).filter(Boolean)
    .map((w) => w.charAt(0).toLocaleUpperCase('vi-VN') + w.slice(1).toLocaleLowerCase('vi-VN'))
    .join(' ');
const FONT_CAU_DOI = '"Dancing Script", "Segoe Script", cursive';
const FONT_TIEU_DE = '"Playfair Display", Georgia, serif';
/**
 * Khung print-frame.webp đã in sẵn "GIA PHẢ DÒNG TỘC" và câu đối mặc định.
 * Chưa tùy biến thì giữ nguyên thư pháp gốc. Đã tùy biến thì đường xuất in
 * nạp khung trống chữ (print-frame-blank.webp, xóa chữ bằng inpaint giữ
 * hoa văn) và hàm này vẽ lại tiêu đề + câu đối lên mặt giấy nguyên vẹn.
 */
export function coChuTuyChinh(text?: PosterTextSettings): boolean {
  if (!text) return false;
  return !!tenHoTuyChinh(text)
    || cauDoiTuyChinh(text.cau_doi_trai || text.calligraphyLeft, DEFAULT_COUPLET_LEFT) !== null
    || cauDoiTuyChinh(text.cau_doi_phai || text.calligraphyRight, DEFAULT_COUPLET_RIGHT) !== null;
}
/** Khung đã xóa chữ in sẵn (inpaint chỉ trên nét chữ, giữ hoa văn/gradient
 *  gốc) để vẽ chữ tùy biến lên mặt giấy nguyên vẹn, không phủ mảng phẳng. */
export const KHUNG_TRONG_CHU = `data:image/webp;base64,${KHUNG_TRONG_CHU_B64}`;
export function duongKhungIn(text: PosterTextSettings | undefined, khungCoSanChu: boolean): string[] {
  if (khungCoSanChu && coChuTuyChinh(text)) return [KHUNG_TRONG_CHU];
  return ['/images/print-frame-hd.jpg', '/images/print-frame.webp'];
}

function veChuTuyChinhTrenKhungCoSanChu(ctx: Ctx, text: PosterTextSettings, geom: PosterGeom) {
  if (!coChuTuyChinh(text)) return;
  const tenHo = tenHoTuyChinh(text);
  const cauTrai = cauDoiTuyChinh(text.cau_doi_trai || text.calligraphyLeft, DEFAULT_COUPLET_LEFT) ?? DEFAULT_COUPLET_LEFT;
  const cauPhai = cauDoiTuyChinh(text.cau_doi_phai || text.calligraphyRight, DEFAULT_COUPLET_RIGHT) ?? DEFAULT_COUPLET_RIGHT;
  const { kx, ky } = geom;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#6d1414';

  // Tiêu đề serif đỏ nâu uốn cong theo mặt cuốn thư như chữ gốc; có tên họ
  // thì hai dòng cân đối trong mặt giấy, không che hoa văn hai đầu trục.
  const datFontTieuDe = (s: number) => { ctx.font = `700 ${s}px ${FONT_TIEU_DE}`; };
  const vuaDong = (t: string, toiDa: number, batDau: number) => {
    let s = batDau * kx;
    datFontTieuDe(s);
    while (s > 11 * kx && ctx.measureText(t).width > toiDa * kx) { s -= 0.5; datFontTieuDe(s); }
    return s;
  };
  if (tenHo) {
    const dong2 = `HỌ ${tenHo}`;
    datFontTieuDe(Math.min(vuaDong('GIA PHẢ DÒNG TỘC', 315, 27), vuaDong(dong2, 315, 27)));
    veDongChuUonCong(ctx, 'GIA PHẢ DÒNG TỘC', 1200 * kx, 143 * ky, 5 * ky);
    veDongChuUonCong(ctx, dong2, 1200 * kx, 177 * ky, 5 * ky);
  } else {
    datFontTieuDe(vuaDong('GIA PHẢ DÒNG TỘC', 330, 34));
    veDongChuUonCong(ctx, 'GIA PHẢ DÒNG TỘC', 1200 * kx, 160 * ky, 6 * ky);
  }

  // Câu đối thư pháp mềm (Dancing Script), dọc từng từ giữa hai triện gốc.
  const veCauDoi = (cau: string, cxMm: number) => {
    const tu = dangThuPhap(cau).split(' ').filter(Boolean);
    if (!tu.length) return;
    const buoc = Math.min(30 * ky, (238 * ky) / tu.length);
    let co = Math.min(34 * kx, buoc * 1.18);
    const datFont = (s: number) => { ctx.font = `700 ${s}px ${FONT_CAU_DOI}`; };
    datFont(co);
    while (co > 10 * kx && Math.max(...tu.map((w) => ctx.measureText(w).width)) > 66 * kx) {
      co -= 0.5; datFont(co);
    }
    ctx.fillStyle = '#7f1d1d';
    const y0 = 234 * ky - ((tu.length - 1) * buoc) / 2;
    tu.forEach((w, i) => ctx.fillText(w, cxMm * kx, y0 + i * buoc));
  };
  veCauDoi(cauTrai, 111);
  veCauDoi(cauPhai, 2289);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// Ảnh nền trống chữ (017): app tự viết cuộn thư + câu đối đúng vị trí cuộn thư và cột câu đối.
export function drawPosterTitle(ctx: Ctx, members: Member[], text?: PosterTextSettings, geom: PosterGeom = posterGeom()) {
  const POSTER_TITLE_ZONE = geom.titleZone, POSTER_COUPLET_ZONE = geom.coupletZone;
  if (text?.khungCoSanChu) {
    veChuTuyChinhTrenKhungCoSanChu(ctx, text, geom);
    return;
  }
  const root = [...members].sort((a, b) => a.doi - b.doi)[0];
  const surname = (text?.ten_ho?.trim() || (root?.ho_ten ?? '').trim().split(/\s+/)[0] || '').toUpperCase();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#7f1d1d';
  // Chữ chỉ trong phần giấy trơn giữa hai trục cuộn thư (POSTER_TITLE_ZONE,
  // x 1110-1310, y 125-195mm): Barlow Semi Condensed hẹp nên cỡ ~22mm vẫn
  // vừa bề rộng tối đa 190mm; họ dài thì tự co thêm, hai dòng cùng cỡ.
  const titleFont = (s: number) => { ctx.font = `700 ${s}px ${FONT_TIEU_DE}`; };
  const fitTitle = (t: string) => { let s = 28 * geom.kx; titleFont(s); while (s > 10 * geom.kx && ctx.measureText(t).width > POSTER_TITLE_ZONE.maxTextW) { s -= 1; titleFont(s); } return s; };
  const line2 = surname ? `HỌ ${surname}` : '';
  const titleSize = Math.min(fitTitle('GIA PHẢ DÒNG TỘC'), line2 ? fitTitle(line2) : 28 * geom.kx);
  titleFont(titleSize);
  const titleCx = (POSTER_TITLE_ZONE.x0 + POSTER_TITLE_ZONE.x1) / 2; // tâm ô giấy, lệch tâm khổ 10mm
  veDongChuUonCong(ctx, 'GIA PHẢ DÒNG TỘC', titleCx, POSTER_TITLE_ZONE.line1Y + 3 * geom.ky, 7 * geom.ky);
  if (line2) veDongChuUonCong(ctx, line2, titleCx, POSTER_TITLE_ZONE.line2Y + 3 * geom.ky, 7 * geom.ky);
  // Câu đối dọc thư pháp 2 bên: mỗi từ một dòng trong cột câu đối của khung.
  ctx.fillStyle = '#8f1d1d';
  const coupletWords = (t: string) => dangThuPhap(t).split(' ').filter(Boolean);
  const coupletSize = (words: string[]) => {
    if (!words.length) return 40 * geom.kx;
    const step = Math.min(72 * geom.ky, 600 * geom.ky / words.length);
    let size = Math.min(44 * geom.kx, step * 0.8);
    do { ctx.font = `700 ${size}px ${FONT_CAU_DOI}`; if (Math.max(...words.map((w) => ctx.measureText(w).width)) <= POSTER_COUPLET_ZONE.maxTextW) break; size -= 2; } while (size > 18 * geom.kx);
    return size;
  };
  const leftWords = coupletWords(text?.cau_doi_trai?.trim() || DEFAULT_COUPLET_LEFT);
  const rightWords = coupletWords(text?.cau_doi_phai?.trim() || DEFAULT_COUPLET_RIGHT);
  const sharedSize = Math.min(coupletSize(leftWords), coupletSize(rightWords));
  const couplet = (words: string[], cx: number) => {
    if (!words.length) return;
    const top = 300 * geom.ky, bottom = 900 * geom.ky, step = Math.min(72 * geom.ky, (bottom - top) / words.length);
    ctx.font = `700 ${sharedSize}px ${FONT_CAU_DOI}`;
    const y0 = (top + bottom) / 2 - ((words.length - 1) * step) / 2;
    words.forEach((w, i) => ctx.fillText(w, cx, y0 + i * step));
  };
  couplet(leftWords, POSTER_COUPLET_ZONE.leftCx);
  couplet(rightWords, POSTER_COUPLET_ZONE.rightCx);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

/**
 * Ngăn của từng người trong khối ghép dọc (anh Hán 16/12/2026: vạch mờ
 * chia ngăn từng người, vạch phải chuẩn). Mỗi người một ngăn cao đúng
 * phần tự nhiên của mình, cách nhau khe 2mm; vạch chia nằm chính giữa
 * khe (personTops[i] − 1), không cắt chữ người trên/người dưới.
 */
export function blockPersonSlots(box: { y: number; h: number; personTops: number[] }) {
  return box.personTops.map((top, i) => {
    const bottom = i + 1 < box.personTops.length ? box.personTops[i + 1] - 2 : box.y + box.h;
    return { top, height: bottom - top, dividerY: i > 0 ? top - 1 : null };
  });
}

export function drawPoster(
  ctx: Ctx,
  layout: PosterLayout,
  members: Member[],
  frameImg: unknown | null,
  dateStr: string,
  text?: PosterTextSettings,
) {
  const fontSpec = POSTER_FONTS[layout.font];
  ctx.fillStyle = '#f7ead0';
  const geom = layout.geom;
  ctx.fillRect(0, 0, geom.w, geom.h);
  if (frameImg) ctx.drawImage(frameImg, 0, 0, geom.w, geom.h);
  drawPosterTitle(ctx, members, text, geom);
  const mmFont = (weight: number, mm: number, family = fontSpec.family) => {
    ctx.font = `${weight} ${mm}px "${family}", "Be Vietnam Pro", sans-serif`;
  };

  // Line gấp khúc vuông góc, vẽ trước ô. Nét 1,2mm đỏ đậm; nối theo mẹ đứt nét cam.
  ctx.lineCap = 'square';
  for (const line of layout.lines) {
    ctx.beginPath();
    for (const seg of line.segments) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.lineWidth = 1.2;
    if (line.motherLink) {
      ctx.strokeStyle = '#ea580c';
      ctx.setLineDash([4, 3]);
    } else {
      ctx.strokeStyle = '#b91c1c';
      ctx.setLineDash([]);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Ô/khối: nền trắng ngà đặc, viền đỏ; chồng đỏ, vợ đen, con gái xanh dương.
  const byId = new Map(members.map((m) => [m.id, m]));
  for (const box of layout.boxes) {
    ctx.fillStyle = '#fffdf5';
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = box.doi <= 4 ? 0.7 : 0.5;
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.fill();
    ctx.stroke();
    // Khối ghép: vạch mờ chia ngăn từng người, nằm giữa khe 2mm giữa
    // hai ngăn (blockPersonSlots). Chữ vẽ riêng trong ngăn của từng
    // người, căn giữa ngăn — trước đây vẽ dồn một mạch nên chữ trôi
    // lên trên, vạch càng xuống càng lệch cắt vào tên, đáy ô thừa trống.
    const slots = blockPersonSlots(box);
    if (box.kind === 'block') {
      ctx.strokeStyle = '#b8ab98';
      ctx.lineWidth = 0.4;
      for (const slot of slots) {
        if (slot.dividerY === null) continue;
        ctx.beginPath();
        ctx.moveTo(box.x + 1, slot.dividerY);
        ctx.lineTo(box.x + box.w - 1, slot.dividerY);
        ctx.stroke();
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const personLines = box.persons.map((person) => {
      const ids = new Set([person.member.id, ...person.wives.map((w) => w.id)]);
      return box.textLines.filter((l) => ids.has(l.memberId));
    });
    personLines.forEach((lines, i) => {
      const slot = slots[i] ?? { top: box.y, height: box.h };
      const totalH = lines.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * 1.25) + l.gapBeforeMm, 0);
      let cursor = slot.top + Math.max(2, (slot.height - totalH) / 2);
      for (const line of lines) {
        cursor += line.gapBeforeMm;
        const person = byId.get(line.memberId);
        const color =
          line.kind === 'placeholder' || line.kind === 'martyr' ? '#e60000'
          : line.kind === 'wife' || line.kind === 'note' ? '#1c1917'
          : person?.vai_tro === 'con_gai' ? '#0000cc'
          : line.kind === 'life' && person?.vai_tro === 'vo_dau' ? '#1c1917'
          : '#e60000';
        mmFont(fontSpec.weight, line.fontMm);
        ctx.fillStyle = color;
        ctx.fillText(line.text, box.x + box.w / 2, cursor + line.fontMm * fontSpec.capHeightEm + line.fontMm * 0.12);
        cursor += (line.lineHeightMm ?? line.fontMm * 1.25);
      }
    });
    ctx.textAlign = 'left';
  }

  // Huy hiệu số đời trên đầu mỗi khung (bổ sung 012): tròn đỏ chữ trắng,
  // đường kính 5mm, chỉ số đời; chữ số cao ~3mm (Be Vietnam Pro cap 0,74em
  // × 4,1mm ≈ 3,03mm), đậm 700 — đúng weight printExport đã nạp/kiểm font.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const badge of layout.badges) {
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(badge.cx, badge.cy, badge.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    mmFont(700, 4.1, 'Be Vietnam Pro');
    ctx.fillText(String(badge.doi), badge.cx, badge.cy + 1.52);
  }

  // Nhãn đời ô ngang: toạ độ từ posterLayout (đã tránh chồng ô/line,
  // script kiem-pha-do kiểm cùng toạ độ này).
  for (const label of layout.labels) drawGenLabel(ctx, label);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Chân trang trong khung, phía trên viền hoa văn.
  mmFont(600, 5.5, 'Be Vietnam Pro');
  ctx.fillStyle = '#57534e';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Khổ ${posterSizeLabel(geom.w, geom.h)} cm • ${members.length} người • In ngày ${dateStr}`,
    geom.w / 2,
    geom.h - 38 * geom.ky, // trên viền hoa văn, dưới vùng cây
  );
  ctx.textAlign = 'left';
}
