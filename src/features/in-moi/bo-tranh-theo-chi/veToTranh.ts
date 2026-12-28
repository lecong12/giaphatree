// Lệnh 060 — vẽ một tờ của Bộ tranh theo chi bằng bố cục Vr6 GỐC
// (xepVr6Goc, theo INSTRUCTION) + hàm vẽ veBanInVr6; không sửa module ban-in-vr6.
// Thêm một ô nhỏ ghi phạm vi tờ (tờ tổng / chi nào) ở chỗ trống.
// File không phụ thuộc trình duyệt để test chạy thẳng bằng Node.
import type { Member } from '../../../types/genealogy';
import type { RowLayout } from '../../../utils/posterRowLayout';
import type { PosterTextSettings } from '../../../utils/posterDraw';
import { timChoChuThich, VR6, CHU_THICH, type ThongTinChuThich, type ChoChuThich } from '../ban-in-vr6/kieuVr6';
import { xepBanInVr6Goc } from './xepVr6Goc';
import { veBanInVr6 } from '../ban-in-vr6/veVr6';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = any;

export interface KetQuaVeTo { layout: RowLayout; chuThich: ChoChuThich | null; nhanPhamVi: ChoChuThich | null }

/** Xếp chỗ một tờ (thanhVien đã qua membersForPrint và đã vừa khổ). */
export function xepTo(thanhVien: Member[], wMm = 2400, hMm = 1200): RowLayout {
  return xepBanInVr6Goc(thanhVien, wMm, hMm).layout;
}

/** Vẽ tờ: bản in Vr6 rồi ô phạm vi một dòng. Không có chỗ thì bỏ ô phạm vi (tên file vẫn ghi). */
export function veTo(
  ctx: Ctx,
  layout: RowLayout,
  thanhVien: Member[],
  frameImg: unknown | null,
  text: PosterTextSettings & ThongTinChuThich,
  nhan: string,
): KetQuaVeTo {
  // Hàng dưới tên họ trên cuốn thư: phái của tờ (Phái Nhất/Nhì/Ba/Bốn),
  // tờ tổng ghi "Tờ tổng", tờ cả họ không ghi hàng phái.
  const dongPhaiCuonThu = nhan.startsWith('Tờ tổng') ? 'Tờ tổng'
    : (nhan.match(/^Phái (?:Nhất|Nhì|Ba|Bốn)/)?.[0] ?? nhan.match(/^Phái [^:(]+/)?.[0]?.trim());
  const kq = veBanInVr6(ctx, layout, thanhVien, frameImg,
    { ...text, cauDoiDichVaoTrong: true, dongPhaiCuonThu }, { huyHieuSatLeTrai: true });
  const dong = [{ text: nhan, color: VR6.legendText, title: true }];
  const cam = [
    ...(kq.chuThich ? [kq.chuThich] : []),
    ...kq.huyHieu.filter((b): b is NonNullable<typeof b> => !!b).map((b) => ({ x: b.cx - b.r, y: b.cy - b.r, w: 2 * b.r, h: 2 * b.r })),
  ];
  const cho0 = timChoChuThich(layout, dong, !!text.khungCoSanChu, cam);
  if (!cho0) return { layout, chuThich: kq.chuThich, nhanPhamVi: null };
  // Ô chú thích rộng cố định; ô phạm vi chỉ rộng theo chữ (đo bằng font thật, không quá chỗ đã tìm).
  const s = cho0.scale;
  let fs = CHU_THICH.title * s;
  ctx.font = `600 ${fs}px "${VR6.uiFamily}", "Be Vietnam Pro", sans-serif`;
  const rong = ctx.measureText(nhan).width;
  const choChu = cho0.w - CHU_THICH.pad * 2 * s;
  if (rong > choChu) fs *= choChu / rong; // nhãn quá dài: thu chữ cho vừa ô
  const w = Math.min(cho0.w, CHU_THICH.pad * 2 * s + Math.min(rong, choChu));
  const cho = { ...cho0, w };
  ctx.fillStyle = VR6.legendFill;
  ctx.strokeStyle = VR6.legendStroke;
  ctx.lineWidth = 1 * s;
  ctx.beginPath(); ctx.rect(cho.x, cho.y, cho.w, cho.h); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#b71c1c';
  ctx.font = `600 ${fs}px "${VR6.uiFamily}", "Be Vietnam Pro", sans-serif`;
  ctx.fillText(nhan, cho.x + CHU_THICH.pad * s, cho.y + CHU_THICH.pad * s + fs * 0.85);
  return { layout, chuThich: kq.chuThich, nhanPhamVi: cho };
}
