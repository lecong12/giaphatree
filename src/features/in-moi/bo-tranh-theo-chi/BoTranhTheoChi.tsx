// Lệnh 060 — thẻ "Bộ tranh theo phái (họ đông người)" trong mục Kiểu in mới.
// Họ vừa một tờ 120×240 thì thẻ chỉ nhắc dùng Bản in 120×240 mới. Họ quá
// đông: bấm "Chia bộ tranh" ra tờ tổng + mỗi chi một tờ, tải PDF từng tờ.
// Các thẻ in cũ không đổi; CacKieuInMoi chỉ thêm một dòng gắn thẻ này.
import { useMemo, useState } from 'react';
import { Download, Layers } from 'lucide-react';
import type { AppSettings, Member } from '../../../types/genealogy';
import { downloadBlob } from '../../../utils/printExport';
import { KHUNG_IN_CO_SAN_CHU } from '../../../utils/posterLayout';
import { DUONG_NEN_HOA_VAN } from '../../../utils/posterDraw';
import { VR6 } from '../ban-in-vr6/kieuVr6';
import { PdfCtx, docTtf, ghiPdf, type AnhJpeg } from '../ban-in-vr6/pdfVector';
import { chiaBoTranh, DOI_PHAI_MAC_DINH, nhanKho, type BoTranh, type ToTranh } from './chiaBoTranh';
import { veTo, xepTo } from './veToTranh';
import { tenDep } from '../../../utils/lineage';
import { FONT_THUPHAP_B64, FONT_PLAYFAIR_B64, giaiMaB64 } from '../../../utils/printAssets';
import { tinhInTrongWorker } from '../../../components/print/printWorkerClient';

interface Props {
  members: Member[];
  settings?: AppSettings;
  calligraphyLeft?: string;
  calligraphyRight?: string;
}

// Dùng chung tên người lập / thu thập với thẻ Bản in 120×240 mới.
const KEY_LAP = 'gia_pha_vr6_nguoi_lap';
// Đời bắt đầu chia chi họ chọn (rỗng = tự động), lưu trên máy.
const KEY_DOI_CHIA = 'gia_pha_bo_tranh_doi_chia';
const KEY_THU = 'gia_pha_vr6_nguoi_thu_thap';
// Khung trống chữ cuốn thư nhúng base64 (khungCuonThuTrong.ts, khôi
// phục từ khung gốc, hình nguyên vẹn): Bộ tranh bỏ tiêu đề "GIA PHẢ
// DÒNG TỘC" mà không phủ mảng giấy lúc chạy — mảng phủ làm phình đoạn
// giữa, vệt trắng miếng dán hai mép cuốn thư.
const mb = (n: number) => `${(n / 1048576).toFixed(1).replace('.', ',')}MB`;
const doi = () => new Promise<void>((r) => setTimeout(r, 30)); // nhường giao diện vẽ chữ "Đang…"

