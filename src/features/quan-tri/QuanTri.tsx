// Đợt 2 (31/12/2026): trang Quản trị — thành viên & nhập Excel, bài viết
// và duyệt, chuyên mục, sự kiện tin nóng, album ảnh, phân quyền mật khẩu,
// sao lưu. Phần đã có sẵn (nhập Excel/sao lưu/duyệt đề xuất/đổi mật khẩu)
// mở đúng hộp cũ; bài viết/chuyên mục/sự kiện đồng bộ Supabase cho cả họ
// (bảng 0006 + policy 0007), chưa nối được thì giữ bản lưu trên máy.
import { useEffect, useMemo, useState } from 'react';
import {
  Album, CalendarClock, FileSpreadsheet, Flame, FolderTree, KeyRound,
  Newspaper, Save, ShieldCheck, Trash2, Users,
} from 'lucide-react';
import type { Member, MemberMedia, UserRole } from '../../types/genealogy';
import { NutDongTron } from '../menu-truot/NutDongTron';
import {
  KHOA_LUU_QUAN_TRI, NHAN_VAI_TRO, docDuLieuQuanTri, duyetBai, gomAlbum,
  locThanhVien, maMoi, suKienSapToi,
  type DuLieuQuanTri, type TrangThaiBai,
} from './duLieuQuanTri';
import {
  KHOA_DA_DONG_BO_QUAN_TRI, daDongBoLanDau, danhDauDaDongBo, dayQuanTri,
  gopQuanTri, luuBaiViet, luuChuyenMuc, luuSuKien, taiQuanTri,
  xoaBaiViet, xoaChuyenMuc, xoaSuKien,
} from '../dong-bo/dongBo';

export type MucQuanTri =
  | 'thanh-vien' | 'bai-viet' | 'chuyen-muc' | 'su-kien'
  | 'album' | 'phan-quyen' | 'sao-luu';

interface Props {
  open: boolean;
  mucMo: MucQuanTri;
  onClose: () => void;
  members: Member[];
  media: MemberMedia[];
  role: UserRole;
  choDuyet: number;
  onMoNhapExcelSaoLuu: () => void;
  onMoDuyet: () => void;
  onMoMatKhau: () => void;
  onXemNguoi: (m: Member) => void;
}

const NHAN_TRANG_THAI: Record<TrangThaiBai, string> = {
  cho_duyet: 'Chờ duyệt', da_dang: 'Đã đăng', tu_choi: 'Từ chối',
};

