// Đợt 5 (31/12/2026): trang Quản lý nâng cao — khôi phục từng giá trị
// trong lịch sử thay đổi (Admin, xác nhận 2 bước, ghi nhật ký qua đường
// ghi sẵn có), bật/tắt tiện ích công khai–thành viên, danh mục chi phái,
// nhập học vấn thủ công. Bốn luồng in giữ nguyên, không chạm; không SQL.
import { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap, History, Network, SlidersHorizontal,
} from 'lucide-react';
import {
  CHANGE_SOURCE_LABELS,
  type ChangeSource, type Member, type MemberChange, type UserRole,
} from '../../types/genealogy';
import { MUC_HOC_VAN, mucHocVan, type MucHocVan } from '../cong-di-san/duLieuCong';
import { dinhDangNgay } from '../ho-so/duLieuHoSo';
import { NutDongTron } from '../menu-truot/NutDongTron';
import {
  DANH_SACH_TIEN_ICH, HOC_VI_THEO_MUC, KHOA_TEN_CHI, KHOA_TIEN_ICH,
  NHAN_TRANG_THAI_TIEN_ICH, NHAN_TRUONG, danhMucChiPhai, docCaiDatTienIch,
  docTenChi, locLichSuKhoiPhuc, locNguoiHocVan, trangThaiTienIch,
  type CaiDatTienIch, type MaTienIch, type TrangThaiTienIch,
} from './duLieuDotNam';

export type MucDotNam = 'khoi-phuc' | 'tien-ich' | 'chi-phai' | 'hoc-van';

interface Props {
  open: boolean;
  mucMo: MucDotNam;
  onClose: () => void;
  members: Member[];
  role: UserRole;
  fetchChangeHistory: (filters?: { limit?: number }) =>
    Promise<{ available: boolean; rows: MemberChange[] }>;
  /** Ghi 1 người qua đường Admin sẵn có (kèm nhật ký). Ném lỗi nếu hỏng. */
  onGhiNguoi: (m: Member, nhan: string, ghiChuNhatKy: string, nguon: 'undo' | 'admin_direct') => Promise<void>;
  onXemNguoi: (m: Member) => void;
}

