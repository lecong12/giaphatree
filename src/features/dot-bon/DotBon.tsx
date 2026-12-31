// Đợt 4 (31/12/2026): trang bổ sung học từ app gia phả khác — tra xưng hô
// hai chiều, mộ phần chỉ đường, sổ quỹ họ + bảng vàng công đức (lưu máy),
// nhắc giỗ email + mừng thọ. Bốn luồng in giữ nguyên, không chạm.
import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3, BellRing, Cake, HandHeart, MapPin, Users,
} from 'lucide-react';
import type { Member, MemberMedia, UserRole } from '../../types/genealogy';
import { calculateVietnameseKinship } from '../../utils/kinship';
import { NutDongTron } from '../menu-truot/NutDongTron';
import {
  BIEN_NHAC_GIO, MUC_QUY, bangVang, boDau, danhSachMo, danhSachMungTho,
  demNgayGio, dinhDangTien, docTienChu, locMo, thongKeMo, thongKeTongHop, tongQuy,
  type KhoanQuy,
} from './duLieuDotBon';
import {
  KHOA_DA_DONG_BO_QUY, daDongBoLanDau, danhDauDaDongBo, gopQuy, luuKhoanQuy,
  taiQuy, xoaKhoanQuy,
} from '../dong-bo/dongBo';

export type MucDotBon = 'xung-ho' | 'mo-phan' | 'quy-ho' | 'nhac-gio' | 'tong-hop';

interface Props {
  open: boolean;
  mucMo: MucDotBon;
  onClose: () => void;
  members: Member[];
  media: MemberMedia[];
  role: UserRole;
  onXemNguoi: (m: Member) => void;
}

const KHOA_QUY = 'giaphatree-quy-ho-v1';
function docQuy(): KhoanQuy[] {
  try {
    const raw = localStorage.getItem(KHOA_QUY);
    const ds = raw ? JSON.parse(raw) as KhoanQuy[] : [];
    return Array.isArray(ds) ? ds : [];
  } catch { return []; }
}

function OChonNguoi({ nhan, members, giaTri, onChon }: {
  nhan: string; members: Member[]; giaTri: string; onChon: (id: string) => void;
}) {
  const [tim, setTim] = useState('');
  const ds = useMemo(() => {
    const q = boDau(tim.trim());
    return members
      .filter((m) => !q || boDau(`${m.ho_ten} ${m.biet_danh}`).includes(q))
      .sort((a, b) => a.doi - b.doi || a.thu_tu - b.thu_tu)
      .slice(0, 60);
  }, [members, tim]);
  const oNhap = 'w-full rounded-lg border border-amber-300 px-3 py-2 text-sm font-normal bg-white';
  return (
    <label className="block text-sm font-bold text-red-900">
      {nhan}
      <input value={tim} onChange={(e) => setTim(e.target.value)}
        placeholder="Gõ tên để lọc (không cần dấu)…" className={`${oNhap} mt-1`} />
      <select value={giaTri} onChange={(e) => onChon(e.target.value)} className={`${oNhap} mt-2`}>
        <option value="">— Chọn người —</option>
        {ds.map((m) => (
          <option key={m.id} value={m.id}>{m.ho_ten} (đời {m.doi})</option>
        ))}
      </select>
    </label>
  );
}

