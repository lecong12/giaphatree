// Khôi phục thu_tu theo order chung từ Cha họ Lê Công mà không chép SQL tay qua
// trình duyệt (chép tay từng làm dãy order dịch một vị trí trong SQL
// Editor, SQL vẫn tự báo lech_sau=0 theo bản src đã lệch — 02/01/2027).
// App tự nạp file SQL gốc từ repo, phân tích chặt từng cặp (mã, order),
// kiểm tra tổng trước khi đề xuất ghi qua màn So sánh như nhập file.
import type { Member } from '../types/genealogy';

export const ORDER_GOC_URL =
  'https://raw.githubusercontent.com/lecong12/giaphatree/main/scripts/sua-thu-tu-order-goc-992-nguoi.sql';

/** Chốt kiểm tra của file gốc: sai một cặp mã/order là tổng lệch. */
export const ORDER_GOC_CHOT = {
  tongNguoi: 992,
  tongThuTu: 3540,
  tongMaNhanThuTu: 2376184,
} as const;

export interface OrderGoc {
  /** Mã người -> order chung từ Cha. */
  theoMa: Map<string, number>;
  tongThuTu: number;
  tongMaNhanThuTu: number;
}

/**
 * Phân tích file SQL gốc: chỉ nhận đúng dạng dòng `('484', 1),` trong
 * khối values. Thiếu/thừa/trùng mã hoặc tổng không khớp chốt thì ném
 * lỗi, không đề xuất ghi gì.
 */
export function phanTichOrderGoc(sql: string): OrderGoc {
  const theoMa = new Map<string, number>();
  const dong = /^\s*\('(\d+)',\s*(\d+)\)[,]?$/gm;
  let m: RegExpExecArray | null;
  while ((m = dong.exec(sql)) !== null) {
    const [, id, thuTu] = m;
    if (theoMa.has(id)) throw new Error(`File order gốc trùng mã ${id}.`);
    theoMa.set(id, Number(thuTu));
  }
  let tongThuTu = 0;
  let tongMaNhanThuTu = 0;
  for (const [id, thuTu] of theoMa) {
    tongThuTu += thuTu;
    tongMaNhanThuTu += Number(id) * thuTu;
  }
  if (
    theoMa.size !== ORDER_GOC_CHOT.tongNguoi ||
    tongThuTu !== ORDER_GOC_CHOT.tongThuTu ||
    tongMaNhanThuTu !== ORDER_GOC_CHOT.tongMaNhanThuTu
  ) {
    throw new Error(
      `File order gốc không khớp chốt kiểm tra (đọc được ${theoMa.size} người, ` +
        `tổng thứ tự ${tongThuTu}, tổng mã×thứ tự ${tongMaNhanThuTu}); chưa ghi gì.`,
    );
  }
  return { theoMa, tongThuTu, tongMaNhanThuTu };
}

export interface DeXuatSuaOrder {
  /** Toàn bộ cây hiện tại với thu_tu đã thay bằng order gốc (cờ từ file). */
  proposed: Member[];
  /** Số người đang lệch order gốc. */
  soLech: number;
}

/**
 * Dựng bản đề xuất cho màn So sánh: chỉ đổi thu_tu của người có trong
 * file gốc, giữ nguyên mọi trường khác. Mã trong file không có trên cây
 * thì dừng hẳn (cây đã đổi khác bộ 992 người của file).
 */
export function deXuatSuaOrderGoc(current: Member[], order: OrderGoc): DeXuatSuaOrder {
  const coTrenCay = new Set(current.map((m) => m.id));
  const thieu = [...order.theoMa.keys()].filter((id) => !coTrenCay.has(id));
  if (thieu.length > 0) {
    throw new Error(
      `Cây hiện tại thiếu ${thieu.length} mã trong file order gốc (vd ${thieu.slice(0, 3).join(', ')}); chưa ghi gì.`,
    );
  }
  let soLech = 0;
  const proposed = current.map((m) => {
    const goc = order.theoMa.get(m.id);
    if (goc === undefined || goc === m.thu_tu) return m;
    soLech += 1;
    return { ...m, thu_tu: goc, thu_tu_tu_file: true };
  });
  return { proposed, soLech };
}