export function DotNam(p: Props) {
  const [muc, setMuc] = useState<MucDotNam>(p.mucMo);
  const [mucMoCu, setMucMoCu] = useState(p.mucMo);
  if (p.mucMo !== mucMoCu) { setMucMoCu(p.mucMo); setMuc(p.mucMo); }
  const admin = p.role === 'admin';

  // --- Khôi phục lịch sử ---
  const [lichSu, setLichSu] = useState<{ available: boolean; rows: MemberChange[] } | null>(null);
  const [timLs, setTimLs] = useState('');
  const [chiKhoiPhucDuoc, setChiKhoiPhucDuoc] = useState(true);
  const [choXacNhan, setChoXacNhan] = useState<string>('');
  const [dangGhi, setDangGhi] = useState('');
  const [thongBao, setThongBao] = useState('');
  const { open, fetchChangeHistory, members } = p;
  useEffect(() => {
    if (!open) return;
    let huy = false;
    fetchChangeHistory({ limit: 500 }).then((r) => { if (!huy) setLichSu(r); });
    return () => { huy = true; };
  }, [open, fetchChangeHistory, members]);
  const dsLs = useMemo(
    () => locLichSuKhoiPhuc(lichSu?.rows ?? [], p.members, timLs, chiKhoiPhucDuoc),
    [lichSu, p.members, timLs, chiKhoiPhucDuoc],
  );
  const khoiPhuc = async (r: (typeof dsLs)[number]) => {
    const member = p.members.find((m) => m.id === r.member_id);
    if (!member || !r.keHoach.ok) return;
    setDangGhi(r.id);
    try {
      const nhanTruong = NHAN_TRUONG[r.field] ?? r.field;
      await p.onGhiNguoi(
        { ...member, [r.field]: r.keHoach.giaTri } as Member,
        `Khôi phục ${nhanTruong} của ${member.ho_ten} về giá trị cũ`,
        `Khôi phục giá trị cũ của trường ${r.field} từ lịch sử ${dinhDangNgay(r.created_at)}`
          + ` (người sửa lần đó: ${r.changed_by || 'không ghi'})`, 'undo',
      );
      setThongBao(`Đã khôi phục ${nhanTruong} của ${member.ho_ten} về “${r.old_value ?? ''}”.`
        + ' Lần khôi phục này cũng đã ghi vào nhật ký.');
      setChoXacNhan('');
    } catch (e) {
      setThongBao(`Chưa khôi phục được: ${e instanceof Error ? e.message : String(e)}`);
    } finally { setDangGhi(''); }
  };

  // --- Bật/tắt tiện ích ---
  const [caiDat, setCaiDat] = useState<CaiDatTienIch>(() => {
    try { return docCaiDatTienIch(localStorage.getItem(KHOA_TIEN_ICH)); }
    catch { return {}; }
  });
  const doiTienIch = (ma: MaTienIch, tt: TrangThaiTienIch) => {
    const moi = { ...caiDat, [ma]: tt };
    setCaiDat(moi);
    try { localStorage.setItem(KHOA_TIEN_ICH, JSON.stringify(moi)); } catch { /* máy đầy */ }
  };

  // --- Danh mục chi phái ---
  const chiPhai = useMemo(() => danhMucChiPhai(p.members), [p.members]);
  const [tenChi, setTenChi] = useState<Record<string, string>>(() => {
    try { return docTenChi(localStorage.getItem(KHOA_TEN_CHI)); }
    catch { return {}; }
  });
  const doiTenChi = (ma: string, ten: string) => {
    const moi = { ...tenChi, [ma]: ten };
    if (!ten.trim()) delete moi[ma];
    setTenChi(moi);
    try { localStorage.setItem(KHOA_TEN_CHI, JSON.stringify(moi)); } catch { /* máy đầy */ }
  };

  // --- Học vấn thủ công ---
  const [timHv, setTimHv] = useState('');
  const [chiChuaGhiHv, setChiChuaGhiHv] = useState(true);
  const [chonHv, setChonHv] = useState<Record<string, MucHocVan>>({});
  const dsHv = useMemo(
    () => locNguoiHocVan(p.members, timHv, chiChuaGhiHv, mucHocVan).slice(0, 100),
    [p.members, timHv, chiChuaGhiHv],
  );
  const luuHocVan = async (m: Member) => {
    const mucChon = chonHv[m.id] ?? mucHocVan(m);
    setDangGhi(`hv-${m.id}`);
    try {
      await p.onGhiNguoi(
        { ...m, hoc_vi: HOC_VI_THEO_MUC[mucChon] },
        `Nhập học vấn thủ công cho ${m.ho_ten}: ${mucChon}`,
        `Nhập học vấn thủ công đợt 5: ${mucChon}`, 'admin_direct',
      );
      setThongBao(`Đã ghi học vấn ${mucChon} cho ${m.ho_ten} (cột Học vị, có nhật ký).`);
    } catch (e) {
      setThongBao(`Chưa ghi được học vấn: ${e instanceof Error ? e.message : String(e)}`);
    } finally { setDangGhi(''); }
  };

  if (!p.open) return null;
  const tab = (ma: MucDotNam, nhan: string, Icon: typeof History) => (
    <button key={ma} type="button" onClick={() => setMuc(ma)}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-bold cursor-pointer border ${
        muc === ma ? 'bg-red-900 text-amber-50 border-red-900'
          : 'bg-white text-red-900 border-amber-300 hover:bg-amber-50'}`}>
      <Icon className="w-4 h-4" /> {nhan}
    </button>
  );
  const oNhap = 'w-full rounded-lg border border-amber-300 px-3 py-2 text-sm font-normal bg-white';
  const the = 'mt-5 rounded-2xl border border-amber-200 bg-white p-4';
  const nutChinh = 'px-3 py-1.5 rounded-lg bg-red-900 text-amber-50 text-sm font-bold cursor-pointer disabled:opacity-50';
  const nutPhu = 'px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-red-900 text-sm font-bold cursor-pointer';

  return (
    <div className="fixed inset-0 z-50 bg-[#fdf8ef] overflow-y-auto">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pb-16">
        <div className="sticky top-0 z-10 bg-[#fdf8ef]/95 backdrop-blur pt-3 pb-2 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {tab('khoi-phuc', 'Khôi phục lịch sử', History)}
            {tab('tien-ich', 'Bật/tắt tiện ích', SlidersHorizontal)}
            {tab('chi-phai', 'Danh mục chi phái', Network)}
            {tab('hoc-van', 'Nhập học vấn', GraduationCap)}
          </div>
          <NutDongTron onClick={p.onClose} nen="sang" />
        </div>

        <h2 className="font-extrabold text-xl text-red-900">Quản lý nâng cao</h2>
        <p className="text-xs text-stone-500 mt-1">
          Đợt bổ sung cuối theo video họ Mã. Bốn luồng in giữ nguyên.
          {!admin && ' Bạn đang xem với vai trò không phải Admin: phần sửa chỉ Admin làm được.'}
        </p>
        {thongBao && (
          <p className="mt-3 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-sm">{thongBao}</p>
        )}

        {muc === 'khoi-phuc' && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Khôi phục từng giá trị trong lịch sử thay đổi</h3>
            <p className="mt-1 text-sm text-stone-600">
              Mỗi dòng là một lần sửa đã ghi nhật ký. Admin bấm “Khôi phục giá trị cũ”,
              xác nhận thêm một bước, app ghi lại giá trị cũ vào dữ liệu thật và lần
              khôi phục cũng được ghi nhật ký (hoàn tác lại được).
            </p>
            <div className="mt-3 flex flex-wrap gap-2 items-center">
              <input value={timLs} onChange={(e) => setTimLs(e.target.value)}
                placeholder="Tìm theo tên, trường, giá trị (không cần dấu)…"
                className={`${oNhap} flex-1 min-w-52`} />
              <label className="text-sm flex items-center gap-1.5">
                <input type="checkbox" checked={chiKhoiPhucDuoc}
                  onChange={(e) => setChiKhoiPhucDuoc(e.target.checked)} />
                Chỉ dòng khôi phục được
              </label>
            </div>
            {lichSu === null && <p className="mt-3 text-sm text-stone-600">Đang đọc nhật ký…</p>}
            {lichSu !== null && !lichSu.available && (
              <p className="mt-3 text-sm text-stone-600">
                Chưa đọc được nhật ký thay đổi (chưa nối Supabase hoặc chưa có bảng
                member_changes) nên chưa khôi phục được ở đây.
              </p>
            )}
            <div className="mt-3 space-y-2">
              {dsLs.slice(0, 100).map((r) => (
                <div key={r.id} className="rounded-xl border border-amber-200 px-3 py-2 text-sm">
                  <p>
                    <b className="text-red-900">{r.tenNguoi}</b>
                    {' — '}{NHAN_TRUONG[r.field] ?? r.field}:{' '}
                    <span className="line-through text-stone-500">{r.old_value ?? '(trống)'}</span>
                    {' → '}<b>{r.new_value ?? '(trống)'}</b>
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {dinhDangNgay(r.created_at)}
                    {' • '}{CHANGE_SOURCE_LABELS[r.source as ChangeSource] ?? r.source}
                    {r.changed_by && ` • người sửa: ${r.changed_by}`}
                    {r.confirmed_by && ` • xác nhận: ${r.confirmed_by}`}
                  </p>
                  {admin && r.keHoach.ok && choXacNhan !== r.id && (
                    <button type="button" className={`${nutPhu} mt-2`}
                      onClick={() => setChoXacNhan(r.id)}>
                      Khôi phục giá trị cũ “{r.old_value ?? '(trống)'}”
                    </button>
                  )}
                  {admin && r.keHoach.ok && choXacNhan === r.id && (
                    <div className="mt-2 flex flex-wrap gap-2 items-center">
                      <span className="font-bold">Chắc chắn ghi đè giá trị hiện tại?</span>
                      <button type="button" className={nutChinh} disabled={dangGhi === r.id}
                        onClick={() => void khoiPhuc(r)}>
                        {dangGhi === r.id ? 'Đang ghi…' : 'Xác nhận khôi phục'}
                      </button>
                      <button type="button" className={nutPhu} onClick={() => setChoXacNhan('')}>
                        Thôi
                      </button>
                    </div>
                  )}
                  {!r.keHoach.ok && (
                    <p className="text-xs text-stone-500 mt-1">Không khôi phục: {r.keHoach.lyDo}</p>
                  )}
                </div>
              ))}
              {lichSu?.available && dsLs.length === 0 && (
                <p className="text-sm text-stone-600">Không có dòng lịch sử nào khớp.</p>
              )}
            </div>
          </section>
        )}

        {muc === 'tien-ich' && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Bật/tắt tiện ích: công khai hay chỉ thành viên</h3>
            <p className="mt-1 text-sm text-stone-600">
              Admin chọn từng tiện ích: khách xem được, chỉ thành viên/Admin, hoặc tắt hẳn
              (Admin vẫn vào được để bật lại). Cài đặt này lưu trên máy này và áp dụng ngay
              khi mở mục từ menu trên máy này; chưa đồng bộ cả họ vì chưa có bảng cài đặt
              trên Supabase.
            </p>
            <div className="mt-3 space-y-2">
              {DANH_SACH_TIEN_ICH.map((t) => (
                <div key={t.ma} className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 px-3 py-2">
                  <span className="flex-1 min-w-52 text-sm font-bold">{t.ten}</span>
                  <select className="rounded-lg border border-amber-300 px-2 py-1.5 text-sm bg-white"
                    value={trangThaiTienIch(caiDat, t.ma)}
                    disabled={!admin}
                    onChange={(e) => doiTienIch(t.ma, e.target.value as TrangThaiTienIch)}>
                    {(Object.keys(NHAN_TRANG_THAI_TIEN_ICH) as TrangThaiTienIch[]).map((tt) => (
                      <option key={tt} value={tt}>{NHAN_TRANG_THAI_TIEN_ICH[tt]}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            {!admin && <p className="mt-2 text-xs text-stone-500">Chỉ Admin đổi được các lựa chọn trên.</p>}
          </section>
        )}

        {muc === 'chi-phai' && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Danh mục chi phái họ Lê Công</h3>
            <p className="mt-1 text-sm text-stone-600">
              Bốn phái từ đời 5, mỗi phái chia chi theo các cụ đời 6; số người tính từ
              dữ liệu thật. Admin đặt tên gọi riêng cho từng chi (lưu trên máy này,
              chưa đồng bộ cả họ).
            </p>
            <div className="mt-3 space-y-4">
              {chiPhai.map((phai) => (
                <div key={phai.ma}>
                  <p className="font-extrabold text-red-900">
                    {phai.ten} <span className="font-normal text-stone-600">
                      (cụ {phai.cu}) — {phai.tong} người, {phai.cacChi.length} chi
                    </span>
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {phai.cacChi.map((chi) => (
                      <div key={chi.ma} className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 px-3 py-2 text-sm">
                        <span className="flex-1 min-w-52">
                          <b>{tenChi[chi.ma] || chi.tenMacDinh}</b>
                          <span className="text-stone-600">
                            {' '}— {chi.soNguoi} người ({chi.conSong} còn sống)
                          </span>
                        </span>
                        {admin && (
                          <input className="rounded-lg border border-amber-300 px-2 py-1.5 text-sm bg-white w-56"
                            placeholder="Tên gọi riêng của chi…"
                            value={tenChi[chi.ma] ?? ''}
                            onChange={(e) => doiTenChi(chi.ma, e.target.value)} />
                        )}
                      </div>
                    ))}
                    {phai.cacChi.length === 0 && (
                      <p className="text-sm text-stone-600">Chưa có chi đời 6 nào trong dữ liệu.</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {muc === 'hoc-van' && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Nhập học vấn thủ công</h3>
            <p className="mt-1 text-sm text-stone-600">
              Chọn mức học vấn cho từng người; Admin lưu vào cột Học vị thật, có ghi
              nhật ký, thống kê học vấn ở Cổng di sản tự cập nhật theo.
            </p>
            <div className="mt-3 flex flex-wrap gap-2 items-center">
              <input value={timHv} onChange={(e) => setTimHv(e.target.value)}
                placeholder="Tìm người (không cần dấu)…"
                className={`${oNhap} flex-1 min-w-52`} />
              <label className="text-sm flex items-center gap-1.5">
                <input type="checkbox" checked={chiChuaGhiHv}
                  onChange={(e) => setChiChuaGhiHv(e.target.checked)} />
                Chỉ người chưa ghi học vấn
              </label>
            </div>
            <div className="mt-3 space-y-2">
              {dsHv.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 px-3 py-2 text-sm">
                  <button type="button" className="font-bold text-red-900 underline cursor-pointer text-left flex-1 min-w-52"
                    onClick={() => { p.onClose(); p.onXemNguoi(m); }}>
                    {m.ho_ten} <span className="font-normal text-stone-600">
                      (đời {m.doi}) — hiện: {mucHocVan(m)}{m.hoc_vi && ` (${m.hoc_vi})`}
                    </span>
                  </button>
                  <select className="rounded-lg border border-amber-300 px-2 py-1.5 text-sm bg-white"
                    value={chonHv[m.id] ?? mucHocVan(m)} disabled={!admin}
                    onChange={(e) => setChonHv({ ...chonHv, [m.id]: e.target.value as MucHocVan })}>
                    {MUC_HOC_VAN.map((mucHv) => (
                      <option key={mucHv} value={mucHv}>{mucHv}</option>
                    ))}
                  </select>
                  {admin && (
                    <button type="button" className={nutChinh} disabled={dangGhi === `hv-${m.id}`}
                      onClick={() => void luuHocVan(m)}>
                      {dangGhi === `hv-${m.id}` ? 'Đang ghi…' : 'Lưu'}
                    </button>
                  )}
                </div>
              ))}
              {dsHv.length === 0 && (
                <p className="text-sm text-stone-600">Không có người nào khớp.</p>
              )}
            </div>
            {!admin && <p className="mt-2 text-xs text-stone-500">Chỉ Admin ghi học vấn được.</p>}
          </section>
        )}
      </div>
    </div>
  );
}