export function QuanTri(p: Props) {
  const admin = p.role === 'admin';
  const [muc, setMuc] = useState<MucQuanTri>(p.mucMo);
  const [mucMoCu, setMucMoCu] = useState(p.mucMo);
  if (p.mucMo !== mucMoCu) { setMucMoCu(p.mucMo); setMuc(p.mucMo); }

  const [duLieu, setDuLieu] = useState<DuLieuQuanTri>(() => {
    try { return docDuLieuQuanTri(localStorage.getItem(KHOA_LUU_QUAN_TRI)); }
    catch { return docDuLieuQuanTri(null); }
  });
  useEffect(() => {
    try { localStorage.setItem(KHOA_LUU_QUAN_TRI, JSON.stringify(duLieu)); } catch { /* đầy bộ nhớ: bỏ qua */ }
  }, [duLieu]);

  // Đồng bộ Supabase: mở trang thì tải bản chung, đẩy nốt bản trên máy
  // chưa có trên chung (lần đầu nối), lỗi thì giữ nguyên bản trên máy.
  const [dongBo, setDongBo] = useState<'may' | 'dang-tai' | 'chung' | 'loi'>('may');
  useEffect(() => {
    if (!p.open) return;
    let huy = false;
    setDongBo('dang-tai');
    void taiQuanTri().then(async (chung) => {
      if (huy) return;
      if (!chung) { setDongBo('loi'); return; }
      if (daDongBoLanDau(KHOA_DA_DONG_BO_QUAN_TRI)) {
        // Sau lần đồng bộ đầu tiên, coi Supabase là nguồn chuẩn để không
        // đẩy ngược bản ghi đã bị xóa trên thiết bị khác.
        setDuLieu(chung);
        if (!huy) setDongBo('chung');
        return;
      }
      let canDay: DuLieuQuanTri | null = null;
      setDuLieu((may) => {
        const gop = gopQuanTri(chung, may);
        canDay = gop.canDay;
        return gop.duLieu;
      });
      const ok = canDay ? await dayQuanTri(canDay) : true;
      if (ok) danhDauDaDongBo(KHOA_DA_DONG_BO_QUAN_TRI);
      if (!huy) setDongBo(ok ? 'chung' : 'loi');
    });
    return () => { huy = true; };
  }, [p.open]);

  // Thành viên
  const [tim, setTim] = useState('');
  const [doiLoc, setDoiLoc] = useState(0);
  const dsThanhVien = useMemo(() => locThanhVien(p.members, tim, doiLoc), [p.members, tim, doiLoc]);
  const doiLonNhat = useMemo(() => Math.max(0, ...p.members.map((m) => m.doi)), [p.members]);

  // Bài viết
  const [baiMoi, setBaiMoi] = useState({ tieuDe: '', chuyenMuc: 'tin-tuc', noiDung: '', tacGia: '' });
  const [locBai, setLocBai] = useState<TrangThaiBai | 'tat-ca'>('tat-ca');
  // Chuyên mục
  const [cmMoi, setCmMoi] = useState({ ten: '', moTa: '' });
  // Sự kiện
  const [skMoi, setSkMoi] = useState({ tieuDe: '', ngay: '', diaDiem: '', noiDung: '', tinNong: false });
  const homNay = new Date().toISOString().slice(0, 10);
  const album = useMemo(() => gomAlbum(p.media, p.members), [p.media, p.members]);

  if (!p.open) return null;

  const tab = (ma: MucQuanTri, nhan: string, Icon: typeof Users, chiAdmin = false) => {
    if (chiAdmin && !admin) return null;
    return (
      <button key={ma} type="button" onClick={() => setMuc(ma)}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-bold cursor-pointer border ${
          muc === ma ? 'bg-red-900 text-amber-50 border-red-900'
            : 'bg-white text-red-900 border-amber-300 hover:bg-amber-50'}`}>
        <Icon className="w-4 h-4" /> {nhan}
      </button>
    );
  };

  const oNhap = 'w-full rounded-lg border border-amber-300 px-3 py-2 text-sm font-normal';
  const nutChinh = 'px-4 py-2 rounded-full bg-red-900 text-amber-50 text-sm font-bold cursor-pointer disabled:opacity-40';
  const the = 'mt-5 rounded-2xl border border-amber-200 bg-white p-4';

  const guiBai = () => {
    if (!baiMoi.tieuDe.trim() || !baiMoi.noiDung.trim()) return;
    const bai = {
      ma: maMoi('bai', Date.now()), tieuDe: baiMoi.tieuDe.trim(),
      chuyenMuc: baiMoi.chuyenMuc, noiDung: baiMoi.noiDung.trim(),
      tacGia: baiMoi.tacGia.trim() || (admin ? 'Admin' : 'Thành viên'),
      trangThai: (admin ? 'da_dang' : 'cho_duyet') as TrangThaiBai,
      taoLuc: new Date().toISOString(),
    };
    setDuLieu((d) => ({ ...d, baiViet: [bai, ...d.baiViet] }));
    void luuBaiViet([bai]).then((ok) => { if (!ok) setDongBo('loi'); });
    setBaiMoi({ tieuDe: '', chuyenMuc: baiMoi.chuyenMuc, noiDung: '', tacGia: baiMoi.tacGia });
  };

  const themChuyenMuc = () => {
    if (!cmMoi.ten.trim()) return;
    const cm = { ma: maMoi('cm', Date.now()), ten: cmMoi.ten.trim(), moTa: cmMoi.moTa.trim() };
    setDuLieu((d) => ({ ...d, chuyenMuc: [...d.chuyenMuc, cm] }));
    void luuChuyenMuc([cm]).then((ok) => { if (!ok) setDongBo('loi'); });
    setCmMoi({ ten: '', moTa: '' });
  };

  const themSuKien = () => {
    if (!skMoi.tieuDe.trim()) return;
    const sk = {
      ma: maMoi('sk', Date.now()), ...skMoi,
      tieuDe: skMoi.tieuDe.trim(), taoLuc: new Date().toISOString(),
    };
    setDuLieu((d) => ({ ...d, suKien: [...d.suKien, sk] }));
    void luuSuKien([sk]).then((ok) => { if (!ok) setDongBo('loi'); });
    setSkMoi({ tieuDe: '', ngay: '', diaDiem: '', noiDung: '', tinNong: false });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#fdf8ef] overflow-y-auto">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pb-16">
        <div className="sticky top-0 z-10 bg-[#fdf8ef]/95 backdrop-blur pt-3 pb-2 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {tab('thanh-vien', 'Thành viên & Excel', Users, true)}
            {tab('bai-viet', 'Bài viết & duyệt', Newspaper)}
            {tab('chuyen-muc', 'Chuyên mục', FolderTree, true)}
            {tab('su-kien', 'Sự kiện tin nóng', Flame)}
            {tab('album', 'Album ảnh', Album)}
            {tab('phan-quyen', 'Phân quyền mật khẩu', KeyRound, true)}
            {tab('sao-luu', 'Sao lưu', Save, true)}
          </div>
          <NutDongTron onClick={p.onClose} nen="sang" />
        </div>

        <h2 className="flex items-center gap-2 font-extrabold text-xl text-red-900">
          <ShieldCheck className="w-6 h-6" /> Quản trị {admin ? '(Admin)' : '(Thành viên)'}
        </h2>
        <p className="text-xs text-stone-500 mt-1">
          {dongBo === 'chung'
            ? '✅ Bài viết / chuyên mục / sự kiện đã đồng bộ Supabase cho cả họ.'
            : dongBo === 'dang-tai'
              ? 'Đang tải dữ liệu chung của họ…'
              : 'Bài viết / chuyên mục / sự kiện đang lưu trên máy này (chưa nối được Supabase — Admin chạy file supabase/migrations/0007_dong_bo_quan_tri_quy.sql rồi mở lại trang).'}
        </p>

        {muc === 'thanh-vien' && admin && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Thành viên trong gia phả: {p.members.length} người</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={nutChinh} onClick={() => { p.onClose(); p.onMoNhapExcelSaoLuu(); }}>
                <FileSpreadsheet className="w-4 h-4 inline mr-1" /> Nhập / xuất Excel, sao lưu, khôi phục
              </button>
              <button type="button" className={nutChinh} onClick={() => { p.onClose(); p.onMoDuyet(); }}>
                Duyệt đề xuất{p.choDuyet > 0 ? ` (${p.choDuyet} chờ)` : ''}
              </button>
            </div>
            <div className="mt-4 grid sm:grid-cols-[1fr_160px] gap-2">
              <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm theo tên, biệt danh, mã… (không cần dấu)" className={oNhap} />
              <select value={doiLoc} onChange={(e) => setDoiLoc(Number(e.target.value))} className={oNhap}>
                <option value={0}>Mọi đời</option>
                {Array.from({ length: doiLonNhat }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>Đời {d}</option>
                ))}
              </select>
            </div>
            <p className="mt-2 text-sm text-stone-600">Tìm thấy {dsThanhVien.length} người{dsThanhVien.length > 100 ? ' (hiện 100 người đầu)' : ''}.</p>
            <ul className="mt-2 divide-y divide-stone-100">
              {dsThanhVien.slice(0, 100).map((m) => (
                <li key={m.id} className="py-2 flex flex-wrap items-baseline gap-x-3 text-sm">
                  <button type="button" className="font-bold text-red-900 underline cursor-pointer"
                    onClick={() => { p.onClose(); p.onXemNguoi(m); }}>{m.ho_ten}</button>
                  <span className="text-stone-600">Đời {m.doi}</span>
                  <span className="text-stone-600">{m.vai_tro === 'vo_dau' ? 'Vợ/con dâu' : m.vai_tro === 'con_gai' ? 'Con gái' : m.vai_tro === 'con_re' ? 'Con rể' : 'Suất đinh'}</span>
                  <span className={m.trang_thai === 'con_song' ? 'text-emerald-700' : 'text-stone-500'}>
                    {m.trang_thai === 'con_song' ? 'Còn sống' : 'Đã mất'}
                  </span>
                  <span className="ml-auto text-xs text-stone-500">{m.xac_nhan === 'da_xac_nhan' ? 'Đã xác nhận' : 'Chưa xác nhận'}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {muc === 'bai-viet' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">{admin ? 'Đăng bài mới' : 'Gửi bài (Admin duyệt rồi mới đăng)'}</h3>
              <div className="mt-3 grid sm:grid-cols-2 gap-2">
                <input value={baiMoi.tieuDe} onChange={(e) => setBaiMoi({ ...baiMoi, tieuDe: e.target.value })} placeholder="Tiêu đề bài viết" className={oNhap} />
                <select value={baiMoi.chuyenMuc} onChange={(e) => setBaiMoi({ ...baiMoi, chuyenMuc: e.target.value })} className={oNhap}>
                  {duLieu.chuyenMuc.map((c) => <option key={c.ma} value={c.ma}>{c.ten}</option>)}
                </select>
                <input value={baiMoi.tacGia} onChange={(e) => setBaiMoi({ ...baiMoi, tacGia: e.target.value })} placeholder="Tên người viết" className={oNhap} />
              </div>
              <textarea value={baiMoi.noiDung} onChange={(e) => setBaiMoi({ ...baiMoi, noiDung: e.target.value })}
                placeholder="Nội dung bài viết…" rows={5} className={`${oNhap} mt-2`} />
              <button type="button" className={`${nutChinh} mt-3`} disabled={!baiMoi.tieuDe.trim() || !baiMoi.noiDung.trim()} onClick={guiBai}>
                {admin ? 'Đăng bài' : 'Gửi bài chờ duyệt'}
              </button>
            </section>

            <section className={the}>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-red-900">Danh sách bài ({duLieu.baiViet.length})</h3>
                <select value={locBai} onChange={(e) => setLocBai(e.target.value as TrangThaiBai | 'tat-ca')} className="ml-auto rounded-lg border border-amber-300 px-2 py-1.5 text-sm">
                  <option value="tat-ca">Mọi trạng thái</option>
                  <option value="cho_duyet">Chờ duyệt</option>
                  <option value="da_dang">Đã đăng</option>
                  <option value="tu_choi">Từ chối</option>
                </select>
              </div>
              {duLieu.baiViet.filter((b) => locBai === 'tat-ca' || b.trangThai === locBai).length === 0
                ? <p className="mt-2 text-sm text-stone-600">Chưa có bài nào.</p>
                : (
                  <ul className="mt-3 space-y-3">
                    {duLieu.baiViet.filter((b) => locBai === 'tat-ca' || b.trangThai === locBai).map((b) => (
                      <li key={b.ma} className="rounded-xl border border-stone-200 p-3">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <strong className="text-stone-900">{b.tieuDe}</strong>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                            {duLieu.chuyenMuc.find((c) => c.ma === b.chuyenMuc)?.ten ?? b.chuyenMuc}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${b.trangThai === 'da_dang' ? 'bg-emerald-100 text-emerald-800' : b.trangThai === 'tu_choi' ? 'bg-rose-100 text-rose-800' : 'bg-stone-200 text-stone-700'}`}>
                            {NHAN_TRANG_THAI[b.trangThai]}
                          </span>
                          <span className="ml-auto text-xs text-stone-500">{b.tacGia}</span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-line text-sm text-stone-800">{b.noiDung}</p>
                        {admin && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {b.trangThai !== 'da_dang' && (
                              <button type="button" className={nutChinh}
                                onClick={() => { setDuLieu((d) => ({ ...d, baiViet: duyetBai(d.baiViet, b.ma, 'da_dang') })); void luuBaiViet([{ ...b, trangThai: 'da_dang' }]); }}>Duyệt đăng</button>
                            )}
                            {b.trangThai !== 'tu_choi' && (
                              <button type="button" className="px-4 py-2 rounded-full border border-rose-300 text-rose-800 text-sm font-bold cursor-pointer"
                                onClick={() => { setDuLieu((d) => ({ ...d, baiViet: duyetBai(d.baiViet, b.ma, 'tu_choi') })); void luuBaiViet([{ ...b, trangThai: 'tu_choi' }]); }}>Từ chối</button>
                            )}
                            <button type="button" className="px-3 py-2 rounded-full border border-stone-300 text-stone-700 text-sm font-bold cursor-pointer"
                              onClick={() => { setDuLieu((d) => ({ ...d, baiViet: d.baiViet.filter((x) => x.ma !== b.ma) })); void xoaBaiViet(b.ma); }}>
                              <Trash2 className="w-4 h-4 inline" /> Xóa
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          </>
        )}

        {muc === 'chuyen-muc' && admin && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Chuyên mục bài viết</h3>
            <ul className="mt-3 space-y-2">
              {duLieu.chuyenMuc.map((c) => (
                <li key={c.ma} className="flex items-baseline gap-2 rounded-xl border border-stone-200 px-3 py-2 text-sm">
                  <strong>{c.ten}</strong>
                  <span className="text-stone-600">{c.moTa}</span>
                  <span className="ml-auto text-xs text-stone-500">
                    {duLieu.baiViet.filter((b) => b.chuyenMuc === c.ma).length} bài
                  </span>
                  <button type="button" aria-label={`Xóa chuyên mục ${c.ten}`}
                    className="text-rose-700 cursor-pointer"
                    onClick={() => { setDuLieu((d) => ({ ...d, chuyenMuc: d.chuyenMuc.filter((x) => x.ma !== c.ma) })); void xoaChuyenMuc(c.ma); }}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid sm:grid-cols-2 gap-2">
              <input value={cmMoi.ten} onChange={(e) => setCmMoi({ ...cmMoi, ten: e.target.value })} placeholder="Tên chuyên mục mới" className={oNhap} />
              <input value={cmMoi.moTa} onChange={(e) => setCmMoi({ ...cmMoi, moTa: e.target.value })} placeholder="Mô tả ngắn" className={oNhap} />
            </div>
            <button type="button" className={`${nutChinh} mt-3`} disabled={!cmMoi.ten.trim()} onClick={themChuyenMuc}>Thêm chuyên mục</button>
          </section>
        )}

        {muc === 'su-kien' && (
          <>
            {admin && (
              <section className={the}>
                <h3 className="font-extrabold text-red-900">Đăng sự kiện / tin nóng</h3>
                <div className="mt-3 grid sm:grid-cols-2 gap-2">
                  <input value={skMoi.tieuDe} onChange={(e) => setSkMoi({ ...skMoi, tieuDe: e.target.value })} placeholder="Tên sự kiện (vd: Giỗ tổ, Họp họ đầu năm)" className={oNhap} />
                  <input type="date" value={skMoi.ngay} onChange={(e) => setSkMoi({ ...skMoi, ngay: e.target.value })} className={oNhap} />
                  <input value={skMoi.diaDiem} onChange={(e) => setSkMoi({ ...skMoi, diaDiem: e.target.value })} placeholder="Địa điểm" className={oNhap} />
                  <label className="flex items-center gap-2 text-sm font-semibold text-red-900">
                    <input type="checkbox" checked={skMoi.tinNong} onChange={(e) => setSkMoi({ ...skMoi, tinNong: e.target.checked })} />
                    <Flame className="w-4 h-4" /> Tin nóng (ghim lên đầu)
                  </label>
                </div>
                <textarea value={skMoi.noiDung} onChange={(e) => setSkMoi({ ...skMoi, noiDung: e.target.value })}
                  placeholder="Nội dung thông báo…" rows={3} className={`${oNhap} mt-2`} />
                <button type="button" className={`${nutChinh} mt-3`} disabled={!skMoi.tieuDe.trim()} onClick={themSuKien}>Đăng sự kiện</button>
              </section>
            )}
            <section className={the}>
              <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                <CalendarClock className="w-5 h-5" /> Sự kiện sắp tới
              </h3>
              {suKienSapToi(duLieu.suKien, homNay).length === 0
                ? <p className="mt-2 text-sm text-stone-600">Chưa có sự kiện nào sắp tới.</p>
                : (
                  <ul className="mt-3 space-y-3">
                    {suKienSapToi(duLieu.suKien, homNay).map((s) => (
                      <li key={s.ma} className={`rounded-xl border p-3 ${s.tinNong ? 'border-red-300 bg-red-50' : 'border-stone-200'}`}>
                        <div className="flex flex-wrap items-baseline gap-2">
                          {s.tinNong && <span className="text-xs font-extrabold text-red-800">🔥 TIN NÓNG</span>}
                          <strong>{s.tieuDe}</strong>
                          {s.ngay && <span className="text-sm text-stone-600">{s.ngay.split('-').reverse().join('/')}</span>}
                          {s.diaDiem && <span className="text-sm text-stone-600">— {s.diaDiem}</span>}
                          {admin && (
                            <button type="button" aria-label={`Xóa sự kiện ${s.tieuDe}`} className="ml-auto text-rose-700 cursor-pointer"
                              onClick={() => { setDuLieu((d) => ({ ...d, suKien: d.suKien.filter((x) => x.ma !== s.ma) })); void xoaSuKien(s.ma); }}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        {s.noiDung && <p className="mt-1 whitespace-pre-line text-sm text-stone-800">{s.noiDung}</p>}
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          </>
        )}

        {muc === 'album' && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Album ảnh của họ ({album.reduce((s, g) => s + g.anh.length, 0)} ảnh)</h3>
            <p className="text-sm text-stone-600 mt-1">Ảnh lấy từ kho ảnh thật của từng người trong gia phả.</p>
            {album.map((g) => (
              <div key={g.ma} className="mt-4">
                <h4 className="font-bold text-stone-800">{g.ten} ({g.anh.length})</h4>
                {g.anh.length === 0
                  ? <p className="text-sm text-stone-500">Chưa có ảnh.</p>
                  : (
                    <div className="mt-2 grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {g.anh.slice(0, 60).map((a) => (
                        <figure key={a.id} className="rounded-xl overflow-hidden border border-stone-200 bg-stone-50">
                          <img src={a.url} alt={a.caption} loading="lazy" className="w-full h-24 object-cover" />
                          <figcaption className="px-1.5 py-1 text-[11px] text-stone-700 truncate">{a.caption}</figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
              </div>
            ))}
          </section>
        )}

        {muc === 'phan-quyen' && admin && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Phân quyền & mật khẩu</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {Object.entries(NHAN_VAI_TRO).map(([ma, nhan]) => (
                <li key={ma} className="rounded-xl border border-stone-200 px-3 py-2">
                  <strong className="capitalize">{ma}</strong> — {nhan}
                  {p.role === ma && <span className="ml-2 text-xs font-bold text-emerald-700">(bạn đang đăng nhập vai này)</span>}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-stone-700">
              App dùng 2 tài khoản chung: Admin và Thành viên. Đổi mật khẩu tại đây;
              không gửi mật khẩu qua chat/Zalo cho người ngoài họ.
            </p>
            <button type="button" className={`${nutChinh} mt-3`} onClick={() => { p.onClose(); p.onMoMatKhau(); }}>
              <KeyRound className="w-4 h-4 inline mr-1" /> Đổi mật khẩu Admin / Thành viên
            </button>
          </section>
        )}

        {muc === 'sao-luu' && admin && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Sao lưu & khôi phục</h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-800">
              Sao lưu đầy đủ (dữ liệu + ảnh) tải về máy, cất riêng ở Drive/ổ cứng của họ.
              Nên sao lưu mỗi tuần và trước mỗi lần cập nhật lớn; giữ ít nhất 4 bản tuần gần nhất.
              File sao lưu chứa thông tin cả họ — không gửi cho người ngoài.
            </p>
            <button type="button" className={`${nutChinh} mt-3`} onClick={() => { p.onClose(); p.onMoNhapExcelSaoLuu(); }}>
              <Save className="w-4 h-4 inline mr-1" /> Mở sao lưu / khôi phục / Excel
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
