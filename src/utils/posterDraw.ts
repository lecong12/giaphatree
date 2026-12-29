// Vẽ phả đồ khổ lớn theo posterLayout (đơn vị mm). Dùng chung cho trình
// duyệt (printExport.renderPosterCanvas) và script xuất PNG bằng Node
// (@napi-rs/canvas) để hai đường vẽ giống hệt nhau. Lệnh CL 011 lần 3.
import type { Member } from '../types/genealogy';
import { posterGeom, posterSizeLabel, GEN_LABEL, HE_SO_CAO_DONG, type PosterGeom, type PosterLabel, type PosterLayout } from './posterLayout';
import { POSTER_FONTS } from './posterFonts';
import { laDaMat, NEN_O_DA_MAT } from './trangThaiHienThi';
import { MAU_VO_DAU } from './roleColors';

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
  return vaiTro === 'con_gai' ? '#0000cc' : vaiTro === 'vo_dau' ? MAU_VO_DAU : '#e60000';
}

/** Nền ô phả đồ trực quan: màu nhạt theo vai trò (khác bản in gia phả
 *  nền trắng ngà) — nam hồng nhạt, con gái xanh nhạt, vợ/dâu tím nhạt;
 *  đã mất vẫn nền xám nhẹ theo quy tắc chung. */
export function nenOTrucQuan(member: Member): string {
  if (laDaMat(member)) return NEN_O_DA_MAT;
  return member.vai_tro === 'con_gai' ? '#e3ebff'
    : member.vai_tro === 'vo_dau' ? '#f1e4fd' : '#fde8e8';
}


