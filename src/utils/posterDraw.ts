// Vẽ phả đồ khổ lớn theo posterLayout (đơn vị mm). Dùng chung cho trình
// duyệt (printExport.renderPosterCanvas) và script xuất PNG bằng Node
// (@napi-rs/canvas) để hai đường vẽ giống hệt nhau. Lệnh CL 011 lần 3.
import type { Member } from '../types/genealogy';
import { posterGeom, posterSizeLabel, GEN_LABEL, HE_SO_CAO_DONG, type PosterGeom, type PosterLabel, type PosterLayout } from './posterLayout';
import { POSTER_FONTS } from './posterFonts';
import { laDaMat, NEN_O_DA_MAT } from './trangThaiHienThi';
import { MAU_CON_RE, MAU_VO_DAU } from './roleColors';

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

/** Màu chữ tên theo vai trò; viền ô tô đúng màu này (yêu cầu 28/12/2026). */
export function mauChuTheoVaiTro(vaiTro: Member['vai_tro'] | undefined): string {
  return vaiTro === 'con_gai' ? '#0000cc' : vaiTro === 'vo_dau' ? MAU_VO_DAU : vaiTro === 'con_re' ? MAU_CON_RE : '#e60000';
}

/** Nền ô phả đồ trực quan: màu nhạt theo vai trò (khác bản in gia phả
 *  nền trắng ngà) — nam hồng nhạt, con gái xanh nhạt, vợ/dâu tím nhạt;
 *  đã mất vẫn nền xám nhẹ theo quy tắc chung. */
export function nenOTrucQuan(member: Member): string {
  if (laDaMat(member)) return NEN_O_DA_MAT;
  return member.vai_tro === 'con_gai' ? '#e3ebff'
    : member.vai_tro === 'vo_dau' ? '#f1e4fd'
    : member.vai_tro === 'con_re' ? '#e2f2ea' : '#fde8e8';
}


// Tiêu đề trên dải chiếu thư đỏ của ảnh nền không chữ: vẽ chữ vàng
// "GIA PHẢ DÒNG TỘC HỌ <họ của NGÀI ĐẦU HỌ>" để bản chia sẻ không trống tên họ.
export interface PosterTextSettings {
  ten_ho?: string; cau_doi_trai?: string; cau_doi_phai?: string;
  calligraphyLeft?: string; calligraphyRight?: string;
  /** Khung in có sẵn chữ mặc định; chỉ phủ và vẽ lại phần người dùng tùy biến. */
  khungCoSanChu?: boolean;
  /** Bộ tranh theo chi: câu đối dịch vào trong, nền hòa màu nền tranh
   *  (không miếng giấy dán), chừa lề trái cho huy hiệu Đời 1–4. */
  cauDoiDichVaoTrong?: boolean;
  /** Bộ tranh theo chi: hàng dưới tên họ trên cuốn thư, ghi phái của tờ
   *  (Phái Nhất/Nhì/Ba/Bốn), tờ tổng ghi "Tờ tổng". */
  dongPhaiCuonThu?: string;
  /** Khung đã trống chữ cuốn thư sẵn (asset khungCuonThuTrong.ts
   *  khôi phục từ khung gốc, hình cuốn thư nguyên vẹn): không phủ mảng
   *  giấy xóa tiêu đề nữa — mảng phủ từng làm phình đoạn giữa và lộ vệt
   *  trắng miếng dán hai mép cuốn thư (29/12/2026). */
  khungCuonThuTrong?: boolean;
  /** Ảnh nền hoa văn gốc (ui-background-pattern.webp của app gốc),
   *  đã nạp sẵn: HTMLImageElement cho canvas, AnhJpeg cho PDF vector. */
  nenHoaVanImg?: unknown | null;
}
/** Đường dẫn asset nền hoa văn gốc của app gốc. */
export const DUONG_NEN_HOA_VAN = '/images/ui-background-pattern.webp';
export const DEFAULT_COUPLET_LEFT = 'Phúc Đức Tổ Tiên Gieo Trồng Từ Kiếp Trước';
export const DEFAULT_COUPLET_RIGHT = 'Nhân Tâm Con Cháu Bồi Đắp Mãi Về Sau';

const chuanHoaChuIn = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ').toLocaleUpperCase('vi-VN');
/** Tên họ người dùng tự đặt; "MẪU" là giá trị mặc định của bản chia sẻ. */
function tenHoTuyChinh(text?: PosterTextSettings): string {
  const ten = chuanHoaChuIn(text?.ten_ho).replace(/^HỌ\s+/, '');
  return ten && ten !== 'MẪU' ? ten : '';
}
function cauDoiTuyChinh(giaTri: string | undefined, macDinh: string): string | null {
  // Rỗng = chưa tùy biến: giữ nguyên câu đối gốc trong khung, không phủ
  // dải cột trống thành hai "biển dán" hai bên (29/12/2026).
  if (!giaTri?.trim()) return null;
  return chuanHoaChuIn(giaTri) === chuanHoaChuIn(macDinh) ? null : giaTri.trim();
}
/**
 * Vẽ một dòng chữ uốn cong theo mặt giấy cuốn thư: mặt giấy võng cong,
 * giữa cao hơn hai đầu (cung lồi lên), nên từng ký tự đặt theo đường
 * parabol y = cy − sag·(1−u²) và xoay theo tiếp tuyến của cung, giống
 * chữ in sẵn trên khung. Hai dòng tiêu đề cong theo CÙNG một mặt giấy:
 * độ cong (bán kính) cố định nên sag tỉ lệ bình phương nửa bề rộng dòng
 * (dòng chính rộng 336mm võng ~6,2mm như chữ gốc; dòng họ hẹp hơn võng
 * ít hơn), không phải hai cung độc lập cùng sag. trackingMm là giãn chữ
 * thêm giữa các ký tự (dòng họ phụ). Dùng save/translate/rotate để
 * canvas và PdfCtx vector vẽ giống nhau.
 */
