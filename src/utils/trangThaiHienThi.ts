import type { Member } from '../types/genealogy';

/** Cờ hiển thị trạng thái đã mất (28/12/2026): tạm thời ẩn chữ
 *  "Đã mất" (và huy hiệu M) trong ô bản in + thẻ trang chính, thay
 *  bằng nền xám nhẹ cho người đã mất. Muốn hiện lại chữ thì đổi
 *  thành true — mọi nơi dùng cờ này tự hiện lại như cũ. */
export const HIEN_CHU_DA_MAT = false;

/** Nền ô người đã mất: xám nhẹ, phân biệt rõ với nền trắng ngà
 *  người còn sống; chữ/viền giữ màu theo vai trò như cũ. */
export const NEN_O_DA_MAT = '#e7e5e4';
export const NEN_O_CON_SONG = '#fffdf5';

export const laDaMat = (m?: Pick<Member, 'trang_thai'> | null): boolean =>
  m?.trang_thai === 'da_mat';

/** Màu nền ô bản in theo trạng thái. */
export const nenOTheoTrangThai = (m?: Pick<Member, 'trang_thai'> | null): string =>
  laDaMat(m) ? NEN_O_DA_MAT : NEN_O_CON_SONG;
