// Worker tính toán in ấn (30/12/2026): gợi ý khổ phải dò hàng chục
// khổ, mỗi khổ xếp lại cây 1.000 người — chạy đồng bộ trên luồng
// chính mất hàng chục giây, Chrome báo "Page Unresponsive" mỗi lần
// mở hộp In ấn. Chuyển toàn bộ tính nặng sang đây; luồng chính chỉ
// vẽ canvas xem trước. Kết quả tính giữ nguyên như hàm cũ.
import {
  choosePosterOptions,
  hardPrintPlanInfo,
  khoTietKiemNhat,
  khoVuaCay,
  posterPlanInfo,
} from '../../utils/printExport';
import { layoutPoster } from '../../utils/posterLayout';
import { membersForPrint } from '../../utils/printVisibility';
import { xepBanInVr6 } from '../../features/in-moi/ban-in-vr6/kieuVr6';
import { chiaBoTranh } from '../../features/in-moi/bo-tranh-theo-chi/chiaBoTranh';
import type { Member } from '../../types/genealogy';

interface YeuCau {
  id: number;
  type: 'plan' | 'preview-layout' | 'chia-bo-tranh';
  members: Member[];
  kind?: 'hard' | 'poster';
  posterWmm?: number;
  posterHmm?: number;
  doiChia?: number;
}

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<YeuCau>) => void) | null;
  postMessage: (m: unknown) => void;
};

ctx.onmessage = (e) => {
  const { id, type, members, kind = 'hard', posterWmm, posterHmm, doiChia } = e.data;
  try {
    let result: unknown;
    if (type === 'plan') {
      const goiY = khoTietKiemNhat(members, kind);
      const vuaHienTai = posterWmm && posterHmm
        ? khoVuaCay(members, kind, { wMm: posterWmm, hMm: posterHmm })
        : false;
      const planTai = (wMm?: number, hMm?: number) => (kind === 'hard'
        ? hardPrintPlanInfo(members, { posterWmm: wMm, posterHmm: hMm })
        : posterPlanInfo(members, { posterWmm: wMm, posterHmm: hMm }));
      result = {
        goiY,
        vuaHienTai,
        planHienTai: planTai(posterWmm, posterHmm),
        planGoiY: goiY ? planTai(goiY.wMm, goiY.hMm) : null,
      };
    } else if (type === 'preview-layout') {
      const m = membersForPrint(members);
      result = kind === 'hard'
        ? xepBanInVr6(m, { posterWmm, posterHmm, moiNguoiMotO: true }).layout
        : layoutPoster(m, choosePosterOptions(m, { posterWmm, posterHmm }));
    } else {
      result = chiaBoTranh(members, doiChia ? { doiChia } : {});
    }
    ctx.postMessage({ id, ok: true, result });
  } catch (err) {
    ctx.postMessage({ id, ok: false, error: err instanceof Error ? err.message : 'Lỗi tính toán in ấn.' });
  }
};