function veDongChuUonCong(
  ctx: Ctx, dong: string, cx: number, cy: number,
  geom: PosterGeom, trackingMm = 0,
) {
  const kyTu = [...dong.normalize('NFC')];
  const rong = kyTu.map((c) => ctx.measureText(c).width);
  const tracking = trackingMm * geom.kx;
  const tong = rong.reduce((s, w) => s + w, 0) + tracking * Math.max(kyTu.length - 1, 0);
  const nua = Math.max(tong / 2, 1);
  const nuaMm = tong / geom.kx / 2;
  const sag = Math.min(7, 0.00022 * nuaMm * nuaMm) * geom.ky;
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
    x += rong[i] + tracking;
  });
}
/** Câu đối thư pháp: viết hoa chữ đầu mỗi từ như chữ gốc trên khung. */
const dangThuPhap = (cau: string) =>
  cau.normalize('NFC').trim().split(/\s+/).filter(Boolean)
    .map((w) => w.charAt(0).toLocaleUpperCase('vi-VN') + w.slice(1).toLocaleLowerCase('vi-VN'))
    .join(' ');
// HL Thu phap: thư pháp bút lông Việt (bộ font người dùng cung cấp, subset
// nhúng trong printAssets) — nét gần chữ gốc trên khung nhất trong các font
// đã thử (Kolker/Comforter Brush OFL mỏng và nghiêng hơn hẳn).
const FONT_CAU_DOI = '"HL Thu Phap", "Kolker Brush", cursive';
const FONT_TIEU_DE = '"Playfair Display", Georgia, serif';
export function coChuTuyChinh(text?: PosterTextSettings): boolean {
  if (!text) return false;
  return !!tenHoTuyChinh(text)
    || cauDoiTuyChinh(text.cau_doi_trai || text.calligraphyLeft, DEFAULT_COUPLET_LEFT) !== null
    || cauDoiTuyChinh(text.cau_doi_phai || text.calligraphyRight, DEFAULT_COUPLET_RIGHT) !== null;
}
/**
 * Khung print-frame.webp gốc in sẵn "GIA PHẢ DÒNG TỘC" và câu đối mặc
 * định, hoa văn cuốn thư nguyên vẹn. Người dùng yêu cầu giữ nguyên nét
 * hoa văn như bản gốc đầu tiên: MỌI đường xuất in đều nạp khung gốc
 * 100%, không inpaint, không phủ mảng, không vẽ lại hoa văn. Tên họ tùy
 * biến chỉ thêm một dòng ở phần giấy trống ngay dưới tiêu đề gốc; câu
 * đối chỉ thay ở cột của bên được đổi (xóa chữ cũ bằng vệt nền giấy
 * thật sao chép từ vùng trống kề bên, giữ nguyên triện son).
 */
export function duongKhungIn(_text?: PosterTextSettings, _khungCoSanChu?: boolean): string[] {
  return ['/images/print-frame-hd.jpg', '/images/print-frame.webp'];
}


/** Một dải mờ của mặt nạ vùng phủ (tọa độ đã nhân kx/ky như lệnh vẽ). */
interface DaiMo { x0: number; y0: number; x1: number; y1: number; a0: number; a1: number }

/** Vẽ một vùng phủ (nền câu đối, giấy cuốn thư) với mép mờ dần LIỀN
 *  MẠCH bằng mặt nạ gradient một lớp: canvas vẽ vào canvas phụ rồi
 *  destination-in gradient, PDF dùng SMask gradient. Cách cũ phủ mờ
 *  bằng 96 dải 0,5mm chồng nhau để lại đường kẻ ngang lộ rõ và vệt
 *  dọc ở mép vùng phủ khi phóng to (29/12/2026) — cấm quay lại.
 *  ctx không hỗ trợ (test ghi lệnh) thì vẽ đặc một lớp, vẫn không dải. */
function veCoMatMo(
  ctx: Ctx,
  rect: { x: number; y: number; w: number; h: number },
  dai: DaiMo[],
  ve: (c: Ctx) => void,
) {
  if (typeof ctx.datMatMoGradient === 'function') {
    ctx.datMatMoGradient(dai, [rect.x, rect.y, rect.w, rect.h]);
    try { ve(ctx); } finally { ctx.xoaMatMoGradient(); }
    return;
  }
  const doc = ctx.canvas?.ownerDocument
    ?? (typeof document !== 'undefined' ? document : null);
  if (doc && typeof ctx.createLinearGradient === 'function' && typeof ctx.drawImage === 'function') {
    const t = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
    const tiLe = Math.min(Math.max(t?.a || 2, 0.5), 2400 / Math.max(rect.w, rect.h));
    const phu = doc.createElement('canvas');
    phu.width = Math.max(1, Math.ceil(rect.w * tiLe));
    phu.height = Math.max(1, Math.ceil(rect.h * tiLe));
    const pc = phu.getContext('2d');
    if (pc) {
      pc.setTransform(tiLe, 0, 0, tiLe, -rect.x * tiLe, -rect.y * tiLe);
      ve(pc);
      pc.setTransform(1, 0, 0, 1, 0, 0);
      pc.globalCompositeOperation = 'destination-in';
      for (const d of dai) {
        const g = pc.createLinearGradient(
          (d.x0 - rect.x) * tiLe, (d.y0 - rect.y) * tiLe,
          (d.x1 - rect.x) * tiLe, (d.y1 - rect.y) * tiLe,
        );
        g.addColorStop(0, `rgba(0,0,0,${d.a0})`);
        g.addColorStop(1, `rgba(0,0,0,${d.a1})`);
        pc.fillStyle = g;
        pc.fillRect(0, 0, phu.width, phu.height);
      }
      ctx.drawImage(phu, rect.x, rect.y, rect.w, rect.h);
      phu.width = 0; phu.height = 0;
      return;
    }
  }
  ve(ctx);
}

