// Vẽ phả đồ khổ lớn theo posterLayout (đơn vị mm). Dùng chung cho trình
// duyệt (printExport.renderPosterCanvas) và script xuất PNG bằng Node
// (@napi-rs/canvas) để hai đường vẽ giống hệt nhau. Lệnh CL 011 lần 3.
import type { Member } from '../types/genealogy';
import { posterGeom, posterSizeLabel, GEN_LABEL, type PosterGeom, type PosterLabel, type PosterLayout } from './posterLayout';
import { POSTER_FONTS } from './posterFonts';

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
function tronMau(a: [number, number, number], b: [number, number, number], t: number): string {
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/**
 * Phủ một mảng màu chuyển sắc ngang lên chữ in sẵn của khung. Vẽ bằng nhiều
 * dải màu đặc (không dùng gradient/alpha) để canvas JPEG và PdfCtx vector
 * cho kết quả giống nhau.
 */
function phuVungChuInSan(
  ctx: Ctx,
  x: number, y: number, w: number, h: number,
  mauTrai: [number, number, number], mauGiua: [number, number, number], mauPhai: [number, number, number],
  cong = 0,
) {
  const dai = 28;
  for (let i = 0; i < dai; i += 1) {
    const t = (i + 0.5) / dai;
    ctx.fillStyle = t < 0.5 ? tronMau(mauTrai, mauGiua, t * 2) : tronMau(mauGiua, mauPhai, (t - 0.5) * 2);
    const x0 = x + (w * i) / dai;
    // Chồng mép 0,15mm để không hở đường trắng giữa các dải khi phóng lớn.
    const x1 = x0 + w / dai + 0.15;
    if (!cong) {
      ctx.fillRect(x0, y, x1 - x0, h);
    } else {
      // Mảng phủ cuốn thư bo theo mặt giấy cong: mép trên/dưới lùi vào
      // ở hai đầu, không trùm lên trục cuộn và hoa văn đỏ.
      const lech = (xx: number) => cong * Math.pow((2 * (xx - x)) / w - 1, 2);
      ctx.beginPath();
      ctx.moveTo(x0, y + lech(x0));
      ctx.lineTo(x1, y + lech(x1));
      ctx.lineTo(x1, y + h - lech(x1));
      ctx.lineTo(x0, y + h - lech(x0));
      ctx.closePath();
      ctx.fill();
    }
  }
}

/**
 * Khung print-frame.webp đã in sẵn "GIA PHẢ DÒNG TỘC" và câu đối mặc định.
 * Chưa tùy biến thì giữ nguyên thư pháp gốc. Người dùng đã đặt tên họ/câu đối
 * riêng thì phủ đúng vùng chữ cũ rồi viết chữ mới lên, để cài đặt ở
 * Admin › Đổi mật khẩu › Chữ trên bản in có tác dụng thật.
 */
function veChuTuyChinhTrenKhungCoSanChu(ctx: Ctx, text: PosterTextSettings, geom: PosterGeom) {
  const tenHo = tenHoTuyChinh(text);
  const cauTrai = cauDoiTuyChinh(text.cau_doi_trai, DEFAULT_COUPLET_LEFT);
  const cauPhai = cauDoiTuyChinh(text.cau_doi_phai, DEFAULT_COUPLET_RIGHT);
  if (!tenHo && cauTrai === null && cauPhai === null) return;

  const { kx, ky } = geom;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (tenHo) {
    // Mặt giấy cuộn thư của khung gốc (khổ chuẩn 2400×1200mm) nằm giữa hai
    // trục khoảng x 1018–1352. Phủ đúng mặt giấy này, bo theo độ cong,
    // không trùm lên trục cuộn, rồng và dải hoa văn đỏ.
    phuVungChuInSan(
      ctx, 1018 * kx, 120 * ky, 334 * kx, 68 * ky,
      [232, 189, 99], [249, 226, 143], [229, 183, 91],
      8 * ky,
    );
    const dong1 = 'GIA PHẢ DÒNG TỘC';
    const dong2 = `HỌ ${tenHo}`;
    const datFont = (s: number) => {
      ctx.font = `600 ${s}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`;
    };
    const vuaDong = (t: string) => {
      let s = 28 * kx;
      datFont(s);
      while (s > 12 * kx && ctx.measureText(t).width > 305 * kx) {
        s -= 1;
        datFont(s);
      }
      return s;
    };
    datFont(Math.min(vuaDong(dong1), vuaDong(dong2)));
    ctx.fillStyle = '#7f1d1d';
    ctx.fillText(dong1, 1185 * kx, 139 * ky);
    ctx.fillText(dong2, 1185 * kx, 170 * ky);
  }

  const veCauDoi = (cau: string, cxMm: number, xMm: number) => {
    // Thư pháp gốc và hai triện chiếm khoảng y 94–386mm; phủ trọn cột này
    // để không sót nét chữ cũ ở hai đầu, vẫn chừa viền hoa văn hai bên.
    phuVungChuInSan(
      ctx, xMm * kx, 86 * ky, 90 * kx, 306 * ky,
      [245, 226, 184], [251, 239, 207], [247, 232, 195],
    );
    const tu = cau.trim().split(/\s+/).filter(Boolean);
    if (!tu.length) return;
    const buoc = Math.min(32 * ky, (252 * ky) / tu.length);
    let co = Math.min(25 * kx, buoc * 0.82);
    const datFont = (s: number) => {
      ctx.font = `600 ${s}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`;
    };
    datFont(co);
    while (
      co > 10 * kx &&
      Math.max(...tu.map((w) => ctx.measureText(w.toLocaleUpperCase('vi-VN')).width)) > 66 * kx
    ) {
      co -= 1;
      datFont(co);
    }
    ctx.fillStyle = '#991b1b';
    const y0 = 240 * ky - ((tu.length - 1) * buoc) / 2;
    tu.forEach((w, i) => ctx.fillText(w.toLocaleUpperCase('vi-VN'), cxMm * kx, y0 + i * buoc));
  };
  if (cauTrai !== null) veCauDoi(cauTrai, 95, 50);
  if (cauPhai !== null) veCauDoi(cauPhai, 2305, 2260);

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
  const titleFont = (s: number) => { ctx.font = `600 ${s}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`; };
  const fitTitle = (t: string) => { let s = 28 * geom.kx; titleFont(s); while (s > 10 * geom.kx && ctx.measureText(t).width > POSTER_TITLE_ZONE.maxTextW) { s -= 1; titleFont(s); } return s; };
  const line2 = surname ? `HỌ ${surname}` : '';
  const titleSize = Math.min(fitTitle('GIA PHẢ DÒNG TỘC'), line2 ? fitTitle(line2) : 28 * geom.kx);
  titleFont(titleSize);
  const titleCx = (POSTER_TITLE_ZONE.x0 + POSTER_TITLE_ZONE.x1) / 2; // tâm ô giấy, lệch tâm khổ 10mm
  ctx.fillText('GIA PHẢ DÒNG TỘC', titleCx, POSTER_TITLE_ZONE.line1Y);
  if (line2) ctx.fillText(line2, titleCx, POSTER_TITLE_ZONE.line2Y);
  // Câu đối dọc đỏ 2 bên: mỗi từ một dòng trong cột câu đối của khung.
  ctx.fillStyle = '#b91c1c';
  const coupletWords = (t: string) => t.trim().split(/\s+/).filter(Boolean);
  const coupletSize = (words: string[]) => {
    if (!words.length) return 40 * geom.kx;
    const step = Math.min(72 * geom.ky, 600 * geom.ky / words.length);
    let size = Math.min(40 * geom.kx, step * 0.72);
    do { ctx.font = `600 ${size}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`; if (Math.max(...words.map((w) => ctx.measureText(w.toUpperCase()).width)) <= POSTER_COUPLET_ZONE.maxTextW) break; size -= 2; } while (size > 18 * geom.kx);
    return size;
  };
  const leftWords = coupletWords(text?.cau_doi_trai?.trim() || DEFAULT_COUPLET_LEFT);
  const rightWords = coupletWords(text?.cau_doi_phai?.trim() || DEFAULT_COUPLET_RIGHT);
  const sharedSize = Math.min(coupletSize(leftWords), coupletSize(rightWords));
  const couplet = (words: string[], cx: number) => {
    if (!words.length) return;
    const top = 300 * geom.ky, bottom = 900 * geom.ky, step = Math.min(72 * geom.ky, (bottom - top) / words.length);
    ctx.font = `600 ${sharedSize}px "Barlow Semi Condensed", "Be Vietnam Pro", sans-serif`;
    const y0 = (top + bottom) / 2 - ((words.length - 1) * step) / 2;
    words.forEach((w, i) => ctx.fillText(w.toUpperCase(), cx, y0 + i * step));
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
