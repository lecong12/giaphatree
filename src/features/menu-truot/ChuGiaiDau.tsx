// Lệnh 062: phần đầu trang khi bấm mở rộng chỉ còn giải thích ký hiệu:
// màu thẻ (Suất đinh / Vợ, dâu / Con gái) + ký hiệu (M, sao, hoa, ?).
import React from 'react';
import { SymbolLegend } from '../../components/tree/SymbolBadges';

const MAU = [
  { cls: 'bg-red-700', nhan: 'NGÀI ĐẦU HỌ / Suất đinh (con trai)' },
  { cls: 'bg-stone-800', nhan: 'Vợ / Con dâu' },
  { cls: 'bg-sky-700', nhan: 'Con gái' },
];

export function ChuGiaiDau() {
  return (
    <div data-chu-giai-dau className="mt-1 space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-100/90">
        <span className="font-bold text-amber-200">Màu thẻ:</span>
        {MAU.map((m) => (
          <span key={m.nhan} className="inline-flex items-center gap-1">
            <span className={`w-3 h-3 rounded-sm inline-block ring-1 ring-amber-200/70 ${m.cls}`} />
            {m.nhan}
          </span>
        ))}
      </div>
      <SymbolLegend />
    </div>
  );
}
