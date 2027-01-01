// Lệnh 062 (anh Hán 30/12: "Để 2 nút ở ngoài"): "Xác nhận x / tổng" (mọi người
// đã đăng nhập) và "Thêm người" (chỉ Thành viên) nằm sẵn trên thanh đầu cạnh nút
// Menu, cả khi thu gọn. Hai mục này vẫn có trong menu.
import React from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { DauVaoMenu, MaMuc } from './duLieuMenu';

export function NutNgoaiMenu({
  dauVao,
  onChon,
}: {
  dauVao: DauVaoMenu;
  onChon: (ma: MaMuc) => void;
}) {
  return (
    <div data-nut-ngoai-menu className="flex items-center gap-1.5 order-2 shrink-0">
      <button
        type="button"
        onClick={() => onChon('xac-nhan')}
        className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] leading-tight font-bold inline-flex items-center gap-1 transition cursor-pointer"
        title="Danh sách đã xác nhận / chưa xác nhận"
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        <span className="whitespace-nowrap">
          <span className="hidden sm:inline">Xác nhận: </span>
          {dauVao.daXacNhan} / {dauVao.tongNguoi}
        </span>
      </button>
      {dauVao.vaiTro === 'member' && (
        <button
          type="button"
          data-testid="nut-them-nguoi"
          onClick={() => onChon('them-nguoi')}
          className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
          title="Thêm con, vợ / con dâu vào gia phả (gửi Admin duyệt)"
        >
          <UserPlus className="w-4 h-4" />
          <span>Thêm người</span>
        </button>
      )}
    </div>
  );
}