export function DotBon(p: Props) {
  const [muc, setMuc] = useState<MucDotBon>(p.mucMo);
  const [mucMoCu, setMucMoCu] = useState(p.mucMo);
  if (p.mucMo !== mucMoCu) { setMucMoCu(p.mucMo); setMuc(p.mucMo); }

  const [nguoiA, setNguoiA] = useState('');
  const [nguoiB, setNguoiB] = useState('');
  const ketQua = useMemo(() => {
    const a = p.members.find((m) => m.id === nguoiA);
    const b = p.members.find((m) => m.id === nguoiB);
    if (!a || !b || a.id === b.id) return null;
    return { a, b, kq: calculateVietnameseKinship(a, b, p.members) };
  }, [nguoiA, nguoiB, p.members]);

  const dsMo = useMemo(() => danhSachMo(p.members, p.media), [p.members, p.media]);
  const tkMo = useMemo(() => thongKeMo(dsMo), [dsMo]);
  const [timMo, setTimMo] = useState('');
  const [chiCoViTri, setChiCoViTri] = useState(false);
  const moHien = useMemo(() => locMo(dsMo, timMo, chiCoViTri), [dsMo, timMo, chiCoViTri]);

  const [quy, setQuy] = useState<KhoanQuy[]>(docQuy);
  const [form, setForm] = useState({
    loai: 'thu' as 'thu' | 'chi', muc: MUC_QUY[0] as string, nguoi: '', soTien: '', ghiChu: '',
  });
  const tkQuy = useMemo(() => tongQuy(quy), [quy]);
  const vang = useMemo(() => bangVang(quy), [quy]);
  const luuQuy = (ds: KhoanQuy[]) => {
    setQuy(ds);
    try { localStorage.setItem(KHOA_QUY, JSON.stringify(ds)); } catch { /* máy đầy thì thôi */ }
  };
  // Đồng bộ sổ quỹ lên Supabase (bảng fund_entries, migration 0007):
  // mở trang tải bản chung, đẩy nốt khoản trên máy chưa có; lỗi giữ bản máy.
  const [dongBoQuy, setDongBoQuy] = useState<'may' | 'dang-tai' | 'chung' | 'loi'>('may');
  useEffect(() => {
    if (!p.open) return;
    let huy = false;
    setDongBoQuy('dang-tai');
    void taiQuy().then(async (chung) => {
      if (huy) return;
      if (!chung) { setDongBoQuy('loi'); return; }
      if (daDongBoLanDau(KHOA_DA_DONG_BO_QUY)) {
        // Sau lần đồng bộ đầu tiên, coi Supabase là nguồn chuẩn để không
        // đẩy ngược khoản quỹ đã bị xóa trên thiết bị khác.
        setQuy(chung);
        try { localStorage.setItem(KHOA_QUY, JSON.stringify(chung)); } catch { /* bỏ qua */ }
        if (!huy) setDongBoQuy('chung');
        return;
      }
      let canDay: KhoanQuy[] = [];
      setQuy((may) => {
        const gop = gopQuy(chung, may);
        canDay = gop.canDay;
        try { localStorage.setItem(KHOA_QUY, JSON.stringify(gop.duLieu)); } catch { /* bỏ qua */ }
        return gop.duLieu;
      });
      const ok = canDay.length ? await luuKhoanQuy(canDay) : true;
      if (ok) danhDauDaDongBo(KHOA_DA_DONG_BO_QUY);
      if (!huy) setDongBoQuy(ok ? 'chung' : 'loi');
    });
    return () => { huy = true; };
  }, [p.open]);
  const themKhoan = () => {
    const so = Number(form.soTien.replace(/[^\d]/g, ''));
    if (!so) return;
    const khoan: KhoanQuy = {
      id: `quy-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
      ngay: new Date().toISOString().slice(0, 10),
      loai: form.loai, muc: form.muc, nguoi: form.nguoi.trim(),
      soTien: so, ghiChu: form.ghiChu.trim(),
    };
    luuQuy([khoan, ...quy]);
    void luuKhoanQuy([khoan]).then((ok) => { if (!ok) setDongBoQuy('loi'); });
    setForm({ ...form, nguoi: '', soTien: '', ghiChu: '' });
  };

  const tongHop = useMemo(() => thongKeTongHop(p.members), [p.members]);
  const mungTho = useMemo(
    () => danhSachMungTho(p.members, new Date().getFullYear()), [p.members]);

  if (!p.open) return null;
  const tab = (ma: MucDotBon, nhan: string, Icon: typeof Users) => (
    <button key={ma} type="button" onClick={() => setMuc(ma)}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-bold cursor-pointer border ${
        muc === ma ? 'bg-red-900 text-amber-50 border-red-900'
          : 'bg-white text-red-900 border-amber-300 hover:bg-amber-50'}`}>
      <Icon className="w-4 h-4" /> {nhan}
    </button>
  );
  const oNhap = 'w-full rounded-lg border border-amber-300 px-3 py-2 text-sm font-normal bg-white';
  const the = 'mt-5 rounded-2xl border border-amber-200 bg-white p-4';
  const theSo = (so: string | number, nhan: string) => (
    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-center">
      <div className="text-lg font-extrabold text-red-900">{so}</div>
      <div className="text-xs text-stone-600">{nhan}</div>
    </div>
  );
  const nutTen = (m: Member) => (
    <button type="button" className="font-bold text-red-900 underline cursor-pointer text-left"
      onClick={() => { p.onClose(); p.onXemNguoi(m); }}>{m.ho_ten}</button>
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#fdf8ef] overflow-y-auto">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pb-16">
        <div className="sticky top-0 z-10 bg-[#fdf8ef]/95 backdrop-blur pt-3 pb-2 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {tab('xung-ho', 'Tra xưng hô', Users)}
            {tab('mo-phan', 'Mộ phần', MapPin)}
            {tab('quy-ho', 'Quỹ họ & công đức', HandHeart)}
            {tab('nhac-gio', 'Nhắc giỗ & mừng thọ', BellRing)}
            {tab('tong-hop', 'Thống kê tổng hợp', BarChart3)}
          </div>
          <NutDongTron onClick={p.onClose} nen="sang" />
        </div>

        <h2 className="font-extrabold text-xl text-red-900">Việc họ</h2>
        <p className="text-xs text-stone-500 mt-1">
          Bổ sung học từ các app gia phả khác. Bốn luồng in giữ nguyên.
        </p>

        {muc === 'xung-ho' && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Hai người trong họ gọi nhau thế nào?</h3>
            <div className="mt-3 grid sm:grid-cols-2 gap-3">
              <OChonNguoi nhan="Người thứ nhất" members={p.members} giaTri={nguoiA} onChon={setNguoiA} />
              <OChonNguoi nhan="Người thứ hai" members={p.members} giaTri={nguoiB} onChon={setNguoiB} />
            </div>
            {ketQua?.kq ? (
              <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm space-y-1">
                <p><b>{ketQua.a.ho_ten}</b> gọi <b>{ketQua.b.ho_ten}</b> là: <b className="text-red-900 text-base">{ketQua.kq.aCallsB}</b></p>
                <p><b>{ketQua.b.ho_ten}</b> gọi lại <b>{ketQua.a.ho_ten}</b> là: <b className="text-red-900 text-base">{ketQua.kq.bCallsA}</b></p>
                <p className="text-stone-600">Quan hệ: {ketQua.kq.relation}. {ketQua.kq.explanation}</p>
                {ketQua.kq.path && ketQua.kq.path.length > 0 && (
                  <p className="text-stone-500 text-xs">Đường nối: {ketQua.kq.path.join(' → ')}</p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-stone-600">
                Chọn đủ hai người khác nhau, app lần theo phả đồ tìm cụ chung rồi trả lời cả hai chiều.
              </p>
            )}
          </section>
        )}

        {muc === 'mo-phan' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">Mộ phần của họ</h3>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
                {theSo(tkMo.tong, 'Người đã mất')}
                {theSo(tkMo.coNoi, 'Có ghi nơi an táng')}
                {theSo(tkMo.coBanDo, 'Có link bản đồ')}
                {theSo(tkMo.coAnh, 'Có ảnh mộ')}
                {theSo(tkMo.chuaGhi, 'Chưa ghi gì')}
              </div>
              <p className="mt-2 text-xs text-stone-500">
                Bổ sung nơi an táng / link bản đồ / ảnh mộ trong chi tiết từng người;
                con cháu xa quê bấm “Chỉ đường” là tới nơi tảo mộ.
              </p>
            </section>
            <section className={the}>
              <div className="flex flex-wrap gap-2 items-center">
                <input value={timMo} onChange={(e) => setTimMo(e.target.value)}
                  placeholder="Tìm theo tên hoặc nơi an táng (không cần dấu)…"
                  className={`${oNhap} flex-1 min-w-52`} />
                <label className="text-sm flex items-center gap-1.5">
                  <input type="checkbox" checked={chiCoViTri}
                    onChange={(e) => setChiCoViTri(e.target.checked)} />
                  Chỉ mộ đã có vị trí/ảnh
                </label>
              </div>
              <p className="mt-2 text-sm text-stone-600">
                {moHien.length} mộ{moHien.length > 200 ? ' (hiện 200 đầu)' : ''}.
              </p>
              <ul className="mt-2 divide-y divide-stone-100">
                {moHien.slice(0, 200).map((x) => (
                  <li key={x.nguoi.id} className="py-2 flex flex-wrap items-baseline gap-x-3 text-sm">
                    {nutTen(x.nguoi)}
                    <span className="text-stone-600">Đời {x.nguoi.doi}</span>
                    {x.noiAnTang
                      ? <span className="text-stone-700">📍 {x.noiAnTang}</span>
                      : <span className="text-xs text-stone-400">chưa ghi nơi an táng</span>}
                    {x.anhMo.length > 0 && <span className="text-xs text-stone-500">{x.anhMo.length} ảnh mộ</span>}
                    {x.linkBanDo && (
                      <a href={x.linkBanDo} target="_blank" rel="noreferrer"
                        className="ml-auto px-3 py-1 rounded-full bg-red-900 text-amber-50 text-xs font-bold">
                        Chỉ đường
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {muc === 'quy-ho' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">Sổ quỹ dòng họ</h3>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {theSo(dinhDangTien(tkQuy.thu), 'Tổng thu')}
                {theSo(dinhDangTien(tkQuy.chi), 'Tổng chi')}
                {theSo(dinhDangTien(tkQuy.ton), 'Tồn quỹ')}
              </div>
              <p className="mt-2 text-sm text-stone-700">
                Tồn quỹ bằng chữ: <b>{docTienChu(tkQuy.ton)}</b>
              </p>
              <p className="mt-1 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                {dongBoQuy === 'chung'
                  ? '✅ Sổ quỹ đã đồng bộ Supabase cho cả họ. '
                  : dongBoQuy === 'dang-tai'
                    ? 'Đang tải sổ quỹ chung của họ… '
                    : 'Sổ đang lưu trên máy này (chưa nối được Supabase — Admin chạy file supabase/migrations/0007_dong_bo_quan_tri_quy.sql rồi mở lại trang). '}
                App không nhận/giữ tiền — chỉ là quyển sổ thu chi minh bạch.
              </p>
              {(p.role === 'admin' || p.role === 'member') && (
                <div className="mt-3 grid sm:grid-cols-[110px_1fr_1fr_140px_auto] gap-2">
                  <select value={form.loai} className={oNhap}
                    onChange={(e) => setForm({ ...form, loai: e.target.value as 'thu' | 'chi' })}>
                    <option value="thu">Thu</option>
                    <option value="chi">Chi</option>
                  </select>
                  <select value={form.muc} className={oNhap}
                    onChange={(e) => setForm({ ...form, muc: e.target.value })}>
                    {MUC_QUY.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <input value={form.nguoi} className={oNhap} placeholder="Ai đưa / chi cho ai"
                    onChange={(e) => setForm({ ...form, nguoi: e.target.value })} />
                  <input value={form.soTien} className={oNhap} placeholder="Số tiền (đ)"
                    inputMode="numeric"
                    onChange={(e) => setForm({ ...form, soTien: e.target.value })} />
                  <button type="button" onClick={themKhoan}
                    className="px-4 py-2 rounded-full bg-red-900 text-amber-50 text-sm font-bold cursor-pointer">
                    Ghi sổ
                  </button>
                  <input value={form.ghiChu} className={`${oNhap} sm:col-span-5`}
                    placeholder="Ghi chú (biên lai số…, dịp nào…)"
                    onChange={(e) => setForm({ ...form, ghiChu: e.target.value })} />
                </div>
              )}
              <ul className="mt-3 divide-y divide-stone-100">
                {quy.map((x) => (
                  <li key={x.id} className="py-2 flex flex-wrap items-baseline gap-x-3 text-sm">
                    <span className="text-stone-500">{x.ngay}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                      x.loai === 'thu' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                      {x.loai === 'thu' ? 'Thu' : 'Chi'}
                    </span>
                    <span>{x.muc}{x.nguoi ? ` — ${x.nguoi}` : ''}</span>
                    {x.ghiChu && <span className="text-xs text-stone-500">{x.ghiChu}</span>}
                    <b className="ml-auto">{dinhDangTien(x.soTien)}</b>
                    {p.role === 'admin' && (
                      <button type="button" className="text-xs text-rose-700 underline cursor-pointer"
                        onClick={() => { luuQuy(quy.filter((y) => y.id !== x.id)); void xoaKhoanQuy(x.id); }}>Xóa</button>
                    )}
                  </li>
                ))}
                {quy.length === 0 && <li className="py-3 text-sm text-stone-500">Sổ chưa có khoản nào.</li>}
              </ul>
            </section>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">🏅 Bảng vàng công đức</h3>
              {vang.length === 0
                ? <p className="mt-2 text-sm text-stone-600">Chưa có khoản đóng góp nào trong sổ.</p>
                : (
                  <ol className="mt-2 space-y-1 text-sm">
                    {vang.map((x, i) => (
                      <li key={x.nguoi} className="flex gap-3">
                        <span className="font-extrabold text-amber-700 w-6">{i + 1}.</span>
                        <span className="font-bold">{x.nguoi}</span>
                        <span className="text-stone-500">{x.soLan} lần</span>
                        <b className="ml-auto">{dinhDangTien(x.tong)}</b>
                      </li>
                    ))}
                  </ol>
                )}
            </section>
          </>
        )}

        {muc === 'tong-hop' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">Thống kê tổng hợp dòng họ</h3>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {theSo(tongHop.tong, 'Tổng thành viên')}
                {theSo(tongHop.dangLamViec, 'Đang làm việc (có ghi nghề/nơi công tác)')}
                {theSo(tongHop.dauReDuyNhat, 'Dâu / vợ trong họ')}
                {theSo(tongHop.cuocHonNhan, 'Cuộc hôn nhân (theo người chồng)')}
              </div>
              <h4 className="mt-4 font-bold text-red-900">Nghề nghiệp — sự nghiệp</h4>
              <ul className="mt-1 space-y-1 text-sm">
                {tongHop.theoNghe.map((x) => (
                  <li key={x.nhan} className="flex gap-3">
                    <span>{x.nhan}</span><b className="ml-auto">{x.so}</b>
                  </li>
                ))}
              </ul>
            </section>
            <section className={the}>
              <h4 className="font-bold text-red-900">Bảng theo đời</h4>
              <div className="overflow-x-auto mt-2">
                <table className="w-full text-sm text-center">
                  <thead><tr className="text-stone-500">
                    <th className="py-1">Đời</th><th>Tổng</th><th>Sống</th><th>Mất</th>
                    <th>Nam</th><th>Nữ</th><th>Dâu</th>
                  </tr></thead>
                  <tbody>
                    {tongHop.theoDoi.map((x) => (
                      <tr key={x.doi} className="border-t border-stone-100">
                        <td className="py-1 font-bold">{x.doi}</td><td>{x.tong}</td>
                        <td>{x.song}</td><td>{x.mat}</td><td>{x.nam}</td><td>{x.nu}</td><td>{x.dau}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {muc === 'nhac-gio' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">Nhắc giỗ qua email</h3>
              <p className="mt-2 text-sm text-stone-700">
                App đã có sẵn lịch tự động nhắc giỗ ({demNgayGio(p.members)} người đã ghi
                ngày giỗ âm lịch). Để email gửi thật, Admin tự đặt 3 biến sau trên
                Cloudflare (Workers → giaphatree → Settings → Variables and Secrets).
                <b> Không gửi khóa/mật khẩu vào chat cho bất kỳ ai.</b>
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {BIEN_NHAC_GIO.map((b) => (
                  <li key={b.ten} className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
                    <code className="font-extrabold text-red-900">{b.ten}</code>
                    <span className="text-stone-700"> — {b.moTa}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-stone-500">
                Chưa đặt biến thì app vẫn nhắc giỗ ở đầu trang và trong Lịch giỗ như cũ,
                chỉ chưa gửi email.
              </p>
            </section>
            <section className={the}>
              <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                <Cake className="w-5 h-5" /> Mừng thọ năm nay
              </h3>
              {mungTho.length === 0
                ? <p className="mt-2 text-sm text-stone-600">Chưa có cụ nào từ 70 tuổi có ghi năm sinh.</p>
                : (
                  <ul className="mt-2 divide-y divide-stone-100">
                    {mungTho.map((x) => (
                      <li key={x.nguoi.id} className="py-2 flex flex-wrap gap-x-3 text-sm">
                        {nutTen(x.nguoi)}
                        <span className="text-stone-600">Đời {x.nguoi.doi} · {x.tuoi} tuổi</span>
                        <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                          Mừng thọ {x.moc}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
