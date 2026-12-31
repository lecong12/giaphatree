// Đợt 3 (31/12/2026): trang Hồ sơ & xác nhận — gom vào một chỗ các phần
// họ Mã có mà app mình nằm rải rác: xác nhận cả họ từng người, ảnh đại
// diện/kho ảnh tư liệu, ký ức lời kể, lịch sử thay đổi, xuất JPEG và
// lịch sử ấn bản. Chỉ thêm trang ngoài luồng in: 4 luồng in giữ nguyên,
// nút ở đây chỉ mở hộp In ấn sẵn có. Thêm/sửa ảnh, ký ức vẫn làm trong
// chi tiết từng người như cũ; xác nhận/duyệt vẫn qua hộp sẵn có.
import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck, BookOpen, History, Image as ImageIcon, Images, Printer,
} from 'lucide-react';
import {
  CHANGE_SOURCE_LABELS, XAC_NHAN_LABELS,
  type Member, type MemberChange, type MemberConfirmation,
  type MemberMedia, type MemberStory, type MemberMediaKind,
  type UserRole, type XacNhanStatus,
} from '../../types/genealogy';
import { supabase } from '../../lib/supabase';
import { NutDongTron } from '../menu-truot/NutDongTron';
import {
  LUONG_IN_JPEG, NHAN_KIND_ANH, dinhDangNgay, locKhoAnh, locKyUc,
  locLichSu, locXacNhan, luotTheoNguoi, thongKeKhoAnh, thongKeXacNhan,
  type AnBan,
} from './duLieuHoSo';

export type MucHoSo = 'xac-nhan' | 'kho-anh' | 'lich-su' | 'in-an';

interface Props {
  open: boolean;
  mucMo: MucHoSo;
  onClose: () => void;
  members: Member[];
  media: MemberMedia[];
  stories: MemberStory[];
  confirmations: MemberConfirmation[];
  role: UserRole;
  fetchChangeHistory: (filters?: { limit?: number }) =>
    Promise<{ available: boolean; rows: MemberChange[] }>;
  onXemNguoi: (m: Member) => void;
  onMoDanhSachXacNhan: () => void;
  onMoTienDoXacNhan: () => void;
  onMoInAn: () => void;
}

const MAU_XAC_NHAN: Record<XacNhanStatus, string> = {
  da_xac_nhan: 'bg-emerald-100 text-emerald-800',
  chua: 'bg-stone-100 text-stone-600',
  cho_duyet: 'bg-amber-100 text-amber-900',
  tranh_chap: 'bg-rose-100 text-rose-800',
};

