// Xếp chỗ một tờ Bộ tranh theo đúng bố cục Vr6 GỐC (gia-pha-tree v1.6.x,
// INSTRUCTION-in-theo-chi-ho-dong-nguoi.md mục 2.3/2.6): phương án do
// measureRowPoster chọn (gom anh em không con thành cột, vợ chung ô chồng),
// rồi phóng chữ + ô ngang đời 5–6 như xepBanInVr6 gốc.
//
// Vì sao không gọi thẳng xepBanInVr6 hiện tại: hai luồng in chính của họ
// Lê Công đã đổi sang "mỗi người một ô" (chooseRowOptions ép moiNguoiMotO),
// mỗi tờ chứa ít người hơn hẳn — họ 1000 người chia Đời 5 ra 8 tờ thay vì
// 6 tờ như bảng trong INSTRUCTION-ho-le-cong-in-theo-chi.md (chi cụ Tính
// 408 người không vừa một tờ, phái Nhơn bị tách tờ 14 người). Bộ tranh dùng
// bố cục gốc riêng ở file này; hai luồng in kia giữ nguyên không đổi.
// File không phụ thuộc trình duyệt để test chạy thẳng bằng Node.
import type { Member } from '../../../types/genealogy';
import {
  layoutRowPoster, measureRowPoster, maxRowTiers,
  type RowLayout, type RowLayoutOptions,
} from '../../../utils/posterRowLayout';
import {
  nguoiDaMatChuaCoNam, thanhVienDeXep, apDungDaMat, chonONgang,
  type KieuDaMat,
} from '../ban-in-vr6/kieuVr6';

/** Khe giữa các ô chữ nhật của Bộ tranh (28/12/2026, người dùng: "giữa
 *  các ô chữ nhật nên cách nhau ra 1 tí"): anh em đời 5+ tách ô 2,5mm
 *  (trước chung khung 0mm), giữa hai nhà 9mm (trước 7), người trong khối
 *  gom cách dọc 3,5mm (trước 2), khe đời cộng 3mm. Chỉ Bộ tranh dùng;
 *  hai luồng in chính giữ nguyên. Vẫn mỗi phái gọn 1 tờ, tổng 5 tờ. */
export const KHE_O_BO_TRANH = {
  siblingGapMm: 2.5, houseGapMinMm: 9, blockGapMm: 3.5, extraGapMm: 3,
  // Đường nối thẳng xuống theo nhánh, không gấp khúc ngang dài
  // (28/12/2026): cha đứng trên tâm nhóm con, không căn giữa từng hàng.
  branchStraight: true,
} as const;

const boxesOverlap = (l: RowLayout): boolean => {
  const bs = [...l.boxes].sort((a, b) => a.x - b.x);
  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length && bs[j].x < bs[i].x + bs[i].w - 0.01; j++) {
      const a = bs[i], b = bs[j];
      if (a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01) return true;
    }
  }
  return false;
};

/** Phương án Vr6 gốc: measureRowPoster chọn, rồi phóng chữ lớn nhất còn vừa. */
function chonTuyChonGoc(members: Member[], wMm = 2400, hMm = 1200): RowLayoutOptions {
  const m = measureRowPoster(members, { posterWmm: wMm, posterHmm: hMm, ...KHE_O_BO_TRANH });
  if (!m.chosen) throw new Error(`Tờ tranh không vừa khổ ${hMm / 10}×${wMm / 10}.`);
  const base = m.chosen;
  if (base.hepOMm) return base;
  const { stretch: _s, ...o } = base;
  if ((o.earlyTextScale ?? 1) > 1.15) o.earlyTextScale = 1.15;
  const tierCap = Math.max(12, maxRowTiers(layoutRowPoster(members, base)) + 2);
  const ok = (t: number) => {
    const l = layoutRowPoster(members, { ...o, textScale: t });
    return l.fits && !boxesOverlap(l) && maxRowTiers(l) <= tierCap;
  };
  const t0 = (o.textScale ?? 1) * 1.02;
  if (!ok(t0)) return base;
  let lo = t0, hi = 2.5;
  if (ok(hi)) lo = hi;
  else for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return { ...o, textScale: Math.floor(lo * 100) / 100, stretch: true };
}

