// Lệnh 060 — vẽ một tờ của Bộ tranh theo chi bằng bố cục Vr6 GỐC
// (xepVr6Goc, theo INSTRUCTION) + hàm vẽ veBanInVr6; không sửa module ban-in-vr6.
// Thêm một ô nhỏ ghi phạm vi tờ (tờ tổng / chi nào) ở chỗ trống.
// File không phụ thuộc trình duyệt để test chạy thẳng bằng Node.
import type { Member } from '../../../types/genealogy';
import type { RowLayout } from '../../../utils/posterRowLayout';
import type { PosterTextSettings } from '../../../utils/posterDraw';
import { type ThongTinChuThich, type ChoChuThich } from '../ban-in-vr6/kieuVr6';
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
    { ...text, cauDoiDichVaoTrong: true, dongPhaiCuonThu, khungCuonThuTrong: true }, { huyHieuSatLeTrai: true });
  // Bỏ hộp chú thích tên phái ở chân tờ (29/12/2026): tên phái đã ghi
  // ở hàng dưới cuốn thư; nhãn danh sách tờ trong giao diện giữ nguyên.
  return { layout, chuThich: kq.chuThich, nhanPhamVi: null };
}