function taiAnh(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
async function anhJpeg(img: HTMLImageElement): Promise<AnhJpeg> {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d')!.drawImage(img, 0, 0);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
  const out = { jpeg: new Uint8Array(await blob!.arrayBuffer()), width: c.width, height: c.height };
  c.width = 0; c.height = 0;
  return out;
}
async function taiKhungJpeg(): Promise<AnhJpeg | null> {
  const { KHUNG_CUON_THU_TRONG_B64 } = await import('../../../utils/khungCuonThuTrong');
  const blob = new Blob([giaiMaB64(KHUNG_CUON_THU_TRONG_B64) as BlobPart], { type: 'image/webp' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await taiAnh(url);
    return img ? await anhJpeg(img) : null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
/** Nền chìm hoa sen vàng như app (29/12/2026): cùng asset hoa văn gốc
 *  của hai bản in chính, lát mờ dưới khung cho từng tờ Bộ tranh. */
async function taiNenHoaVanJpeg(): Promise<AnhJpeg | null> {
  const img = await taiAnh(DUONG_NEN_HOA_VAN);
  return img ? anhJpeg(img) : null;
}
async function taiFont() {
  const [cond, semi] = await Promise.all(
    ['/fonts/BarlowCondensed-SemiBold.ttf', '/fonts/BarlowSemiCondensed-SemiBold.ttf'].map(async (u) => {
      const r = await fetch(u);
      if (!r.ok) throw new Error('Chưa tải được font in, thử lại');
      return new Uint8Array(await r.arrayBuffer());
    }),
  );
  return {
    'Barlow Condensed': docTtf(cond, 'BarlowCondensed-SemiBold'),
    'Barlow Semi Condensed': docTtf(semi, 'BarlowSemiCondensed-SemiBold'),
    // Câu đối thư pháp tiếng Việt + tiêu đề cuốn thư: thiếu hai font này
    // PdfCtx rơi về Barlow, mất nét thư pháp (lỗi người dùng báo 28/12).
    'Playfair Display': docTtf(giaiMaB64(FONT_PLAYFAIR_B64), 'PlayfairDisplay-ExtraBold'),
    'HL Thu Phap': docTtf(giaiMaB64(FONT_THUPHAP_B64), 'HLThuPhap'),
  };
}

export function BoTranhTheoChi({ members, settings, calligraphyLeft, calligraphyRight }: Props) {
  const [bo, setBo] = useState<BoTranh | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  // Họ Lê Công chia 4 phái từ Đời 5 nên mặc định chọn Đời 5; đổi sang
  // "Tự động" thì app tự tìm đời tổng lớn nhất còn vừa (ít tờ hơn).
  const [doiChia, setDoiChia] = useState<string>(() => localStorage.getItem(KEY_DOI_CHIA) ?? String(DOI_PHAI_MAC_DINH));
  const maxDoi = useMemo(() => members.reduce((a, m) => Math.max(a, m.doi || 0), 0), [members]);

  const chia = async () => {
    setBusy(true);
    setMsg('Đang chia bộ tranh… (họ đông có thể mất 1–2 phút trên điện thoại, đừng tắt màn hình)');
    await doi();
    try {
      const t0 = Date.now();
      // Chia trong Worker: họ 1.000 người mất vài giây, chạy trên
      // luồng chính làm treo trang (30/12/2026).
      const kq = await tinhInTrongWorker<BoTranh>('chia-bo-tranh', {
        members, doiChia: doiChia ? Number(doiChia) : undefined,
      }).catch(() => chiaBoTranh(members, doiChia ? { doiChia: Number(doiChia) } : {}));
      setBo(kq);
      setMsg(`Chia xong sau ${Math.max(1, Math.round((Date.now() - t0) / 1000))} giây.`);
    } catch (err: unknown) {
      setMsg(`Không chia được: ${err instanceof Error ? err.message : 'lỗi không rõ.'}`);
    } finally {
      setBusy(false);
    }
  };

  const taoPdf = async (to: ToTranh, stt: number, fonts: Awaited<ReturnType<typeof taiFont>>, khung: AnhJpeg | null, nenHoaVanImg: AnhJpeg | null) => {
    const layout = xepTo(to.thanhVien, to.wMm, to.hMm);
    const ctx = new PdfCtx(to.wMm, to.hMm, fonts, VR6.uiFamily);
    veTo(ctx, layout, to.thanhVien, khung, {
      khungCoSanChu: KHUNG_IN_CO_SAN_CHU,
      ten_ho: settings?.ten_ho,
      cau_doi_trai: settings?.cau_doi_trai || calligraphyLeft,
      cau_doi_phai: settings?.cau_doi_phai || calligraphyRight,
      nguoiLap: localStorage.getItem(KEY_LAP) ?? '',
      nguoiThuThap: localStorage.getItem(KEY_THU) ?? '',
      ngay: new Date(),
      nenHoaVanImg,
    }, to.nhan);
    const pdf = await ghiPdf(ctx, undefined, `Gia pha ${nhanKho(to.wMm, to.hMm)} - ${to.nhan}`);
    const blob = new Blob([pdf as BlobPart], { type: 'application/pdf' });
    const ten = `bo-tranh-${String(stt).padStart(2, '0')}-${to.tenFile}.pdf`;
    downloadBlob(blob, ten);
    return { ten, size: blob.size };
  };

  const tai = async (chiSo: number[]) => {
    if (!bo) return;
    setBusy(true);
    try {
      setMsg('Đang tải font và khung in…');
      await doi();
      const [fonts, khung, nenHoaVanImg] = await Promise.all([taiFont(), taiKhungJpeg(), taiNenHoaVanJpeg()]);
      const da: string[] = [];
      for (const i of chiSo) {
        setMsg(`Đang tạo PDF tờ ${i + 1}/${bo.to.length}: ${bo.to[i].nhan}…`);
        await doi();
        const r = await taoPdf(bo.to[i], i + 1, fonts, khung, nenHoaVanImg);
        da.push(`${r.ten} (${mb(r.size)})`);
      }
      setMsg(`Đã tải ${da.length} tờ: ${da.join(', ')}.`);
    } catch (err: unknown) {
      setMsg(`Không tạo được PDF: ${err instanceof Error ? err.message : 'lỗi không rõ.'}`);
    } finally {
      setBusy(false);
    }
  };

  const vuaMotTo = bo && bo.doiTong >= bo.maxDoi;
  const nut = 'px-3 py-1.5 rounded-lg border-2 border-red-800 text-red-800 hover:bg-red-50 disabled:opacity-50 text-sm font-bold inline-flex items-center gap-1 cursor-pointer';

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3 flex flex-col sm:col-span-2">
      <div className="font-bold text-sm text-stone-800">Bộ tranh theo phái (họ đông người)</div>
      <p className="text-xs text-stone-600 mt-1">
        Họ quá đông để vừa một tờ 120×240: in một tờ tổng tới đời còn vừa, cộng mỗi phái một tờ có đường lên tổ
        (các cụ trực hệ từ Đời 1). Một phái in gọn trong một tờ: phái đông thì tờ của phái đó khổ lớn hơn
        (135×420…) để ô ngang mở rộng, chữ vẫn rõ. Mỗi tờ là một file PDF đúng khổ ghi cạnh tên tờ.
      </p>
      <label className="text-sm text-stone-700 mt-2 flex flex-wrap items-center gap-2">
        Bắt đầu chia phái từ
        <select
          value={doiChia}
          disabled={busy}
          onChange={(e) => { setDoiChia(e.target.value); localStorage.setItem(KEY_DOI_CHIA, e.target.value); setBo(null); }}
          className="min-h-[36px] px-2 py-1 border border-stone-300 rounded-lg bg-white text-sm"
          aria-label="Đời bắt đầu chia phái"
        >
          <option value="">Tự động (đời lớn nhất còn vừa tờ tổng)</option>
          {Array.from({ length: Math.max(0, maxDoi - 2) }, (_, i) => i + 2).map((d) => (
            <option key={d} value={String(d)}>Đời {d} (mỗi suất đinh Đời {d} có cháu là một phái)</option>
          ))}
        </select>
      </label>
      <button type="button" onClick={chia} disabled={busy} className={`mt-2 self-start ${nut}`}>
        <Layers className="w-4 h-4" /> {bo ? 'Chia lại bộ tranh' : 'Chia bộ tranh'}
      </button>
      {bo && vuaMotTo && (
        <div className="text-sm text-stone-700 mt-2">Họ mình vừa một tờ 120×240 ({bo.tong} người), hãy dùng Bản in 120×240 mới.</div>
      )}
      {bo && !vuaMotTo && (
        <div className="mt-2 flex flex-col gap-1">
          <div className="text-sm text-stone-800">
            {bo.to.length} tờ cho {bo.tong} người.{' '}
            {bo.sot.length === 0
              ? 'Ai cũng có mặt trên ít nhất một tờ.'
              : `${bo.sot.length} người chưa có trên tờ nào (thường do chưa nối Cha): ${bo.sot.slice(0, 20).map((m) => `${tenDep(m)} (Đời ${m.doi})`).join(', ')}${bo.sot.length > 20 ? '…' : ''}`}
          </div>
          {bo.phai.length > 0 && (
            <div className="text-sm text-stone-800">
              Chia theo {bo.phai.length} phái từ Đời {bo.doiChia}: {bo.phai.map((p) => `${p.nhan} (${p.soNguoi} người, ${p.soTo} tờ)`).join(' · ')}.
            </div>
          )}
          <ol className="text-sm text-stone-700 flex flex-col gap-1">
            {bo.to.map((t, i) => (
              <li key={`${t.tenFile}-${i}`} className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-1">
                <span className="flex-1 min-w-[12rem]">{i + 1}. {t.nhan} — {t.thanhVien.length} người · khổ {nhanKho(t.wMm, t.hMm)}</span>
                <button type="button" onClick={() => tai([i])} disabled={busy} className={nut}>
                  <Download className="w-4 h-4" /> Tải PDF
                </button>
              </li>
            ))}
          </ol>
          <p className="text-xs text-stone-500 mt-1">Trên iPhone, iPad nên bấm Tải PDF từng tờ (Safari có thể chặn tải nhiều file liền).</p>
          <button type="button" onClick={() => tai(bo.to.map((_, i) => i))} disabled={busy}
            className="mt-1 self-start px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer">
            <Download className="w-4 h-4" /> Tải tất cả {bo.to.length} tờ
          </button>
        </div>
      )}
      {msg && <div className="text-sm text-stone-700 mt-2">{msg}</div>}
    </div>
  );
}
