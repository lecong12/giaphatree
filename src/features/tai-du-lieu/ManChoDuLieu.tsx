// Đã nối Supabase thì app bắt đầu rỗng; màn này che app cho tới khi tải xong,
// tải lỗi thì báo lỗi kèm nút Thử lại. Bảng members còn trống (cài mới) thì app
// vẫn hiện họ Mẫu như trước. App.tsx chỉ thêm một dòng gọi màn này.
export { canChoDuLieu } from './choDuLieu';

export function ManChoDuLieu({ loi }: { loi: boolean }) {
  return (
    <div className="h-dvh w-screen flex flex-col items-center justify-center bg-[#fdf8ef] text-stone-900 px-6 text-center">
      {loi ? (
        <div className="max-w-md">
          <div className="text-lg font-bold text-red-800">Chưa tải được dữ liệu gia phả</div>
          <p className="text-sm text-stone-700 mt-2">
            Kiểm tra mạng rồi bấm Thử lại. Nếu vẫn lỗi, Admin vào supabase.com mở project của họ: project đang tạm dừng
            (Paused, gói miễn phí tự dừng sau 1 tuần không dùng) thì bấm Restore, chờ vài phút rồi thử lại.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 px-5 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-white text-sm font-bold cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      ) : (
        <div className="text-base font-semibold text-stone-700">Đang tải dữ liệu gia phả…</div>
      )}
    </div>
  );
}
