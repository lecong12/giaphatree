// Thẻ "Phả đồ một tờ" — luồng in thứ tư (29/12/2026): một tờ ngang
// toàn họ kiểu mẫu họ Phan Viết, nền khung Word anh Lê gửi, vợ chồng
// chung ô, đời 1–5 ô ngang, đời 6+ ô dọc tô màu theo 4 phái.
// Ba luồng in cũ không đổi.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import type { AppSettings, Member } from '../../../types/genealogy';
import { downloadBlob } from '../../../utils/printExport';
import { membersForPrint } from '../../../utils/printVisibility';
import { FONT_PLAYFAIR_B64, FONT_THUPHAP_B64, giaiMaB64, napFontChuIn } from '../../../utils/printAssets';
import { PdfCtx, docTtf, ghiPdf, type AnhJpeg } from '../ban-in-vr6/pdfVector';
import { KHO_MOT_TO, KHO_MOT_TO_MAC_DINH, xepMotTo, type KhoMotTo } from './xepMotTo';
import { veMotTo } from './veMotTo';

interface Props { members: Member[]; settings?: AppSettings }
// v2 (15:12 30/12/2026): khổ mặc định nén 176x400 -> 160x400,
// đổi khóa để khổ cũ đã lưu không đè mặc định mới.
const KEY_KHO = 'gia_pha_mot_to_kho_v3'; // v3 16:20 mặc định 176x480
const bcCache = new WeakMap<Member[], Map<string, ReturnType<typeof xepMotTo>>>();
const mb = (n: number) => `${(n / 1048576).toFixed(1).replace('.', ',')}MB`;
const doi = () => new Promise<void>((r) => setTimeout(r, 30));

function taiAnh(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
// Đệm asset + bố cục theo dữ liệu/khổ (anh Lê 22:41: chuyển qua
// chuyển lại giữa các luồng in hay treo trang — mỗi lần vào lại thẻ
// này trước đây giải mã lại nền base64 lớn và xếp lại cây từ đầu).
let assetCache: ReturnType<typeof taiAssetGoc> | null = null;
function taiAsset() {
  assetCache ??= taiAssetGoc().catch((e) => { assetCache = null; throw e; });
  return assetCache;
}
async function taiAssetGoc() {
  const { NEN_MOT_TO_WEBP_B64, DEN_LONG_PNG_B64, TRUC_PNG_B64 } = await import('./nenMotTo');
  const tuB64 = async (b64: string, type: string) => {
    const url = URL.createObjectURL(new Blob([giaiMaB64(b64) as BlobPart], { type }));
    try { return await taiAnh(url); } finally { URL.revokeObjectURL(url); }
  };
  const [nen, denLong, truc] = await Promise.all([
    tuB64(NEN_MOT_TO_WEBP_B64, 'image/webp'),
    tuB64(DEN_LONG_PNG_B64, 'image/png'),
    tuB64(TRUC_PNG_B64, 'image/png'),
  ]);
  return { nen, denLong, truc };
}
async function anhJpeg(
  img: HTMLImageElement,
  nen?: { anh: HTMLImageElement; fx: number; fy: number; fw: number; fh: number } | null,
): Promise<AnhJpeg> {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d')!;
  // Lót đúng vùng nền khung tại vị trí đặt ảnh (đèn lồng/trúc PNG
  // trong suốt, PDF chỉ nhúng JPEG) — trước lót một màu giấy phẳng
  // nên lộ ô chữ nhật khác tông nền trong PDF thật.
  if (nen) {
    ctx.drawImage(nen.anh,
      nen.fx * nen.anh.naturalWidth, nen.fy * nen.anh.naturalHeight,
      nen.fw * nen.anh.naturalWidth, nen.fh * nen.anh.naturalHeight,
      0, 0, c.width, c.height);
  } else { ctx.fillStyle = '#fbf3cf'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(img, 0, 0);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.92));
  const out = { jpeg: new Uint8Array(await blob!.arrayBuffer()), width: c.width, height: c.height };
  c.width = 0; c.height = 0;
  return out;
}
async function taiFont() {
  const r = await fetch('/fonts/BarlowCondensed-SemiBold.ttf');
  if (!r.ok) throw new Error('Chưa tải được font in, thử lại');
  return {
    'Barlow Condensed': docTtf(new Uint8Array(await r.arrayBuffer()), 'BarlowCondensed-SemiBold'),
    'Playfair Display': docTtf(giaiMaB64(FONT_PLAYFAIR_B64), 'PlayfairDisplay-ExtraBold'),
    'HL Thu Phap': docTtf(giaiMaB64(FONT_THUPHAP_B64), 'HLThuPhap'),
  };
}

