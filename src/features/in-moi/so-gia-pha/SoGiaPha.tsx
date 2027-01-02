// In sổ gia phả — Phục lục Phụ ý (luồng in thứ sáu), port đúng trải nghiệm
// #book-tab của family-app theo video anh Lê gửi 01/01/2027: bìa cứng
// "GIA PHẢ HỌ LÊ CÔNG — Thôn Linh An, xã Nam Cửa Việt - Quảng Trị", chỉ nam
// huyết thống làm suất (464 suất + bìa + bìa sau = 466 trang trên dữ liệu
// 999 người), mở hai trang cạnh nhau, vuốt/kéo góc giấy để lật, ô nhập số
// trang, tìm người, nút Chỉnh sửa bật nút Sửa từng mục, in một mặt A4 mặt
// sau trắng. Độc lập với 5 luồng còn lại, không đụng đối lưu.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PageFlip } from 'page-flip';
import { createPortal } from 'react-dom';
import { BookMarked, ChevronLeft, ChevronRight, Pencil, Printer, Search, X } from 'lucide-react';
import type { Member } from '../../../types/genealogy';
import { dungDuLieuSo, tenVietHoaDauTu, type DuLieuSo, type MucSo } from './duLieuSo';
import './SoGiaPha.css';

const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@400;500;600;700&display=swap';

