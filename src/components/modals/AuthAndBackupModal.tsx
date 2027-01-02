import { EXCEL_TEMPLATE_URL, formatIssue, parseGiaPhaRows, readImportFileRows, type ExcelIssue } from '../../utils/excelImport';
import {
  branchExportLosses,
  collectAllMembers,
  collectBranchFromGeneration,
  collectBranchFromPerson,
  downloadBranchExcel,
} from '../../utils/excelBranchExport';
import { HelpButton } from './Guide';
import { downloadGedcom, parseGedcom } from '../../utils/gedcom';
import { serializeFullCsv, triggerFileDownload } from '../../utils/csv';
import { timBanSaoNhapLap } from '../../utils/chongTrungNhap';
import { ORDER_GOC_URL, deXuatSuaOrderGoc, phanTichOrderGoc } from '../../utils/suaOrderGoc';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudUpload,
  Download,
  RefreshCw,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  Smartphone,
  Upload,
} from 'lucide-react';
import { Member, MemberChange, PendingRequest, UserRole } from '../../types/genealogy';
import { CompareChangesModal } from '../admin/CompareChangesModal';
import { SaoLuuPanel } from '../admin/SaoLuuPanel';
import type { FinalExportReason } from '../print/FinalExportSection';
import { buildMemberDiff, SelectedWritePlan } from '../../utils/diffCompare';
import { PasswordInput } from '../common/PasswordInput';
import {
  ExportRecord,
  FamilyAppSyncReport,
  MemberChangesResult,
  VersionConflictError,
} from '../../hooks/useGenealogyStore';
import { NutDongTron } from '../../features/menu-truot/NutDongTron';

