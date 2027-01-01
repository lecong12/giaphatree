// Đợt 1 (31/12/2026): Cổng di sản họ — trang chủ (tin nóng, giới thiệu,
// tộc ước, tin tức sự kiện từ lịch giỗ thật), thống kê dòng tộc mở rộng,
// tiện ích lịch âm dương / can chi / văn khấn. Mở từ menu trượt.
import { useMemo, useState } from 'react';
import {
  BarChart3, Bell, BookOpen, CalendarDays, Copy, Flame, Home, Landmark,
  Leaf, Newspaper, ScrollText, Sparkles, Users,
} from 'lucide-react';
import type { Member } from '../../types/genealogy';
import { daysLeftLabel, lunarToSolar, solarToLunar, upcomingAnniversaries } from '../../utils/lunar';
import { NutDongTron } from '../menu-truot/NutDongTron';
import {
  CAN, CHI, MUC_HOC_VAN, TOC_UOC, VAN_KHAN,
  canChiNam, canChiNgay, canChiThangAm, thongKeDongToc,
} from './duLieuCong';
import { timThuocNam } from './duLieuThuocNam';

export type MucCong = 'trang-chu' | 'thong-ke' | 'tien-ich';

interface Props {
  open: boolean;
  mucMo: MucCong;
  onClose: () => void;
  members: Member[];
  tenHo: string;
  cauDoiTrai: string;
  cauDoiPhai: string;
  onXemCay: () => void;
}

function TheSo({ so, nhan, mau }: { so: number | string; nhan: string; mau: string }) {
  return (
    <div className={`rounded-xl border p-3 text-center ${mau}`}>
      <div className="text-2xl font-extrabold">{so}</div>
      <div className="text-xs font-medium opacity-80">{nhan}</div>
    </div>
  );
}