function napFontSo() {
  if (document.querySelector('link[data-font-so-gia-pha]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONT_URL;
  link.dataset.fontSoGiaPha = '1';
  document.head.appendChild(link);
}

/** Bỏ dấu để tìm như normalizeVietnameseSearchText family-app. */
function boDau(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

interface Props {
  members: Member[];
  onClose: () => void;
  /** Mở sửa một người (nút Sửa khi bật Chỉnh sửa, nhấp đúp như family-app). */
  onSuaNguoi?: (member: Member) => void;
}

export function SoGiaPha({ members, onClose, onSuaNguoi }: Props) {
  const dl = useMemo(() => dungDuLieuSo(members), [members]);
  const suat = dl.trangSuat;
  const tongTrang = suat.length * 2 + 2; // bìa + (trang trống + suất) mỗi suất + bìa sau, như family-app: suất luôn ở trang phải, mặt trái trống
  // trang: 0 = bìa, 1..N = suất, N+1 = bìa sau. Màn rộng mở hai trang.
  const [trang, setTrang] = useState(0);
  const [cheDoSua, setCheDoSua] = useState(false);
  const [tim, setTim] = useState('');
  const [hienKetQua, setHienKetQua] = useState(false);
  const [oSoTrang, setOSoTrang] = useState('');
  const [dangIn, setDangIn] = useState(false);
  const sachRef = useRef<PageFlip | null>(null);
  const trangRef = useRef(0);
  trangRef.current = trang;

  useEffect(() => {
    napFontSo();
    document.body.classList.add('so-gia-pha-mo');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('so-gia-pha-mo');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  useEffect(() => {
    if (!dangIn) return;
    const tieuDeCu = document.title;
    document.title = 'Sổ gia phả HỌ LÊ CÔNG — Phục lục Phụ ý';
    const xong = () => { document.title = tieuDeCu; setDangIn(false); };
    window.addEventListener('afterprint', xong);
    const hen = window.setTimeout(() => window.print(), 400);
    return () => { window.clearTimeout(hen); window.removeEventListener('afterprint', xong); };
  }, [dangIn]);

  const capNhatTrang = useCallback((t: number) => {
    setTrang(t);
    setOSoTrang(t >= 2 && t % 2 === 0 && t / 2 <= suat.length ? String(t / 2) : '');
  }, [suat.length]);
  const latToiTrang = (t: number) => {
    const dich = Math.min(Math.max(t, 0), tongTrang - 1);
    if (sachRef.current) {
      if (dich !== sachRef.current.getCurrentPageIndex()) sachRef.current.flip(dich, 'bottom');
    } else capNhatTrang(dich);
  };
  const lat = (delta: number) => {
    if (sachRef.current) {
      if (delta > 0) sachRef.current.flipNext('bottom');
      else sachRef.current.flipPrev('bottom');
    } else latToiTrang(trang + delta);
  };
  const nhanSach = useCallback((sach: PageFlip | null) => { sachRef.current = sach; }, []);

  const diToiSoTrang = () => {
    const n = parseInt(oSoTrang, 10);
    if (!Number.isFinite(n)) return;
    latToiTrang(Math.min(Math.max(n, 1), suat.length) * 2);
  };

  // Tìm trên toàn bộ thành viên, bấm kết quả nhảy tới trang suất của
  // chính người đó, không có thì trang của Cha / chồng của mẹ / chồng.
  const ketQuaTim = useMemo(() => {
    const q = boDau(tim.trim());
    if (!q) return [];
    return members
      .filter((m) => boDau(m.ho_ten || '').includes(q))
      .slice(0, 10);
  }, [members, tim]);

  const trangCuaNguoi = (m: Member): number => {
    const idx = suat.findIndex((s) => s.muc.id === m.id);
    if (idx >= 0) return (idx + 1) * 2;
    const bo = m.id_bo ? dl.theoId.get(m.id_bo) : undefined;
    if (bo) { const i = suat.findIndex((s) => s.muc.id === bo.id); if (i >= 0) return (i + 1) * 2; }
    const me = m.id_me ? dl.theoId.get(m.id_me) : undefined;
    const chongMe = me?.id_chong ? dl.theoId.get(me.id_chong) : undefined;
    if (chongMe) { const i = suat.findIndex((s) => s.muc.id === chongMe.id); if (i >= 0) return (i + 1) * 2; }
    const chong = m.id_chong ? dl.theoId.get(m.id_chong) : undefined;
    if (chong) { const i = suat.findIndex((s) => s.muc.id === chong.id); if (i >= 0) return (i + 1) * 2; }
    return -1;
  };

  const chonKetQua = (m: Member) => {
    const t = trangCuaNguoi(m);
    setTim('');
    setHienKetQua(false);
    if (t > 0) latToiTrang(t);
  };


  return createPortal(
    <div className="sgp" role="dialog" aria-label="In sổ gia phả — Phục lục Phụ ý">
      <div className="sgp-thanh">
        <span className="sgp-thanh-ten"><BookMarked className="w-5 h-5" /> In sổ gia phả — Phục lục Phụ ý</span>
        <span className="sgp-goi-y">{suat.length} suất nam huyết thống · {tongTrang} trang kể cả bìa</span>
        <button type="button" className="sgp-nut" onClick={onClose} aria-label="Đóng sổ gia phả">
          <X className="w-4 h-4" /> Đóng
        </button>
      </div>

      <div className="sgp-than">
        <main className="sgp-xem-truoc sgp-xem-so">
          <div className="sgp-dieu-khien-so">
            <span className="sgp-tim">
              <Search className="w-4 h-4" />
              <input value={tim} placeholder="Tìm người…" aria-label="Tìm người trong sổ"
                onChange={(e) => { setTim(e.target.value); setHienKetQua(true); }}
                onFocus={() => setHienKetQua(true)} />
              {hienKetQua && ketQuaTim.length > 0 && (
                <span className="sgp-ket-qua-tim">
                  {ketQuaTim.map((m) => (
                    <button key={m.id} type="button" onClick={() => chonKetQua(m)}>
                      {m.ho_ten} <small>(Đời {m.doi || '?'})</small>
                    </button>
                  ))}
                </span>
              )}
            </span>
            <button type="button" className="sgp-nut" disabled={trang <= 0}
              onClick={() => lat(-1)} aria-label="Trang trước">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="sgp-o-so-trang">
              <input value={oSoTrang} inputMode="numeric" aria-label="Số trang"
                placeholder={trang >= 2 && trang % 2 === 0 ? String(trang / 2) : ''}
                onChange={(e) => setOSoTrang(e.target.value.replace(/[^\d]/g, ''))}
                onKeyDown={(e) => { if (e.key === 'Enter') diToiSoTrang(); }} />
              <span>/ {suat.length}</span>
              <button type="button" className="sgp-nut" onClick={diToiSoTrang} aria-label="Đi tới trang">
                <ChevronRight className="w-4 h-4" />
              </button>
            </span>
            <button type="button" className="sgp-nut" disabled={trang >= tongTrang - 1}
              onClick={() => lat(1)} aria-label="Trang sau">
              <ChevronRight className="w-4 h-4" />
            </button>
            <button type="button" className="sgp-nut sgp-nut-chinh" disabled={dangIn} onClick={() => setDangIn(true)}>
              <Printer className="w-4 h-4" /> {dangIn ? 'Đang dựng…' : 'In sổ'}
            </button>
            {onSuaNguoi && (
              <button type="button" className="sgp-nut" aria-pressed={cheDoSua}
                onClick={() => setCheDoSua((v) => !v)}>
                <Pencil className="w-4 h-4" /> {cheDoSua ? 'Ẩn nút sửa' : 'Chỉnh sửa'}
              </button>
            )}
          </div>

          {dangIn ? (
            <div className="sgp-sach sgp-sach-in">
              <BiaSo />
              {suat.map((m, i) => (
                <TrangSuat key={m.muc.id} dl={dl} m={m} soTrangIn={i + 1}
                  cheDoSua={false} onSuaNguoi={undefined} inMotMat />
              ))}
            </div>
          ) : (
            <>
              <div className={`sgp-mo-sach${cheDoSua ? ' sgp-che-do-sua' : ''}`}>
                <SachLatTrang key={`${suat.length}-${suat[0]?.muc.id || ''}-${suat[suat.length - 1]?.muc.id || ''}`}
                  dl={dl} suat={suat} onSuaNguoi={onSuaNguoi}
                  trangBatDau={trangRef.current} onSanSang={nhanSach} onLatTrang={capNhatTrang} />
              </div>
              <p className="sgp-huong-dan-lat">Vuốt hoặc kéo góc giấy để lật trang</p>
            </>
          )}
        </main>
      </div>
    </div>,
    document.body,
  );
}


/**
 * PageFlip thật như family-app (thư viện page-flip, đóng gói cùng app):
 * kéo góc giấy/vuốt thấy trang cong lật kèm bóng đổ, màn rộng mở hai
 * trang, điện thoại một trang, bìa cứng hiện riêng. Memo để PageFlip
 * giữ nguyên DOM trang; bật Chỉnh sửa chỉ đổi class hiện nút Sửa.
 */
const SachLatTrang = memo(function SachLatTrang({ dl, suat, onSuaNguoi, trangBatDau, onSanSang, onLatTrang }: {
  dl: DuLieuSo; suat: MucSo[]; onSuaNguoi?: (member: Member) => void;
  trangBatDau: number; onSanSang: (sach: PageFlip | null) => void;
  onLatTrang: (trang: number) => void;
}) {
  const sachElRef = useRef<HTMLDivElement | null>(null);
  const trangBatDauRef = useRef(trangBatDau);
  const onLatTrangRef = useRef(onLatTrang);
  onLatTrangRef.current = onLatTrang;

  useEffect(() => {
    const el = sachElRef.current;
    if (!el) return;
    const sach = new PageFlip(el, {
      width: 450, height: 650, size: 'stretch',
      minWidth: 280, maxWidth: 450, minHeight: 420, maxHeight: 650,
      drawShadow: true, flippingTime: 900, usePortrait: true,
      autoSize: true, maxShadowOpacity: 0.5, showCover: true,
      mobileScrollSupport: true, swipeDistance: 30,
      clickEventForward: true, useMouseEvents: true,
      showPageCorners: true, disableFlipByClick: false,
      startPage: trangBatDauRef.current,
    });
    sach.loadFromHTML(el.querySelectorAll('.sgp-trang'));
    sach.on('flip', (e) => onLatTrangRef.current(e.data));
    onSanSang(sach);
    return () => { onSanSang(null); sach.destroy(); };
  }, [onSanSang]);

  return (
    <div ref={sachElRef} className="sgp-pageflip" aria-label="Sổ gia phả lật trang">
      <BiaSo />
      {suat.map((m, i) => (
        <>
          <section key={`trong-${m.muc.id}`} className="sgp-trang sgp-trang-trong" aria-hidden="true" />
          <TrangSuat key={m.muc.id} dl={dl} m={m} soTrangIn={i + 1}
            cheDoSua={false} onSuaNguoi={onSuaNguoi} />
        </>
      ))}
      <section className="sgp-trang sgp-bia sgp-bia-sau" aria-label="Bìa sau" />
    </div>
  );
}, (cu, moi) => cu.dl === moi.dl && cu.suat === moi.suat);

function BiaSo() {
  return (
    <section className="sgp-trang sgp-bia" aria-label="Bìa sổ gia phả">
      <div className="sgp-bia-vien">
        <h1>GIA PHẢ<br />HỌ LÊ CÔNG</h1>
        <div className="sgp-bia-dia-danh">Thôn Linh An, xã Nam Cửa Việt - Quảng Trị</div>
        <div className="sgp-bia-nam">Năm {new Date().getFullYear()}</div>
      </div>
    </section>
  );
}

function NutSua({ dl, id, cheDoSua, onSuaNguoi }: {
  dl: DuLieuSo; id: string; cheDoSua: boolean;
  onSuaNguoi?: (member: Member) => void;
}) {
  if (!onSuaNguoi) return null;
  void cheDoSua;
  const nguoi = dl.theoId.get(id);
  if (!nguoi) return null;
  return (
    <button type="button" className="sgp-nut-sua" title="Nhấp đúp để sửa"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => { e.stopPropagation(); onSuaNguoi(nguoi); }}>
      Sửa
    </button>
  );
}

/**
 * Một trang suất đúng generatePageContent family-app: Đời thứ X hồng nhạt +
 * Phái cam, tên chủ suất đỏ gạch chân, Chính thất xanh đậm, mỗi vợ một khối
 * Sinh hạ (Kế thất kẻ đứt, con đánh số lại từ 1), con không rõ mẹ riêng,
 * không vợ/con ghi "Chưa có thông tin đời sau.", số trang góc dưới phải.
 */
function TrangSuat({ dl, m, soTrangIn, cheDoSua, onSuaNguoi, inMotMat }: {
  dl: DuLieuSo; m: MucSo; soTrangIn: number; cheDoSua: boolean;
  onSuaNguoi?: (member: Member) => void; inMotMat?: boolean;
}) {
  const muc = m.muc;
  const con = [...muc.conTrai, ...muc.conGai].sort((a, b) =>
    (dl.theoId.get(a.id)?.thu_tu || 999) - (dl.theoId.get(b.id)?.thu_tu || 999));
  const conCuaVo = (voId: string) => con.filter((c) => dl.theoId.get(c.id)?.id_me === voId);
  const conChuaRoMe = con.filter((c) => {
    const idMe = dl.theoId.get(c.id)?.id_me;
    return !idMe || !muc.vo.some((v) => v.id === idMe);
  });
  let demCon = 0;
  const danhSachCon = (ds: typeof con, danhSoLai: boolean) => {
    if (!ds.length) return <p className="sgp-con-trong">(Chưa có thông tin)</p>;
    if (danhSoLai) demCon = 0;
    return (
      <div className="sgp-con-luoi">
        {ds.map((c) => {
          demCon += 1;
          const goc = dl.theoId.get(c.id);
          const chong = goc?.vai_tro === 'con_gai' ? String(goc.thong_tin_chong || '').trim() : '';
          return (
            <div key={c.id} className="sgp-con-dong">
              <span className="sgp-con-so">{demCon}.</span>
              <span className="sgp-con-ten">{tenVietHoaDauTu(c.hoTen) || 'Chưa rõ tên'}</span>
              {chong && <span className="sgp-con-ghi">(gả tại {chong})</span>}
              <NutSua dl={dl} id={c.id} cheDoSua={cheDoSua} onSuaNguoi={onSuaNguoi} />
            </div>
          );
        })}
      </div>
    );
  };
  const chinhThat = muc.vo[0];
  return (
    <>
      <section className="sgp-trang sgp-trang-suot">
        <div className="sgp-dau-trang">
          <h2 className="sgp-doi-trang">
            Đời thứ <span className="sgp-doi-so">{muc.doi || 'Chưa rõ'}</span>
            {m.phai.startsWith('Phái') && <span className="sgp-phai-trang">{m.phai}</span>}
          </h2>
          <div className="sgp-vo-chong-chinh">
            <p className="sgp-ten-chu-ho">
              {tenVietHoaDauTu(muc.hoTen) || 'Chưa rõ tên'}
              <NutSua dl={dl} id={muc.id} cheDoSua={cheDoSua} onSuaNguoi={onSuaNguoi} />
            </p>
            {chinhThat && (
              <p className="sgp-me-info">
                Chính thất: <strong>{tenVietHoaDauTu(chinhThat.hoTen) || 'Chưa rõ tên'}</strong>
                <NutSua dl={dl} id={chinhThat.id} cheDoSua={cheDoSua} onSuaNguoi={onSuaNguoi} />
              </p>
            )}
          </div>
        </div>
        <div className="sgp-than-trang">
          {muc.vo.length > 0 ? muc.vo.map((vo, i) => (
            <div key={vo.id} className="sgp-nhom-gia-dinh">
              {i > 0 && (
                <>
                  <div className="sgp-ke-that-ke" aria-hidden="true" />
                  <p className="sgp-me-info sgp-ke-that">
                    Kế thất: <strong>{tenVietHoaDauTu(vo.hoTen) || 'Chưa rõ tên'}</strong>
                    <NutSua dl={dl} id={vo.id} cheDoSua={cheDoSua} onSuaNguoi={onSuaNguoi} />
                  </p>
                </>
              )}
              <h3 className="sgp-sinh-ha">Sinh hạ</h3>
              {danhSachCon(conCuaVo(vo.id), i > 0)}
            </div>
          )) : con.length > 0 ? (
            <div className="sgp-nhom-gia-dinh">
              <h3 className="sgp-sinh-ha">Sinh hạ</h3>
              {danhSachCon(con, false)}
            </div>
          ) : (
            <p className="sgp-chua-co-doi-sau">Chưa có thông tin đời sau.</p>
          )}
          {muc.vo.length > 0 && conChuaRoMe.length > 0 && (
            <div className="sgp-nhom-gia-dinh">
              <div className="sgp-ke-that-ke sgp-ke-rong" aria-hidden="true" />
              <p className="sgp-me-info sgp-giua">Con (không rõ mẹ)</p>
              <h3 className="sgp-sinh-ha">Sinh hạ</h3>
              {danhSachCon(conChuaRoMe, false)}
            </div>
          )}
        </div>
        <span className="sgp-so-trang">{soTrangIn}</span>
      </section>
      {inMotMat && <section className="sgp-trang sgp-mat-sau-trang" aria-hidden="true" />}
    </>
  );
}
