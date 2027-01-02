import type { Member } from '../types/genealogy';

/**
 * Một nguồn màu vai trò duy nhất, khớp phả đồ bên ngoài:
 * - Suất đinh / NGÀI ĐẦU HỌ: đỏ
 * - Vợ / Con dâu: tím nhạt
 * - Con gái: xanh
 * - Con rể: xanh ngọc (emerald)
 * Dùng chung cho thẻ phả đồ và khung chi tiết người (đầu khung, tên Cha/mẹ/
 * vợ/chồng, ô con và anh chị em) để hai chỗ không bao giờ lệch màu nhau.
 */
/** Màu tím nhạt duy nhất cho vợ/dâu ở mọi logic hiển thị (28/12/2026). */
export const MAU_VO_DAU = '#9333ea';

export interface RoleColors {
  /** Màu nền đặc (đầu khung chi tiết) — đúng màu thanh trên thẻ phả đồ. */
  headerHex: string;
  /** Thanh trên thẻ phả đồ. */
  topBarClass: string;
  /** Viền thẻ phả đồ / ô tên trong chi tiết. */
  borderClass: string;
  /** Nền thẻ phả đồ / ô tên trong chi tiết. */
  bgClass: string;
  /** Màu chữ tên người. */
  nameTextClass: string;
  /** Màu chữ khi tên là liên kết (Cha/mẹ/vợ/chồng trong chi tiết). */
  linkTextClass: string;
  /** Ô tên bấm được (con, anh chị em) trong chi tiết. */
  chipClass: string;
}

const ROLE_COLORS: Record<Member['vai_tro'], RoleColors> = {
  xuat_dinh: {
    headerHex: '#991b1b', // red-800
    topBarClass: 'bg-red-800 text-red-50',
    borderClass: 'border-red-950', // khớp màu chữ tên
    bgClass: 'bg-gradient-to-b from-red-50 to-white',
    nameTextClass: 'text-red-950',
    linkTextClass: 'text-red-800',
    chipClass: 'border-red-700 bg-red-50 hover:bg-red-100 text-red-950',
  },
  vo_dau: {
    headerHex: '#9333ea', // purple-600 — một mã tím nhạt thống nhất mọi nơi
    topBarClass: 'bg-purple-600 text-purple-50',
    borderClass: 'border-purple-800', // khớp màu chữ tên đậm sắc nét
    bgClass: 'bg-gradient-to-b from-purple-50 to-white',
    nameTextClass: 'text-purple-800', // chữ tên trên ô cây đậm hơn cho sắc nét (màn hình; màu in MAU_VO_DAU giữ nguyên)
    linkTextClass: 'text-purple-600',
    chipClass: 'border-purple-600 bg-purple-50 hover:bg-purple-100 text-purple-600',
  },
  con_gai: {
    headerHex: '#0369a1', // sky-700
    topBarClass: 'bg-sky-700 text-sky-50',
    borderClass: 'border-sky-950', // khớp màu chữ tên
    bgClass: 'bg-gradient-to-b from-sky-50 to-white',
    nameTextClass: 'text-sky-950',
    linkTextClass: 'text-sky-800',
    chipClass: 'border-sky-700 bg-sky-50 hover:bg-sky-100 text-sky-950',
  },
  con_re: {
    headerHex: '#047857', // emerald-700
    topBarClass: 'bg-emerald-700 text-emerald-50',
    borderClass: 'border-emerald-900',
    bgClass: 'bg-gradient-to-b from-emerald-50 to-white',
    nameTextClass: 'text-emerald-900',
    linkTextClass: 'text-emerald-700',
    chipClass: 'border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-emerald-900',
  },
};

/** Màu chữ con rể trên bản in (khớp emerald-700). */
export const MAU_CON_RE = '#047857';

export function roleColors(vaiTro: Member['vai_tro']): RoleColors {
  return ROLE_COLORS[vaiTro];
}
