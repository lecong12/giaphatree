import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, Printer, Download, Search, BookOpen, Image as ImageIcon, EyeOff, ChevronDown } from 'lucide-react';
import type { AppSettings, Member } from '../../types/genealogy';
import { checkStatsConsistency, computeDataStats } from '../../utils/dataRules.mjs';
import { supabase } from '../../lib/supabase';
import { FinalExportSection, type FinalExportReason } from './FinalExportSection';
import { isMobileOrIOS, MOBILE_EXPORT_WARNING } from '../../utils/device';
import {
  canvasToJpegBlob,
  countScopeMembers,
  downloadBlob,
  PRINT_EXPORT_FALLBACK_WIDTH,
  PRINT_EXPORT_WIDTH,
  filterMembersForScope,
  findNameMatches,
  hardPrintPlanInfo,
  khoTietKiemNhat,
  khoVuaCay,
  posterPlanInfo,
  renderHardPrintCanvas,
  renderHardPrintPdfVector,
  renderPosterCanvas,
  renderPosterPdfVector,
  renderPrintCanvas,
  type PrintScope,
  type PrintScopeKind,
} from '../../utils/printExport';
import { hiddenPrintRows } from '../../utils/printVisibility';
import { CacKieuInMoi } from '../../features/in-moi/CacKieuInMoi';
import { BoTranhTheoChi } from '../../features/in-moi/bo-tranh-theo-chi/BoTranhTheoChi';
import { PhaDoMotTo } from '../../features/in-moi/pha-do-mot-to/PhaDoMotTo';
import { POSTER_SIZES, posterSizeById, type PosterSizeId } from '../../utils/posterLayout';
import { ghiChuTiLePdf } from '../../utils/posterPdf';
import { huyTinhIn, LOI_HUY, tinhInTrongWorker } from './printWorkerClient';
import type { PosterLayout } from '../../utils/posterLayout';
import type { RowLayout } from '../../utils/posterRowLayout';

interface Props {
  open: boolean;
  onClose: () => void;
  members: Member[];
  settings?: AppSettings;
  /** Bản Nâng cấp: member_id → URL ảnh đại diện để in kèm trên ô. */
  avatarUrls?: Map<string, string>;
  /** Mục 4 xuất bản cuối: chỉ Admin; ghi lý do vào nhật ký + exports. */
  isAdmin?: boolean;
  editorName?: string;
  onEditorNameChange?: (name: string) => void;
  onLogFinalExport?: (reasons: FinalExportReason[], fileName: string) => Promise<void>;
  onOpenMember?: (member: Member) => void;
}

interface PrintEdition {
  id: string;
  created_at: string;
  scope_kind: string;
  scope_label: string;
  people_count: number;
  file_name: string;
}

// Phần in 3 lựa chọn ngang hàng ngay mục 1: bản in gia phả, phả đồ trực
// quan, Bộ tranh theo chi (28/12/2026: đưa Bộ tranh lên cạnh hai thẻ trên,
// không để ở mục Kiểu in mới cuối hộp). Lựa chọn 1 được chọn sẵn khi mở.
type PrintChoice = 'hard' | 'poster' | 'bo-tranh' | 'pha-do-mot-to';
const PRINT_CHOICES: { id: PrintChoice; title: string; desc: string; fileName: string }[] = [
  {
    id: 'hard',
    title: 'Xuất bản in gia phả',
    desc: 'Hàng ngang mỗi đời một hàng, line đỏ/xanh không chồng — in cứng treo nhà thờ họ',
    fileName: 'ban-in-gia-pha-120x240.jpg',
  },
  {
    id: 'poster',
    title: 'Xuất phả đồ trực quan',
    desc: 'Xếp theo cành, ô nền màu theo vai trò, có chú thích — xem trực quan',
    fileName: 'pha-do-truc-quan-120x240.jpg',
  },
  {
    id: 'bo-tranh',
    title: 'Bộ tranh theo phái',
    desc: 'Chia nhiều tờ 120×240: tờ tổng Đời 1–5 + mỗi phái từ Đời 5 tờ riêng, có đường lên tổ',
    fileName: 'bo-tranh-theo-phai.pdf',
  },
  {
    id: 'pha-do-mot-to',
    title: 'Phả đồ một tờ',
    desc: 'Toàn họ một bức tranh ngang: vợ chồng chung ô, màu theo 4 phái, nền cuốn thư rồng chầu',
    fileName: 'pha-do-mot-to.pdf',
  },
];