/**
 * Xếp chỗ đầy đủ một tờ Bộ tranh (members đã qua membersForPrint), đúng
 * thuật toán xepBanInVr6 gốc. Báo lỗi khi tờ không vừa khổ 120×240.
 */
export function xepBanInVr6Goc(members: Member[], wMm = 2400, hMm = 1200): { layout: RowLayout; daMat: Map<string, KieuDaMat>; oNgang: Set<string> } {
  const daMat = nguoiDaMatChuaCoNam(members);
  const mx = thanhVienDeXep(members, daMat);
  const oMax = chonTuyChonGoc(mx, wMm, hMm);
  const capCu = layoutRowPoster(mx, measureRowPoster(mx, { posterWmm: wMm, posterHmm: hMm, ...KHE_O_BO_TRANH }).chosen!).minMainCap;
  const capMax = layoutRowPoster(mx, { ...oMax, stretch: false }).minMainCap;
  const tMax = oMax.textScale ?? 1;
  const tGiu = Math.max(1, Math.ceil(tMax * (capCu / capMax) * 100 + 1) / 100);
  const o = { ...oMax, textScale: Math.min(tMax, tGiu) };
  const oNgang = o.hepOMm ? new Set<string>() : chonONgang(mx, o);
  const lChon = layoutRowPoster(mx, { ...o, stretch: false, wideIds: oNgang });
  const vua = (t: number) => {
    const l = layoutRowPoster(mx, { ...o, textScale: t, stretch: false, wideIds: oNgang });
    if (!l.fits || boxesOverlap(l)) return false;
    for (const [g, n] of Object.entries(l.tiersByGap)) if (n > (lChon.tiersByGap[+g] ?? 0) + 1) return false;
    for (const [d, v] of Object.entries(l.deviation)) if (v.avg > (lChon.deviation[+d]?.avg ?? 0) + 10) return false;
    return true;
  };
  const lo0 = o.textScale ?? 1;
  let lo = lo0;
  for (let t = o.hepOMm ? lo0 : Math.floor(tMax * 100) / 100; t > lo0 + 0.005; t = Math.round((t - 0.02) * 100) / 100) {
    if (vua(t)) { lo = t; break; }
  }
  let layout = layoutRowPoster(mx, { ...o, textScale: Math.floor(lo * 100) / 100, wideIds: oNgang });
  if (!layout.fits) throw new Error(`Tờ tranh không vừa khổ ${hMm / 10}×${wMm / 10}.`);
  // Thẳng nhánh: tờ quá đông (hàng kín khổ, vd Phái Nhất 493 người) thì
  // ô chuẩn không còn chỗ trải nhánh, đường nối vẫn gấp khúc ngang dài.
  // Thử ô hẹp dần (tên xuống dòng, chữ giữ nguyên cỡ) lấy khoảng trống
  // trải nhánh; chọn phương án lệch tâm cha–con trung bình nhỏ nhất còn
  // vừa khổ. Tờ đã thẳng (lệch ≤ 40mm) giữ nguyên ô/chữ như cũ.
  const lechTB = (l: RowLayout) => {
    if (!l.lines.length) return 0;
    return l.lines.reduce((s, ln) => s + Math.abs(
      ln.parentDropX - (Math.min(...ln.childDropXs) + Math.max(...ln.childDropXs)) / 2,
    ), 0) / l.lines.length;
  };
  if (lechTB(layout) > 40) {
    let totNhat = layout;
    for (const hepOMm of [18, 16, 14, 12]) {
      const l = layoutRowPoster(mx, {
        ...o, hepOMm, textScale: 1, wideIds: undefined, stretch: true,
      });
      if (l.fits && !boxesOverlap(l) && lechTB(l) < lechTB(totNhat)) totNhat = l;
      if (lechTB(totNhat) <= 40) break;
    }
    layout = totNhat;
  }
  apDungDaMat(layout, daMat);
  return { layout, daMat, oNgang };
}