export function HoSo(p: Props) {
  const [muc, setMuc] = useState<MucHoSo>(p.mucMo);
  const [mucMoCu, setMucMoCu] = useState(p.mucMo);
  if (p.mucMo !== mucMoCu) { setMucMoCu(p.mucMo); setMuc(p.mucMo); }

  const tkXn = useMemo(
    () => thongKeXacNhan(p.members, p.confirmations), [p.members, p.confirmations]);
  const luot = useMemo(() => luotTheoNguoi(p.confirmations), [p.confirmations]);
  const tkAnh = useMemo(
    () => thongKeKhoAnh(p.media, p.stories, p.members.length),
    [p.media, p.stories, p.members.length]);
  const doiLonNhat = useMemo(
    () => Math.max(0, ...p.members.map((m) => m.doi)), [p.members]);

  const [timXn, setTimXn] = useState('');
  const [locXn, setLocXn] = useState<XacNhanStatus | 'tat-ca'>('tat-ca');
  const [doiXn, setDoiXn] = useState(0);
  const dsXn = useMemo(
    () => locXacNhan(p.members, timXn, locXn, doiXn), [p.members, timXn, locXn, doiXn]);

  const [timAnh, setTimAnh] = useState('');
  const [kindAnh, setKindAnh] = useState<MemberMediaKind | 'tat-ca'>('tat-ca');
  const dsAnh = useMemo(
    () => locKhoAnh(p.media, p.members, timAnh, kindAnh),
    [p.media, p.members, timAnh, kindAnh]);
  const dsKyUc = useMemo(
    () => locKyUc(p.stories, p.members, timAnh), [p.stories, p.members, timAnh]);

  const [lichSu, setLichSu] = useState<MemberChange[] | null>(null);
  const [lichSuCo, setLichSuCo] = useState(true);
  const [timLs, setTimLs] = useState('');
  const [nguonLs, setNguonLs] = useState('tat-ca');
  useEffect(() => {
    if (!p.open || muc !== 'lich-su' || lichSu !== null) return;
    let huy = false;
    p.fetchChangeHistory({ limit: 500 }).then((r) => {
      if (huy) return;
      setLichSu(r.rows);
      setLichSuCo(r.available);
    }).catch(() => { if (!huy) { setLichSu([]); setLichSuCo(false); } });
    return () => { huy = true; };
  }, [p, muc, lichSu]);
  const dsLs = useMemo(
    () => locLichSu(lichSu ?? [], p.members, timLs, nguonLs),
    [lichSu, p.members, timLs, nguonLs]);

  const [anBan, setAnBan] = useState<AnBan[] | null>(null);
  const [anBanGhiChu, setAnBanGhiChu] = useState('');
  useEffect(() => {
    if (!p.open || muc !== 'in-an' || anBan !== null) return;
    let huy = false;
    (async () => {
      if (!supabase) {
        if (!huy) {
          setAnBan([]);
          setAnBanGhiChu('Chưa nối Supabase nên không lưu được lịch sử ấn bản.');
        }
        return;
      }
      const { data, error } = await supabase
        .from('print_editions')
        .select('id, created_at, scope_kind, scope_label, people_count, file_name')
        .order('created_at', { ascending: false })
        .limit(50);
      if (huy) return;
      if (error) {
        setAnBan([]);
        setAnBanGhiChu('Chưa đọc được lịch sử ấn bản (bảng print_editions có thể chưa có).');
      } else {
        setAnBan((data ?? []) as AnBan[]);
        setAnBanGhiChu('');
      }
    })();
    return () => { huy = true; };
  }, [p.open, muc, anBan]);

  if (!p.open) return null;

  const tab = (ma: MucHoSo, nhan: string, Icon: typeof BadgeCheck) => (
    <button key={ma} type="button" onClick={() => setMuc(ma)}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-bold cursor-pointer border ${
        muc === ma ? 'bg-red-900 text-amber-50 border-red-900'
          : 'bg-white text-red-900 border-amber-300 hover:bg-amber-50'}`}>
      <Icon className="w-4 h-4" /> {nhan}
    </button>
  );
  const oNhap = 'w-full rounded-lg border border-amber-300 px-3 py-2 text-sm font-normal';
  const nutChinh = 'px-4 py-2 rounded-full bg-red-900 text-amber-50 text-sm font-bold cursor-pointer';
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
  const nguoiTheoId = new Map(p.members.map((m) => [m.id, m]));

  return (
    <div className="fixed inset-0 z-50 bg-[#fdf8ef] overflow-y-auto">
      <div className="max-w-5xl mx-auto px-3 sm:px-5 pb-16">
        <div className="sticky top-0 z-10 bg-[#fdf8ef]/95 backdrop-blur pt-3 pb-2 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {tab('xac-nhan', 'Xác nhận cả họ', BadgeCheck)}
            {tab('kho-anh', 'Ảnh & ký ức', Images)}
            {tab('lich-su', 'Lịch sử thay đổi', History)}
            {tab('in-an', 'Xuất JPEG & ấn bản', Printer)}
          </div>
          <NutDongTron onClick={p.onClose} nen="sang" />
        </div>

        <h2 className="flex items-center gap-2 font-extrabold text-xl text-red-900">
          <BadgeCheck className="w-6 h-6" /> Hồ sơ & xác nhận
        </h2>
        <p className="text-xs text-stone-500 mt-1">
          Số liệu từ dữ liệu thật của họ. Thêm/sửa ảnh đại diện, ảnh tư liệu, ký ức
          lời kể: bấm tên người để mở chi tiết. Bốn luồng in giữ nguyên, trang này
          chỉ mở hộp In ấn sẵn có.
        </p>

        {muc === 'xac-nhan' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">
                Xác nhận cả họ từng người: {tkXn.daXacNhan}/{tkXn.tong} ({tkXn.phanTram}%)
              </h3>
              <div className="mt-3 h-3 rounded-full bg-stone-200 overflow-hidden">
                <div className="h-full bg-emerald-600" style={{ width: `${tkXn.phanTram}%` }} />
              </div>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {theSo(tkXn.daXacNhan, 'Đã xác nhận')}
                {theSo(tkXn.chua, 'Chưa xác nhận')}
                {theSo(tkXn.choDuyet, 'Chờ Admin duyệt')}
                {theSo(tkXn.tranhChap, 'Tranh chấp')}
                {theSo(tkXn.luotDung, 'Lượt bấm Đúng')}
                {theSo(tkXn.luotSai, 'Lượt bấm Sai')}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={nutChinh}
                  onClick={() => { p.onClose(); p.onMoDanhSachXacNhan(); }}>
                  Mở danh sách xác nhận
                </button>
                {(p.role === 'admin' || p.role === 'member') && (
                  <button type="button" className={nutChinh}
                    onClick={() => { p.onClose(); p.onMoTienDoXacNhan(); }}>
                    Tiến độ xác nhận theo chi
                  </button>
                )}
              </div>
            </section>

            <section className={the}>
              <div className="grid sm:grid-cols-[1fr_180px_130px] gap-2">
                <input value={timXn} onChange={(e) => setTimXn(e.target.value)}
                  placeholder="Tìm theo tên, biệt danh, mã, người xác nhận… (không cần dấu)"
                  className={oNhap} />
                <select value={locXn} className={oNhap}
                  onChange={(e) => setLocXn(e.target.value as XacNhanStatus | 'tat-ca')}>
                  <option value="tat-ca">Mọi trạng thái</option>
                  {(Object.keys(XAC_NHAN_LABELS) as XacNhanStatus[]).map((st) => (
                    <option key={st} value={st}>{XAC_NHAN_LABELS[st]}</option>
                  ))}
                </select>
                <select value={doiXn} className={oNhap}
                  onChange={(e) => setDoiXn(Number(e.target.value))}>
                  <option value={0}>Mọi đời</option>
                  {Array.from({ length: doiLonNhat }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>Đời {d}</option>
                  ))}
                </select>
              </div>
              <p className="mt-2 text-sm text-stone-600">
                Tìm thấy {dsXn.length} người{dsXn.length > 200 ? ' (hiện 200 người đầu)' : ''}.
              </p>
              <ul className="mt-2 divide-y divide-stone-100">
                {dsXn.slice(0, 200).map((m) => {
                  const l = luot.get(m.id);
                  return (
                    <li key={m.id} className="py-2 flex flex-wrap items-baseline gap-x-3 text-sm">
                      {nutTen(m)}
                      <span className="text-stone-600">Đời {m.doi}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${MAU_XAC_NHAN[m.xac_nhan]}`}>
                        {XAC_NHAN_LABELS[m.xac_nhan]}
                      </span>
                      {l && <span className="text-xs text-stone-500">Đúng {l.dung} · Sai {l.sai}</span>}
                      {m.xac_nhan_boi && (
                        <span className="ml-auto text-xs text-stone-500">
                          {m.xac_nhan_boi}{m.xac_nhan_luc ? ` · ${dinhDangNgay(m.xac_nhan_luc)}` : ''}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}

        {muc === 'kho-anh' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">Kho ảnh & ký ức của họ</h3>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {theSo(tkAnh.avatar, 'Ảnh đại diện')}
                {theSo(`${tkAnh.nguoiCoAnhDaiDien}/${tkAnh.tongNguoi}`, 'Người có ảnh đại diện')}
                {theSo(tkAnh.photo, 'Ảnh tư liệu')}
                {theSo(tkAnh.mo, 'Ảnh mộ / bia mộ')}
                {theSo(tkAnh.audio, 'Ghi âm')}
                {theSo(tkAnh.kyUc, 'Bài ký ức / lời kể')}
                {theSo(tkAnh.kyUcCoGhiAm, 'Ký ức có ghi âm')}
              </div>
              <div className="mt-4 grid sm:grid-cols-[1fr_180px] gap-2">
                <input value={timAnh} onChange={(e) => setTimAnh(e.target.value)}
                  placeholder="Tìm theo tên người, chú thích, nội dung ký ức… (không cần dấu)"
                  className={oNhap} />
                <select value={kindAnh} className={oNhap}
                  onChange={(e) => setKindAnh(e.target.value as MemberMediaKind | 'tat-ca')}>
                  <option value="tat-ca">Mọi loại ảnh</option>
                  {(Object.keys(NHAN_KIND_ANH) as MemberMediaKind[]).map((k) => (
                    <option key={k} value={k}>{NHAN_KIND_ANH[k]}</option>
                  ))}
                </select>
              </div>
            </section>

            <section className={the}>
              <h3 className="font-extrabold text-red-900 flex items-center gap-2">
                <ImageIcon className="w-5 h-5" /> Ảnh ({dsAnh.length})
              </h3>
              {dsAnh.length === 0
                ? <p className="mt-2 text-sm text-stone-600">Chưa có ảnh nào khớp.</p>
                : (
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {dsAnh.slice(0, 120).map((x) => {
                      const nguoi = nguoiTheoId.get(x.member_id);
                      return (
                        <figure key={x.id} className="rounded-xl border border-stone-200 overflow-hidden">
                          {x.kind === 'audio'
                            ? <audio controls src={x.url} className="w-full p-2" />
                            : <img src={x.url} alt={x.caption || x.tenNguoi}
                                className="w-full h-32 object-cover" loading="lazy" />}
                          <figcaption className="p-2 text-xs">
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                              {NHAN_KIND_ANH[x.kind]}
                            </span>{' '}
                            {nguoi ? nutTen(nguoi) : <strong>{x.tenNguoi}</strong>}
                            {x.doi > 0 && <span className="text-stone-500"> · Đời {x.doi}</span>}
                            {x.caption && <div className="text-stone-600 mt-0.5">{x.caption}</div>}
                          </figcaption>
                        </figure>
                      );
                    })}
                  </div>
                )}
              {dsAnh.length > 120 && (
                <p className="mt-2 text-xs text-stone-500">Hiện 120 ảnh đầu, gõ tìm để thu hẹp.</p>
              )}
            </section>

            <section className={the}>
              <h3 className="font-extrabold text-red-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5" /> Ký ức / lời kể ({dsKyUc.length})
              </h3>
              {dsKyUc.length === 0
                ? <p className="mt-2 text-sm text-stone-600">Chưa có bài ký ức nào khớp.</p>
                : (
                  <ul className="mt-3 space-y-3">
                    {dsKyUc.slice(0, 100).map((s) => {
                      const nguoi = nguoiTheoId.get(s.member_id);
                      return (
                        <li key={s.id} className="rounded-xl border border-stone-200 p-3">
                          <div className="flex flex-wrap items-baseline gap-2 text-sm">
                            <strong className="text-stone-900">{s.title || '(không tiêu đề)'}</strong>
                            {nguoi ? nutTen(nguoi) : <span>{s.tenNguoi}</span>}
                            {s.doi > 0 && <span className="text-stone-500">Đời {s.doi}</span>}
                            <span className="ml-auto text-xs text-stone-500">
                              {dinhDangNgay(s.created_at)}
                            </span>
                          </div>
                          {s.content && (
                            <p className="mt-1 text-sm text-stone-700 whitespace-pre-wrap">{s.content}</p>
                          )}
                          {s.audio_url && <audio controls src={s.audio_url} className="mt-2 w-full" />}
                        </li>
                      );
                    })}
                  </ul>
                )}
            </section>
          </>
        )}

        {muc === 'lich-su' && (
          <section className={the}>
            <h3 className="font-extrabold text-red-900">Lịch sử thay đổi</h3>
            {lichSu === null
              ? <p className="mt-2 text-sm text-stone-600">Đang đọc nhật ký…</p>
              : !lichSuCo
                ? (
                  <p className="mt-2 text-sm text-amber-700">
                    Chưa đọc được nhật ký thay đổi (chưa nối Supabase, bảng nhật ký
                    chưa có, hoặc vai trò hiện tại chưa được xem).
                  </p>
                )
                : (
                  <>
                    <div className="mt-3 grid sm:grid-cols-[1fr_200px] gap-2">
                      <input value={timLs} onChange={(e) => setTimLs(e.target.value)}
                        placeholder="Tìm theo tên người, trường sửa, giá trị, người sửa…"
                        className={oNhap} />
                      <select value={nguonLs} className={oNhap}
                        onChange={(e) => setNguonLs(e.target.value)}>
                        <option value="tat-ca">Mọi nguồn sửa</option>
                        {Object.entries(CHANGE_SOURCE_LABELS).map(([ma, nhan]) => (
                          <option key={ma} value={ma}>{nhan}</option>
                        ))}
                      </select>
                    </div>
                    <p className="mt-2 text-sm text-stone-600">
                      {dsLs.length} dòng nhật ký gần nhất khớp
                      {dsLs.length > 200 ? ' (hiện 200 dòng đầu)' : ''}.
                    </p>
                    <ul className="mt-2 divide-y divide-stone-100">
                      {dsLs.slice(0, 200).map((r) => {
                        const nguoi = nguoiTheoId.get(r.member_id);
                        return (
                          <li key={r.id} className="py-2 text-sm">
                            <div className="flex flex-wrap items-baseline gap-x-3">
                              {nguoi ? nutTen(nguoi) : <strong>{r.tenNguoi}</strong>}
                              <span className="text-stone-600">{r.field}</span>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                                {CHANGE_SOURCE_LABELS[r.source as keyof typeof CHANGE_SOURCE_LABELS] ?? r.source}
                              </span>
                              <span className="ml-auto text-xs text-stone-500">
                                {dinhDangNgay(r.created_at)}
                              </span>
                            </div>
                            <div className="text-xs text-stone-600 mt-0.5 break-words">
                              {r.old_value ?? '(trống)'} → {r.new_value ?? '(trống)'}
                              {r.changed_by && <> · sửa bởi {r.changed_by}</>}
                              {r.confirmed_by && <> · xác nhận: {r.confirmed_by}</>}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
          </section>
        )}

        {muc === 'in-an' && (
          <>
            <section className={the}>
              <h3 className="font-extrabold text-red-900">Xuất JPEG theo từng luồng in</h3>
              <p className="mt-1 text-sm text-stone-600">
                Bốn luồng in giữ nguyên như đã chốt. Bấm nút dưới để mở hộp In ấn
                sẵn có, chọn luồng rồi tải ảnh JPEG hoặc PDF ở đó.
              </p>
              <ul className="mt-3 space-y-2">
                {LUONG_IN_JPEG.map((l) => (
                  <li key={l.ma} className="rounded-xl border border-stone-200 p-3 text-sm">
                    <strong className="text-red-900">{l.ten}</strong>
                    <div className="text-stone-600">{l.moTa}</div>
                  </li>
                ))}
              </ul>
              <button type="button" className={`${nutChinh} mt-4`}
                onClick={() => { p.onClose(); p.onMoInAn(); }}>
                <Printer className="w-4 h-4 inline mr-1" /> Mở In ấn gia phả
              </button>
            </section>

            <section className={the}>
              <h3 className="font-extrabold text-red-900">Lịch sử ấn bản</h3>
              <p className="mt-1 text-sm text-stone-600">
                Mỗi lần tải ảnh in, app lưu một ấn bản (ngày in, phạm vi, số người)
                để lần in sau đối chiếu.
              </p>
              {anBanGhiChu && <p className="mt-2 text-sm text-amber-700">{anBanGhiChu}</p>}
              {anBan === null
                ? <p className="mt-2 text-sm text-stone-600">Đang đọc lịch sử ấn bản…</p>
                : anBan.length === 0
                  ? <p className="mt-2 text-sm text-stone-600">Chưa có ấn bản nào.</p>
                  : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-stone-500 border-b border-stone-200">
                            <th className="py-1.5 pr-2 font-semibold">Ngày in</th>
                            <th className="py-1.5 pr-2 font-semibold">Phạm vi</th>
                            <th className="py-1.5 pr-2 font-semibold">Số người</th>
                            <th className="py-1.5 font-semibold">Tên file</th>
                          </tr>
                        </thead>
                        <tbody>
                          {anBan.map((e) => (
                            <tr key={e.id} className="border-b border-stone-100">
                              <td className="py-1.5 pr-2 whitespace-nowrap">
                                {dinhDangNgay(e.created_at)}
                              </td>
                              <td className="py-1.5 pr-2">{e.scope_label}</td>
                              <td className="py-1.5 pr-2">{e.people_count}</td>
                              <td className="py-1.5 text-stone-500 break-all">{e.file_name}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