function formatEditionDate(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
    2,
    '0',
  )}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes(),
  ).padStart(2, '0')}`;
}

function formatMb(bytes: number): string {
  return `${(bytes / 1048576).toFixed(1).replace('.', ',')}MB`;
}

// Đệm phương án in + ảnh xem trước theo dữ liệu/luồng/khổ (anh Lê
// 22:41: chuyển qua chuyển lại giữa các luồng in hay treo trang vì
// tính lại nặng đồng bộ mỗi lần). Chỉ đệm kết quả, không đổi cách
// tính hay kết quả in của ba luồng cũ.
const planCache = new WeakMap<object, Map<string, { plan: string; goiY: ReturnType<typeof khoTietKiemNhat>; khoId: string }>>();
const previewCache = new WeakMap<object, Map<string, { canvas: HTMLCanvasElement; width: number; height: number; peopleCount: number }>>();
function cacheTheoMembers<T>(cache: WeakMap<object, Map<string, T>>, members: object) {
  let m = cache.get(members);
  if (!m) { m = new Map(); cache.set(members, m); }
  return m;
}

export function PrintModal({ open, onClose, members, settings, avatarUrls, isAdmin, editorName = '', onEditorNameChange, onLogFinalExport, onOpenMember }: Props) {
  const [scopeKind] = useState<PrintScopeKind>('poster');
  const [printChoice, setPrintChoice] = useState<PrintChoice>('hard');
  const [posterSizeId, setPosterSizeId] = useState<PosterSizeId>(
    () => posterSizeById(localStorage.getItem('gia_pha_kho_in') ?? undefined).id,
  );
  const posterSize = posterSizeById(posterSizeId);
  const posterOpts = { posterWmm: posterSize.wMm, posterHmm: posterSize.hMm };
  const [branchRootId, setBranchRootId] = useState<string>('');
  const [oneGenDoi, setOneGenDoi] = useState<number>(6);
  const [calligraphyLeft, setCalligraphyLeft] = useState(
    () => localStorage.getItem('gia_pha_thu_phap_trai') ?? '',
  );
  const [calligraphyRight, setCalligraphyRight] = useState(
    () => localStorage.getItem('gia_pha_thu_phap_phai') ?? '',
  );
  const [previewState, setPreviewState] = useState<
    { kind: 'idle' } | { kind: 'loading' } | { kind: 'ready'; width: number; height: number; people: number } | { kind: 'error'; message: string }
  >({ kind: 'idle' });
  const [downloading, setDownloading] = useState(false);
  const onMobile = useMemo(() => isMobileOrIOS(), []);
  const [downloadMsg, setDownloadMsg] = useState('');
  const [editions, setEditions] = useState<PrintEdition[]>([]);
  const [editionsNote, setEditionsNote] = useState('');
  const [tabooQuery, setTabooQuery] = useState('');
  const [tabooSearched, setTabooSearched] = useState('');
  const [hiddenListOpen, setHiddenListOpen] = useState(false);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const renderToken = useRef(0);

  const scope: PrintScope = useMemo(
    () => ({
      kind: scopeKind,
      branchRootId: scopeKind === 'branch' ? branchRootId : undefined,
      doi: scopeKind === 'oneGen' ? oneGenDoi : undefined,
    }),
    [scopeKind, branchRootId, oneGenDoi],
  );

  // Các tổ có thể làm gốc chi: người có con (không phải vợ), xếp theo đời rồi thứ tự.
  const branchRoots = useMemo(() => {
    const hasKids = new Set(members.filter((m) => m.id_bo).map((m) => m.id_bo));
    return members
      .filter((m) => m.vai_tro !== 'vo_dau' && hasKids.has(m.id))
      .sort((a, b) => a.doi - b.doi || a.thu_tu - b.thu_tu);
  }, [members]);

  useEffect(() => { if (open) daChonKhoThuCong.current = false; else huyTinhIn(); }, [open]);
  useEffect(() => { huyTinhIn(); }, [printChoice]);
  useEffect(() => {
    if (!open) return;
    if (scopeKind === 'branch' && !branchRootId && branchRoots.length > 0) {
      setBranchRootId(branchRoots[0].id);
    }
  }, [open, scopeKind, branchRootId, branchRoots]);

  const scopeCount = useMemo(
    () => (open ? countScopeMembers(members, scope) : 0),
    [open, members, scope],
  );
  // Tính phương án in rất nặng với họ ~1.000 người: hoãn sau khi hộp đã
  // hiện để bấm nút In ấn là mở ngay, không treo màn hình (28/12/2026).
  const [planInfo, setPlanInfo] = useState('');
  const [goiYKho, setGoiYKho] = useState<ReturnType<typeof khoTietKiemNhat>>(null);
  const daChonKhoThuCong = useRef(false);
  useEffect(() => {
    if (!open || (printChoice === 'bo-tranh' || printChoice === 'pha-do-mot-to')) { setPlanInfo(''); setGoiYKho(null); return; }
    const khoaPlan = `${printChoice}|${posterSizeId}`;
    const daTinh = cacheTheoMembers(planCache, members).get(khoaPlan);
    if (daTinh) {
      setGoiYKho(daTinh.goiY); setPlanInfo(daTinh.plan);
      if (daTinh.khoId !== posterSizeId) setPosterSizeId(daTinh.khoId as PosterSizeId);
      return;
    }
    setPlanInfo('Đang tính phương án in…');
    let huy = false;
    // Tính trong Worker (30/12/2026): dò khổ gợi ý mất hàng chục giây
    // với họ 1.000 người, chạy trên luồng chính làm Chrome báo Page
    // Unresponsive. Hoãn 250ms để yêu cầu xếp cây xem trước vào hàng
    // Worker trước, ảnh xem trước hiện sớm; phương án tính sau.
    const id = window.setTimeout(() => {
      type KetQuaPlan = {
        goiY: ReturnType<typeof khoTietKiemNhat>;
        vuaHienTai: boolean;
        planHienTai: string;
        planGoiY: string | null;
      };
      const apDung = (goiY: KetQuaPlan['goiY'], khoHienTaiVua: boolean, planTai: (w: number, h: number) => string) => {
        if (huy) return;
        setGoiYKho(goiY);
        let khoHieuLuc = posterSize;
        if (goiY && goiY.id !== posterSize.id
          && (!khoHienTaiVua
            || (!daChonKhoThuCong.current
              && goiY.wMm * goiY.hMm < posterSize.wMm * posterSize.hMm))) {
          khoHieuLuc = goiY;
          setPosterSizeId(goiY.id);
          try { localStorage.setItem('gia_pha_kho_in', goiY.id); } catch { /* bỏ qua */ }
        }
        const plan = planTai(khoHieuLuc.wMm, khoHieuLuc.hMm);
        cacheTheoMembers(planCache, members).set(khoaPlan, { plan, goiY, khoId: khoHieuLuc.id });
        setPlanInfo(plan);
      };
      tinhInTrongWorker<KetQuaPlan>('plan', {
        members, kind: printChoice, posterWmm: posterSize.wMm, posterHmm: posterSize.hMm,
      }).then((r) => {
        apDung(r.goiY, r.vuaHienTai, (w, h) =>
          (r.goiY && w === r.goiY.wMm && h === r.goiY.hMm && r.planGoiY) ? r.planGoiY : r.planHienTai);
      }).catch((err: unknown) => {
        if (huy || (err instanceof Error && err.message === LOI_HUY)) return;
        // Worker không chạy được (trình duyệt cũ): tính như trước.
        try {
          const goiY = khoTietKiemNhat(members, printChoice);
          const khoHienTaiVua = khoVuaCay(members, printChoice, posterSize);
          apDung(goiY, khoHienTaiVua, (w, h) => (printChoice === 'hard'
            ? hardPrintPlanInfo(members, { posterWmm: w, posterHmm: h })
            : posterPlanInfo(members, { posterWmm: w, posterHmm: h })));
        } catch (e2) {
          if (!huy) setPlanInfo(e2 instanceof Error ? e2.message : 'Chưa tính được phương án in.');
        }
      });
    }, 250);
    return () => { huy = true; window.clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, printChoice, members, posterSizeId]);
  const choiceInfo = PRINT_CHOICES.find((c) => c.id === printChoice)!;

  const loadEditions = useCallback(async () => {
    if (!supabase) {
      setEditionsNote('Chưa nối Supabase nên không lưu được lịch sử ấn bản.');
      return;
    }
    const { data, error } = await supabase
      .from('print_editions')
      .select('id, created_at, scope_kind, scope_label, people_count, file_name')
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) {
      setEditionsNote('Chưa đọc được lịch sử ấn bản (bảng print_editions có thể chưa có — cần chạy migration).');
      return;
    }
    setEditions((data ?? []) as PrintEdition[]);
    setEditionsNote('');
  }, []);

  useEffect(() => {
    if (open) loadEditions();
  }, [open, loadEditions]);

  // Vẽ ảnh xem trước (tỉ lệ nhỏ) mỗi khi phạm vi đổi.
  useEffect(() => { if (open) daChonKhoThuCong.current = false; }, [open]);
  useEffect(() => {
    if (!open || (printChoice === 'bo-tranh' || printChoice === 'pha-do-mot-to')) return;
    if (scopeKind === 'branch' && !branchRootId) return;
    const token = ++renderToken.current;
    const khoaPreview = [printChoice, posterSizeId, scopeKind, branchRootId, oneGenDoi,
      calligraphyLeft, calligraphyRight, settings?.ten_ho ?? '', settings?.cau_doi_trai ?? '',
      settings?.cau_doi_phai ?? ''].join('|');
    const daVe = cacheTheoMembers(previewCache, members).get(khoaPreview);
    if (daVe) {
      const idVe = window.setTimeout(() => {
        if (token !== renderToken.current) return;
        const canvas = previewRef.current;
        if (canvas) {
          canvas.width = daVe.width; canvas.height = daVe.height;
          canvas.getContext('2d')?.drawImage(daVe.canvas, 0, 0);
        }
        setPreviewState({ kind: 'ready', width: daVe.width, height: daVe.height, people: daVe.peopleCount });
      }, 0);
      return () => window.clearTimeout(idVe);
    }
    setPreviewState({ kind: 'loading' });
    let cancelled = false;
    const startId = window.setTimeout(() => { if (!cancelled) startPreview(); }, 80);
    const startPreview = () => {
    const scopeMembers = filterMembersForScope(members, scope);
    // Xếp cây xem trước trong Worker, luồng chính chỉ vẽ canvas nhỏ
    // cố định 1200px bề ngang (không theo khổ in thật).
    tinhInTrongWorker<RowLayout | PosterLayout>('preview-layout', {
      members: scopeMembers, kind: printChoice, ...posterOpts,
    }).catch((err: unknown) => {
      // Khổ không vừa: báo ngay, không xếp lại trên luồng chính.
      // Worker hỏng/hủy: hủy thì bỏ, hỏng thì vẽ như trước.
      if (err instanceof Error && err.message === LOI_HUY) throw err;
      if (err instanceof Error && err.message.includes('không vừa')) throw err;
      return undefined;
    }).then((layoutSan) =>
    (printChoice === 'hard' ? renderHardPrintCanvas : renderPosterCanvas)(
      scopeMembers,
      { targetWidth: 1200, calligraphyLeft, calligraphyRight, ...posterOpts, ten_ho: settings?.ten_ho, cau_doi_trai: settings?.cau_doi_trai, cau_doi_phai: settings?.cau_doi_phai, layoutSan: layoutSan as PosterLayout },
    )).then((r) => ({
      canvas: r.canvas,
      width: r.canvas.width,
      height: r.canvas.height,
      peopleCount: filterMembersForScope(members, scope).length,
    }))
      .then((res) => {
        cacheTheoMembers(previewCache, members).set(khoaPreview, res);
        if (cancelled || token !== renderToken.current) return;
        const canvas = previewRef.current;
        if (canvas) {
          canvas.width = res.width;
          canvas.height = res.height;
          const ctx = canvas.getContext('2d');
          if (ctx) ctx.drawImage(res.canvas, 0, 0);
        }
        setPreviewState({ kind: 'ready', width: res.width, height: res.height, people: res.peopleCount });
      })
      .catch((err: unknown) => {
        if (cancelled || token !== renderToken.current) return;
        setPreviewState({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Không vẽ được ảnh xem trước.',
        });
      });
    };
    return () => {
      cancelled = true;
      window.clearTimeout(startId);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, scope, scopeKind, branchRootId, members, avatarUrls, calligraphyLeft, calligraphyRight, printChoice, posterSizeId]);


  // Anh Hán 16/12/2026: điện thoại và máy tính đều xuất khổ đầy đủ
  // 9600×4800, JPEG 0,98 (~10MB) cho nét. Máy yếu vẽ/nén lỗi ở khổ đầy
  // đủ thì tự thử lại 7200×3600 (vẫn nét hơn hẳn bản 4800 cũ).
  const renderAndEncode = async (
    render: typeof renderPosterCanvas,
    scopeMembers: Member[],
    widths: number[] = [PRINT_EXPORT_WIDTH, PRINT_EXPORT_FALLBACK_WIDTH],
  ) => {
    let lastErr: unknown;
    for (const targetWidth of widths) {
      try {
        const r = await render(scopeMembers, {
          targetWidth,
          calligraphyLeft,
          calligraphyRight,
          ...posterOpts,
          ten_ho: settings?.ten_ho,
          cau_doi_trai: settings?.cau_doi_trai,
          cau_doi_phai: settings?.cau_doi_phai,
        });
        const blob = await canvasToJpegBlob(r.canvas);
        return { blob, label: r.label, width: r.canvas.width, height: r.canvas.height };
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Không vẽ được ảnh in.');
  };

  const handleDownload = async (dinhDang: 'jpg' | 'pdf' = 'jpg') => {
    setDownloading(true);
    setDownloadMsg('');
    try {
      // R8: số liệu sắp in phải khớp members tại lúc in; lệch thì chặn in.
      const scopeMembers = filterMembersForScope(members, scope);
      const scopeStats = computeDataStats(scopeMembers);
      const r8Issues = checkStatsConsistency(
        members,
        { total: scopeCount, alive: scopeStats.alive, dead: scopeStats.dead },
        scopeMembers,
      );
      if (r8Issues.length > 0) {
        setDownloadMsg(
          `Chưa in được: ${r8Issues.map((i) => i.message).join(' ')} Hãy tải lại trang để lấy dữ liệu mới nhất.`,
        );
        return;
      }
      const tuyChonIn = {
        calligraphyLeft,
        calligraphyRight,
        ...posterOpts,
        ten_ho: settings?.ten_ho,
        cau_doi_trai: settings?.cau_doi_trai,
        cau_doi_phai: settings?.cau_doi_phai,
      };
      let blob: Blob;
      let label: string;
      let moTa: string;
      if (dinhDang === 'pdf') {
        // PDF vector: chữ/ô/line là nét vector nên phóng to không vỡ như
        // bản PDF nhúng ảnh JPEG trước đây.
        const r = printChoice === 'hard'
          ? await renderHardPrintPdfVector(scopeMembers, tuyChonIn)
          : await renderPosterPdfVector(scopeMembers, tuyChonIn);
        blob = new Blob([r.pdf as BlobPart], { type: 'application/pdf' });
        label = r.label;
        moTa = `PDF vector, chữ và line nét ở mọi cỡ phóng, ${formatMb(blob.size)}, ${scopeMembers.length} người.` +
          (r.ke.tiLe < 1 ? ` ${ghiChuTiLePdf(posterSize.wMm, posterSize.hMm)}` : ' Trang PDF đúng kích thước khổ thật, in 100%.');
      } else {
        const enc = await renderAndEncode(
          printChoice === 'hard' ? renderHardPrintCanvas : renderPosterCanvas,
          scopeMembers,
        );
        blob = enc.blob;
        label = enc.label;
        moTa = `${enc.width}×${enc.height}px, ${formatMb(blob.size)}, ${scopeMembers.length} người.`;
      }
      const res = { blob, label, fileName: choiceInfo.fileName.replace('120x240', posterSize.id).replace(/\.jpg$/, `.${dinhDang}`), peopleCount: scopeMembers.length };
      downloadBlob(res.blob, res.fileName);
      setDownloadMsg(`Đã tải ${dinhDang === 'pdf' ? 'file PDF' : 'ảnh'} ${res.fileName} (${moTa})`);
      if (supabase) {
        const { error } = await supabase.from('print_editions').insert({
          scope_kind: scope.kind,
          scope_label: res.label,
          people_count: res.peopleCount,
          file_name: res.fileName,
        });
        if (error) {
          setDownloadMsg(
            (msg) => `${msg} (Chưa lưu được ấn bản vào lịch sử: ${error.message})`,
          );
        } else {
          loadEditions();
        }
      }
    } catch (err: unknown) {
      setDownloadMsg(
        `Không tải được file: ${err instanceof Error ? err.message : 'lỗi không rõ.'}`,
      );
    } finally {
      setDownloading(false);
    }
  };


  // Mục 4: xuất bản cuối = JPEG đủ đời qua cổng xác nhận (lý do từng
  // người chưa xác nhận ghi vào nhật ký + exports trước khi tải ảnh).
  const handleFinalExport = async (reasons: FinalExportReason[]) => {
    const finalScope: PrintScope = { kind: 'all' };
    const scopeMembers = filterMembersForScope(members, finalScope);
    const scopeStats = computeDataStats(scopeMembers);
    const r8Issues = checkStatsConsistency(
      members,
      { total: scopeMembers.length, alive: scopeStats.alive, dead: scopeStats.dead },
      scopeMembers,
    );
    if (r8Issues.length > 0) {
      throw new Error(`Chưa in được: ${r8Issues.map((i) => i.message).join(' ')}`);
    }
    const enc = await renderAndEncode(renderPosterCanvas, scopeMembers);
    const res = { ...enc, peopleCount: scopeMembers.length };
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const fileName = `gia-pha-mau-ban-cuoi-${ymd}.jpg`;
    if (onLogFinalExport) await onLogFinalExport(reasons, fileName);
    downloadBlob(res.blob, fileName);
    setDownloadMsg(
      `Đã tải bản cuối ${fileName} (${res.width}×${res.height}px, ${formatMb(res.blob.size)}, ${res.peopleCount} người).`,
    );
    if (supabase) {
      const { error } = await supabase.from('print_editions').insert({
        scope_kind: 'all',
        scope_label: `Bản cuối — ${res.label}`,
        people_count: res.peopleCount,
        file_name: fileName,
      });
      if (!error) loadEditions();
    }
  };

  const hiddenRows = useMemo(() => hiddenPrintRows(members), [members]);
  const tabooResults = useMemo(
    () => (tabooSearched ? findNameMatches(members, tabooSearched) : []),
    [tabooSearched, members],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-stone-200 sticky top-0 bg-white rounded-t-2xl z-10">
          <h2 className="flex items-center gap-2 font-bold text-lg text-red-900">
            <Printer className="w-5 h-5" /> In ấn gia phả
          </h2>
          <button
            type="button"
            className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* B1 — Chọn phạm vi + xem trước + tải ảnh */}
          <section>
            <h3 className="font-bold text-stone-800 mb-2 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-red-800" /> 1. Xuất ảnh JPEG / file PDF khổ lớn nét cao
            </h3>
            <p className="text-sm text-stone-600 mb-3">
              Ảnh đủ đời, nền rồng + chiếu thư, chồng đỏ, vợ tím nhạt,
              con gái xanh. Chọn một trong bốn bản dưới đây để mang ra tiệm in khổ lớn.
            </p>
            {onMobile && (
              <div
                role="alert"
                className="mb-3 rounded-xl border-2 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900"
              >
                <b>Lưu ý khi xuất trên điện thoại:</b> {MOBILE_EXPORT_WARNING}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mb-3">
              {PRINT_CHOICES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPrintChoice(opt.id)}
                  className={`text-left rounded-xl border-2 px-3 py-2 cursor-pointer transition ${
                    printChoice === opt.id
                      ? 'border-red-700 bg-red-50'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="font-bold text-sm text-stone-900">{opt.title}</div>
                  <div className="text-xs text-stone-600">{opt.desc}</div>
                  <div className="text-xs font-semibold text-red-800 mt-1">{scopeCount} người</div>
                </button>
              ))}
            </div>
            {printChoice === 'bo-tranh' ? (
              <BoTranhTheoChi members={members} settings={settings} calligraphyLeft={calligraphyLeft} calligraphyRight={calligraphyRight} />
            ) : printChoice === 'pha-do-mot-to' ? (
              <PhaDoMotTo members={members} settings={settings} />
            ) : (
            <>
            <div className="flex flex-wrap items-center gap-2 text-sm mb-2">
              <label className="inline-flex items-center gap-2 font-semibold text-stone-800">
                Khổ in
                <select
                  value={posterSizeId}
                  onChange={(e) => {
                    const id = e.target.value as PosterSizeId;
                    daChonKhoThuCong.current = true;
                    setPosterSizeId(id);
                    try { localStorage.setItem('gia_pha_kho_in', id); } catch { /* bỏ qua */ }
                  }}
                  className="rounded-lg border border-stone-300 px-2 py-1.5 bg-white"
                >
                  {POSTER_SIZES.map((x) => (
                    <option key={x.id} value={x.id}>{x.label}</option>
                  ))}
                </select>
              </label>
              <span className="text-xs text-stone-500">Khổ ngắn giữ nguyên bề rộng và cỡ chữ, chỉ cắt bớt chiều cao trống phía dưới.</span>
            </div>
            {goiYKho && (
              <div className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mb-2">
                Khổ gọn nhất còn vừa cây (thủy tổ đúng giữa, không tràn lề): <b>{goiYKho.label}</b>
                {goiYKho.tietKiemPct > 0 && <> — ít hơn <b>{String(goiYKho.tietKiemPct).replace('.', ',')}% giấy</b> so với 240×480 cm</>}
                {goiYKho.leTraiCm != null && goiYKho.lePhaiCm != null && <> — lề còn lại trái {String(goiYKho.leTraiCm).replace('.', ',')}cm, phải {String(goiYKho.lePhaiCm).replace('.', ',')}cm</>}
                {posterSizeId !== goiYKho.id && (
                  <button
                    type="button"
                    className="ml-2 font-bold underline cursor-pointer"
                    onClick={() => {
                      daChonKhoThuCong.current = true;
                      setPosterSizeId(goiYKho.id);
                      try { localStorage.setItem('gia_pha_kho_in', goiYKho.id); } catch { /* bỏ qua */ }
                    }}
                  >
                    Dùng khổ này
                  </button>
                )}
              </div>
            )}
            <div className="text-sm text-stone-700 mb-2">
              Đang chọn: <b>{choiceInfo.title}</b> — khổ {posterSize.label} đủ đời — <b>{scopeCount} người</b>
            </div>
            <div className="text-xs text-stone-500 mb-2">{planInfo}</div>
            <div className="rounded-xl border border-stone-200 bg-[#f7ead0] overflow-auto max-h-[46vh]">
              {previewState.kind === 'loading' && (
                <div className="p-8 text-center text-sm text-stone-600">
                  Đang vẽ ảnh xem trước…
                </div>
              )}
              {previewState.kind === 'error' && (
                <div className="p-6 text-center">
                  {/* 028: ô này là chỗ xem trước; cây không vừa khổ thì không vẽ được ảnh */}
                  <div className="text-sm font-semibold text-red-800">
                    Chưa xem trước được: {previewState.message.includes('không vừa') ? `cây chưa vừa khổ ${posterSize.label}. Hãy chọn khổ lớn hơn ở mục Khổ in.` : previewState.message.includes('bản mới') ? 'trang vừa có bản mới, hãy tải lại trang rồi thử lại.' : 'vẽ ảnh bị lỗi.'}
                  </div>
                  <div className="text-xs text-red-700 mt-2">{previewState.message}</div>
                </div>
              )}
              <canvas
                ref={previewRef}
                className={`w-full h-auto block ${previewState.kind === 'ready' ? '' : 'hidden'}`}
              />
            </div>
            {previewState.kind === 'ready' && (
              <div className="text-xs text-stone-500 mt-1">
                Xem trước {previewState.width}×{previewState.height}px — ảnh tải về có độ phân
                giải cao hơn (tối đa ~16.384px chiều dài).
              </div>
            )}
            <button
              type="button"
              onClick={() => handleDownload('jpg')}
              disabled={downloading || previewState.kind === 'loading'}
              className="mt-3 px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Đang vẽ…' : `Tải ảnh JPEG — ${choiceInfo.fileName.replace('120x240', posterSize.id)}`}
            </button>
            <button
              type="button"
              onClick={() => handleDownload('pdf')}
              disabled={downloading || previewState.kind === 'loading'}
              className="mt-3 ml-2 px-4 py-2 rounded-xl bg-white border-2 border-red-800 hover:bg-red-50 disabled:opacity-50 text-red-900 text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Đang vẽ…' : `Tải file PDF — ${choiceInfo.fileName.replace('120x240', posterSize.id).replace(/\.jpg$/, '.pdf')}`}
            </button>
            {ghiChuTiLePdf(posterSize.wMm, posterSize.hMm) && (
              <div className="text-xs text-amber-700 mt-2">{ghiChuTiLePdf(posterSize.wMm, posterSize.hMm)}</div>
            )}
            {downloadMsg && (
              <div className="text-sm text-stone-700 mt-2">{downloadMsg}</div>
            )}
            </>
            )}
          </section>




          {/* Danh sách ẩn trong file in (anh Hán 21:58 16/12/2026) */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
            <button
              type="button"
              onClick={() => setHiddenListOpen((v) => !v)}
              aria-expanded={hiddenListOpen}
              className="flex min-h-11 w-full items-center justify-between gap-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 font-bold text-stone-800">
                <EyeOff className="w-4 h-4 text-red-800" />
                Danh sách ẩn trên phả đồ và file in ({hiddenRows.length} người)
              </span>
              <ChevronDown className={`w-5 h-5 shrink-0 text-stone-600 transition ${hiddenListOpen ? 'rotate-180' : ''}`} />
            </button>
            {hiddenListOpen && (
              <div className="mt-2">
                <p className="text-sm text-stone-600 mb-2">
                  Nhóm vợ/con gái đã lấy chồng nơi khác hoặc bỏ nhà, bỏ chồng đi; không hiện
                  trên phả đồ online và file in, chỉ còn trong chi tiết quan hệ của chồng,
                  con, cháu. Bấm tên để mở hồ sơ và tích lại nếu cần.
                </p>
                {hiddenRows.length === 0 ? (
                  <div className="text-sm text-stone-500">Chưa có ai ẩn trên phả đồ và file in.</div>
                ) : (
                  <ul className="space-y-2">
                    {hiddenRows.map(({ member, relation, birthYear, deathYear, deathAnniversary }) => (
                      <li key={member.id} className="rounded-xl bg-white border border-amber-100 px-3 py-2">
                        <button
                          type="button"
                          onClick={() => onOpenMember?.(member)}
                          className="min-h-11 w-full text-left cursor-pointer"
                        >
                          <span className="block font-bold text-red-900 break-words">{member.ho_ten}</span>
                          <span className="block text-sm text-stone-600">
                            Đời {member.doi}{relation ? ` • ${relation}` : ''}
                          </span>
                          <span className="block text-sm text-stone-600">
                            Năm sinh: {birthYear || '—'} • Năm mất: {deathYear || '—'} • Ngày giỗ: {deathAnniversary ? `${deathAnniversary} ÂL` : '—'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {isAdmin && onEditorNameChange && (
            <FinalExportSection
              members={members}
              buttonLabel="Xuất bản cuối (JPEG đủ đời)"
              editorName={editorName}
              onEditorNameChange={onEditorNameChange}
              onProceed={handleFinalExport}
            />
          )}

          {/* B2 — Lịch sử ấn bản */}
          <section>
            <h3 className="font-bold text-stone-800 mb-2 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-red-800" /> 3. Lịch sử ấn bản (chu kỳ 5–10 năm)
            </h3>
            <p className="text-sm text-stone-600 mb-2">
              Mỗi lần tải ảnh sẽ lưu 1 ấn bản (ngày in + phạm vi + số người) để lần in sau
              đối chiếu xem đã thêm/bớt ai, sửa gì.
            </p>
            {editionsNote && <div className="text-sm text-amber-700 mb-2">{editionsNote}</div>}
            {editions.length === 0 ? (
              <div className="text-sm text-stone-500">Chưa có ấn bản nào.</div>
            ) : (
              <div className="overflow-x-auto">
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
                    {editions.map((e) => (
                      <tr key={e.id} className="border-b border-stone-100">
                        <td className="py-1.5 pr-2 whitespace-nowrap">{formatEditionDate(e.created_at)}</td>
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

          {/* B3 — Tra cứu phạm húy */}
          <section>
            <h3 className="font-bold text-stone-800 mb-2 flex items-center gap-2">
              <Search className="w-4 h-4 text-red-800" /> 4. Tra cứu phạm húy (đặt tên cho con)
            </h3>
            <p className="text-sm text-stone-600 mb-2">
              Nhập tên định đặt cho con — app kiểm tra tên gọi có trùng với bề trên nào
              không (so không dấu). Trùng tên bề trên thì nên tránh theo tục lệ.
            </p>
            <div className="flex gap-2">
              <input
                value={tabooQuery}
                onChange={(e) => setTabooQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setTabooSearched(tabooQuery);
                }}
                placeholder="Ví dụ: Mẫu Văn Chính 01…"
                className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => setTabooSearched(tabooQuery)}
                className="px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-white text-sm font-bold cursor-pointer"
              >
                Kiểm tra
              </button>
            </div>
            {tabooSearched && (
              <div className="mt-3">
                {tabooResults.length === 0 ? (
                  <div className="text-sm text-emerald-700 font-semibold">
                    Không trùng tên gọi với ai trong họ — tên “{tabooSearched}” dùng được.
                  </div>
                ) : (
                  <div>
                    <div className="text-sm text-red-700 font-semibold mb-1">
                      Trùng tên gọi với {tabooResults.length} người — nên tránh:
                    </div>
                    <ul className="text-sm space-y-1">
                      {tabooResults.map(({ member, givenName }) => (
                        <li key={member.id} className="flex flex-wrap gap-x-2">
                          <span className="font-bold">{member.ho_ten}</span>
                          <span className="text-stone-600">
                            (tên gọi: {givenName} • Đời {member.doi} • Thứ {member.thu_tu}
                            {member.trang_thai === 'da_mat' ? ' • Đã mất' : ' • Còn sống'})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Lệnh 046: kiểu in mới, lựa chọn thêm (module riêng) */}
          <CacKieuInMoi members={members} settings={settings} scope={scope} calligraphyLeft={calligraphyLeft} calligraphyRight={calligraphyRight} posterSize={posterSize} />
        </div>
      </div>
    </div>
  );
}