function ThanhTyLe({ nhan, so, tong, mauThanh }: { nhan: string; so: number; tong: number; mauThanh: string }) {
  const pct = tong > 0 ? Math.round((so / tong) * 1000) / 10 : 0;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-44 shrink-0 text-stone-700">{nhan}</span>
      <span className="flex-1 h-4 rounded bg-stone-100 overflow-hidden">
        <span className={`block h-full ${mauThanh}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="w-20 shrink-0 text-right font-semibold text-stone-900">{so} ({pct}%)</span>
    </div>
  );
}

export function CongDiSan({ open, mucMo, onClose, members, tenHo, cauDoiTrai, cauDoiPhai, onXemCay }: Props) {
  const [muc, setMuc] = useState<MucCong>(mucMo);
  const [mucMoCu, setMucMoCu] = useState(mucMo);
  if (mucMo !== mucMoCu) { setMucMoCu(mucMo); setMuc(mucMo); }

  const tk = useMemo(() => thongKeDongToc(members), [members]);
  const gioSapToi = useMemo(() => upcomingAnniversaries(members, 60), [members]);
  const homNay = useMemo(() => new Date(), []);
  const amHomNay = useMemo(
    () => solarToLunar(homNay.getDate(), homNay.getMonth() + 1, homNay.getFullYear()),
    [homNay],
  );
  const canChiHomNay = canChiNam(amHomNay.year);
  const tenHoDep = (tenHo?.trim() || 'Lê Công').toLocaleUpperCase('vi-VN');

  // Tiện ích: đổi lịch + can chi
  const [ngayDuong, setNgayDuong] = useState(
    `${homNay.getFullYear()}-${String(homNay.getMonth() + 1).padStart(2, '0')}-${String(homNay.getDate()).padStart(2, '0')}`,
  );
  const [amNgay, setAmNgay] = useState(String(amHomNay.day));
  const [amThang, setAmThang] = useState(String(amHomNay.month));
  const [amNam, setAmNam] = useState(String(amHomNay.year));
  const [namTra, setNamTra] = useState(String(amHomNay.year));
  const [baiKhanMo, setBaiKhanMo] = useState<string | null>(VAN_KHAN[0].ma);
  const [daChep, setDaChep] = useState('');
  const [timThuoc, setTimThuoc] = useState('');
  const [baiThuocMo, setBaiThuocMo] = useState<string | null>(null);
  const dsThuoc = useMemo(() => timThuocNam(timThuoc), [timThuoc]);

  const doiDuongSangAm = useMemo(() => {
    const m = ngayDuong.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const yy = +m[1], mm = +m[2], dd = +m[3];
    const am = solarToLunar(dd, mm, yy);
    return { am, canChiNam: canChiNam(am.year), canChiThang: canChiThangAm(am.month, am.year), canChiNgay: canChiNgay(dd, mm, yy) };
  }, [ngayDuong]);

  const doiAmSangDuong = useMemo(() => {
    const d = parseInt(amNgay, 10), t = parseInt(amThang, 10), n = parseInt(amNam, 10);
    if (!(d >= 1 && d <= 30 && t >= 1 && t <= 12 && n > 0)) return undefined;
    return lunarToSolar(d, t, n);
  }, [amNgay, amThang, amNam]);

  const traNam = useMemo(() => {
    const n = parseInt(namTra, 10);
    return n > 0 ? canChiNam(n) : null;
  }, [namTra]);

  if (!open) return null;

  const tabBtn = (ma: MucCong, nhan: string, Icon: typeof Home) => (
    <button
      type="button"
      onClick={() => setMuc(ma)}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-bold cursor-pointer border ${
        muc === ma
          ? 'bg-red-900 text-amber-50 border-red-900'
          : 'bg-white text-red-900 border-amber-300 hover:bg-amber-50'
      }`}
    >
      <Icon className="w-4 h-4" /> {nhan}
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#fdf8ef] overflow-y-auto">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pb-16">
        {/* Đầu cổng */}
        <div className="sticky top-0 z-10 bg-[#fdf8ef]/95 backdrop-blur pt-3 pb-2 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {tabBtn('trang-chu', 'Trang chủ', Home)}
            {tabBtn('thong-ke', 'Thống kê dòng tộc', BarChart3)}
            {tabBtn('tien-ich', 'Tiện ích', Sparkles)}
          </div>
          <NutDongTron onClick={onClose} nen="sang" />
        </div>

        {muc === 'trang-chu' && (
          <div>
            <div className="rounded-3xl bg-gradient-to-b from-red-950 via-red-900 to-red-950 text-amber-50 text-center px-4 py-10 border-2 border-amber-500/60 shadow-lg">
              <Landmark className="w-10 h-10 mx-auto text-amber-300" />
              <h2 className="mt-2 font-serif font-extrabold text-3xl sm:text-4xl tracking-wide">
                HỌ {tenHoDep}
              </h2>
              <p className="mt-1 text-amber-200/90 text-sm">
                Cổng di sản dòng họ — {tk.tong} người • {tk.soDoi} đời (đời {tk.doiDau}–{tk.doiCuoi}) • còn sống {tk.conSong}
              </p>
              <div className="mt-4 flex flex-col sm:flex-row justify-center gap-1 sm:gap-8 font-serif italic text-amber-100">
                <span>{cauDoiTrai}</span>
                <span>{cauDoiPhai}</span>
              </div>
              <button
                type="button"
                onClick={onXemCay}
                className="mt-5 px-5 py-2.5 rounded-full bg-amber-400 text-red-950 font-extrabold hover:bg-amber-300 cursor-pointer"
              >
                Xem cây gia phả
              </button>
            </div>

            {/* Tin nóng */}
            <section className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4">
              <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                <Flame className="w-5 h-5" /> Tin nóng
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-stone-800">
                <li>
                  Hôm nay {homNay.getDate()}/{homNay.getMonth() + 1}/{homNay.getFullYear()} dương lịch —
                  {' '}ngày {amHomNay.day}/{amHomNay.month} âm lịch, năm {canChiHomNay.canChi} ({canChiHomNay.menh}).
                </li>
                {gioSapToi.length > 0 ? (
                  <li>
                    Giỗ gần nhất: <strong>{gioSapToi[0].member.ho_ten}</strong> (đời {gioSapToi[0].member.doi}) —
                    {' '}ngày {gioSapToi[0].lunarText} âm, tức {gioSapToi[0].solarDate.getDate()}/{gioSapToi[0].solarDate.getMonth() + 1} dương
                    {' '}({daysLeftLabel(gioSapToi[0].daysLeft).toLowerCase()}).
                  </li>
                ) : (
                  <li>Trong 60 ngày tới không có ngày giỗ nào đã ghi trong gia phả.</li>
                )}
                <li>
                  Gia phả hiện có {tk.tong} người, đã xác nhận {tk.daXacNhan}/{tk.tong} người.
                  Con cháu kiểm tra, bổ sung thông tin giúp họ nhé.
                </li>
              </ul>
            </section>

            <div className="mt-5 grid md:grid-cols-2 gap-5">
              <section className="rounded-2xl border border-amber-200 bg-white p-4">
                <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                  <BookOpen className="w-5 h-5" /> Giới thiệu dòng họ
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-800">
                  Họ {tenHoDep} hiện ghi trong gia phả {tk.tong} người qua {tk.soDoi} đời
                  (đời {tk.doiDau} đến đời {tk.doiCuoi}), gồm {tk.xuatDinh} suất đinh, {tk.conDau} vợ/con dâu,
                  {tk.conGai} con gái và {tk.conRe} con rể. Từ đời 5, họ chia thành bốn phái:
                  Phái Nhất, Phái Nhì, Phái Ba và Phái Bốn. Trang này là cổng chung của họ:
                  xem cây gia phả, thống kê dòng tộc, lịch giỗ và các tiện ích cúng lễ.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {tk.theoPhai.slice(0, 4).map((p) => (
                    <div key={p.ma} className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm">
                      <strong className="text-red-900">{p.ten}</strong>: {p.tong} người
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-amber-200 bg-white p-4">
                <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                  <ScrollText className="w-5 h-5" /> Tộc ước
                </h3>
                <ol className="mt-2 list-decimal pl-5 space-y-1.5 text-sm leading-relaxed text-stone-800">
                  {TOC_UOC.map((d) => <li key={d}>{d}</li>)}
                </ol>
                <p className="mt-2 text-xs text-stone-500">
                  Bản tộc ước mẫu — ban quản trị họ sửa lại theo quy ước chính thức của họ.
                </p>
              </section>
            </div>

            {/* Tin tức sự kiện */}
            <section className="mt-5 rounded-2xl border border-amber-200 bg-white p-4">
              <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                <Newspaper className="w-5 h-5" /> Tin tức & sự kiện — ngày giỗ sắp tới (60 ngày)
              </h3>
              {gioSapToi.length === 0 ? (
                <p className="mt-2 text-sm text-stone-600">Chưa có ngày giỗ nào trong 60 ngày tới (theo dữ liệu đã ghi).</p>
              ) : (
                <ul className="mt-2 divide-y divide-stone-100">
                  {gioSapToi.slice(0, 20).map((g) => (
                    <li key={g.member.id} className="py-2 flex flex-wrap items-baseline gap-x-3 text-sm">
                      <Bell className="w-4 h-4 text-amber-600 self-center" />
                      <strong className="text-stone-900">{g.member.ho_ten}</strong>
                      <span className="text-stone-600">Đời {g.member.doi}</span>
                      <span className="text-stone-700">
                        Giỗ {g.lunarText} âm — {g.solarDate.getDate()}/{g.solarDate.getMonth() + 1}/{g.solarDate.getFullYear()} dương
                      </span>
                      <span className="ml-auto font-bold text-red-800">{daysLeftLabel(g.daysLeft)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {muc === 'thong-ke' && (
          <div>
            <h2 className="flex items-center gap-2 font-extrabold text-xl text-red-900">
              <Users className="w-6 h-6" /> Thống kê dòng tộc họ {tenHoDep}
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Tính từ dữ liệu thật trong gia phả (người hiển thị trên phả đồ).
            </p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <TheSo so={tk.tong} nhan="Tổng nhân khẩu" mau="border-stone-200 bg-white text-stone-900" />
              <TheSo so={tk.conSong} nhan="Còn sống" mau="border-emerald-200 bg-emerald-50 text-emerald-800" />
              <TheSo so={tk.daMat} nhan="Đã mất" mau="border-stone-300 bg-stone-100 text-stone-800" />
              <TheSo so={tk.soDoi} nhan={`Số đời (${tk.doiDau}–${tk.doiCuoi})`} mau="border-amber-200 bg-amber-50 text-amber-900" />
              <TheSo so={tk.nam} nhan="Nam" mau="border-sky-200 bg-sky-50 text-sky-900" />
              <TheSo so={tk.nu} nhan="Nữ" mau="border-pink-200 bg-pink-50 text-pink-900" />
              <TheSo so={tk.conDau} nhan="Vợ / con dâu" mau="border-violet-200 bg-violet-50 text-violet-900" />
              <TheSo so={tk.conGai} nhan="Con gái" mau="border-teal-200 bg-teal-50 text-teal-900" />
              <TheSo so={tk.conRe} nhan="Con rể" mau="border-emerald-200 bg-emerald-50 text-emerald-900" />
            </div>

            <section className="mt-5 rounded-2xl border border-amber-200 bg-white p-4">
              <h3 className="font-extrabold text-red-900">Cơ cấu giới tính & tình trạng</h3>
              <div className="mt-3 space-y-2">
                <ThanhTyLe nhan="Nam" so={tk.nam} tong={tk.tong} mauThanh="bg-sky-600" />
                <ThanhTyLe nhan="Nữ" so={tk.nu} tong={tk.tong} mauThanh="bg-pink-500" />
                <ThanhTyLe nhan="Còn sống" so={tk.conSong} tong={tk.tong} mauThanh="bg-emerald-600" />
                <ThanhTyLe nhan="Đã mất" so={tk.daMat} tong={tk.tong} mauThanh="bg-stone-500" />
                <ThanhTyLe nhan="Vợ / con dâu" so={tk.conDau} tong={tk.tong} mauThanh="bg-violet-500" />
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-amber-200 bg-white p-4 overflow-x-auto">
              <h3 className="font-extrabold text-red-900">Theo phái</h3>
              <table className="mt-3 w-full text-sm border border-stone-200 rounded-xl overflow-hidden min-w-[560px]">
                <thead>
                  <tr className="bg-red-900 text-amber-50">
                    <th className="px-2 py-2 text-left">Phái</th>
                    <th className="px-2 py-2 text-right">Tổng</th>
                    <th className="px-2 py-2 text-right">Còn sống</th>
                    <th className="px-2 py-2 text-right">Đã mất</th>
                    <th className="px-2 py-2 text-right">Nam</th>
                    <th className="px-2 py-2 text-right">Nữ</th>
                    <th className="px-2 py-2 text-right">Con dâu</th>
                  </tr>
                </thead>
                <tbody>
                  {tk.theoPhai.map((p) => (
                    <tr key={p.ma} className="border-t border-stone-200 odd:bg-white even:bg-stone-50">
                      <td className="px-2 py-1.5 font-semibold">{p.ten}</td>
                      <td className="px-2 py-1.5 text-right font-bold">{p.tong}</td>
                      <td className="px-2 py-1.5 text-right">{p.conSong}</td>
                      <td className="px-2 py-1.5 text-right">{p.daMat}</td>
                      <td className="px-2 py-1.5 text-right">{p.nam}</td>
                      <td className="px-2 py-1.5 text-right">{p.nu}</td>
                      <td className="px-2 py-1.5 text-right">{p.conDau}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="mt-5 rounded-2xl border border-amber-200 bg-white p-4 overflow-x-auto">
              <h3 className="font-extrabold text-red-900">Học vấn theo phái</h3>
              <p className="text-xs text-stone-500 mt-1">
                Xếp theo học vị / học hàm / nghề nghiệp đã ghi trong gia phả; chưa ghi thì vào cột “Chưa ghi học vấn”.
              </p>
              <table className="mt-3 w-full text-sm border border-stone-200 rounded-xl overflow-hidden min-w-[640px]">
                <thead>
                  <tr className="bg-red-900 text-amber-50">
                    <th className="px-2 py-2 text-left">Phái</th>
                    {MUC_HOC_VAN.map((m) => (
                      <th key={m} className="px-2 py-2 text-right">{m}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tk.theoPhai.map((p) => (
                    <tr key={p.ma} className="border-t border-stone-200 odd:bg-white even:bg-stone-50">
                      <td className="px-2 py-1.5 font-semibold">{p.ten}</td>
                      {MUC_HOC_VAN.map((m) => (
                        <td key={m} className="px-2 py-1.5 text-right">{p.hocVan[m]}</td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-t-2 border-amber-300 bg-amber-50 font-bold">
                    <td className="px-2 py-1.5">Toàn họ</td>
                    {MUC_HOC_VAN.map((m) => (
                      <td key={m} className="px-2 py-1.5 text-right">{tk.hocVanToanHo[m]}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
              <div className="mt-4 space-y-2">
                {MUC_HOC_VAN.map((m) => (
                  <ThanhTyLe key={m} nhan={m} so={tk.hocVanToanHo[m]} tong={tk.tong} mauThanh="bg-amber-500" />
                ))}
              </div>
            </section>
          </div>
        )}

        {muc === 'tien-ich' && (
          <div>
            <h2 className="flex items-center gap-2 font-extrabold text-xl text-red-900">
              <Sparkles className="w-6 h-6" /> Tiện ích
            </h2>

            <div className="mt-4 grid md:grid-cols-2 gap-5">
              <section className="rounded-2xl border border-amber-200 bg-white p-4">
                <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                  <CalendarDays className="w-5 h-5" /> Đổi lịch âm dương
                </h3>
                <label className="block mt-3 text-sm font-semibold text-stone-700">
                  Dương lịch → âm lịch
                  <input
                    type="date"
                    value={ngayDuong}
                    onChange={(e) => setNgayDuong(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-amber-300 px-3 py-2 font-normal"
                  />
                </label>
                {doiDuongSangAm && (
                  <p className="mt-2 text-sm text-stone-800">
                    Âm lịch: <strong>ngày {doiDuongSangAm.am.day} tháng {doiDuongSangAm.am.month}
                    {doiDuongSangAm.am.leap ? ' (nhuận)' : ''} năm {doiDuongSangAm.am.year}</strong>
                    <br />Năm {doiDuongSangAm.canChiNam.canChi} ({doiDuongSangAm.canChiNam.menh}) —
                    tháng {doiDuongSangAm.canChiThang} — ngày {doiDuongSangAm.canChiNgay}
                  </p>
                )}
                <div className="mt-4 text-sm font-semibold text-stone-700">Âm lịch → dương lịch</div>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  <label className="text-xs text-stone-600">Ngày âm
                    <input value={amNgay} onChange={(e) => setAmNgay(e.target.value)} inputMode="numeric"
                      className="mt-0.5 w-full rounded-lg border border-amber-300 px-2 py-2 text-sm" />
                  </label>
                  <label className="text-xs text-stone-600">Tháng âm
                    <input value={amThang} onChange={(e) => setAmThang(e.target.value)} inputMode="numeric"
                      className="mt-0.5 w-full rounded-lg border border-amber-300 px-2 py-2 text-sm" />
                  </label>
                  <label className="text-xs text-stone-600">Năm âm
                    <input value={amNam} onChange={(e) => setAmNam(e.target.value)} inputMode="numeric"
                      className="mt-0.5 w-full rounded-lg border border-amber-300 px-2 py-2 text-sm" />
                  </label>
                </div>
                <p className="mt-2 text-sm text-stone-800">
                  {doiAmSangDuong
                    ? <>Dương lịch: <strong>{doiAmSangDuong.day}/{doiAmSangDuong.month}/{doiAmSangDuong.year}</strong></>
                    : doiAmSangDuong === null
                      ? 'Ngày âm này không có trong năm đó (tháng thiếu hoặc không có tháng nhuận).'
                      : 'Nhập ngày / tháng / năm âm để đổi.'}
                </p>
              </section>

              <section className="rounded-2xl border border-amber-200 bg-white p-4">
                <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                  <Sparkles className="w-5 h-5" /> Tra can chi
                </h3>
                <label className="block mt-3 text-sm font-semibold text-stone-700">
                  Năm (âm lịch)
                  <input
                    value={namTra}
                    onChange={(e) => setNamTra(e.target.value)}
                    inputMode="numeric"
                    className="mt-1 w-full rounded-lg border border-amber-300 px-3 py-2 font-normal"
                  />
                </label>
                {traNam && (
                  <p className="mt-2 text-sm text-stone-800">
                    Năm {namTra} là năm <strong>{traNam.canChi}</strong>, mệnh nạp âm <strong>{traNam.menh}</strong>.
                  </p>
                )}
                <div className="mt-4 text-sm text-stone-700 space-y-1">
                  <p><strong>10 Thiên can:</strong> {CAN.join(', ')}.</p>
                  <p><strong>12 Địa chi:</strong> {CHI.join(', ')}.</p>
                  <p className="text-xs text-stone-500">
                    Can chi ngày/tháng/năm của một ngày cụ thể xem ở ô đổi lịch bên cạnh.
                  </p>
                </div>
              </section>
            </div>

            <section className="mt-5 rounded-2xl border border-amber-200 bg-white p-4">
              <h3 className="flex items-center gap-2 font-extrabold text-red-900">
                <ScrollText className="w-5 h-5" /> Văn khấn cổ truyền (mẫu tham khảo)
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Mẫu phổ thông để gia đình tham khảo, tự điền phần trong ngoặc [……] cho đúng nhà mình.
              </p>
              <div className="mt-3 space-y-2">
                {VAN_KHAN.map((b) => (
                  <div key={b.ma} className="rounded-xl border border-stone-200 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setBaiKhanMo(baiKhanMo === b.ma ? null : b.ma)}
                      className="w-full text-left px-3 py-2.5 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                    >
                      <span className="font-bold text-red-900 text-sm">{b.ten}</span>
                      <span className="block text-xs text-stone-600">{b.khiDung}</span>
                    </button>
                    {baiKhanMo === b.ma && (
                      <div className="px-3 py-3">
                        <p className="whitespace-pre-line text-sm leading-relaxed text-stone-800 font-serif">{b.noiDung}</p>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(b.noiDung).then(
                              () => setDaChep(b.ma),
                              () => setDaChep(''),
                            );
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-900 text-amber-50 text-sm font-bold cursor-pointer"
                        >
                          <Copy className="w-4 h-4" /> {daChep === b.ma ? 'Đã chép' : 'Chép bài khấn'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-emerald-200 bg-white p-4">
              <h3 className="flex items-center gap-2 font-extrabold text-emerald-900">
                <Leaf className="w-5 h-5" /> Bài thuốc Nam (dân gian tham khảo)
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                Kinh nghiệm dân gian cho chứng nhẹ thường gặp — không thay thế khám chữa bệnh.
                Bệnh nặng, kéo dài, trẻ nhỏ, phụ nữ có thai phải đi khám.
              </p>
              <input
                value={timThuoc}
                onChange={(e) => setTimThuoc(e.target.value)}
                placeholder="Tìm theo triệu chứng: ho, cảm cúm, đau lưng, mất ngủ… (không cần dấu)"
                className="mt-3 w-full rounded-lg border border-emerald-300 px-3 py-2 text-sm"
              />
              <div className="mt-3 space-y-2">
                {dsThuoc.length === 0 && <p className="text-sm text-stone-600">Không tìm thấy bài thuốc cho triệu chứng này.</p>}
                {dsThuoc.map((b) => (
                  <div key={b.ma} className="rounded-xl border border-stone-200 overflow-hidden">
                    <button type="button" onClick={() => setBaiThuocMo(baiThuocMo === b.ma ? null : b.ma)}
                      className="w-full text-left px-3 py-2.5 bg-emerald-50 hover:bg-emerald-100 cursor-pointer">
                      <span className="font-bold text-emerald-900 text-sm">{b.ten}</span>
                    </button>
                    {baiThuocMo === b.ma && (
                      <div className="px-3 py-3 text-sm leading-relaxed text-stone-800 space-y-1.5">
                        <p><strong>Cây thuốc:</strong> {b.cayThuoc}</p>
                        <p><strong>Cách dùng:</strong> {b.cachDung}</p>
                        <p className="text-rose-800"><strong>Lưu ý:</strong> {b.luuY}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