function veChuTuyChinhTrenKhungCoSanChu(ctx: Ctx, text: PosterTextSettings, geom: PosterGeom, frameImg?: unknown | null) {
  if (!coChuTuyChinh(text) && !text.cauDoiDichVaoTrong) return;
  const tenHo = tenHoTuyChinh(text);
  const cauTraiMoi = cauDoiTuyChinh(text.cau_doi_trai || text.calligraphyLeft, DEFAULT_COUPLET_LEFT);
  const cauPhaiMoi = cauDoiTuyChinh(text.cau_doi_phai || text.calligraphyRight, DEFAULT_COUPLET_RIGHT);
  const { kx, ky } = geom;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Dòng tên họ ở phần giấy vàng trống ngay dưới "GIA PHẢ DÒNG TỘC" in
  // sẵn (đo trên khung gốc: chữ tiêu đề y135–155, dải đỏ đáy cuốn thư
  // bắt đầu y~180): tâm y168, cỡ 15mm, giãn chữ tới ~170mm, cong nhẹ
  // cùng mặt giấy. Không chạm tiêu đề, hoa văn hay hai trục cuốn thư.
  if (tenHo) {
    const dong = `HỌ ${tenHo}`;
    if (text.cauDoiDichVaoTrong) {
      // Bộ tranh theo chi: tên họ TO RÕ, lớp trên cùng trên giấy vàng
      // trống dưới tiêu đề gốc, không bị chữ "GIA PHẢ DÒNG TỘC" che/khuất
      // (28/12/2026: cỡ 15mm giãn 170mm bị chê quá nhỏ, khuất sau tiêu
      // đề). Cỡ 21,5mm (khổ dài phóng theo √(kx·ky) cùng khung), giãn chữ
      // tới ~260mm, tâm y168,5 nằm trọn vùng giấy trống y155–180,
      // không chạm tiêu đề gốc hay dải đỏ đáy cuốn thư.
      // Khung vẽ không biến dạng: khổ ngắn (h < w/2) khung phóng đều
      // theo bề rộng kx cả hai chiều (veKhungIn cắt giấy trống giữa
      // trang), nên tọa độ/cỡ chữ cuốn thư cũng theo kx; dùng ky ở
      // khổ như Phái Nhất 135×360 làm chữ/clone lệch khỏi cuốn thư
      // gốc, trông như cuốn thư biến dạng (29/12/2026).
      const kY = geom.h >= geom.w / 2 - 0.01 ? ky : kx;
      const tiLe = kY;
      const veDong = (chu: string, co0: number, mucTieuMm: number, yMm: number, gianToiDa = 0.5) => {
        const datFont = (sMm: number) => { ctx.font = `800 ${sMm * tiLe}px ${FONT_TIEU_DE}`; };
        const rong = (sMm: number) => { datFont(sMm); return ctx.measureText(chu).width; };
        let co = co0;
        while (co > 8 && rong(co) > 400 * kx) co -= 0.5;
        let gianMm = 0;
        const mucTieu = mucTieuMm * Math.pow(kx, 0.6);
        if (chu.length > 1 && rong(co) < mucTieu) {
          gianMm = Math.min((mucTieu - rong(co)) / (chu.length - 1) / kx, gianToiDa * co * tiLe / kx);
        }
        datFont(co);
        ctx.fillStyle = '#6d1414';
        veDongChuUonCong(ctx, chu, 1200 * kx, yMm * kY, { ...geom, ky: kY }, gianMm);
      };
      const dongPhai = text.dongPhaiCuonThu?.trim();
      // Bộ tranh theo phái (29/12/2026): BỎ hẳn chữ in sẵn "GIA PHẢ
      // DÒNG TỘC" trên cuốn thư, đưa hai hàng "HỌ LÊ CÔNG" + phái của
      // tờ lên giữa cuốn thư, to rõ trang trọng, cong theo hình cuốn
      // thư (veDongChuUonCong). Khung Bộ tranh nạp asset
      // khungCuonThuTrong.ts: khung gốc 4096×2048 khôi phục
      // ngoại tuyến đúng gradient giấy cuốn thư, hình cuốn thư/trục/
      // hoa văn/dải đỏ nguyên vẹn đúng tỉ lệ gốc, không phình đoạn
      // giữa. Mảng giấy phủ xóa chữ lúc chạy từng làm phình giữa và
      // lộ vệt trắng miếng dán cả hai mép cuốn thư (29/12/2026) nên
      // chỉ còn là dự phòng khi khung chưa trống chữ. Chỉ Bộ tranh;
      // hai luồng in chính giữ nguyên tiêu đề gốc.
      if (!text.khungCuonThuTrong) {
        const rect = { x: 980 * kx, y: 112 * kY, w: 440 * kx, h: 56 * kY };
        const daiMo: DaiMo[] = [
          { x0: rect.x, y0: rect.y, x1: 1005 * kx, y1: rect.y, a0: 0, a1: 1 },
          { x0: 1420 * kx, y0: rect.y, x1: 1395 * kx, y1: rect.y, a0: 0, a1: 1 },
          { x0: rect.x, y0: rect.y, x1: rect.x, y1: 122 * kY, a0: 0, a1: 1 },
          { x0: rect.x, y0: 168 * kY, x1: rect.x, y1: 158 * kY, a0: 0, a1: 1 },
        ];
        const img = frameImg as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | null;
        const sw = img?.naturalWidth || img?.width || 0;
        const sh = img?.naturalHeight || img?.height || 0;
        const nen = text.nenHoaVanImg as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | null;
        const nw = nen?.naturalWidth || nen?.width || 0;
        const nh = nen?.naturalHeight || nen?.height || 0;
        veCoMatMo(ctx, rect, daiMo, (c) => {
          c.save();
          if ('globalCompositeOperation' in c) c.globalCompositeOperation = 'source-over';
          c.globalAlpha = 1;
          if (frameImg && sw && sh) {
            // Giấy cuốn thư đo trên asset gốc: giữa vàng (242,218,128),
            // hai mép nhạt dần (250,239,210). Vẽ dải dọc chuyển màu
            // đúng gradient đó rồi phủ clone giấy thật mờ 0,25 lấy vân
            // — không kéo giãn clone đặc làm bẹp giấy, không lát gương
            // lặp vệt gấp thành đường ngang (29/12/2026).
            const mauGiua = [242, 218, 128], mauMep = [250, 239, 210];
            const soDai = 49, daiW = rect.w / soDai;
            for (let i = 0; i < soDai; i++) {
              const u = Math.abs((i + 0.5) / soDai - 0.5) * 2; // 0 giữa, 1 mép
              const t = Math.pow(u, 2.2);
              const mau = mauGiua.map((v, k) => Math.round(v + (mauMep[k] - v) * t));
              c.fillStyle = `rgb(${mau[0]},${mau[1]},${mau[2]})`;
              c.fillRect(rect.x + i * daiW, rect.y, daiW + 0.5, rect.h);
            }
            c.globalAlpha = 0.25;
            if (typeof c.datMatMoGradient === 'function') {
              c.drawImage(frameImg,
                (980 / 2400) * sw, (158 / 1200) * sh,
                (440 / 2400) * sw, (18 / 1200) * sh,
                rect.x, rect.y + rect.h, rect.w, -rect.h);
            } else if (typeof c.scale === 'function' && typeof c.translate === 'function') {
              c.save();
              c.translate(0, 2 * rect.y + rect.h);
              c.scale(1, -1);
              c.drawImage(frameImg,
                (980 / 2400) * sw, (158 / 1200) * sh,
                (440 / 2400) * sw, (18 / 1200) * sh,
                rect.x, rect.y, rect.w, rect.h);
              c.restore();
            }
            c.globalAlpha = 1;
          } else {
            c.fillStyle = 'rgb(244,226,150)'; // giấy vàng cuốn thư khi không có ảnh khung
            c.fillRect(rect.x, rect.y, rect.w, rect.h);
          }
          c.restore();
          c.save();
          if ('globalCompositeOperation' in c) c.globalCompositeOperation = 'multiply';
          // Không phủ tông kem phẳng lên giấy clone (làm bẹp vệt gấp
          // vàng gốc); chỉ nhân hoa văn chìm như nền trang.
          if (nen && nw && nh) {
            c.globalAlpha = 0.18;
            for (let ty = Math.floor(rect.y / 340) * 340; ty < rect.y + rect.h; ty += 340) {
              for (let tx = Math.floor(rect.x / 340) * 340; tx < rect.x + rect.w; tx += 340) {
                c.drawImage(nen, 0, 0, nw, nh, tx, ty, 340, 340);
              }
            }
          }
          c.restore();
        });
      }
      if (dongPhai) {
        // Hai hàng trên cuốn thư: hàng trên "HỌ LÊ CÔNG" to trang
        // trọng giữa cuốn thư, hàng dưới phái của tờ đó (Phái
        // Nhất/Nhì/Ba/Bốn; tờ tổng ghi "TỜ TỔNG"), cong theo cuốn thư.
        // Giãn chữ vừa tự nhiên (29/12/2026: giãn tới 340/240mm làm
        // ký tự cách nhau xa quá): trần giãn 0,16 cỡ chữ, bề rộng mục
        // tiêu 185/125mm, chữ vẫn to rõ giữa cuốn thư.
        veDong(dong, 20, 185, 140, 0.16);
        veDong(chuanHoaChuIn(dongPhai), 14.5, 125, 162, 0.16);
        // Chỉ hai hàng chữ sạch trên cuốn thư: bỏ họa tiết gạch ngang
        // + hình thoi hai bên hàng phái (29/12/2026).
      } else {
        veDong(dong, 22, 200, 148, 0.16);
      }
    } else {
      const datFont = (sMm: number) => { ctx.font = `800 ${sMm * kx}px ${FONT_TIEU_DE}`; };
      const rongMm = (sMm: number) => { datFont(sMm); return ctx.measureText(dong).width / kx; };
      let co = 15;
      while (co > 9 && rongMm(co) > 300) co -= 0.5;
      let gianMm = 0;
      if (dong.length > 1 && rongMm(co) < 170) {
        gianMm = Math.min((170 - rongMm(co)) / (dong.length - 1), 0.3 * co);
      }
      datFont(co);
      ctx.fillStyle = '#6d1414';
      veDongChuUonCong(ctx, dong, 1200 * kx, 168 * ky, geom, gianMm);
    }
  }

  // Câu đối: bên chưa đổi giữ nguyên thư pháp gốc trong khung. Bên đã
  // đổi: phủ dải cột trống chữ (giữ triện) rồi vẽ câu mới bằng HL Thu
  // phap đúng tâm cột và bước dọc như gốc.
  const dich = text.cauDoiDichVaoTrong ? 46 : 0; // Bộ tranh: dịch cụm câu đối xa lề vào trong (29/12/2026: 22 còn sát diềm/huy hiệu), chừa lề trái cho huy hiệu Đời 1–4
  const veCauDoiMoi = (cau: string, ben: 'trai' | 'phai') => {
    const cxMm = ben === 'trai' ? 98 + dich : 2302 - dich;
    // Chỉ phủ dải cột câu đối trống chữ (giữ triện) lên đúng cột này;
    // cuốn thư và phần khung còn lại nguyên vẹn ảnh gốc.
    ctx.save();
    // Phủ ĐẶC (source-over) để xóa hẳn câu đối cũ: nhân màu (multiply)
    // làm chữ cũ hiện xuyên chồng lên câu mới, nền cũ chồng nền mới
    // (28/12/2026). Dải cột là giấy thật sao chép vùng trống, giữ triện.
    if ('globalCompositeOperation' in ctx) ctx.globalCompositeOperation = 'source-over';
    {
      // Mọi bản in vẽ lại câu đối đều phủ mờ mép hòa vào nền giấy, không
      // dán dải cột chữ nhật cứng như biển hai bên (29/12/2026).
      // Nền câu đối hòa màu nền tranh (dải màu chuyển dần theo chiều dọc
      // như giấy nền khung), không phủ dải giấy sáng như miếng giấy dán.
      // Phủ rộng hơn cột cũ để xóa hẳn câu đối in sẵn ở vị trí cũ.
      // Phủ rộng/dài hơn cột cũ (x44–175, y60–435) để xóa SẠCH câu đối cũ
      // và triện cũ (chữ cuối câu cũ như "Trước" nằm dưới y390 từng sót lộ
      // rõ dưới câu mới — lỗi 28/12/2026), chỉ còn một lớp chữ mới. Phủ
      // bằng vệt giấy nền THẬT sao chép từ vùng trống kề bên của chính
      // khung (cùng màu/vân giấy nền tranh), không dải giấy sáng dán vào;
      // không có ảnh khung thì dải màu khớp nền.
      const rongCot = dich ? 131 : 92;
      const yA = 52; // mép trên sát viền diềm: không còn cạnh ngang giữa giấy
      const caoCot = 383; // tới y435, dưới chữ/triện cũ (y60–390)
      const xA = ben === 'trai' ? (dich ? 68 : 52) : 2400 - (dich ? 199 : 52 + rongCot); // cụm câu đối dịch xa lề theo chữ, cả hai bên
      const img = frameImg as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | null;
      const sw = img?.naturalWidth || img?.width || 0;
      const sh = img?.naturalHeight || img?.height || 0;
      const MO_DUOI = 48; // mờ dần đáy vùng phủ 48mm, mặt nạ gradient một lớp
      const MO_TRONG = dich ? 28 : 0; // mờ mép trong: hết vệt dọc mép phủ (chữ cũ kết thúc trước vùng mờ)
      const rect = { x: xA * kx, y: yA * ky, w: rongCot * kx, h: (caoCot + MO_DUOI) * ky };
      const daiMo: DaiMo[] = [
        { x0: rect.x, y0: (yA + caoCot) * ky, x1: rect.x, y1: (yA + caoCot + MO_DUOI) * ky, a0: 1, a1: 0 },
      ];
      if (MO_TRONG) {
        daiMo.push(ben === 'trai'
          ? { x0: (xA + rongCot) * kx, y0: rect.y, x1: (xA + rongCot - MO_TRONG) * kx, y1: rect.y, a0: 0, a1: 1 }
          : { x0: xA * kx, y0: rect.y, x1: (xA + MO_TRONG) * kx, y1: rect.y, a0: 0, a1: 1 });
      }
      if (frameImg && sw && sh && typeof ctx.translate === 'function' && typeof ctx.scale === 'function') {
        // Đồng màu liền mạch ở mức phóng to: CLONE GƯƠNG vùng giấy sạch
        // kề trong cùng bề rộng/cùng hàng y — vân giấy thật, không kéo
        // giãn. Toàn bộ vùng phủ (clone + nhân tông giấy nền #f7ead0 +
        // nhân hoa văn gốc đúng lưới lát nền trang 340mm) vẽ MỘT lớp rồi
        // mờ mép bằng mặt nạ gradient (veCoMatMo): cách cũ mờ đáy bằng
        // 96 dải 0,5mm chồng nhau để lại nhiều đường kẻ ngang lộ rõ
        // ngang mức Đời 4 và vệt dọc ở mép trong vùng phủ cả hai câu
        // đối khi phóng to (29/12/2026) — sửa tận gốc, không phủ thêm
        // lớp che. Mép ngoài sát diềm, mép trên sát viền.
        const sx0 = ben === 'trai' ? xA + rongCot : xA - rongCot; // vùng sạch kề trong
        const nen = text.nenHoaVanImg as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | null;
        const nw = nen?.naturalWidth || nen?.width || 0;
        const nh = nen?.naturalHeight || nen?.height || 0;
        veCoMatMo(ctx, rect, daiMo, (c) => {
          c.save();
          if ('globalCompositeOperation' in c) c.globalCompositeOperation = 'source-over';
          c.globalAlpha = 1;
          if (typeof c.datMatMoGradient === 'function') {
            // PDF: lật gương bằng bề rộng âm, không biến đổi tọa độ để
            // mặt nạ SMask giữ đúng vị trí trang.
            c.drawImage(frameImg,
              (sx0 / 2400) * sw, (yA / 1200) * sh,
              (rongCot / 2400) * sw, ((caoCot + MO_DUOI) / 1200) * sh,
              (xA + rongCot) * kx, yA * ky, -rongCot * kx, (caoCot + MO_DUOI) * ky);
          } else {
            c.translate((2 * xA + rongCot) * kx, 0);
            c.scale(-1, 1);
            c.drawImage(frameImg,
              (sx0 / 2400) * sw, (yA / 1200) * sh,
              (rongCot / 2400) * sw, ((caoCot + MO_DUOI) / 1200) * sh,
              xA * kx, yA * ky, rongCot * kx, (caoCot + MO_DUOI) * ky);
          }
          c.restore();
          // Nhân tông giấy nền trang #f7ead0 (như lớp nền dưới khung):
          // clone thô sáng hơn nền trang.
          c.save();
          if ('globalCompositeOperation' in c) c.globalCompositeOperation = 'multiply';
          c.fillStyle = '#f7ead0';
          c.globalAlpha = 1;
          c.fillRect(rect.x, rect.y, rect.w, rect.h);
          c.restore();
          if (nen && nw && nh) {
            c.save();
            if ('globalCompositeOperation' in c) c.globalCompositeOperation = 'multiply';
            const px0 = rect.x, py0 = rect.y, px1 = rect.x + rect.w, py1 = rect.y + rect.h;
            // Lát nguyên ô 340mm không cắt mảnh tại mép vùng phủ:
            // cắt mảnh để lại khe ngang tại biên ô lát (y340) khi
            // phóng to; phần thừa ngoài vùng phủ bị mặt nạ triệt tiêu.
            for (let ty = Math.floor(py0 / 340) * 340; ty < py1; ty += 340) {
              for (let tx = Math.floor(px0 / 340) * 340; tx < px1; tx += 340) {
                c.globalAlpha = 0.18; // cùng độ chìm hoa văn nền trang
                c.drawImage(nen, 0, 0, nw, nh, tx, ty, 340, 340);
              }
            }
            c.restore();
          }
        });
      } else {
        // Không có ảnh khung: một lớp màu khớp nền + mặt nạ mờ mép,
        // không dải màu từng bước gây đường kẻ ngang.
        veCoMatMo(ctx, rect, daiMo, (c) => {
          c.fillStyle = 'rgb(241,211,157)'; // khớp màu nền tranh đã nhân hoa văn
          c.globalAlpha = 1;
          c.fillRect(rect.x, rect.y, rect.w, rect.h);
        });
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    const tu = dangThuPhap(cau).split(' ').filter(Boolean);
    const buocMm = tu.length > 1 ? Math.min(26, 208 / (tu.length - 1)) : 26;
    const datFont = (sMm: number) => { ctx.font = `400 ${sMm * kx}px ${FONT_CAU_DOI}`; };
    let co = Math.min(19, buocMm * 0.8);
    datFont(co);
    while (co > 10 && Math.max(...tu.map((w) => ctx.measureText(w).width / kx), 0) > 46) {
      co -= 0.5;
      datFont(co);
    }
    ctx.fillStyle = '#7f1d1d';
    const y0 = 234 - ((tu.length - 1) * buocMm) / 2;
    tu.forEach((w, i) => ctx.fillText(w, cxMm * kx, (y0 + i * buocMm) * ky));
  };
  if (cauTraiMoi !== null || dich) veCauDoiMoi(cauTraiMoi ?? DEFAULT_COUPLET_LEFT, 'trai');
  if (cauPhaiMoi !== null || dich) veCauDoiMoi(cauPhaiMoi ?? DEFAULT_COUPLET_RIGHT, 'phai');

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// Ảnh nền trống chữ (017): app tự viết cuộn thư + câu đối đúng vị trí cuộn thư và cột câu đối.
export function drawPosterTitle(ctx: Ctx, members: Member[], text?: PosterTextSettings, geom: PosterGeom = posterGeom(), frameImg?: unknown | null) {
  const POSTER_TITLE_ZONE = geom.titleZone, POSTER_COUPLET_ZONE = geom.coupletZone;
  if (text?.khungCoSanChu) {
    veChuTuyChinhTrenKhungCoSanChu(ctx, text, geom, frameImg);
    return;
  }
  const root = [...members].sort((a, b) => a.doi - b.doi)[0];
  const surname = (text?.ten_ho?.trim() || (root?.ho_ten ?? '').trim().split(/\s+/)[0] || '').toUpperCase();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#7f1d1d';
  // Chữ chỉ trong phần giấy trơn giữa hai trục cuộn thư (POSTER_TITLE_ZONE,
  // x 1110-1310, y 125-195mm): Playfair Display 800, dòng chính vừa bề rộng
  // tối đa 190mm, dòng họ phụ cỡ 0,70 + giãn chữ tới ~58% bề ngang dòng
  // chính như trên khung có sẵn chữ; hai dòng cong cùng mặt giấy.
  const titleFont = (sMm: number) => { ctx.font = `800 ${sMm * geom.kx}px ${FONT_TIEU_DE}`; };
  const titleWidthMm = (t: string, sMm: number) => {
    titleFont(sMm);
    return ctx.measureText(t).width / geom.kx;
  };
  const fitTitle = (t: string, maxMm: number, startMm: number) => {
    let s = startMm;
    while (s > 10 && titleWidthMm(t, s) > maxMm) s -= 0.5;
    return s;
  };
  const line2 = surname ? `HỌ ${surname}` : '';
  const titleSize = fitTitle('GIA PHẢ DÒNG TỘC', POSTER_TITLE_ZONE.maxTextW / geom.kx, 28);
  const titleCx = (POSTER_TITLE_ZONE.x0 + POSTER_TITLE_ZONE.x1) / 2; // tâm ô giấy, lệch tâm khổ 10mm
  titleFont(titleSize);
  veDongChuUonCong(ctx, 'GIA PHẢ DÒNG TỘC', titleCx, POSTER_TITLE_ZONE.line1Y + 3 * geom.ky, geom);
  if (line2) {
    const targetMm = 0.58 * titleWidthMm('GIA PHẢ DÒNG TỘC', titleSize);
    let size2 = titleSize * 0.7;
    let trackingMm = 0;
    if (titleWidthMm(line2, size2) > targetMm) size2 = fitTitle(line2, targetMm, size2);
    else if (line2.length > 1) {
      trackingMm = Math.min((targetMm - titleWidthMm(line2, size2)) / (line2.length - 1), 0.24 * size2);
    }
    titleFont(size2);
    veDongChuUonCong(ctx, line2, titleCx, POSTER_TITLE_ZONE.line2Y + 3 * geom.ky, geom, trackingMm);
  }
  // Câu đối dọc thư pháp 2 bên: mỗi từ một dòng trong cột câu đối của khung.
  ctx.fillStyle = '#8f1d1d';
  const coupletWords = (t: string) => dangThuPhap(t).split(' ').filter(Boolean);
  const leftWords = coupletWords(text?.cau_doi_trai?.trim() || DEFAULT_COUPLET_LEFT);
  const rightWords = coupletWords(text?.cau_doi_phai?.trim() || DEFAULT_COUPLET_RIGHT);
  // Hai vế dùng chung cỡ chữ và bước dọc; từ rộng nhất vừa cột 62mm.
  const sharedStep = Math.min(72 * geom.ky, 600 * geom.ky / Math.max(leftWords.length, rightWords.length, 1));
  let sharedSize = Math.min(44 * geom.kx, sharedStep * 0.8);
  const widestCouplet = () => Math.max(
    ...[...leftWords, ...rightWords].map((w) => ctx.measureText(w).width), 0,
  );
  ctx.font = `400 ${sharedSize}px ${FONT_CAU_DOI}`;
  while (sharedSize > 12 * geom.kx && widestCouplet() > POSTER_COUPLET_ZONE.maxTextW - 4 * geom.kx) {
    sharedSize -= 1;
    ctx.font = `400 ${sharedSize}px ${FONT_CAU_DOI}`;
  }
  const couplet = (words: string[], cx: number) => {
    if (!words.length) return;
    const top = 300 * geom.ky, bottom = 900 * geom.ky, step = sharedStep;
    ctx.font = `400 ${sharedSize}px ${FONT_CAU_DOI}`;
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


/** Vẽ ảnh khung gốc lên khổ in. Khổ 2:1 vẽ nguyên khung. Khổ ngắn
 *  tiết kiệm giấy (cao < nửa rộng): khung phóng đều theo bề rộng rồi
 *  cắt bỏ một đoạn ở phần giấy trống giữa trang (dưới đáy câu đối,
 *  trên viền đáy) — cuốn thư, rồng, câu đối, triện và viền đáy giữ
 *  nguyên tỉ lệ gốc, không bóp méo hoa văn. Dùng chung canvas + PDF
 *  vector (drawImage 9 tham số). */
/** Độ dày đường diềm đích (mm thật): khung gốc diềm dày 15mm ở khổ
 *  240cm nhưng khung phóng theo bề rộng nên khổ 1080cm diềm dày tới
 *  ~67mm, to và thô so với ô thành viên giữ mm thật (28/12/2026).
 *  Người dùng vẫn thấy 16mm còn to (28/12/2026): chốt 9mm mảnh rõ rệt, cân đối với ô ở mọi khổ. */
export const DO_DAY_DIEM_MM = 9;
export const doDayDiemMm = (geom: PosterGeom) => Math.min(15 * geom.kx, DO_DAY_DIEM_MM);

/** Vẽ lại bốn cạnh đường diềm bằng chính họa tiết diềm của khung gốc
 *  thu nhỏ: phủ giấy lên dải diềm cũ quá dày rồi lát họa tiết gốc
 *  (cắt từ mép khung, không bóp méo) ở độ dày cố định. Cuốn thư,
 *  rồng, câu đối và phần trong khung giữ nguyên 100%. */
function veDiemNho(ctx: Ctx, frameImg: unknown, sw: number, sh: number, geom: PosterGeom) {
  const cuMm = 15 * geom.kx; // độ dày diềm khi khung phóng theo bề rộng
  const dayMm = doDayDiemMm(geom);
  if (cuMm <= dayMm + 0.5) return; // khổ nhỏ diềm đã mảnh, giữ nguyên gốc
  const phuMm = cuMm + 2;
  ctx.save();
  ctx.fillStyle = '#fdeed2'; // màu giấy sát mép khung gốc
  ctx.fillRect(0, 0, geom.w, phuMm);
  ctx.fillRect(0, geom.h - phuMm, geom.w, phuMm);
  ctx.fillRect(0, 0, phuMm, geom.h);
  ctx.fillRect(geom.w - phuMm, 0, phuMm, geom.h);
  // Dải họa tiết gốc: diềm chiếm 15/1200 chiều cao và 15/2400 bề rộng khung.
  const daiY = (15 / 1200) * sh, daiX = (15 / 2400) * sw;
  const latNgang = (sy: number, dy: number) => {
    const segSrcW = sw / 8, segDstW = (segSrcW / daiY) * dayMm;
    for (let x = 0; x < geom.w; x += segDstW) {
      const dw = Math.min(segDstW, geom.w - x);
      ctx.drawImage(frameImg, 0, sy, segSrcW * (dw / segDstW), daiY, x, dy, dw, dayMm);
    }
  };
  const latDoc = (sx: number, dx: number) => {
    const segSrcH = sh / 4, segDstH = (segSrcH / daiX) * dayMm;
    for (let y = 0; y < geom.h; y += segDstH) {
      const dh = Math.min(segDstH, geom.h - y);
      ctx.drawImage(frameImg, sx, 0, daiX, segSrcH * (dh / segDstH), dx, y, dayMm, dh);
    }
  };
  latNgang(0, 0);
  latNgang(sh - daiY, geom.h - dayMm);
  latDoc(0, 0);
  latDoc(sw - daiX, geom.w - dayMm);
  // Bốn góc họa tiết gốc.
  ctx.drawImage(frameImg, 0, 0, daiX, daiY, 0, 0, dayMm, dayMm);
  ctx.drawImage(frameImg, sw - daiX, 0, daiX, daiY, geom.w - dayMm, 0, dayMm, dayMm);
  ctx.drawImage(frameImg, 0, sh - daiY, daiX, daiY, 0, geom.h - dayMm, dayMm, dayMm);
  ctx.drawImage(frameImg, sw - daiX, sh - daiY, daiX, daiY, geom.w - dayMm, geom.h - dayMm, dayMm, dayMm);
  ctx.restore();
}

export function veKhungIn(ctx: Ctx, frameImg: unknown | null, geom: PosterGeom) {
  if (!frameImg) return;
  const img = frameImg as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
  const sw = img.naturalWidth || img.width || 0;
  const sh = img.naturalHeight || img.height || 0;
  if (!sw || !sh || geom.h >= geom.w / 2 - 0.01) {
    ctx.drawImage(frameImg, 0, 0, geom.w, geom.h);
    if (sw && sh) veDiemNho(ctx, frameImg, sw, sh, geom);
    return;
  }
  const khungCaoMm = geom.w / 2; // khung gốc tỉ lệ 2:1 phóng theo bề rộng
  const dayGiuMm = Math.min(150 * geom.kx, geom.h * 0.35); // viền đáy + chân trang
  const trenGiuMm = geom.h - dayGiuMm;
  const px = (mm: number) => (mm / khungCaoMm) * sh;
  ctx.drawImage(frameImg, 0, 0, sw, px(trenGiuMm), 0, 0, geom.w, trenGiuMm);
  ctx.drawImage(
    frameImg, 0, sh - px(dayGiuMm), sw, px(dayGiuMm),
    0, geom.h - dayGiuMm, geom.w, dayGiuMm,
  );
  veDiemNho(ctx, frameImg, sw, sh, geom);
}

/** Nền hoa văn giấy: lát đúng asset gốc ui-background-pattern.webp
 *  (mây/sen nét sạch của app gốc) dưới ô/line cho cả hai bản in.
 *  Không tự vẽ nét hoa văn. Chưa nạp được asset thì để nền giấy trơn,
 *  tuyệt đối không thay bằng nét tự chế nguệch ngoạc (28/12/2026). */
export function veNenHoaVan(ctx: Ctx, geom: Pick<PosterGeom, 'w' | 'h'>, nenImg?: unknown | null) {
  if (!nenImg) return;
  const img = nenImg as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number };
  const sw = img.naturalWidth || img.width || 0;
  const sh = img.naturalHeight || img.height || 0;
  if (!sw || !sh) return;
  // Trải đều khắp bản in: lát kín toàn trang (0..w, 0..h) mọi khổ,
  // không chỉ vùng cây — lề, đầu trang, chân trang đều có hoa văn
  // (28/12/2026). Vẽ trên nền giấy khung, dưới tiêu đề/ô/đường nối.
  const latMm = 340; // một lát asset 340mm: họa tiết mây/sen ~85mm, mờ nhẹ
  ctx.save();
  if ('globalAlpha' in ctx) ctx.globalAlpha = 0.18; // chìm thật nhẹ: không che rồng/cuốn thư/câu đối (28/12/2026)
  for (let y = 0; y < geom.h; y += latMm) {
    const dh = Math.min(latMm, geom.h - y);
    for (let x = 0; x < geom.w; x += latMm) {
      const dw = Math.min(latMm, geom.w - x);
      ctx.drawImage(nenImg, 0, 0, sw * (dw / latMm), sh * (dh / latMm), x, y, dw, dh);
    }
  }
  ctx.restore();
}

/** Lớp nền + khung: hoa văn gốc lát kín TOÀN TRANG ở lớp dưới cùng,
 *  khung (cuốn thư, rồng chầu, câu đối, diềm) vẽ NHÂN MÀU (multiply)
 *  lên trên — hoa văn chìm phía sau, hiện xuyên phần giấy sáng của
 *  khung kể cả vùng cuốn thư/rồng/câu đối, không bị khung che mất,
 *  nét rồng/chữ gốc vẫn nguyên (28/12/2026). */
export function veNenVaKhung(ctx: Ctx, frameImg: unknown | null, geom: PosterGeom, nenImg?: unknown | null) {
  ctx.fillStyle = '#f7ead0';
  ctx.fillRect(0, 0, geom.w, geom.h);
  veNenHoaVan(ctx, geom, nenImg);
  if (!frameImg) return;
  ctx.save();
  if ('globalCompositeOperation' in ctx) ctx.globalCompositeOperation = 'multiply';
  veKhungIn(ctx, frameImg, geom);
  ctx.restore();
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
  const geom = layout.geom;
  veNenVaKhung(ctx, frameImg, geom, text?.nenHoaVanImg); // hoa văn chìm toàn trang dưới khung
  drawPosterTitle(ctx, members, text, geom, frameImg);
  const mmFont = (weight: number, mm: number, family = fontSpec.family) => {
    ctx.font = `${weight} ${mm}px "${family}", "Be Vietnam Pro", sans-serif`;
  };

  // Line thẳng, vẽ trước ô. Nét mảnh 0,55mm nâu nhạt; nối theo mẹ đứt nét.
  ctx.lineCap = 'square';
  for (const line of layout.lines) {
    ctx.beginPath();
    for (const seg of line.segments) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = '#8a8178';
    ctx.setLineDash(line.motherLink ? [4, 3] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Đường ngang nối vợ chồng (mỗi người một ô), vẽ trước ô.
  ctx.strokeStyle = '#8a8178'; ctx.lineWidth = 0.55; ctx.setLineDash([]); ctx.beginPath();
  for (const seg of layout.spouseSegments ?? []) { ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); }
  ctx.stroke(); ctx.setLineDash([]);

  // Ô/khối: nền trắng ngà đặc, viền cùng màu chữ: chồng đỏ, vợ tím nhạt, con gái xanh dương.
  const byId = new Map(members.map((m) => [m.id, m]));
  for (const box of layout.boxes) {
    ctx.fillStyle = nenOTrucQuan(box.member); // trực quan: nền màu nhạt theo vai trò, đã mất xám nhẹ
    ctx.strokeStyle = mauChuTheoVaiTro(box.member.vai_tro);
    ctx.lineWidth = box.doi <= 4 ? 0.45 : 0.35; // viền ô mảnh (28/12/2026)
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.fill();
    ctx.stroke();
    // Dải màu trên nóc ô (nét riêng phả đồ trực quan).
    ctx.fillStyle = mauChuTheoVaiTro(box.member.vai_tro);
    ctx.fillRect(box.x, box.y, box.w, Math.min(1.6, box.h * 0.08));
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
    ctx.letterSpacing = '0.18px'; // giãn chữ trong ô một tí
    const personLines = box.persons.map((person) => {
      const ids = new Set([person.member.id, ...person.wives.map((w) => w.id)]);
      return box.textLines.filter((l) => ids.has(l.memberId));
    });
    personLines.forEach((lines, i) => {
      const slot = slots[i] ?? { top: box.y, height: box.h };
      const totalH = lines.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * HE_SO_CAO_DONG) + l.gapBeforeMm, 0);
      let cursor = slot.top + Math.max(0, (slot.height - totalH) / 2);
      for (const line of lines) {
        cursor += line.gapBeforeMm;
        const person = byId.get(line.memberId);
        const color =
          line.kind === 'placeholder' || line.kind === 'martyr' ? '#e60000'
          : person?.vai_tro === 'con_re' ? MAU_CON_RE
          : line.kind === 'wife' || line.kind === 'note' ? MAU_VO_DAU
          : person?.vai_tro === 'con_gai' ? '#0000cc'
          : line.kind === 'life' && person?.vai_tro === 'vo_dau' ? MAU_VO_DAU
          : '#e60000';
        mmFont(fontSpec.weight, line.fontMm);
        ctx.fillStyle = color;
        ctx.fillText(line.text, box.x + box.w / 2, cursor + line.fontMm * fontSpec.capHeightEm + line.fontMm * 0.12);
        cursor += (line.lineHeightMm ?? line.fontMm * HE_SO_CAO_DONG);
      }
    });
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
  }

  // Phả đồ trực quan: không huy hiệu/số đời trên đầu ô, không dải
  // nền xanh xám xen kẽ đời (khỏi rối, 28/12/2026).
  // Chú thích màu riêng của phả đồ trực quan, góc trái dưới vùng cây.
  {
    const muc: [string, string][] = [
      ['#e60000', 'Nam'], ['#0000cc', 'Con gái'], [MAU_VO_DAU, 'Vợ/dâu'], [MAU_CON_RE, 'Con rể'], [NEN_O_DA_MAT, 'Đã mất (nền xám)'],
    ];
    mmFont(600, 5, 'Be Vietnam Pro');
    ctx.textAlign = 'left';
    let lx = geom.treeZone.x;
    const ly = geom.h - 52 * geom.ky;
    for (const [mau, ten] of muc) {
      ctx.fillStyle = mau;
      ctx.fillRect(lx, ly - 4, 7, 4.5);
      ctx.fillStyle = '#44403c';
      ctx.fillText(ten, lx + 8.5, ly);
      lx += 8.5 + ctx.measureText(ten).width + 10;
    }
  }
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
