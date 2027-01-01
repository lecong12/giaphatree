// In sổ gia phả — Phục lục Phụ ý (luồng in thứ sáu), port đúng trải nghiệm
// #book-tab của family-app theo video anh Lê gửi 01/01/2027: bìa cứng
// "GIA PHẢ HỌ LÊ CÔNG — Thôn Linh An, xã Nam Cửa Việt - Quảng Trị", chỉ nam
// huyết thống làm suất (464 suất + bìa + bìa sau = 466 trang trên dữ liệu
// 999 người), mở hai trang cạnh nhau, vuốt/kéo góc giấy để lật, ô nhập số
// trang, tìm người, nút Chỉnh sửa bật nút Sửa từng mục, in một mặt A4 mặt
// sau trắng. Độc lập với 5 luồng còn lại, không đụng đối lưu.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookMarked, ChevronLeft, ChevronRight, Pencil, Printer, Search, X } from 'lucide-react';
import type { Member } from '../../../types/genealogy';
import { dungDuLieuSo, type DuLieuSo, type MucSo } from './duLieuSo';
import './SoGiaPha.css';

const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@500;700&display=swap';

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
  const tongTrang = suat.length + 2; // bìa trước + suất + bìa sau = 466
  // trang: 0 = bìa, 1..N = suất, N+1 = bìa sau. Màn rộng mở hai trang.
  const [trang, setTrang] = useState(0);
  const [haiTrang, setHaiTrang] = useState(() => window.innerWidth >= 900);
  const [huongLat, setHuongLat] = useState<'toi' | 'lui'>('toi');
  const [cheDoSua, setCheDoSua] = useState(false);
  const [tim, setTim] = useState('');
  const [hienKetQua, setHienKetQua] = useState(false);
  const [oSoTrang, setOSoTrang] = useState('');
  const [dangIn, setDangIn] = useState(false);
  const keoRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    napFontSo();
    document.body.classList.add('so-gia-pha-mo');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const onResize = () => setHaiTrang(window.innerWidth >= 900);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.classList.remove('so-gia-pha-mo');
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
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

  const buoc = haiTrang ? 2 : 1;
  const latToiTrang = (t: number, huong?: 'toi' | 'lui') => {
    const dich = Math.min(Math.max(t, 0), tongTrang - 1);
    setHuongLat(huong ?? (dich >= trang ? 'toi' : 'lui'));
    setTrang(dich);
    setOSoTrang(dich >= 1 && dich <= suat.length ? String(dich) : '');
  };
  const lat = (delta: number) => latToiTrang(trang + delta * buoc, delta > 0 ? 'toi' : 'lui');

  const diToiSoTrang = () => {
    const n = parseInt(oSoTrang, 10);
    if (!Number.isFinite(n)) return;
    latToiTrang(Math.min(Math.max(n, 1), suat.length));
  };

  // Tìm trên toàn bộ thành viên, bấm kết quả nhảy tới trang suất của
  // chính người đó, không có thì trang của bố / chồng của mẹ / chồng.
  const ketQuaTim = useMemo(() => {
    const q = boDau(tim.trim());
    if (!q) return [];
    return members
      .filter((m) => boDau(m.ho_ten || '').includes(q))
      .slice(0, 10);
  }, [members, tim]);

  const trangCuaNguoi = (m: Member): number => {
    const idx = suat.findIndex((s) => s.muc.id === m.id);
    if (idx >= 0) return idx + 1;
    const bo = m.id_bo ? dl.theoId.get(m.id_bo) : undefined;
    if (bo) { const i = suat.findIndex((s) => s.muc.id === bo.id); if (i >= 0) return i + 1; }
    const me = m.id_me ? dl.theoId.get(m.id_me) : undefined;
    const chongMe = me?.id_chong ? dl.theoId.get(me.id_chong) : undefined;
    if (chongMe) { const i = suat.findIndex((s) => s.muc.id === chongMe.id); if (i >= 0) return i + 1; }
    const chong = m.id_chong ? dl.theoId.get(m.id_chong) : undefined;
    if (chong) { const i = suat.findIndex((s) => s.muc.id === chong.id); if (i >= 0) return i + 1; }
    return -1;
  };

  const chonKetQua = (m: Member) => {
    const t = trangCuaNguoi(m);
    setTim('');
    setHienKetQua(false);
    if (t > 0) latToiTrang(t);
  };

  // Vuốt / kéo góc giấy để lật trang.
  const batDauKeo = (x: number, y: number) => { keoRef.current = { x, y }; };
  const ketThucKeo = (x: number, y: number) => {
    const dau = keoRef.current;
    keoRef.current = null;
    if (!dau) return;
    const dx = x - dau.x;
    const dy = y - dau.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) lat(dx < 0 ? 1 : -1);
  };

  const trangHienThi = haiTrang && trang > 0 && trang < tongTrang - 1
    ? [trang, trang + 1].filter((t) => t < tongTrang)
    : [trang];

  const veTrang = (t: number) => {
    if (t === 0) return <BiaSo key="bia" />;
    if (t === tongTrang - 1) return <section key="bia-sau" className="sgp-trang sgp-bia sgp-bia-sau" aria-label="Bìa sau" />;
    return (
      <TrangSuat key={suat[t - 1].muc.id} dl={dl} m={suat[t - 1]} soTrangIn={t}
        cheDoSua={cheDoSua} onSuaNguoi={onSuaNguoi} />
    );
  };

  return createPortal(
    <div className="sgp" role="dialog" aria-label="In sổ gia phả — Phục lục Phụ ý">
      <div className="sgp-thanh">
        <span className="sgp-thanh-ten"><BookMarked className="w-5 h-5" /> In sổ gia phả — Phục lục Phụ ý</span>
        <span className="sgp-goi-y">{suat.length} suất nam huyết thống · {tongTrang} trang kể cả bìa</span>
        <button type="button" className="sgp-nut sgp-nut-chinh" disabled={dangIn} onClick={() => setDangIn(true)}>
          <Printer className="w-4 h-4" /> {dangIn ? 'Đang dựng bản in…' : 'In sổ'}
        </button>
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
                placeholder={trang >= 1 && trang <= suat.length ? String(trang) : ''}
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
              <div
                className={`sgp-mo-sach${haiTrang && trangHienThi.length > 1 ? ' sgp-hai-trang' : ''}`}
                onTouchStart={(e) => batDauKeo(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchEnd={(e) => ketThucKeo(e.changedTouches[0].clientX, e.changedTouches[0].clientY)}
                onMouseDown={(e) => batDauKeo(e.clientX, e.clientY)}
                onMouseUp={(e) => ketThucKeo(e.clientX, e.clientY)}
              >
                <div key={`${trang}-${huongLat}`} className={`sgp-lat sgp-lat-${huongLat} sgp-lat-cap`}>
                  {trangHienThi.map(veTrang)}
                </div>
                <button type="button" className="sgp-goc-giay sgp-goc-trai" aria-label="Lật trang trước"
                  disabled={trang <= 0} onClick={() => lat(-1)} />
                <button type="button" className="sgp-goc-giay sgp-goc-phai" aria-label="Lật trang sau"
                  disabled={trang >= tongTrang - 1} onClick={() => lat(1)} />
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
  if (!cheDoSua || !onSuaNguoi) return null;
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
              <span className="sgp-con-ten">{c.hoTen || 'Chưa rõ tên'}</span>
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
              {muc.hoTen || 'Chưa rõ tên'}
              <NutSua dl={dl} id={muc.id} cheDoSua={cheDoSua} onSuaNguoi={onSuaNguoi} />
            </p>
            {chinhThat && (
              <p className="sgp-me-info">
                Chính thất: <strong>{chinhThat.hoTen || 'Chưa rõ tên'}</strong>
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
                    Kế thất: <strong>{vo.hoTen || 'Chưa rõ tên'}</strong>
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