// Tiêu đề trên dải chiếu thư đỏ của ảnh nền không chữ: vẽ chữ vàng
// "GIA PHẢ DÒNG TỘC HỌ <họ của Cụ Tổ>" để bản chia sẻ không trống tên họ.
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
      const tiLe = Math.sqrt(kx * ky); // khổ dài: chữ lớn theo khung nhưng không tràn vùng giấy trống
      const veDong = (chu: string, co0: number, mucTieuMm: number, yMm: number) => {
        const datFont = (sMm: number) => { ctx.font = `800 ${sMm * tiLe}px ${FONT_TIEU_DE}`; };
        const rong = (sMm: number) => { datFont(sMm); return ctx.measureText(chu).width; };
        let co = co0;
        while (co > 8 && rong(co) > 330 * kx) co -= 0.5;
        let gianMm = 0;
        const mucTieu = mucTieuMm * Math.pow(kx, 0.6);
        if (chu.length > 1 && rong(co) < mucTieu) {
          gianMm = Math.min((mucTieu - rong(co)) / (chu.length - 1) / kx, 0.5 * co * tiLe / kx);
        }
        datFont(co);
        ctx.fillStyle = '#6d1414';
        veDongChuUonCong(ctx, chu, 1200 * kx, yMm * ky, geom, gianMm);
      };
      const dongPhai = text.dongPhaiCuonThu?.trim();
      if (dongPhai) {
        // Hai hàng trên cuốn thư (28/12/2026): hàng trên "HỌ LÊ CÔNG",
        // hàng dưới phái của tờ đó (Phái Nhất/Nhì/Ba/Bốn; tờ tổng ghi
        // "TỜ TỔNG"), to rõ lớp trên, nằm trọn giấy trống y155–180.
        veDong(dong, 12.5, 230, 161);
        veDong(chuanHoaChuIn(dongPhai), 11, 190, 174);
      } else {
        veDong(dong, 21.5, 260, 168.5);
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
      if (frameImg && sw && sh && typeof ctx.translate === 'function' && typeof ctx.scale === 'function') {
        // Đồng màu liền mạch ở mức phóng to (29/12/2026: vệt giấy kéo
        // giãn cho vệt ngang, dải mờ từng bước cho sọc dọc ở mép, mảng
        // phủ phẳng mất hoa văn): CLONE GƯƠNG vùng giấy sạch kề trong
        // cùng bề rộng/cùng hàng y — vân giấy thật, mép trong khớp từng
        // điểm ảnh với nền kề, không kéo giãn, không dải mờ. Mép ngoài
        // sát diềm, mép trên sát viền; chỉ mép dưới mờ dần 48mm bằng
        // chính bản clone. Sau đó nhân hoa văn gốc đúng lưới lát nền
        // trang (340mm) lên vùng phủ: hoa văn liền mạch qua mép như
        // nền ngoài, tông khớp trang in (#f7ead0 + hoa văn, khung nhân
        // màu). Không mảng phẳng fillRect che hoa văn.
        const sx0 = ben === 'trai' ? xA + rongCot : xA - rongCot; // vùng sạch kề trong
        const veClone = (y: number, h: number, alpha: number) => {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate((2 * xA + rongCot) * kx, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(frameImg,
            (sx0 / 2400) * sw, (y / 1200) * sh,
            (rongCot / 2400) * sw, (h / 1200) * sh,
            xA * kx, y * ky, rongCot * kx, h * ky);
          ctx.restore();
        };
        veClone(yA, caoCot, 1);
        const MO_DUOI = 48, BUOC = 96;
        for (let i = 0; i < BUOC; i++) {
          veClone(yA + caoCot + (i * MO_DUOI) / BUOC, MO_DUOI / BUOC, 1 - (i + 0.5) / BUOC);
        }
        // Nhân tông giấy nền trang #f7ead0 (như lớp nền dưới khung):
        // clone thô sáng hơn nền trang; mờ dần ở mép dưới cùng clone.
        ctx.save();
        if ('globalCompositeOperation' in ctx) ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = '#f7ead0';
        ctx.globalAlpha = 1;
        ctx.fillRect(xA * kx, yA * ky, rongCot * kx, caoCot * ky);
        for (let i = 0; i < BUOC; i++) {
          ctx.globalAlpha = 1 - (i + 0.5) / BUOC;
          ctx.fillRect(xA * kx, (yA + caoCot + (i * MO_DUOI) / BUOC) * ky, rongCot * kx, (MO_DUOI / BUOC) * ky);
        }
        ctx.restore();
        const nen = text.nenHoaVanImg as { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } | null;
        const nw = nen?.naturalWidth || nen?.width || 0;
        const nh = nen?.naturalHeight || nen?.height || 0;
        if (nen && nw && nh) {
          ctx.save();
          if ('globalCompositeOperation' in ctx) ctx.globalCompositeOperation = 'multiply';
          const px0 = xA * kx, py0 = yA * ky, px1 = (xA + rongCot) * kx, py1 = (yA + caoCot + MO_DUOI) * ky;
          for (let ty = Math.floor(py0 / 340) * 340; ty < py1; ty += 340) {
            for (let tx = Math.floor(px0 / 340) * 340; tx < px1; tx += 340) {
              const ix0 = Math.max(px0, tx), iy0 = Math.max(py0, ty);
              const ix1 = Math.min(px1, tx + 340), iy1 = Math.min(py1, ty + 340);
              if (ix1 <= ix0 || iy1 <= iy0) continue;
              ctx.globalAlpha = 0.18; // cùng độ chìm hoa văn nền trang
              ctx.drawImage(nen,
                ((ix0 - tx) / 340) * nw, ((iy0 - ty) / 340) * nh,
                ((ix1 - ix0) / 340) * nw, ((iy1 - iy0) / 340) * nh,
                ix0, iy0, ix1 - ix0, iy1 - iy0);
            }
          }
          ctx.restore();
        }
      } else {
        const mauTren = [239, 209, 154], mauDuoi = [243, 212, 160]; // khớp màu nền tranh đã nhân hoa văn
        for (let i = 0; i < 48; i++) {
          const y = yA + (i * caoCot) / 48;
          const t = i / 47;
          const c = mauTren.map((v, k) => Math.round(v + (mauDuoi[k] - v) * t));
          ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
          ctx.globalAlpha = 1;
          ctx.fillRect(xA * kx, y * ky, rongCot * kx, (caoCot / 48 + 0.5) * ky);
        }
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
      ['#e60000', 'Nam'], ['#0000cc', 'Con gái'], [MAU_VO_DAU, 'Vợ/dâu'], [NEN_O_DA_MAT, 'Đã mất (nền xám)'],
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
