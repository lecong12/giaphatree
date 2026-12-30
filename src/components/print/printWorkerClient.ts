// Đầu mối gọi printWorker từ luồng chính. Một worker dùng chung để
// bộ nhớ đệm bố cục trong worker còn giữ giữa các lần mở hộp in.
// Hủy việc cũ (chuyển luồng/đóng hộp) bằng cách chấm dứt worker rồi
// tạo lại ở yêu cầu sau — việc đang tính dở bị bỏ ngay, không xếp
// hàng chờ làm chậm yêu cầu mới.
let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (v: never) => void; reject: (e: Error) => void }>();

export const LOI_HUY = 'huy-tinh-in';

function taoWorker(): Worker {
  const w = new Worker(new URL('./printWorker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    if (e.data.ok) p.resolve(e.data.result as never);
    else p.reject(new Error(e.data.error ?? 'Lỗi tính toán in ấn.'));
  };
  w.onerror = () => {
    for (const p of pending.values()) p.reject(new Error('Worker in ấn gặp lỗi.'));
    pending.clear();
    worker = null;
  };
  return w;
}

export function tinhInTrongWorker<T>(type: string, payload: Record<string, unknown>): Promise<T> {
  if (typeof Worker === 'undefined') return Promise.reject(new Error('Trình duyệt không hỗ trợ Worker.'));
  worker ??= taoWorker();
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: never) => void, reject });
    worker!.postMessage({ id, type, ...payload });
  });
}

/** Bỏ mọi việc đang tính dở (chuyển luồng in/đóng hộp). */
export function huyTinhIn(): void {
  if (!worker || pending.size === 0) return;
  worker.terminate();
  worker = null;
  for (const p of pending.values()) p.reject(new Error(LOI_HUY));
  pending.clear();
}