export function PhaDoMotTo({ members, settings }: Props) {
  const [khoId, setKhoId] = useState(() => localStorage.getItem(KEY_KHO) ?? KHO_MOT_TO_MAC_DINH.id);
  const kho: KhoMotTo = KHO_MOT_TO.find((x) => x.id === khoId) ?? KHO_MOT_TO_MAC_DINH;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bc = useMemo(() => {
    let theoKho = bcCache.get(members);
    if (!theoKho) { theoKho = new Map(); bcCache.set(members, theoKho); }
    let hit = theoKho.get(kho.id);
    if (!hit) { hit = xepMotTo(membersForPrint(members), kho); theoKho.set(kho.id, hit); }
    return hit;
  }, [members, kho]);

  useEffect(() => {
    let huy = false;
    setMsg((m) => (m.startsWith('Đã tải') || m.startsWith('Không') ? m : 'Đang vẽ xem trước…'));
    (async () => {
      const [asset] = await Promise.all([taiAsset(), napFontChuIn().catch(() => undefined)]);
      // Nhường luồng chính một nhịp để chuyển thẻ hiện ngay, rồi mới vẽ.
      await doi();
      if (huy || !canvasRef.current) return;
      const c = canvasRef.current;
      c.width = 1500; c.height = Math.round(1500 * kho.hMm / kho.wMm);
      const ctx = c.getContext('2d')!;
      ctx.scale(1500 / kho.wMm, 1500 / kho.wMm);
      veMotTo(ctx, bc, asset, { tenHo: settings?.ten_ho });
      if (!huy) setMsg((m) => (m === 'Đang vẽ xem trước…' ? '' : m));
    })();
    return () => { huy = true; };
  }, [bc, kho, settings?.ten_ho]);

  const taiPdf = async () => {
    setBusy(true); setMsg('Đang tạo PDF Phả đồ một tờ…'); await doi();
    try {
      const [fonts, asset] = await Promise.all([taiFont(), taiAsset()]);
      const anh = {
        nen: asset.nen ? await anhJpeg(asset.nen) : null,
        denLong: asset.denLong ? await anhJpeg(asset.denLong,
          asset.nen ? { anh: asset.nen, fx: 0.066, fy: 0.622, fw: 0.020, fh: 0.075 } : null) : null,
        truc: asset.truc ? await anhJpeg(asset.truc,
          asset.nen ? { anh: asset.nen, fx: 0.908, fy: 0.820, fw: 0.044, fh: 0.102 } : null) : null,
      };
      const ctx = new PdfCtx(kho.wMm, kho.hMm, fonts, 'Barlow Condensed');
      veMotTo(ctx, bc, anh, { tenHo: settings?.ten_ho });
      const pdf = await ghiPdf(ctx, undefined, `Pha do mot to ${kho.label}`);
      const blob = new Blob([pdf as BlobPart], { type: 'application/pdf' });
      const ten = `pha-do-mot-to-${kho.id}.pdf`;
      downloadBlob(blob, ten);
      setMsg(`Đã tải ${ten} (${mb(blob.size)}, ${bc.tongNguoi} người, trang PDF đúng khổ ${kho.label}, in 100%).`);
    } catch (err: unknown) {
      setMsg(`Không tạo được PDF: ${err instanceof Error ? err.message : 'lỗi không rõ.'}`);
    } finally { setBusy(false); }
  };
  const taiJpeg = async () => {
    setBusy(true); setMsg('Đang vẽ ảnh JPEG…'); await doi();
    try {
      const [asset] = await Promise.all([taiAsset(), napFontChuIn().catch(() => undefined)]);
      const c = document.createElement('canvas');
      c.width = 4500; c.height = Math.round(4500 * kho.hMm / kho.wMm);
      const ctx = c.getContext('2d')!;
      ctx.scale(4500 / kho.wMm, 4500 / kho.wMm);
      veMotTo(ctx, bc, asset, { tenHo: settings?.ten_ho });
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.95));
      if (!blob) throw new Error('Không nén được ảnh JPEG');
      const ten = `pha-do-mot-to-${kho.id}.jpg`;
      downloadBlob(blob, ten);
      setMsg(`Đã tải ${ten} (4500×${c.height}px, ${mb(blob.size)}, ${bc.tongNguoi} người).`);
    } catch (err: unknown) {
      setMsg(`Không tạo được ảnh: ${err instanceof Error ? err.message : 'lỗi không rõ.'}`);
    } finally { setBusy(false); }
  };
  const nut = 'px-3 py-1.5 rounded-lg border-2 border-red-800 text-red-800 hover:bg-red-50 disabled:opacity-50 text-sm font-bold inline-flex items-center gap-1 cursor-pointer';
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3">
      <div className="font-bold text-sm text-stone-800">Phả đồ một tờ (toàn họ một bức tranh)</div>
      <p className="text-xs text-stone-600 mt-1">
        Một tờ ngang treo nhà thờ họ: nền khung cuốn thư + rồng chầu + câu đối đỏ, vợ chồng chung ô,
        đời 1–5 ô ngang, đời 6 trở xuống ô dọc tô màu theo 4 phái. {bc.tongNguoi} người
        {bc.chuaNoi.length > 0 && ` (gồm ${bc.chuaNoi.length} ô chưa nối ở chân tranh)`},
        chữ ô dọc nhỏ nhất khoảng {bc.coChuDocMm.toFixed(1).replace('.', ',')}mm ở khổ này.
      </p>
      <label className="text-sm text-stone-700 mt-2 flex flex-wrap items-center gap-2">
        Khổ tranh
        <select
          value={khoId} disabled={busy}
          onChange={(e) => { setKhoId(e.target.value); localStorage.setItem(KEY_KHO, e.target.value); }}
          className="min-h-[36px] px-2 py-1 border border-stone-300 rounded-lg bg-white text-sm"
          aria-label="Khổ Phả đồ một tờ"
        >
          {KHO_MOT_TO.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <canvas ref={canvasRef} className="w-full h-auto block mt-2 rounded-lg border border-stone-200" />
      <div className="flex flex-wrap gap-2 mt-2">
        <button type="button" onClick={taiPdf} disabled={busy} className={nut}>
          <Download className="w-4 h-4" /> Tải PDF đúng khổ
        </button>
        <button type="button" onClick={taiJpeg} disabled={busy} className={nut}>
          <Download className="w-4 h-4" /> Tải ảnh JPEG
        </button>
      </div>
      {msg && <div className="text-sm text-stone-700 mt-2">{msg}</div>}
    </div>
  );
}
