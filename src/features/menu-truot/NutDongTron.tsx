// Lệnh 062b (anh Hán 30/12): mọi màn chức năng có một nút X tròn to ở góc trên
// bên phải (to gấp 1,5 lần nút cũ: 48px), bấm là đóng màn đó, về cây gia phả.
// Dùng chung cho mọi hộp để kiểu nút giống nhau.
import React from 'react';
import { X } from 'lucide-react';

export function NutDongTron({
  onClick,
  nen = 'toi',
  nhan = 'Đóng, về cây gia phả',
  className = '',
}: {
  onClick: () => void;
  /** 'toi': đầu hộp nền đỏ/đen; 'sang': đầu hộp nền trắng/kem. */
  nen?: 'toi' | 'sang';
  nhan?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      data-nut-dong-tron
      onClick={onClick}
      aria-label={nhan}
      title={nhan}
      className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center cursor-pointer touch-manipulation transition ${
        nen === 'toi'
          ? 'bg-white/20 hover:bg-white/30 active:bg-white/40 text-white'
          : 'bg-stone-200 hover:bg-stone-300 active:bg-stone-400 text-stone-800'
      } ${className}`}
    >
      <X className="w-7 h-7" strokeWidth={2.5} />
    </button>
  );
}

/** Thanh tiêu đề có nút X tròn cho màn dạng trang (tab Sửa thông tin & Nối nhánh). */
export function ThanhVeCay({ tieuDe, onDong }: { tieuDe: string; onDong: () => void }) {
  return (
    <div
      data-thanh-ve-cay
      className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 bg-gradient-to-r from-red-900 to-stone-900 text-white"
    >
      <h2 className="font-bold text-sm sm:text-base">{tieuDe}</h2>
      <NutDongTron onClick={onDong} />
    </div>
  );
}
