// Lệnh 062: nút Menu + thanh menu trượt từ trái sang. Anh Lê 14:48
// 30/12/2026: thanh menu rộng quá, thu hẹp 340px mọi khổ màn hình
// (trước 2/3 màn hình dưới lg nên máy tính nhỏ menu chiếm phần lớn),
// điện thoại tối đa 85vw không tràn. Nằm trên cây và các thanh, dưới các hộp chức năng (hộp mở sau khi
// menu đã đóng). Đóng khi bấm nền tối, vuốt sang trái, bấm phím Esc, bấm nút X
// hoặc chọn một mục. App.tsx chỉ truyền số liệu và một hàm xử lý theo mã mục.
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Bell,
  Calendar,
  Database,
  Filter,
  FolderTree,
  HelpCircle,
  History,
  Home,
  Images,
  Sparkles,
  KeyRound,
  Menu,
  Printer,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  UserCircle2,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { DauVaoMenu, MaMuc, MucMenu, soTrenNutMenu, taoMenu, TEN_VAI_TRO, vuotDeDong } from './duLieuMenu';

const BIEU_TUONG: Record<MaMuc, React.ComponentType<{ className?: string }>> = {
  'cong-di-san': Home,
  'tien-ich': Sparkles,
  'quan-tri': ShieldCheck,
  'ho-so': Images,
  'dot-bon': Users,
  'dot-nam': SlidersHorizontal,
  'so-do': FolderTree,
  'sua-noi': Wrench,
  loc: Filter,
  'lich-gio': Calendar,
  'thong-ke': BarChart3,
  'thong-ke-dong-toc': BarChart3,
  'xung-ho': Users,
  'xac-nhan': ShieldCheck,
  'de-xuat': Send,
  'them-nguoi': UserPlus,
  'in-an': Printer,
  'du-lieu': Database,
  duyet: Bell,
  'doi-mat-khau': KeyRound,
  'lich-su': History,
  'huong-dan': HelpCircle,
  'cai-app': Smartphone,
  'tai-khoan': UserCircle2,
};

const MAU_SO: Record<NonNullable<MucMenu['mauSo']>, string> = {
  do: 'bg-red-700 text-white',
  xanh: 'bg-emerald-600 text-white',
  vang: 'bg-amber-300 text-amber-950',
};

export function MenuTrangChinh({
  dauVao,
  onChon,
  noi = false,
}: {
  dauVao: DauVaoMenu;
  onChon: (ma: MaMuc) => void;
  /** Nút nổi góc dưới trái: mở menu cả khi thanh đầu bị hộp/trang phụ che. */
  noi?: boolean;
}) {
  const [mo, setMo] = useState(false);
  const banRef = useRef<HTMLDivElement>(null);
  const cham = useRef<{ x: number; y: number } | null>(null);
  const nhom = taoMenu(dauVao);
  const soNut = soTrenNutMenu(dauVao);

  useEffect(() => {
    if (!mo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMo(false);
    };
    window.addEventListener('keydown', onKey);
    banRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [mo]);

  const chon = (ma: MaMuc) => {
    setMo(false);
    onChon(ma);
  };

  return (
    <>
      <button
        type="button"
        data-nut-menu
        onClick={() => setMo(true)}
        aria-expanded={mo}
        aria-label="Mở menu chức năng"
        className={
          noi
            ? 'fixed left-3 bottom-3 z-[54] print:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-amber-950 border-2 border-amber-200 shadow-xl font-extrabold text-sm transition cursor-pointer'
            : 'relative shrink-0 inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 border-2 border-amber-200 shadow font-extrabold text-sm transition cursor-pointer'
        }
        title="Menu chức năng"
      >
        <Menu className="w-5 h-5" />
        <span>Menu</span>
        {soNut > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-700 text-white text-[10px] leading-[18px] text-center border border-amber-200">
            {soNut}
          </span>
        )}
      </button>

      {/* Gắn vào body: thanh đầu (sticky z-30) tạo lớp riêng, để trong đó thì
          menu bị các phần khác của trang đè lên. */}
      {createPortal(
        <>
          {/* Nền tối: bấm để đóng */}
          <div
            aria-hidden="true"
            onClick={() => setMo(false)}
            className={`fixed inset-0 z-[55] bg-black/50 transition-opacity duration-200 ${
              mo ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />

          <div
            ref={banRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu chức năng"
            aria-hidden={!mo}
            tabIndex={-1}
            data-ban-menu
            onTouchStart={(e) => {
              const t = e.touches[0];
              cham.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const bd = cham.current;
              cham.current = null;
              if (!bd) return;
              const t = e.changedTouches[0];
              if (vuotDeDong(t.clientX - bd.x, t.clientY - bd.y)) setMo(false);
            }}
            className={`fixed inset-y-0 left-0 z-[56] w-[min(85vw,340px)] flex flex-col bg-[#fdf8ef] text-stone-900 shadow-2xl border-r-2 border-amber-500/60 outline-none transition-transform duration-200 ease-out ${
              mo ? 'translate-x-0' : '-translate-x-full pointer-events-none'
            }`}
          >
            <div className="shrink-0 flex items-center gap-2 px-3 py-2.5 bg-gradient-to-r from-red-950 via-red-900 to-red-950 text-amber-100 border-b-2 border-amber-500/60">
              <Menu className="w-5 h-5 text-amber-300 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-extrabold text-sm leading-tight">Menu chức năng</div>
                <div className="text-[11px] text-amber-200/80">Đang dùng: {TEN_VAI_TRO[dauVao.vaiTro]}</div>
              </div>
              <button
                type="button"
                onClick={() => setMo(false)}
                aria-label="Đóng menu"
                className="shrink-0 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto overscroll-contain px-2 py-2">
              {nhom.map((n) => (
                <div key={n.ten} className="mb-2">
                  <div className="px-2 pt-1.5 pb-1 text-[11px] font-bold uppercase tracking-wide text-red-900/70">
                    {n.ten}
                  </div>
                  {n.muc.map((m) => {
                    const Icon = BIEU_TUONG[m.ma];
                    return (
                      <button
                        key={m.ma}
                        type="button"
                        data-muc-menu={m.ma}
                        onClick={() => chon(m.ma)}
                        aria-current={m.dangChon ? 'page' : undefined}
                        className={`w-full min-h-[48px] flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer touch-manipulation ${
                          m.dangChon
                            ? 'bg-amber-200/80 border border-amber-400'
                            : 'border border-transparent hover:bg-amber-100 active:bg-amber-200/70'
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0 text-red-800" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-bold text-stone-900 leading-snug">{m.nhan}</span>
                          <span className="block text-[11px] text-stone-500 leading-snug">{m.moTa}</span>
                        </span>
                        {m.so !== undefined && (
                          <span
                            className={`shrink-0 px-1.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${
                              MAU_SO[m.mauSo ?? 'vang']
                            }`}
                          >
                            {m.so}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
        </>,
        document.body,
      )}
    </>
  );
}
