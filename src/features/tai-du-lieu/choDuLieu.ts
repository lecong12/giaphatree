// Điều kiện che app bằng màn chờ/lỗi (tách khỏi file giao diện để test chạy bằng Node).
export interface TrangThaiTai {
  isSupabaseConfigured: boolean;
  members: readonly unknown[];
  loading: boolean;
  realtimeStatus: string;
}

/** Đã nối Supabase mà chưa có người nào và đang tải hoặc tải lỗi: che app, không hiện họ Mẫu. */
export function canChoDuLieu(s: TrangThaiTai): boolean {
  return s.isSupabaseConfigured && s.members.length === 0 && (s.loading || s.realtimeStatus === 'error');
}