interface LoginModalProps {
  open: boolean;
  currentRole: UserRole;
  onLogin: (password: string, asAdmin?: boolean) => Promise<UserRole | null>;
  onLogout: () => void;
  onClose: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  open,
  currentRole,
  onLogin,
  onLogout,
  onClose,
}) => {
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;
  // Lệnh 037: một ô mật khẩu, một nút ĐĂNG NHẬP. App tự thử tài khoản
  // Thành viên rồi Admin; mật khẩu nào khớp vào đúng quyền đó, sai báo chung.
  const doLogin = async () => {
    if (busy) return;
    setBusy(true);
    const matched = await onLogin(password);
    setBusy(false);
    if (!matched) {
      setErr('Mật khẩu không đúng. Vui lòng kiểm tra lại.');
      return;
    }
    setPassword('');
    setErr('');
    onClose();
  };
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void doLogin();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div className="bg-[#fdfaf3] w-full max-w-md rounded-2xl shadow-2xl border border-amber-900/20 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-red-900 to-stone-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-300" />
            <h2 className="font-bold text-base">Đăng Nhập Phân Quyền Gia Phả</h2>
          </div>
          <NutDongTron onClick={onClose} />
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-1.5">
            <div className="text-stone-500">Quyền hiện tại của bạn:</div>
            <div className="font-extrabold text-sm text-red-900 flex items-center justify-between">
              <span>
                {currentRole === 'admin'
                  ? '🛡️ Quản trị viên (Admin)'
                  : currentRole === 'member'
                  ? '👤 Thành viên dòng họ'
                  : '👁️ Khách xem (Mặc định)'}
              </span>
              {currentRole !== 'guest' && (
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Đăng xuất
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block font-bold text-stone-700 mb-1">
              Nhập mật khẩu Thành viên hoặc Admin:
            </label>
            <PasswordInput
              value={password}
              onChange={setPassword}
              placeholder="Nhập mật khẩu để nâng quyền..."
              autoFocus
            />
            {err && <p className="text-red-700 font-semibold mt-1.5">{err}</p>}
          </div>

          {/* 16/12/2026 anh Hán chốt: dưới ô mật khẩu chỉ 1 nút ĐĂNG NHẬP.
              Mật khẩu của vai trò nào thì vào đúng tư cách đó
              (loginWithPassword tự thử cả hai, quyền lấy từ app_metadata). */}
          <button
            type="submit"
            disabled={busy}
            data-nut-dang-nhap
            className="w-full px-4 py-2.5 rounded-xl bg-red-800 hover:bg-red-900 text-white font-bold cursor-pointer disabled:opacity-50"
          >
            {busy ? 'ĐANG ĐĂNG NHẬP…' : 'ĐĂNG NHẬP'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface AdminBackupModalProps {
  open: boolean;
  members: Member[];
  requests: PendingRequest[];
  supabaseNeedsSeed: boolean;
  isSupabaseConfigured: boolean;
  editorName: string;
  onEditorNameChange: (name: string) => void;
  onSeedBundledToSupabase: () => Promise<void>;
  /** Ghi theo kế hoạch đã xác nhận ở màn hình So sánh (mục 2). */
  onCommitImport: (
    plan: SelectedWritePlan,
    label: string,
    ctx: { confirmedBy: string; changedBy: string },
  ) => Promise<void>;
  /** Đọc toàn bộ nhật ký sửa để xuất kèm; chưa kích hoạt thì available=false. */
  fetchAllMemberChanges?: () => Promise<MemberChangesResult>;
  fetchChangesForMembers?: (ids: string[]) => Promise<MemberChangesResult>;
  fetchChangesSince?: (sinceIso: string | null) => Promise<MemberChangesResult>;
  fetchFreshMembers?: () => Promise<Member[]>;
  getLastExportAt?: () => Promise<string | null>;
  recordExport?: (record: ExportRecord) => Promise<void>;
  prepareProposed?: (proposed: Member[], replaceAll: boolean) => Member[];
  /** Kiểm tra mật khẩu Admin (thay toàn bộ phải nhập lại). */
  /** Lệnh 024: kiểm thật mật khẩu Admin cho bước Thay toàn bộ. */
  onCheckAdminPassword?: (password?: string) => Promise<boolean>;
  /** Mục 4: ghi lý do xuất bản cuối vào nhật ký (trước khi tải file). */
  onLogFinalExportReasons?: (reasons: FinalExportReason[]) => Promise<void>;
  /** Đồng bộ toàn bộ tất cả trường với family-app (Admin). */
  onSyncFamilyAppFull?: () => Promise<FamilyAppSyncReport>;
  onClose: () => void;
}

export const AdminBackupModal: React.FC<AdminBackupModalProps> = ({
  open,
  members,
  supabaseNeedsSeed,
  isSupabaseConfigured,
  editorName,
  onEditorNameChange,
  onSeedBundledToSupabase,
  onCommitImport,
  fetchChangesForMembers,
  fetchFreshMembers,
  prepareProposed,
  onCheckAdminPassword,
  onSyncFamilyAppFull,
  onClose,
}) => {
  const replaceAllMode = false;
  const [statusMsg, setStatusMsg] = useState('');
  const [syncReport, setSyncReport] = useState<FamilyAppSyncReport | null>(null);
  const [syncError, setSyncError] = useState<{ message: string; pending?: number; queued?: boolean; peer?: string } | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const syncResultRef = useRef<HTMLDivElement>(null);
  // Kết quả đồng bộ hiện cố định ngay dưới nút và tự cuộn tới, kẻo bấm
  // xong báo cáo nằm khuất dưới màn hình trông như không có gì xảy ra.
  useEffect(() => {
    if (syncReport || syncError) {
      syncResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [syncReport, syncError]);
  const [busy, setBusy] = useState(false);
  // Màn hình So sánh trước khi nhập (mục 2): hủy = không ghi gì.
  const [compareState, setCompareState] = useState<{
    current: Member[];
    proposed: Member[];
    label: string;
    fileName: string;
    history: MemberChange[];
    historyAvailable: boolean;
    notice?: string;
    conflictCount?: number;
    /** Lệnh 013: id người mới nhập Excel chưa có Cha (R2 điền sẵn lý do). */
    unlinkedNewIds?: string[];
    /** File gốc để đọc lại + cấp lại mã khi bấm Tải bản mới nhất, áp lại. */
    sourceFile?: { kind: 'excel' | 'gedcom'; file: File };
    mode?: 'partial' | 'replaceAll';
    cleanup?: boolean;
    replaceAll?: boolean;
    nonce: number;
  } | null>(null);
  // Lệnh 013 (Excel): hook phải đứng trước câu return bên dưới, kẻo mở hộp là trang trắng.
  const excelInputRef = useRef<HTMLInputElement>(null);
  const gedcomInputRef = useRef<HTMLInputElement>(null);
  const [excelIssues, setExcelIssues] = useState<{ errors: ExcelIssue[]; warnings: ExcelIssue[] } | null>(null);
  // Nhập file 2 lựa chọn: thêm người mới bỏ qua trùng (mặc định) hoặc
  // thay thế toàn bộ (xóa hết dữ liệu cũ rồi nhập file — phải sao lưu trước).
  const [importMode, setImportMode] = useState<'add' | 'replace'>('add');
  const [daSaoLuu, setDaSaoLuu] = useState(false);
  // Xuất file: tổng gia phả hoặc theo đời chọn.
  const [branchMode, setBranchMode] = useState<'total' | 'generation' | 'branch'>('total');
  const [branchRootId, setBranchRootId] = useState('');
  const [branchSearch, setBranchSearch] = useState('');
  const [branchDoi, setBranchDoi] = useState<number>(1);
  const doiOptions = useMemo(
    () => [...new Set(members.map((m) => m.doi))].sort((a, b) => a - b),
    [members],
  );
  const branchRoots = useMemo(
    () => members.filter((m) => m.vai_tro !== 'vo_dau').sort((a, b) => a.doi - b.doi || a.ho_ten.localeCompare(b.ho_ten, 'vi')),
    [members],
  );
  const branchSel = useMemo(
    () =>
      branchMode === 'branch'
        ? collectBranchFromPerson(members, branchRootId)
        : branchMode === 'total'
          ? collectAllMembers(members)
          : collectBranchFromGeneration(members, branchDoi),
    [members, branchMode, branchDoi, branchRootId, doiOptions],
  );

  if (!open) return null;

  const handleExportBranch = async () => {
    if (!branchSel.members.length || busy) return;
    setBusy(true);
    try {
      const root = branchRoots.find((m) => m.id === branchRootId);
      const title = branchMode === 'total' ? 'Tổng gia phả' : branchMode === 'branch' ? `Nhánh ${root?.ho_ten ?? ''} (đời ${root?.doi ?? ''})` : `Từ đời ${branchDoi}`;
      const fileName = await downloadBranchExcel(members, branchSel, { title, exportedAt: new Date() });
      setStatusMsg(
        `✅ Đã xuất ${branchSel.members.length} người ra ${fileName}.`,
      );
    } catch (err: any) {
      setStatusMsg(`❌ Chưa xuất được: ${err?.message || 'lỗi không rõ'}`);
    } finally {
      setBusy(false);
    }
  };

  // Chế độ Thêm: người trùng được cập nhật thông tin bổ sung (trạng thái...)
  // thay vào bản trên cây, người mới nối thêm cuối — qua màn So sánh.
  const apCapNhatNhap = (current: Member[], res: { added: Member[]; updated?: Member[] }): Member[] => {
    const capNhat = new Map((res.updated ?? []).map((m) => [m.id, m]));
    return [...current.map((m) => capNhat.get(m.id) ?? m), ...res.added];
  };

  // Nhập gia phả từ file Excel mẫu (cột STT). Chỉ thêm người mới.
  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (/\.xlsx$/i.test(file.name) && file.size > 5 * 1024 * 1024) {
      setStatusMsg('File Excel trên 5MB: lưu dạng file bảng tính nhẹ (CSV) rồi nhập lại giúp em.');
      return;
    }
    setBusy(true);
    setStatusMsg('');
    setExcelIssues(null);
    try {
      const rows = await readImportFileRows(file);
      // Tải bản mới nhất trước khi so: máy đang cầm dữ liệu cũ sẽ tưởng
      // người đã có trên máy chủ là người mới rồi xung đột hàng loạt.
      const currentMembers = fetchFreshMembers ? await fetchFreshMembers() : members;
      const thayThe = importMode === 'replace';
      const res = parseGiaPhaRows(rows, currentMembers, { replaceAll: thayThe });
      setExcelIssues({ errors: res.errors, warnings: res.warnings });
      if (res.errors.length > 0) {
        setStatusMsg(`Chưa nhập được: file có ${res.errors.length} lỗi (chữ đỏ bên dưới). Sửa trong Excel rồi tải lại.`);
        return;
      }
      if (!res.added.length && !res.updated?.length) {
        setStatusMsg(`File Excel không có người mới nào để thêm${res.skippedCount ? ` — ${res.skippedCount} người đã có trên cây, đã bỏ qua` : ''}.`);
        return;
      }
      const base = thayThe ? res.added : apCapNhatNhap(currentMembers, res);
      const proposed = prepareProposed ? prepareProposed(base, thayThe) : base;
      setCompareState({
        current: currentMembers,
        proposed,
        label: thayThe
          ? `THAY THẾ TOÀN BỘ bằng Excel "${file.name}" (xóa ${currentMembers.length} người cũ, nhập ${res.added.length} người${res.unlinkedCount ? `, ${res.unlinkedCount} chưa nối` : ''})`
          : `Nhập Excel "${file.name}" (thêm ${res.added.length} người${res.updatedCount ? `, cập nhật ${res.updatedCount} người đã có` : ''}${res.skippedCount ? `, ${res.skippedCount} người đã có trên cây` : ''}${res.unlinkedCount ? `, ${res.unlinkedCount} chưa nối` : ''})`,
        fileName: file.name,
        history: [],
        historyAvailable: false,
        notice: res.warnings.length
          ? `${res.warnings.length} cảnh báo vàng (vẫn lưu được): ${res.warnings.slice(0, 3).map(formatIssue).join(' | ')}${res.warnings.length > 3 ? ' …' : ''}`
          : undefined,
        unlinkedNewIds: res.added.filter((m) => m.vai_tro !== 'vo_dau' && !m.id_bo && m.doi > 1).map((m) => m.id),
        sourceFile: { kind: 'excel', file },
        mode: thayThe ? 'replaceAll' : 'partial',
        replaceAll: thayThe,
        nonce: Date.now(),
      });
    } catch (err: any) {
      setStatusMsg(`Chưa nhập được: ${err?.message || 'file không đọc được'}`);
    } finally {
      setBusy(false);
    }
  };


  const handleExportGedcom = () => {
    if (!branchSel.members.length || busy) return;
    const fileName = downloadGedcom(branchSel.members, 'gia-pha.ged');
    setStatusMsg(`✅ Đã xuất ${branchSel.members.length} người ra ${fileName} (GEDCOM 5.5.1).`);
  };

  // Xuất CSV: MỘT file duy nhất gộp Data + dData (đầy đủ 41 cột Data/dData
  // + pid/nguon_sheet + cột app), tải thẳng .csv, không zip, không tách hai file.
  const handleExportCsv = () => {
    if (!branchSel.members.length || busy) return;
    const fileName = `gia-pha-Data-dData-${new Date().toISOString().slice(0, 10)}.csv`;
    triggerFileDownload(serializeFullCsv(branchSel.members), fileName, 'text/csv;charset=utf-8;');
    setStatusMsg(`✅ Đã xuất ${branchSel.members.length} người ra một file CSV duy nhất ${fileName} (gộp Data + dData).`);
  };

  // Nhập GEDCOM (.ged) từ app gia phả khác / file đã xuất: chỉ thêm người mới,
  // đi qua màn hình So sánh như nhập Excel.
  const handleGedcomFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMsg('');
    setExcelIssues(null);
    try {
      const currentMembers = fetchFreshMembers ? await fetchFreshMembers() : members;
      const thayThe = importMode === 'replace';
      const res = parseGedcom(await file.text(), currentMembers, { replaceAll: thayThe });
      setExcelIssues({ errors: res.errors, warnings: res.warnings });
      if (res.errors.length > 0) {
        setStatusMsg(`Chưa nhập được: file GEDCOM có ${res.errors.length} lỗi (chữ đỏ bên dưới).`);
        return;
      }
      if (!res.added.length && !res.updated?.length) {
        setStatusMsg(`File GEDCOM không có người mới nào để thêm${res.skippedCount ? ` — ${res.skippedCount} người đã có trên cây, đã bỏ qua` : ' (đã có đủ trên app)'}.`);
        return;
      }
      const base = thayThe ? res.added : apCapNhatNhap(currentMembers, res);
      const proposed = prepareProposed ? prepareProposed(base, thayThe) : base;
      setCompareState({
        current: currentMembers,
        proposed,
        label: thayThe
          ? `THAY THẾ TOÀN BỘ bằng GEDCOM "${file.name}" (xóa ${currentMembers.length} người cũ, nhập ${res.added.length} người${res.unlinkedCount ? `, ${res.unlinkedCount} chưa nối` : ''})`
          : `Nhập GEDCOM "${file.name}" (thêm ${res.added.length} người${res.updatedCount ? `, cập nhật ${res.updatedCount} người đã có` : ''}${res.skippedCount ? `, ${res.skippedCount} người đã có trên cây` : ''}${res.unlinkedCount ? `, ${res.unlinkedCount} chưa nối` : ''})`,
        fileName: file.name,
        history: [],
        historyAvailable: false,
        notice: res.warnings.length
          ? `${res.warnings.length} cảnh báo vàng (vẫn lưu được): ${res.warnings.slice(0, 3).map(formatIssue).join(' | ')}`
          : undefined,
        unlinkedNewIds: res.added.filter((m) => m.vai_tro !== 'vo_dau' && !m.id_bo && m.doi > 1).map((m) => m.id),
        sourceFile: { kind: 'gedcom', file },
        mode: thayThe ? 'replaceAll' : 'partial',
        replaceAll: thayThe,
        nonce: Date.now(),
      });
    } catch (err: any) {
      setStatusMsg(`Chưa nhập được: ${err?.message || 'file GEDCOM không đọc được'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmImport = async (plan: SelectedWritePlan) => {
    if (!compareState) return;
    try {
      await onCommitImport(plan, compareState.label, {
        // Nhật ký: nguồn import_csv, người xác nhận = tên file nhập.
        confirmedBy: compareState.fileName,
        changedBy: editorName.trim(),
      });
      setCompareState(null);
      setStatusMsg(`✅ Đã nhập theo các thay đổi đã giữ từ file "${compareState.fileName}".`);
    } catch (err: any) {
      if (err instanceof VersionConflictError && fetchFreshMembers) {
        // Dữ liệu đã đổi trên máy khác: mở lại So sánh với bản mới nhất.
        const fresh = await fetchFreshMembers();
        const diff = buildMemberDiff(fresh, compareState.proposed, {
          mode: compareState.mode ?? (replaceAllMode ? 'replaceAll' : 'partial'),
        });
        const involvedIds = [...new Set(diff.cells.map((c) => c.memberId))];
        let history = compareState.history;
        let historyAvailable = compareState.historyAvailable;
        if (fetchChangesForMembers && involvedIds.length > 0) {
          const res = await fetchChangesForMembers(involvedIds);
          history = res.rows;
          historyAvailable = res.available;
        }
        setCompareState({
          ...compareState,
          current: fresh,
          history,
          historyAvailable,
          notice: err.message,
          conflictCount: err.conflictIds?.length ?? 0,
          nonce: Date.now(),
        });
        return;
      }
      throw err;
    }
  };

  const handleReloadLatestCompare = async () => {
    if (!compareState || !fetchFreshMembers) return;
    const fresh = await fetchFreshMembers();
    if (compareState.cleanup) {
      const kq = timBanSaoNhapLap(fresh);
      if (!kq.removeIds.length) {
        setCompareState(null);
        setStatusMsg('Đã tải dữ liệu mới nhất: không còn bản sao nhập lặp nào để gỡ.');
        return;
      }
      setCompareState({
        ...compareState,
        current: fresh,
        proposed: kq.keepers,
        label: `Gỡ bản sao nhập lặp (xóa ${kq.removeIds.length} bản sao, còn ${kq.keepers.length} người)`,
        notice: 'Đã tải dữ liệu mới nhất và rà lại bản sao. Soát các dòng xóa rồi bấm Lưu, hoặc Hủy.',
        conflictCount: 0,
        nonce: Date.now(),
      });
      return;
    }
    // Đọc lại file gốc và cấp lại mã theo dữ liệu đầy đủ mới nhất, thay vì
    // giữ proposed cũ (mã cấp theo bản thiếu đời sâu sẽ trùng mãi, kẹt vòng lặp).
    if (compareState.sourceFile) {
      try {
        const { kind, file } = compareState.sourceFile;
        const thayThe = Boolean(compareState.replaceAll);
        const res =
          kind === 'excel'
            ? parseGiaPhaRows(await readImportFileRows(file), fresh, { replaceAll: thayThe })
            : parseGedcom(await file.text(), fresh, { replaceAll: thayThe });
        setExcelIssues({ errors: res.errors, warnings: res.warnings });
        if (res.errors.length > 0) {
          setCompareState(null);
          setStatusMsg(`Chưa nhập được: file có ${res.errors.length} lỗi (chữ đỏ bên dưới). Sửa trong Excel rồi tải lại.`);
          return;
        }
        if (!res.added.length && !res.updated?.length) {
          setCompareState(null);
          setStatusMsg(`Đã tải dữ liệu mới nhất: file không còn người mới nào${res.skippedCount ? ` — ${res.skippedCount} người đã có trên cây, đã bỏ qua` : ''}.`);
          return;
        }
        const base = thayThe ? res.added : apCapNhatNhap(fresh, res);
        setCompareState({
          ...compareState,
          current: fresh,
          proposed: prepareProposed ? prepareProposed(base, thayThe) : base,
          label: thayThe
            ? `THAY THẾ TOÀN BỘ bằng ${kind === 'excel' ? 'Excel' : 'GEDCOM'} "${file.name}" (xóa ${fresh.length} người cũ, nhập ${res.added.length} người)`
            : `Nhập ${kind === 'excel' ? 'Excel' : 'GEDCOM'} "${file.name}" (thêm ${res.added.length} người${res.updatedCount ? `, cập nhật ${res.updatedCount} người đã có` : ''}${res.skippedCount ? `, ${res.skippedCount} người đã có trên cây` : ''}${res.unlinkedCount ? `, ${res.unlinkedCount} chưa nối` : ''})`,
          unlinkedNewIds: res.added.filter((m) => m.vai_tro !== 'vo_dau' && !m.id_bo && m.doi > 1).map((m) => m.id),
          notice: 'Đã tải dữ liệu mới nhất, đọc lại file và cấp lại mã. Soát các thay đổi rồi bấm Lưu, hoặc Hủy.',
          conflictCount: 0,
          nonce: Date.now(),
        });
        return;
      } catch (err: any) {
        setStatusMsg(`Chưa đọc lại được file: ${err?.message || 'file không đọc được'}`);
        return;
      }
    }
    setCompareState({
      ...compareState,
      current: fresh,
      notice: 'Đã tải dữ liệu mới nhất và áp lại bản nhập. Soát các thay đổi rồi bấm Lưu, hoặc Hủy.',
      conflictCount: 0,
      nonce: Date.now(),
    });
  };

  // Gỡ bản sao do nhập lặp (vd nhập cùng file nhiều lần lên 3001 người):
  // chỉ đề xuất xóa bản sao cùng chữ ký cấu trúc, qua So sánh + mật khẩu Admin.
  const handleCleanupDuplicates = async () => {
    if (busy) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const fresh = fetchFreshMembers ? await fetchFreshMembers() : members;
      const kq = timBanSaoNhapLap(fresh);
      if (!kq.removeIds.length) {
        setStatusMsg(`Đã rà ${fresh.length} người: không thấy bản sao nhập lặp nào đủ chắc chắn để gỡ tự động.`);
        return;
      }
      setCompareState({
        current: fresh,
        proposed: kq.keepers,
        label: `Gỡ bản sao nhập lặp (xóa ${kq.removeIds.length} bản sao, còn ${kq.keepers.length} người)`,
        fileName: 'go-ban-sao-nhap-lap',
        history: [],
        historyAvailable: false,
        notice: `Tìm thấy ${kq.removeIds.length} bản sao của ${kq.groupCount} người (cùng tên, đời, vai trò và quan hệ Cha/mẹ/chồng). Chỉ xóa bản sao, giữ bản đầy đủ/mã gốc hơn và nối lại quan hệ sang bản giữ. Nên sao lưu trước khi lưu.`,
        mode: 'replaceAll',
        cleanup: true,
        nonce: Date.now(),
      });
    } catch (err: any) {
      setStatusMsg(`Chưa rà được bản sao: ${err?.message || 'lỗi không rõ'}`);
    } finally {
      setBusy(false);
    }
  };

  // Khôi phục thu_tu theo order gốc: app tự nạp file SQL gốc từ repo,
  // kiểm tra tổng rồi mở màn So sánh (chỉ đổi cột Thứ tự). Không chép
  // SQL tay vào SQL Editor nữa — chép tay từng làm dãy order dịch vị trí.
  const handleSuaOrderGoc = async () => {
    if (busy) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const res = await fetch(ORDER_GOC_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Không tải được file order gốc (mã ${res.status}).`);
      const order = phanTichOrderGoc(await res.text());
      const fresh = fetchFreshMembers ? await fetchFreshMembers() : members;
      const { proposed, soLech } = deXuatSuaOrderGoc(fresh, order);
      if (soLech === 0) {
        setStatusMsg('Thứ tự trên cây đã khớp order gốc đủ 992 người, không cần sửa.');
        return;
      }
      setCompareState({
        current: fresh,
        proposed,
        label: `Khôi phục thứ tự theo order gốc (sửa ${soLech} người lệch trong 992 người)`,
        fileName: 'sua-thu-tu-order-goc-992-nguoi.sql',
        history: [],
        historyAvailable: false,
        notice:
          'Chỉ đổi cột Thứ tự về order chung từ Cha (gộp mẹ theo thứ tự vợ, con gái gộp chung con trai), ' +
          'không đụng tên, quan hệ hay ảnh. File gốc đã qua kiểm tra tổng 992 người. ' +
          'Soát các dòng rồi bấm Lưu, hoặc Hủy để không ghi gì.',
        mode: 'partial',
        nonce: Date.now(),
      });
    } catch (err: any) {
      setStatusMsg(`Chưa sửa được thứ tự: ${err?.message || 'lỗi không rõ'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-2 sm:p-4 backdrop-blur-[1px] overflow-y-auto overscroll-contain">
      <div className="bg-[#fdfaf3] w-full max-w-lg max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] flex flex-col rounded-2xl shadow-2xl border border-amber-900/20 overflow-hidden my-auto">
        <div className="px-5 py-4 shrink-0 bg-gradient-to-r from-stone-900 to-red-900 text-white flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">Xuất nhập file dữ liệu</h2>
          </div>
          <NutDongTron onClick={onClose} />
        </div>

        <div className="p-5 space-y-4 text-xs flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y [-webkit-overflow-scrolling:touch]">
          {isSupabaseConfigured && (
            <details className="group">
              <summary className="min-h-[48px] p-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden"><span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white text-emerald-800 text-xs shrink-0">1</span> Sao lưu trước khi nhập <span className="ml-auto text-xs font-semibold opacity-90 group-open:hidden">Bấm để mở ▾</span><span className="ml-auto text-xs font-semibold opacity-90 hidden group-open:inline">Thu lại ▴</span></summary>
              <div className="mt-2"><SaoLuuPanel /></div>
            </details>
          )}

          <div className="bg-white rounded-xl border border-stone-200 p-4 space-y-2.5">
            <div className="font-bold text-stone-900 text-sm flex items-center gap-2"><span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-stone-900 text-white text-xs shrink-0">2</span> Chọn cách nhập <HelpButton topic="nhap_excel" /></div>
            <div className="grid grid-cols-1 gap-2" role="radiogroup" aria-label="Cách nhập file">
              <button type="button" role="radio" aria-checked={importMode === 'add'} onClick={() => { setImportMode('add'); setExcelIssues(null); setStatusMsg(''); }} className={`min-h-[48px] p-3 rounded-xl border text-left cursor-pointer ${importMode === 'add' ? 'bg-sky-700 text-white border-sky-700' : 'bg-white text-stone-800 border-stone-300'}`}>
                <strong>Thêm người mới, bỏ qua trùng</strong>
                <span className="block text-xs opacity-90">Giữ nguyên dữ liệu cũ; người đã có trong file sẽ bị bỏ qua, không nhân bản.</span>
              </button>
              <button type="button" role="radio" aria-checked={importMode === 'replace'} onClick={() => { setImportMode('replace'); setExcelIssues(null); setStatusMsg('Đang chọn THAY THẾ TOÀN BỘ: tích đã sao lưu rồi bấm nút đỏ XÓA DỮ LIỆU CŨ, NHẬP FILE EXCEL NÀY ngay dưới — dữ liệu cũ sẽ bị xóa sạch, không bỏ qua người trùng.'); }} className={`min-h-[48px] p-3 rounded-xl border text-left cursor-pointer ${importMode === 'replace' ? 'bg-rose-700 text-white border-rose-700' : 'bg-white text-stone-800 border-stone-300'}`}>
                <strong>Thay thế toàn bộ dữ liệu cũ</strong>
                <span className="block text-xs opacity-90">Xóa hết {members.length} người hiện tại rồi nhập file này. Chọn mục này xong, tích đã sao lưu, nút đỏ XÓA DỮ LIỆU CŨ, NHẬP FILE EXCEL NÀY hiện ngay dưới.</span>
              </button>
            </div>
            {importMode === 'replace' && (
              <label className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 cursor-pointer">
                <input type="checkbox" checked={daSaoLuu} onChange={(e) => setDaSaoLuu(e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0" />
                <span>Tôi đã <strong>sao lưu</strong> dữ liệu hiện tại (Bước 1 ở trên) và hiểu toàn bộ dữ liệu cũ sẽ bị xóa khi lưu ở màn hình So sánh.</span>
              </label>
            )}
            <div className="font-bold text-stone-900 text-sm flex items-center gap-2 pt-1"><span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-stone-900 text-white text-xs shrink-0">3</span> Chọn file để nhập</div>
            <input value={editorName} onChange={(e) => onEditorNameChange(e.target.value)} placeholder="Họ tên người nhập file" className="w-full min-h-[44px] px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white text-sm" />
            <input ref={excelInputRef} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={handleExcelFile} className="hidden" />
            <button type="button" disabled={busy || (importMode === 'replace' && !daSaoLuu)} onClick={() => excelInputRef.current?.click()} className={`w-full p-3 rounded-xl text-white font-bold flex items-center justify-center gap-2 cursor-pointer ${importMode === 'replace' ? 'min-h-[56px] bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-base ring-2 ring-rose-300' : 'min-h-[48px] bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-sm'}`}>
              <Upload className="w-4 h-4" /> {importMode === 'replace' ? 'XÓA DỮ LIỆU CŨ, NHẬP FILE EXCEL NÀY' : 'Nhập file Excel đã điền'}
            </button>
            <input ref={gedcomInputRef} type="file" accept=".ged,.gedcom,text/plain" onChange={handleGedcomFile} className="hidden" />
            <button type="button" disabled={busy || (importMode === 'replace' && !daSaoLuu)} onClick={() => gedcomInputRef.current?.click()} className={`w-full p-3 rounded-xl text-white font-bold flex items-center justify-center gap-2 cursor-pointer ${importMode === 'replace' ? 'min-h-[56px] bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-base ring-2 ring-rose-300' : 'min-h-[48px] bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-sm'}`}>
              <Upload className="w-4 h-4" /> {importMode === 'replace' ? 'XÓA DỮ LIỆU CŨ, NHẬP FILE GEDCOM NÀY' : 'Nhập file GEDCOM (.ged)'}
            </button>
            <a href={EXCEL_TEMPLATE_URL} download="mau-nhap-gia-pha.xlsx" className="min-h-[44px] p-2.5 rounded-xl border border-sky-400 bg-white hover:bg-sky-50 text-sky-950 font-semibold flex items-center justify-center gap-2 text-xs">
              <Download className="w-4 h-4" /> Chưa có file? Tải file mẫu Excel
            </a>
            <p className="text-xs text-stone-500">GEDCOM là định dạng trao đổi gia phả chung: xuất để mở ở app khác, nhập file .ged từ app khác vào đây — xem So sánh trước khi lưu. File Excel trên 5MB: lưu dạng CSV rồi nhập.</p>
            {excelIssues && (excelIssues.errors.length > 0 || excelIssues.warnings.length > 0) ? (
              <div className="max-h-48 overflow-y-auto rounded-lg bg-white border border-stone-200 p-2 space-y-1 text-sm">
                {excelIssues.errors.slice(0, 50).map((x, i) => (<div key={`e${i}`} className="text-rose-700 font-semibold">• {formatIssue(x)}</div>))}
                {excelIssues.errors.length > 50 ? <div className="text-rose-700">… và {excelIssues.errors.length - 50} lỗi nữa.</div> : null}
                {excelIssues.warnings.slice(0, 50).map((x, i) => (<div key={`w${i}`} className="text-amber-800">• {formatIssue(x)}</div>))}
              </div>
            ) : null}
          </div>

          {statusMsg && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 font-semibold text-stone-800">
              {statusMsg}
            </div>
          )}

          {isSupabaseConfigured && supabaseNeedsSeed && (
            <div className="p-3.5 rounded-xl bg-amber-100 border border-amber-400 text-amber-950 space-y-2">
              <div className="font-bold">
                ☁️ Bảng `members` trên Supabase hiện đang trống (0 bản ghi)!
              </div>
              <p>
                Bạn có thể bấm nút bên dưới để nạp ngay toàn bộ thành viên mẫu lên
                Supabase (tương đương chạy lệnh <code>npm run seed</code>).
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onSeedBundledToSupabase();
                    setStatusMsg('✅ Đã đồng bộ thành viên mẫu lên Supabase thành công!');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3.5 py-2 rounded-lg bg-red-800 hover:bg-red-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CloudUpload className="w-4 h-4" /> Nạp thành viên mẫu lên Supabase ngay
              </button>
            </div>
          )}

          <div className="bg-white rounded-xl border border-amber-300 p-4 space-y-2.5">
            <div className="font-bold text-stone-900 text-sm">Xuất file <span className="font-normal text-stone-500">(nhóm riêng, không liên quan nhập file)</span></div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={() => setBranchMode('total')} className={`min-h-[44px] p-2 rounded-xl font-bold cursor-pointer border ${branchMode === 'total' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-stone-800 border-stone-300 hover:bg-amber-50'}`}>Tổng gia phả</button>
              <button type="button" onClick={() => setBranchMode('generation')} className={`min-h-[44px] p-2 rounded-xl font-bold cursor-pointer border ${branchMode === 'generation' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-stone-800 border-stone-300 hover:bg-amber-50'}`}>Theo đời</button>
              <button type="button" onClick={() => setBranchMode('branch')} className={`min-h-[44px] p-2 rounded-xl font-bold cursor-pointer border ${branchMode === 'branch' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-stone-800 border-stone-300 hover:bg-amber-50'}`}>Theo chi</button>
            </div>
            {branchMode === 'generation' && (
              <select value={branchDoi} onChange={(e) => setBranchDoi(Number(e.target.value))} className="w-full min-h-[44px] px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white text-sm" aria-label="Chọn đời bắt đầu">
                {doiOptions.map((d) => (<option key={d} value={d}>Từ đời {d}</option>))}
              </select>
            )}
            {branchMode === 'branch' && (
              <div className="space-y-2">
                <input value={branchSearch} onChange={(e) => setBranchSearch(e.target.value)} placeholder="Tìm người đầu chi theo tên (không cần dấu)" className="w-full min-h-[44px] px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white text-sm" aria-label="Tìm người đầu chi" />
                <select value={branchRootId} onChange={(e) => setBranchRootId(e.target.value)} className="w-full min-h-[44px] px-2.5 py-1.5 border border-stone-300 rounded-lg bg-white text-sm" aria-label="Chọn người đầu chi">
                  <option value="">— Chọn người đầu chi —</option>
                  {branchRoots
                    .filter((m) => !branchSearch.trim() || m.ho_ten.toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(branchSearch.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
                    .slice(0, 200)
                    .map((m) => (<option key={m.id} value={m.id}>{m.ho_ten} — đời {m.doi}{m.nam_sinh ? `, sinh ${m.nam_sinh}` : ''}</option>))}
                </select>
                {branchRootId && <p className="text-stone-600">Chi này có <strong>{branchSel.members.length} người</strong> (đầu chi, vợ và con cháu).</p>}
              </div>
            )}
            {branchExportLosses(branchSel).map((l, i) => (<p key={i} className="text-amber-800">⚠️ {l}</p>))}
            <button type="button" disabled={busy || branchSel.members.length === 0} onClick={() => void handleExportBranch()} className="w-full min-h-[48px] p-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2 cursor-pointer">
              <FileSpreadsheet className="w-4 h-4" /> Xuất file{branchSel.members.length ? ` (${branchSel.members.length} người)` : ''}
            </button>
            <button type="button" disabled={busy || branchSel.members.length === 0} onClick={handleExportGedcom} className="w-full min-h-[48px] p-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2 cursor-pointer">
              <Download className="w-4 h-4" /> Xuất GEDCOM (.ged){branchSel.members.length ? ` (${branchSel.members.length} người)` : ''}
            </button>
            <button type="button" disabled={busy || branchSel.members.length === 0} onClick={handleExportCsv} className="w-full min-h-[48px] p-3 rounded-xl bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2 cursor-pointer">
              <Download className="w-4 h-4" /> Xuất CSV một file duy nhất (gộp Data + dData){branchSel.members.length ? ` (${branchSel.members.length} người)` : ''}
            </button>
          </div>

          {isSupabaseConfigured && onSyncFamilyAppFull && (
            <div className="bg-white rounded-xl border border-teal-300 p-4 space-y-2.5">
              <div className="font-bold text-stone-900 text-sm">Đồng bộ với family-app</div>
              <p className="text-xs text-stone-600">
                Gửi toàn bộ người sang family-app (đầu mối chính trên Render; bản Vercel
                chung MongoDB nên tự thấy dữ liệu) rồi kéo bản mới nhất về, bên nào sửa
                sau thắng. Sửa/xóa/nhập thường ngày app tự đồng bộ ngay, nút này để
                đối chiếu toàn bộ khi cần.
              </p>
              <button
                type="button"
                disabled={syncBusy}
                onClick={async () => {
                  setSyncBusy(true);
                  setSyncReport(null);
                  setSyncError(null);
                  try {
                    const report = await onSyncFamilyAppFull();
                    setSyncReport(report);
                  } catch (err: any) {
                    setSyncError({
                      message: err?.message || 'lỗi không rõ',
                      pending: typeof err?.pending === 'number' ? err.pending : undefined,
                      queued: err?.queued === true,
                      peer: typeof err?.peer === 'string' ? err.peer : undefined,
                    });
                  } finally {
                    setSyncBusy(false);
                  }
                }}
                className="w-full min-h-[48px] p-3 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${syncBusy ? 'animate-spin' : ''}`} />
                {syncBusy ? 'Đang đồng bộ toàn bộ…' : 'Đồng bộ toàn bộ với family-app'}
              </button>
              {syncError && (
                <div ref={syncResultRef} role="alert" className={`p-3 rounded-xl border space-y-1 ${syncError.queued ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-rose-50 border-rose-300 text-rose-950'}`}>
                  <div className="font-bold">{syncError.queued ? '⏳ Đã xếp hàng chờ đồng bộ với family-app' : '❌ Chưa đồng bộ được với family-app'}</div>
                  <div>{syncError.message}</div>
                  {syncError.peer ? <div>Đầu mối: <strong>{syncError.peer}</strong></div> : null}
                  {typeof syncError.pending === 'number' ? (
                    <div>Hàng đợi chờ đồng bộ: <strong>{syncError.queued ? Math.max(1, syncError.pending) : syncError.pending}</strong> sự kiện{syncError.queued || syncError.pending > 0 ? ' — app tự thử lại mỗi 5 phút, không mất dữ liệu' : ''}</div>
                  ) : null}
                </div>
              )}
              {syncReport && (
                <div ref={syncResultRef} role="status" className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 space-y-1">
                  <div className="font-bold">{syncReport.pending > 0 ? '⏳ Đã đồng bộ, còn sự kiện chờ thử lại' : '✅ Đã đồng bộ toàn bộ với family-app'}</div>
                  <div>Đầu mối: <strong>{syncReport.peer}</strong></div>
                  {typeof syncReport.people === 'number' ? (
                    <div>Đã gửi sang family-app: <strong>{syncReport.people}</strong> người{typeof syncReport.chunks === 'number' ? <> theo <strong>{syncReport.chunks}</strong> lô</> : null}</div>
                  ) : null}
                  <div>Khớp cả hai bên: <strong>{syncReport.matched}</strong> người</div>
                  <div>Chỉ có ở giaphatree: <strong>{syncReport.onlyGiaphatree}</strong> · Chỉ có ở family-app: <strong>{syncReport.onlyFamilyApp}</strong></div>
                  <div>Đã áp dụng bản mới từ family-app: <strong>{syncReport.applied}</strong> · Xung đột (bản cũ bị bỏ qua): <strong>{syncReport.conflicts}</strong></div>
                  <div>Đã xóa theo family-app: <strong>{syncReport.deleted}</strong> · Bị từ chối (dữ liệu không hợp lệ): <strong>{syncReport.rejected}</strong></div>
                  <div>Hàng đợi chờ đồng bộ (Render ngủ): <strong>{syncReport.pending}</strong> sự kiện{syncReport.pending > 0 ? ' — app tự thử lại mỗi 5 phút' : ''}</div>
                  {typeof syncReport.avatarConverted === 'number' || typeof syncReport.avatarPending === 'number' ? (
                    <div>
                      Ảnh đại diện trong kho Supabase đã chuyển sang Cloudinary: <strong>{syncReport.avatarConverted ?? 0}</strong>
                      {' · '}còn chờ chuyển: <strong>{syncReport.avatarPending ?? 0}</strong>
                      {(syncReport.avatarPending ?? 0) > 0
                        ? ' — app tự thử lại mỗi 5 phút (hoặc bấm Đồng bộ toàn bộ lại), chưa gửi ảnh cũ sang family-app cho những người này'
                        : ''}
                    </div>
                  ) : null}
                  {typeof syncReport.imageApplied === 'number' ? (
                    <div>Ảnh family-app đã áp dụng từ giaphatree: <strong>{syncReport.imageApplied}</strong></div>
                  ) : null}
                  {syncReport.avatarNote ? <div>{syncReport.avatarNote}</div> : null}
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl border border-dashed border-stone-300 p-3 space-y-1.5">
            <div className="font-semibold text-stone-700 text-xs">Việc phụ: gỡ bản sao nhập lặp</div>
            <button type="button" disabled={busy} onClick={() => void handleCleanupDuplicates()} className="w-full min-h-[44px] p-2.5 rounded-xl bg-white border-2 border-stone-300 hover:border-stone-400 disabled:opacity-50 text-stone-600 font-semibold flex items-center justify-center gap-2 text-xs cursor-pointer">
              Chỉ rà bản sao nhập lặp ({members.length} người) — không phải nút xóa dữ liệu cũ
            </button>
            <p className="text-xs text-stone-500">Nhập lại cùng file Excel/GEDCOM: người đã có sẽ bị bỏ qua, không nhân bản. Nếu đã lỡ nhập lặp, bấm nút trên để rà và gỡ bản sao qua màn hình So sánh.</p>
            <button type="button" disabled={busy} onClick={() => void handleSuaOrderGoc()} className="w-full min-h-[44px] p-2.5 rounded-xl bg-white border-2 border-emerald-600 hover:border-emerald-700 disabled:opacity-50 text-emerald-800 font-semibold flex items-center justify-center gap-2 text-xs cursor-pointer">
              Khôi phục thứ tự theo order gốc (992 người) — qua màn hình So sánh
            </button>
            <p className="text-xs text-stone-500">App tự nạp file order gốc từ repo và kiểm tra tổng trước khi đề xuất sửa cột Thứ tự; không cần chép SQL tay vào Supabase.</p>
          </div>

        </div>
      </div>

      {compareState && (
        <CompareChangesModal
          key={compareState.nonce}
          open
          title={compareState.label}
          current={compareState.current}
          proposed={compareState.proposed}
          mode={compareState.mode ?? (replaceAllMode ? 'replaceAll' : 'partial')}
          history={compareState.history}
          historyAvailable={compareState.historyAvailable}
          notice={compareState.notice}
          conflictCount={compareState.conflictCount ?? 0}
          onReloadLatest={fetchFreshMembers ? handleReloadLatestCompare : undefined}
          bulkImport={!compareState.cleanup}
          defaultBypassReason={
            compareState.unlinkedNewIds?.length
              ? (issue) =>
                  issue.rule === 'R2' && compareState.unlinkedNewIds!.includes(issue.memberId) && /chưa nối Cha/.test(issue.message)
                    ? 'Nhập Excel: chưa biết Cha, để ở hàng Chưa nối'
                    : ''
              : undefined
          }
          requireAdminPassword={replaceAllMode || Boolean(compareState.cleanup) || Boolean(compareState.replaceAll)}
          onCheckAdminPassword={onCheckAdminPassword}
          onCancel={() => {
            setCompareState(null);
            setStatusMsg('Đã hủy nhập file — không ghi thay đổi nào.');
          }}
          onConfirm={handleConfirmImport}
        />
      )}
    </div>
  );
};

interface PwaInstallModalProps {
  open: boolean;
  canNativeInstall: boolean;
  onTriggerNativeInstall: () => void;
  onClose: () => void;
}

export const PwaInstallModal: React.FC<PwaInstallModalProps> = ({
  open,
  canNativeInstall,
  onTriggerNativeInstall,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div className="bg-[#fdfaf3] w-full max-w-md rounded-2xl shadow-2xl border border-amber-900/20 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-red-900 to-amber-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-amber-300" />
            <h2 className="font-bold text-base">Cài Đặt Ứng Dụng Gia Phả Ra Màn Hình Chính</h2>
          </div>
          <NutDongTron onClick={onClose} />
        </div>

        <div className="p-5 space-y-3.5 text-xs text-stone-700">
          {canNativeInstall && (
            <button
              type="button"
              onClick={() => {
                onTriggerNativeInstall();
                onClose();
              }}
              className="w-full py-3 rounded-xl bg-red-800 hover:bg-red-900 text-white font-bold text-sm cursor-pointer shadow"
            >
              📲 Cài đặt ngay lên thiết bị này
            </button>
          )}

          <div className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-1.5">
            <div className="font-bold text-stone-900">🍎 Điện thoại iPhone / iPad (Safari):</div>
            <p>
              1. Bấm nút <strong>Chia sẻ (Share ↑)</strong> ở thanh dưới cùng Safari.
              <br />
              2. Cuộn xuống chọn <strong>"Thêm vào MH chính" (Add to Home Screen)</strong> → bấm{' '}
              <strong>Thêm</strong>.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-1.5">
            <div className="font-bold text-stone-900">🤖 Điện thoại Android (Chrome):</div>
            <p>
              Bấm biểu tượng <strong>⋮ (3 chấm góc phải trên)</strong> → chọn{' '}
              <strong>"Cài đặt ứng dụng"</strong> hoặc <strong>"Thêm vào màn hình chính"</strong>.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-1.5">
            <div className="font-bold text-stone-900">💻 Máy tính Windows / Mac (Chrome, Edge):</div>
            <p>
              Bấm biểu tượng <strong>Cài đặt (🖥️↓)</strong> ở góc phải thanh địa chỉ URL để ghim
              App ra Desktop / Taskbar như phần mềm độc lập.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
