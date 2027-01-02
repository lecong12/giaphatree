import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Filter,
  History,
  Search,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AdminBranchEditorTab } from './components/admin/AdminBranchEditorTab';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AdminDirectEditModal } from './components/admin/AdminDirectEditModal';
import { anhChoXoa } from './utils/moPhan';
import { ApprovalQueueModal } from './components/admin/ApprovalQueueModal';
import {
  AdminBackupModal,
  LoginModal,
  PwaInstallModal,
} from './components/modals/AuthAndBackupModal';
import { KinshipModal } from './components/modals/KinshipModal';
import { LunarCalendarModal } from './components/modals/LunarCalendarModal';
import { MemberDetailDrawer } from './components/common/MemberDetailDrawer';
import { ChangeHistoryModal, formatChangeTime } from './components/admin/ChangeHistory';
// Lệnh 032: giữ bảng "Tiến độ xác nhận" của bản họ Nguyễn Ô Cách (anh Hán chọn giữ).
import { ConfirmationProgressModal } from './components/modals/ConfirmationProgressModal';
import { OrgChartCanvas } from './components/tree/OrgChartCanvas';
import { PrintModal } from './components/print/PrintModal';
import { ProposalModal } from './components/modals/ProposalModal';
import { GuideModal, guideSeen, markGuideSeen } from './components/modals/Guide';
import { StatisticsModal } from './components/modals/StatisticsModal';
import { ConfirmationPage } from './components/common/ConfirmationPage';
import { ConfirmationListModal } from './components/modals/ConfirmationListModal';
import type { FinalExportReason } from './components/print/FinalExportSection';
import { TreeControlActions, TreeDisplayControls } from './components/tree/TreeDisplayControls';
import { useGenealogyStore } from './hooks/useGenealogyStore';
import { useAppModals } from './hooks/useAppModals';
import { CsvColumnKey, Member, MemberChange } from './types/genealogy';
import { detectDataWarnings, hasOcrWarningText, rankMemberSearch } from './utils/genealogyRules';
import { UpdateGuide } from './components/modals/UpdateGuide';
import { ManChaoDaoHieu, danhDauDaXemChao, useCauDaoHieu } from './components/common/ManChaoDaoHieu';
import { motherConfirmNote } from './utils/motherProposal';
import { encodeWifeOrder, nhanVoHienThi, WIFE_ORDER_CHANGE_FIELD, WIFE_ORDER_REQUEST_TYPE, wivesOfHusband } from './utils/wifeOrder';
import { daysLeftLabel, upcomingAnniversaries } from './utils/lunar';
import { isPrintVisible, membersForTree } from './utils/printVisibility';
import { useXemCay } from './features/xem-cay/useXemCay';
import { ManChoDuLieu, canChoDuLieu, laLoiTai } from './features/tai-du-lieu/ManChoDuLieu';
import { MenuTrangChinh } from './features/menu-truot/MenuTrangChinh';
import { ChuGiaiDau } from './features/menu-truot/ChuGiaiDau';
import { NutNgoaiMenu } from './features/menu-truot/NutNgoaiMenu';
import { NutDongTron, ThanhVeCay } from './features/menu-truot/NutDongTron';
import type { DauVaoMenu, MaMuc } from './features/menu-truot/duLieuMenu';
import { CongDiSan, type MucCong } from './features/cong-di-san/CongDiSan';
import { QuanTri, type MucQuanTri } from './features/quan-tri/QuanTri';
import { HoSo, type MucHoSo } from './features/ho-so/HoSo';
import { DotBon, type MucDotBon } from './features/dot-bon/DotBon';
import { DotNam, type MucDotNam } from './features/dot-nam/DotNam';
import { docCaiDatTienIchTuMay, duocMoTienIch, type MaTienIch } from './features/dot-nam/duLieuDotNam';

export function App() {
  const store = useGenealogyStore();
  useEffect(() => {
    // Lệnh 024 (anh Hán 15/12: "ai cần thì đọc lần đầu thôi"): chỉ tự hiện một
    // lần trên mỗi máy. Ghi "đã xem" ngay lúc mở, không đợi bấm Đóng, vì trên
    // Android bấm nút Quay lại / tắt app giữa chừng thì hộp chưa kịp ghi và lần
    // đăng nhập sau lại hiện. Mở lại bằng nút "Hướng dẫn" trên thanh đầu.
    if (store.role === 'member' && !guideSeen()) {
      markGuideSeen();
      setGuideOpen(true);
    }
  }, [store.role]);

  // Main workspace tab: ORG_CHART vs ADMIN_BRANCH_EDITOR (Admin only!)
  const [activeTab, setActiveTab] = useState<'ORG_CHART' | 'ADMIN_EDITOR'>('ORG_CHART');
  // Đợt 1 (31/12/2026): Cổng di sản (trang chủ / thống kê / tiện ích).
  const [congMo, setCongMo] = useState<MucCong | null>(null);
  // Đợt 2 (31/12/2026): trang Quản trị.
  const [quanTriMo, setQuanTriMo] = useState<MucQuanTri | null>(null);
  // Đợt 3 (31/12/2026): trang Hồ sơ & xác nhận (ngoài luồng in).
  const [hoSoMo, setHoSoMo] = useState<MucHoSo | null>(null);
  // Đợt 4 (31/12/2026): Việc họ (xưng hô, mộ phần, quỹ họ, nhắc giỗ). Ngoài luồng in.
  const [dotBonMo, setDotBonMo] = useState<MucDotBon | null>(null);
  // Đợt 5 (31/12/2026): Quản lý nâng cao. Ngoài luồng in.
  const [dotNamMo, setDotNamMo] = useState<MucDotNam | null>(null);
  // Mở thẳng cổng bằng đường dẫn #cong-di-san / #thong-ke-dong-toc / #tien-ich.
  useEffect(() => {
    const h = window.location.hash;
    if (h === '#cong-di-san') setCongMo('trang-chu');
    else if (h === '#thong-ke-dong-toc') setCongMo('thong-ke');
    else if (h === '#tien-ich') setCongMo('tien-ich');
    else if (h === '#quan-tri') setQuanTriMo('thanh-vien');
    else if (h === '#bai-viet') setQuanTriMo('bai-viet');
    else if (h === '#su-kien') setQuanTriMo('su-kien');
    else if (h === '#album-anh') setQuanTriMo('album');
    else if (h === '#ho-so' || h === '#xac-nhan-ca-ho') setHoSoMo('xac-nhan');
    else if (h === '#kho-anh' || h === '#ky-uc') setHoSoMo('kho-anh');
    else if (h === '#lich-su-thay-doi') setHoSoMo('lich-su');
    else if (h === '#lich-su-an-ban' || h === '#xuat-jpeg') setHoSoMo('in-an');
    else if (h === '#viec-ho' || h === '#tra-xung-ho') setDotBonMo('xung-ho');
    else if (h === '#mo-phan') setDotBonMo('mo-phan');
    else if (h === '#quy-ho' || h === '#cong-duc') setDotBonMo('quy-ho');
    else if (h === '#nhac-gio-email' || h === '#mung-tho') setDotBonMo('nhac-gio');
    else if (h === '#thong-ke-tong-hop') setDotBonMo('tong-hop');
    else if (h === '#quan-ly-nang-cao' || h === '#khoi-phuc-lich-su') setDotNamMo('khoi-phuc');
    else if (h === '#bat-tat-tien-ich') setDotNamMo('tien-ich');
    else if (h === '#danh-muc-chi-phai') setDotNamMo('chi-phai');
    else if (h === '#nhap-hoc-van') setDotNamMo('hoc-van');
  }, []);

  // Header starts collapsed so the tree gets the screen (esp. on phones);
  // tap the down arrow to expand when needed. Choice persists (key v2).
  const [headerCollapsed, setHeaderCollapsed] = useState<boolean>(() => {
    // Mobile (<1024px) luôn mở đầu ở thanh mỏng: phần đỏ mở rộng chiếm
    // hơn 1/3 màn hình điện thoại (anh Lê 31/12/2026). Bấm nút mũi tên
    // mới hiện chú thích; desktop nhớ trạng thái đã chọn.
    try {
      if (window.matchMedia('(max-width: 1023px)').matches) return true;
      const saved = localStorage.getItem('gia_pha_header_collapsed_v2');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const toggleHeaderCollapsed = () => {
    setHeaderCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('gia_pha_header_collapsed_v2', next ? '1' : '0');
      } catch {
        /* ignore storage errors */
      }
      return next;
    });
  };

  // If user logs out of admin while inside ADMIN_EDITOR, return to ORG_CHART
  useEffect(() => {
    if (store.role !== 'admin' && activeTab === 'ADMIN_EDITOR') {
      setActiveTab('ORG_CHART');
    }
  }, [activeTab, store.role]);

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);

  const [filterDoi, setFilterDoi] = useState<number | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'con_song' | 'da_mat'>('all');
  const [filterAcademic, setFilterAcademic] = useState<'all' | 'liet_sy'>('all');
  const [filterNeedsCheck, setFilterNeedsCheck] = useState<boolean>(false);
  const [showFilterBar, setShowFilterBar] = useState<boolean>(false);
  const [showFilteredResultsDrawer, setShowFilteredResultsDrawer] = useState<boolean>(false);

  // Selected / Focused states on Org Chart
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [highlightedMemberId, setHighlightedMemberId] = useState<string | null>(null);
  const [focusedRootId, setFocusedRootId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ memberId: string; nonce: number } | null>(
    null
  );

  const {
    loginModalOpen, setLoginModalOpen, backupModalOpen, setBackupModalOpen,
    confirmationProgressOpen, setConfirmationProgressOpen, lunarModalOpen, setLunarModalOpen,
    statsModalOpen, setStatsModalOpen, printModalOpen, setPrintModalOpen,
    kinshipModalOpen, setKinshipModalOpen, kinshipInitialMember, setKinshipInitialMember,
    approvalModalOpen, setApprovalModalOpen, approvalInitialTab, setApprovalInitialTab,
    confirmationListOpen, setConfirmationListOpen, confirmationRootId,
    changeHistoryModalOpen, setChangeHistoryModalOpen, proposalState, setProposalState,
    directEditState, setDirectEditState, deferredInstallPrompt, setDeferredInstallPrompt,
    pwaModalOpen, setPwaModalOpen, guideOpen, setGuideOpen,
  } = useAppModals();
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-search-wrap]')) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedMember = useMemo(
    () => (selectedMemberId ? store.members.find((m) => m.id === selectedMemberId) ?? null : null),
    [selectedMemberId, store.members]
  );

  // Real-time warnings
  // Bỏ tích hiển thị: ẩn cả cây online + file in. Thống kê, xác nhận và
  // số trên đầu trang CHỈ tính người hiển thị, khớp số người trên phả đồ;
  // tìm kiếm/danh sách ẩn vẫn dùng store.members.
  const treeMembers = useMemo(() => membersForTree(store.members), [store.members]);
  const visibleMembers = useMemo(() => store.members.filter(isPrintVisible), [store.members]);
  const visibleConfirmed = useMemo(
    () => visibleMembers.filter((m) => m.xac_nhan === 'da_xac_nhan').length,
    [visibleMembers],
  );
  const warnings = useMemo(() => detectDataWarnings(store.members), [store.members]);
  const warningMemberIds = useMemo(() => new Set(warnings.map((w) => w.memberId)), [warnings]);

  const pendingTargetIds = useMemo(
    () => new Set(store.pendingOnly.map((r) => r.target_id)),
    [store.pendingOnly]
  );

  // Live search matches
  const searchResults = useMemo(
    // Tìm không dấu ("mau van an" ra "MẪU VĂN AN"), cả biệt danh; xếp hạng:
    // khớp nguyên cụm/đúng dấu lên đầu, rồi theo đời.
    () => rankMemberSearch(store.members, searchQuery, 50),
    [searchQuery, store.members],
  );

  // Multi-criteria Filter calculation
  const isAnyFilterActive =
    filterDoi !== 'all' ||
    filterStatus !== 'all' ||
    filterAcademic !== 'all' ||
    filterNeedsCheck;

  const filteredMembers = useMemo(() => {
    if (!isAnyFilterActive) return [];
    return store.members.filter((m) => {
      if (filterDoi !== 'all' && m.doi !== filterDoi) return false;
      if (filterStatus !== 'all' && m.trang_thai !== filterStatus) return false;
      if (filterAcademic === 'liet_sy') {
        const txt = `${m.giai_thuong} ${m.ghi_chu}`.toLocaleUpperCase('vi-VN');
        if (!txt.includes('LIỆT SỸ') && !txt.includes('LIỆT SĨ')) return false;
      }
      if (filterNeedsCheck && !warningMemberIds.has(m.id) && !hasOcrWarningText(m.ghi_chu)) {
        return false;
      }
      return true;
    });
  }, [
    filterAcademic,
    filterDoi,
    filterNeedsCheck,
    filterStatus,
    isAnyFilterActive,
    store.members,
    warningMemberIds,
  ]);

  const matchingFilterIds = useMemo(
    () => (isAnyFilterActive ? new Set(filteredMembers.map((m) => m.id)) : null),
    [filteredMembers, isAnyFilterActive]
  );

  const jumpAndFocusMember = (member: Member, openDrawer = true) => {
    setActiveTab('ORG_CHART');
    // Đang xem riêng nhánh mà người đích nằm ngoài nhánh mới bỏ gốc nhánh;
    // nằm trong nhánh thì giữ nguyên để không văng về đầu cây.
    if (focusedRootId) {
      const byId = new Map(store.members.map((m) => [m.id, m]));
      let cur: Member | undefined = member;
      let inside = false;
      const seen = new Set<string>();
      while (cur && !seen.has(cur.id)) {
        seen.add(cur.id);
        if (cur.id === focusedRootId) {
          inside = true;
          break;
        }
        cur = byId.get(cur.id_chong || cur.id_bo || '');
      }
      if (!inside) setFocusedRootId(null);
    }
    setHighlightedMemberId(member.id);
    setFocusRequest({ memberId: member.id, nonce: Date.now() });
    if (openDrawer) {
      setSelectedMemberId(member.id);
    }
    setTimeout(() => {
      setHighlightedMemberId((cur) => (cur === member.id ? null : cur));
    }, 3500);
  };

  const resetFilters = () => {
    setFilterDoi('all');
    setFilterStatus('all');
    setFilterAcademic('all');
    setFilterNeedsCheck(false);
    setShowFilteredResultsDrawer(false);
  };

  // Bản Nâng cấp: nhắc giỗ trong app — giỗ (âm lịch) trong 30 ngày tới.
  const upcomingGio = useMemo(() => {
    if (store.role === 'guest') return [];
    // Nhắc giỗ cá nhân: đã chọn danh sách thì banner chỉ hiện giỗ đã chọn;
    // chưa chọn ai thì hiện tất cả như cũ.
    const pool =
      store.gioSelectedIds.length > 0
        ? store.members.filter((m) => store.gioSelectedIds.includes(m.id))
        : store.members;
    return upcomingAnniversaries(pool, 30);
  }, [store.gioSelectedIds, store.members, store.role]);
  const [gioBannerDismissed, setGioBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gia_pha_gio_banner_dismissed') === new Date().toDateString();
    } catch {
      return false;
    }
  });
  const dismissGioBanner = () => {
    setGioBannerDismissed(true);
    try {
      localStorage.setItem('gia_pha_gio_banner_dismissed', new Date().toDateString());
    } catch {
      /* ignore */
    }
  };
  // Điện thoại: danh sách giỗ xổ xuống + panel "Hướng dẫn hiển thị" xổ xuống.
  const [gioListOpen, setGioListOpen] = useState(false);
  const [displayGuideOpen, setDisplayGuideOpen] = useState(false);
  // 3 thao tác mở/thu cây do OrgChartCanvas đăng ký (một nguồn trạng thái).
  const [treeActions, setTreeActions] = useState<TreeControlActions | null>(null);
  // Lệnh 047: module Xem cây (link tới một người, Xem theo nhánh, đường nối, Tôi là ai).
  const xemCay = useXemCay({
    members: store.members, treeMembers, avatarUrls: store.avatarUrls, dangOCay: activeTab === 'ORG_CHART',
    showToast: store.showToast, moChiTiet: setSelectedMemberId,
    veCayTaiNguoi: (id) => {
      setKinshipModalOpen(false);
      setFocusedRootId(null);
      setSelectedMemberId(null);
      setActiveTab('ORG_CHART');
      setFocusRequest({ memberId: id, nonce: Date.now() });
    },
  });

  const registerTreeControls = React.useCallback((actions: TreeControlActions | null) => {
    setTreeActions(actions);
  }, []);


  // Ô tìm kiếm dùng chung: màn rộng nằm trong header, điện thoại nằm ngoài
  // header bên phải nút "Hướng dẫn hiển thị" — một trạng thái duy nhất.
  const renderSearchBox = (variant: 'header' | 'mobile', wrapClassName: string) => (
    <div data-search-wrap className={wrapClassName}>
      <Search
        className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
          variant === 'header' ? 'text-amber-200/70' : 'text-amber-900/50'
        }`}
      />
      <input
        type="text"
        value={searchQuery}
        onFocus={() => {
          setSearchDropdownOpen(true);
          setDisplayGuideOpen(false);
        }}
        onChange={(e) => {
          setSearchQuery(e.target.value);
          setSearchDropdownOpen(true);
        }}
        placeholder="Tìm họ tên, năm sinh, ngày giỗ..."
        className={
          variant === 'header'
            ? 'w-full pl-9 pr-8 py-1.5 rounded-xl bg-red-950/70 border border-amber-300/35 text-base text-white placeholder:text-amber-200/55 focus:outline-none focus:ring-2 focus:ring-amber-400'
            : 'w-full pl-9 pr-8 py-1.5 rounded-xl bg-white border border-amber-300 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-400'
        }
      />
      {searchQuery && (
        <button
          type="button"
          onClick={() => setSearchQuery('')}
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${
            variant === 'header'
              ? 'text-amber-200/70 hover:text-white'
              : 'text-stone-400 hover:text-stone-700'
          }`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      {searchDropdownOpen && searchQuery.trim() && (
        <div
          className={`absolute mt-1.5 bg-white text-stone-900 rounded-xl shadow-2xl border border-stone-200 max-h-96 overflow-y-auto overscroll-contain z-50 divide-y divide-stone-100 ${
            variant === 'header'
              ? 'left-0 right-0'
              : 'right-0 w-[min(22rem,calc(100vw-1.5rem))]'
          }`}
        >
          {searchResults.length === 0 ? (
            <div className="p-3 text-xs text-stone-500 text-center">
              Không tìm thấy thành viên khớp với "{searchQuery}"
            </div>
          ) : (
            searchResults.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSearchDropdownOpen(false);
                  (document.activeElement as HTMLElement | null)?.blur();
                  jumpAndFocusMember(m, true);
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-amber-50 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs text-stone-900 truncate-vn">{m.ho_ten}</div>
                  <div className="text-[11px] text-stone-500 truncate">
                    Đời {m.doi}
                    {m.nam_sinh ? `• Sinh: ${m.nam_sinh}` : ''}
                    {m.ngay_gio_am ? `• Giỗ: ${m.ngay_gio_am} ÂL` : ''}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    m.vai_tro === 'xuat_dinh'
                      ? 'bg-red-100 text-red-800'
                      : m.vai_tro === 'vo_dau'
                        ? 'bg-stone-200 text-stone-800'
                        : 'bg-sky-100 text-sky-800'
                  }`}
                >
                  {m.vai_tro === 'xuat_dinh' && m.doi === 1
                    ? 'NGÀI ĐẦU HỌ'
                    : m.vai_tro === 'vo_dau' && m.doi === 1 && m.id_chong
                      ? 'Vợ NGÀI ĐẦU HỌ'
                      : m.vai_tro === 'xuat_dinh'
                        ? 'Suất đinh'
                        : m.vai_tro === 'vo_dau'
                          ? 'Vợ/Dâu'
                          : 'Con gái'}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  const generationsList = useMemo(() => {
    const set = new Set(visibleMembers.map((m) => m.doi));
    return Array.from(set).sort((a, b) => a - b);
  }, [visibleMembers]);

  // Summary counts shown in the header
  const cauDaoHieu = useCauDaoHieu();
  const summaryCounts = useMemo(() => {
    let alive = 0;
    let deceased = 0;
    let martyrs = 0;
    for (const m of visibleMembers) {
      if (m.trang_thai === 'da_mat') deceased += 1;
      else alive += 1;
      if ((m.ghi_chu || '').includes('LIỆT SỸ')) martyrs += 1;
    }
    return { alive, deceased, martyrs };
  }, [visibleMembers]);

  // Mục 4 xuất bản cuối (PNG/CSV): ghi lý do vào nhật ký + bảng exports.
  const logFinalExport = async (reasons: FinalExportReason[], fileName: string) => {
    await store.logFinalExportReasons(reasons, store.editorName);
    await store.recordExport({
      fileName,
      peopleCount: store.members.length,
      changesCount: 0,
      exportedBy: store.editorName.trim(),
      note:
        reasons.length === 0
          ? 'Xuất bản cuối: toàn họ đã xác nhận đủ.'
          : `Xuất bản cuối, người chưa xác nhận kèm lý do: ${reasons
              .map((r) => `${r.hoTen}: ${r.reason}`)
              .join(' | ')}`,
    });
  };

  // Password gate: guests must enter the member/admin password before seeing
  // any genealogy data (tree, stats, search, calendars). Passwords are checked
  // client-side by the store (serverless auth is a later step).
  if (store.role === 'guest') {
    return (
      <div className="h-dvh w-screen flex flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,#fff3d6_0%,#f7ead0_55%,#ecd9ae_100%)] text-stone-900 px-4">
        <div className="relative w-full max-w-xl">
          <img
            src="/images/ui-title-banner.png"
            alt="Gia phả dòng tộc"
            className="w-full h-auto rounded-xl shadow-lg border-2 border-amber-700/40"
          />
        </div>
        <div className="cover-do-vang-kim mt-6 max-w-md w-full rounded-3xl p-7 sm:p-8 text-center">
          <h1 className="chu-vang-kim font-chieu-thu uppercase leading-none">
            <span className="block text-[1.65rem] sm:text-[2rem] tracking-[0.04em] leading-tight">GIA PHẢ DÒNG TỘC</span>
            {store.settings.ten_ho?.trim() ? (
              <span className="mt-2 block text-[2.1rem] sm:text-[2.6rem] tracking-[0.08em] leading-tight">
                HỌ {store.settings.ten_ho.trim().toLocaleUpperCase('vi-VN')}
              </span>
            ) : null}
          </h1>
          <p className="font-thu-phap mt-5 text-[2.35rem] sm:text-[2.7rem] leading-[1.25] text-[#2a0a04] [text-shadow:0_1px_0_rgba(255,220,140,0.45)]">
            “{cauDaoHieu}”
          </p>
          <button
            type="button"
            onClick={() => { danhDauDaXemChao(); setLoginModalOpen(true); }}
            className="nut-vao-gia-pha mt-7 w-full min-h-[52px] rounded-2xl px-6 py-3 cursor-pointer transition"
          >
            <span className="chu-vang-kim text-lg font-semibold tracking-[0.04em]">Vào xem gia phả</span>
          </button>
          <p className="mt-4 text-xs sm:text-[13px] font-medium text-amber-100/95">
            Đăng nhập bằng mật khẩu Thành Viên hoặc Admin
          </p>
        </div>
        <button
          type="button"
          data-nut-menu-khach
          onClick={() => { danhDauDaXemChao(); setLoginModalOpen(true); }}
          aria-label="Mở menu chức năng"
          className="fixed left-3 bottom-3 z-[54] inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-amber-950 border-2 border-amber-200 shadow-xl font-extrabold text-sm cursor-pointer"
        >
          ☰ Menu
        </button>
        <LoginModal
          open={loginModalOpen}
          currentRole={store.role}
          onLogin={store.loginWithPassword}
          onLogout={store.logout}
          onClose={() => setLoginModalOpen(false)}
        />
      </div>
    );
  }

  if (canChoDuLieu(store)) return <ManChoDuLieu loi={laLoiTai(store)} />;

  // Trang xác nhận theo chi (đã qua cổng mật khẩu ở trên).
  if (confirmationRootId) {
    return (
      <div className="min-h-dvh bg-[#fdf8ef]">
        <ConfirmationPage
          rootId={confirmationRootId}
          members={store.members}
          pendingRequests={store.pendingOnly}
          available={store.confirmationAvailable}
          loading={store.loading}
          onSubmitDung={(member, byName) => store.confirmMember(member, byName)}
          onOpenProposal={(member, senderName, relation) =>
            setProposalState({
              open: true,
              member,
              mode: 'edit',
              fromConfirmation: true,
              senderName,
              senderRelation: relation,
            })
          }
        />
        <ProposalModal
          open={proposalState.open}
          targetMember={proposalState.member}
          initialMode="edit"
          allMembers={store.members}
          pendingRequests={store.pendingOnly}
          role={store.role}
          onLoginPassword={store.loginWithPassword}
          generateNextMemberId={store.generateNextMemberId}
          onSubmitProposal={store.submitPendingRequest}
          onClose={() => setProposalState({ open: false, member: null, mode: 'edit' })}
          requestTypeOverride="xac_nhan"
          hidePrivateFields
          editOnly
          initialSenderName={proposalState.senderName}
          initialNote={
            proposalState.senderRelation
              ? `Xác nhận cả họ — quan hệ của người gửi với người được xác nhận: ${proposalState.senderRelation}. `
              : undefined
          }
        />
        {store.toast && (
          <div
            className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl shadow-xl border text-xs sm:text-sm font-bold max-w-[92vw] ${
              store.toast.tone === 'error'
                ? 'bg-rose-900 text-white border-rose-400'
                : store.toast.tone === 'info'
                  ? 'bg-stone-900 text-amber-100 border-amber-400/50'
                  : 'bg-emerald-900 text-white border-emerald-400'
            }`}
          >
            <span>{store.toast.message}</span>
          </div>
        )}
      </div>
    );
  }

  // Lệnh 062: số liệu cho menu trượt + xử lý khi chọn một mục (giữ đúng hành
  // vi các nút cũ trên thanh đầu).
  const dauVaoMenu: DauVaoMenu = {
    vaiTro: store.role,
    tab: activeTab,
    daXacNhan: visibleConfirmed,
    tongNguoi: visibleMembers.length,
    choDuyet: store.pendingOnly.length + anhChoXoa(store.media).length,
    canhBao: warnings.length,
    locDangBat: isAnyFilterActive || showFilterBar,
    soKetQuaLoc: filteredMembers.length,
  };
  const chonMucMenu = (ma: MaMuc) => {
    // Đợt 5: bật/tắt tiện ích (lưu trên máy này) áp dụng ngay khi mở từ menu.
    if (ma === 'tien-ich' || ma === 'dot-bon' || ma === 'cong-di-san' || ma === 'ho-so') {
      if (!duocMoTienIch(docCaiDatTienIchTuMay(), ma as MaTienIch, store.role)) {
        store.showToast('Tiện ích này đang tắt hoặc chỉ dành cho thành viên (cài đặt trên máy này).', 'info');
        return;
      }
    }
    setPrintModalOpen(false);
    setCongMo(null); setQuanTriMo(null); setHoSoMo(null); setDotBonMo(null); setDotNamMo(null);
    switch (ma) {
      case 'cong-di-san': setCongMo('trang-chu'); break;
      case 'thong-ke-dong-toc': setCongMo('thong-ke'); break;
      case 'tien-ich': setCongMo('tien-ich'); break;
      case 'quan-tri': setQuanTriMo(store.role === 'admin' ? 'thanh-vien' : 'bai-viet'); break;
      case 'ho-so': setHoSoMo('xac-nhan'); break;
      case 'dot-bon': setDotBonMo('xung-ho'); break;
      case 'dot-nam': setDotNamMo('khoi-phuc'); break;
      case 'so-do': setActiveTab('ORG_CHART'); break;
      case 'sua-noi': setActiveTab('ADMIN_EDITOR'); break;
      case 'loc': setActiveTab('ORG_CHART'); setShowFilterBar((v) => !v); break;
      case 'lich-gio': setLunarModalOpen(true); break;
      case 'thong-ke': setStatsModalOpen(true); break;
      case 'xung-ho': setKinshipInitialMember(selectedMember); setKinshipModalOpen(true); break;
      case 'xac-nhan': setConfirmationListOpen(true); break;
      case 'de-xuat': setProposalState({ open: true, member: null, mode: 'edit' }); break;
      case 'them-nguoi': setProposalState({ open: true, member: null, mode: 'edit', startWithAdd: true }); break;
      case 'in-an': setPrintModalOpen(true); break;
      case 'du-lieu': setBackupModalOpen(true); break;
      case 'duyet': setApprovalInitialTab('PENDING'); setApprovalModalOpen(true); break;
      case 'doi-mat-khau': setApprovalInitialTab('PASSWORDS'); setApprovalModalOpen(true); break;
      case 'lich-su': setChangeHistoryModalOpen(true); break;
      case 'huong-dan': setGuideOpen(true); break;
      case 'cai-app': setPwaModalOpen(true); break;
      case 'tai-khoan': setLoginModalOpen(true); break;
    }
  };

  return (
    <div className="h-dvh w-screen flex flex-col overflow-hidden bg-[#fdf8ef] text-stone-900">
      <ManChaoDaoHieu cau={cauDaoHieu} tenHo={store.settings.ten_ho ?? ''} />
      {/* Top Heritage Header */}
      <header
        className={`sticky top-0 bg-gradient-to-r from-red-950 via-red-900 to-red-950 text-amber-50 border-b-2 border-amber-500/60 px-3 sm:px-5 shadow-md shrink-0 z-30 ${
          headerCollapsed ? 'py-1.5' : 'py-2 sm:py-2.5'
        }`}
      >
        <div className="flex flex-nowrap lg:flex-wrap items-center justify-between gap-2">
          {/* Brand Title & Realtime Indicator */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Lệnh 062: mọi nút chức năng nằm trong menu trượt */}
            <MenuTrangChinh dauVao={dauVaoMenu} onChon={chonMucMenu} />
            <div className="hidden sm:flex w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-400/15 border border-amber-300/60 items-center justify-center font-serif font-extrabold text-amber-300 text-base sm:text-lg shrink-0 shadow-inner">
              {/* VITE_CHU_HUY_HIEU đặt chữ riêng trên huy hiệu; trống thì lấy chữ đầu Tên họ. */}
              {((import.meta.env.VITE_CHU_HUY_HIEU as string | undefined) ?? '').trim() ||
                (store.settings.ten_ho?.trim() || 'MẪU').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-extrabold text-sm sm:text-lg tracking-tight text-amber-100 truncate-vn">
                  {/* Lệnh 025: có "Tên họ" trong Cài đặt thì ghi "… HỌ <TÊN HỌ>" như bản họ dùng. */}
                  {store.settings.ten_ho?.trim()
                    ? `GIA PHẢ DÒNG TỘC HỌ ${store.settings.ten_ho.trim().toLocaleUpperCase('vi-VN')}`
                    : 'GIA PHẢ DÒNG TỘC'}
                </h1>
                {/* Realtime Connection Pill */}
                <span
                  className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    store.realtimeStatus === 'connected'
                      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/40'
                      : store.realtimeStatus === 'local'
                        ? 'bg-amber-950/70 text-amber-200 border-amber-400/40'
                        : 'bg-stone-800 text-stone-300 border-stone-600'
                  }`}
                  title={
                    store.realtimeStatus === 'connected'
                      ? 'Đã kết nối đồng bộ tức thì Supabase Real-time'
                      : 'Chế độ Offline/Local (Điền VITE_SUPABASE_URL & KEY vào .env để đồng bộ đám mây)'
                  }
                >
                  {store.realtimeStatus === 'connected' ? (
                    <>
                      <Wifi className="w-3 h-3 text-emerald-400" /> Real-time
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3 text-amber-300" /> Local ({store.members.length})
                    </>
                  )}
                </span>
              </div>
              {headerCollapsed ? (
                <p className="text-[10px] leading-tight text-amber-200/80 truncate">
                  Tổng {visibleMembers.length} người • {generationsList.length} đời
                </p>
              ) : (
                <p className="text-[11px] text-amber-200/80 truncate">
                  Tổng {visibleMembers.length} người • {generationsList.length} đời • Còn sống{' '}
                  {summaryCounts.alive} • Đã mất {summaryCounts.deceased} • Liệt sỹ{' '}
                  {summaryCounts.martyrs}
                </p>
              )}
            </div>
            {/* Thu gọn / Mở rộng phần đầu (để xem cây rộng hơn trên điện thoại) */}
            <button
              type="button"
              onClick={toggleHeaderCollapsed}
              className="shrink-0 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-100 border border-white/15 transition cursor-pointer"
              aria-label={headerCollapsed ? 'Mở chú thích màu thẻ và ký hiệu' : 'Thu gọn phần đầu'}
              title={
                headerCollapsed
                  ? 'Mở chú thích màu thẻ và ký hiệu'
                  : 'Thu gọn phần đầu để xem cây rộng hơn'
              }
            >
              {headerCollapsed ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronUp className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Lệnh 062: 2 nút luôn nằm ngoài menu (anh Hán chọn) */}
          <NutNgoaiMenu dauVao={dauVaoMenu} onChon={chonMucMenu} />

          {/* Màn rộng (tablet ngang/PC): chú giải màu + Đời 1–4/Mở hết/Thu gọn
              nằm trên vùng đỏ trống của header, cạnh tiêu đề — không nổi che cây. */}
          {activeTab === 'ORG_CHART' && (
            <div className="hidden lg:flex items-center order-2 px-3 py-1.5 rounded-xl bg-black/25 border border-amber-300/25">
              <TreeDisplayControls actions={treeActions} variant="header" />
            </div>
          )}

          {/* Search: màn rộng trong header; điện thoại chuyển ra ngoài
              header, cạnh nút "Hướng dẫn hiển thị" (không trùng hai ô).
              Thanh tìm kiếm luôn hiển thị ở cả chế độ đầy đủ và thu gọn
              phần đầu (anh Lê chốt 31/12/2026). */}
          {renderSearchBox(
            'header',
            'relative flex-1 max-w-md min-w-[180px] order-3 w-full lg:w-auto hidden lg:block',
          )}

        </div>
        {/* Chú thích màu thẻ/ký hiệu: ẩn mặc định, bấm mũi tên mở mới hiện.
            Hàng riêng đủ bề ngang nên trên mobile không bó hẹp thành cột cao;
            giới hạn chiều cao + cuộn để không chiếm quá màn hình. */}
        {!headerCollapsed && (
          <div className="max-h-[32dvh] overflow-y-auto lg:max-h-none lg:overflow-visible">
            <ChuGiaiDau />
          </div>
        )}
      </header>
      {/* Chỉ nút Menu trên đầu trang; không nút Menu nổi góc dưới trái (che nội dung Chưa nối nhánh). */}

      {/* Collapsible Filter Bar (for Guest, Member, Admin on Org Chart) */}
      {showFilterBar && activeTab === 'ORG_CHART' && (
        <div className="relative px-4 pr-16 py-2 min-h-[60px] bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 z-20">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-red-900">Bộ lọc phả đồ:</span>

            <select
              value={filterDoi}
              onChange={(e) =>
                setFilterDoi(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-semibold"
            >
              <option value="all">Tất cả Đời (1–{generationsList[generationsList.length - 1] || 9})</option>
              {generationsList.map((d) => (
                <option key={d} value={d}>
                  Đời thứ {d}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as any)}
              className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-semibold"
            >
              <option value="all">Sống & Đã mất</option>
              <option value="con_song">Còn sống</option>
              <option value="da_mat">Đã mất</option>
            </select>

            <select
              value={filterAcademic}
              onChange={(e) => setFilterAcademic(e.target.value as any)}
              className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-semibold"
            >
              <option value="all">Tất cả (cả Liệt sỹ)</option>
              <option value="liet_sy">Liệt sỹ</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={filterNeedsCheck}
                onChange={(e) => setFilterNeedsCheck(e.target.checked)}
              />
              <span>⚠ Cần kiểm tra (OCR / Đứt nhánh)</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {isAnyFilterActive && (
              <>
                <button
                  type="button"
                  onClick={() => setShowFilteredResultsDrawer((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-red-800 text-white font-bold cursor-pointer"
                >
                  Xem {filteredMembers.length} kết quả
                </button>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-2.5 py-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 font-semibold cursor-pointer"
                >
                  Xóa lọc
                </button>
              </>
            )}
          </div>
          {/* Lệnh 062b: nút X tròn đóng thanh lọc, góc trên phải */}
          <NutDongTron onClick={() => setShowFilterBar(false)} nen="sang" nhan="Đóng thanh lọc" className="absolute top-1.5 right-2" />
        </div>
      )}

      {/* Filtered Results Quick Jump Bar */}
      {isAnyFilterActive && showFilteredResultsDrawer && activeTab === 'ORG_CHART' && (
        <div className="px-4 py-2 bg-white border-b border-stone-200 max-h-40 overflow-y-auto shrink-0 z-20">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <strong className="text-stone-800">
              Kết quả lọc ({filteredMembers.length} thành viên) — Bấm vào tên để tự trượt tới thẻ:
            </strong>
            <button
              type="button"
              onClick={() => setShowFilteredResultsDrawer(false)}
              className="text-stone-500 hover:text-stone-900 font-semibold cursor-pointer"
            >
              Đóng ✕
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filteredMembers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => jumpAndFocusMember(m, true)}
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                  m.vai_tro === 'xuat_dinh'
                    ? 'bg-red-50 border-red-200 text-red-900 hover:bg-red-100'
                    : m.vai_tro === 'vo_dau'
                      ? 'bg-stone-100 border-stone-300 text-stone-900 hover:bg-stone-200'
                      : 'bg-sky-50 border-sky-200 text-sky-900 hover:bg-sky-100'
                }`}
              >
                [Đ{m.doi}] {m.ho_ten}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Điện thoại (<lg): chú giải màu + Đời 1–4/Mở hết/Thu gọn gom vào
          nút xổ xuống "Hướng dẫn hiển thị" phía trên cây — cây rộng tối đa. */}
      <div className="lg:hidden relative px-3 py-1.5 bg-amber-50 border-b border-amber-200 shrink-0 z-20">
        <div className="flex items-center gap-2">
          {activeTab === 'ORG_CHART' && (
            <button
              type="button"
              onClick={() => setDisplayGuideOpen((v) => !v)}
              aria-expanded={displayGuideOpen}
              className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-red-900 cursor-pointer"
            >
              Hướng dẫn hiển thị
              {displayGuideOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          {renderSearchBox('mobile', 'relative flex-1 min-w-0')}
        </div>
        {activeTab === 'ORG_CHART' && displayGuideOpen && (
          <div className="absolute left-3 right-3 top-full mt-1 bg-white border border-amber-300 rounded-xl shadow-xl px-3 py-2.5 z-30">
            <TreeDisplayControls
              actions={treeActions}
              variant="panel"
              onAction={() => setDisplayGuideOpen(false)}
            />
            <div className="mt-2.5">
              <UpdateGuide />
            </div>
          </div>
        )}
      </div>

      {/* Nhắc giỗ sắp tới (30 ngày) — hiện sau đăng nhập, bấm tên để tới thẻ.
          Điện thoại: hàng gọn xổ xuống thành danh sách; màn rộng: chip ngang. */}
      {upcomingGio.length > 0 && !gioBannerDismissed && (
        <div className="px-3 sm:px-4 py-2 bg-amber-100 border-b border-amber-300 shrink-0 z-20">
          {/* Điện thoại */}
          <div className="sm:hidden">
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setGioListOpen((v) => !v)}
                aria-expanded={gioListOpen}
                className="flex-1 min-w-0 inline-flex items-center gap-1.5 font-bold text-amber-950 cursor-pointer text-left"
              >
                <Bell className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate-vn">
                  Giỗ sắp tới ({upcomingGio.length}) • {upcomingGio[0].member.ho_ten} •{' '}
                  {daysLeftLabel(upcomingGio[0].daysLeft)}
                </span>
                {gioListOpen ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>
              <button
                type="button"
                aria-label="Ẩn nhắc giỗ hôm nay"
                onClick={dismissGioBanner}
                className="shrink-0 p-1 rounded-lg hover:bg-amber-200 text-amber-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {gioListOpen && (
              <div className="mt-2 space-y-1.5 max-h-64 overflow-y-auto">
                {upcomingGio.map((item) => (
                  <button
                    key={item.member.id}
                    type="button"
                    onClick={() => {
                      setGioListOpen(false);
                      jumpAndFocusMember(item.member, true);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-amber-300 hover:bg-amber-50 text-left cursor-pointer"
                  >
                    <span className="block text-xs font-bold text-amber-950">
                      {item.member.ho_ten}
                    </span>
                    <span className="block text-[11px] text-amber-900">
                      Giỗ {item.lunarText} ÂL ({item.solarDate.getDate()}/
                      {item.solarDate.getMonth() + 1}/{item.solarDate.getFullYear()} DL) •{' '}
                      {daysLeftLabel(item.daysLeft)}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setGioListOpen(false)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-amber-200/70 hover:bg-amber-200 text-xs font-bold text-amber-950 cursor-pointer"
                >
                  Thu lại
                </button>
              </div>
            )}
          </div>
          {/* Màn rộng: chip xuống hàng, hiện trọn vẹn, không cuộn ngang/cắt chữ */}
          <div className="hidden sm:flex items-start gap-2 text-xs min-w-0">
            <span className="font-bold text-amber-950 flex items-center gap-1 shrink-0 pt-1">
              <Bell className="w-3.5 h-3.5" /> Giỗ sắp tới{store.gioSelectedIds.length > 0 ? ' (đã chọn)' : ''}:
            </span>
            <div className="flex flex-1 min-w-0 flex-wrap gap-1.5 py-0.5">
              {upcomingGio.map((item) => (
                <button
                  key={item.member.id}
                  type="button"
                  onClick={() => jumpAndFocusMember(item.member, true)}
                  className="shrink-0 px-2 py-0.5 lg:text-[11px] rounded-lg bg-white border border-amber-300 hover:bg-amber-50 font-semibold text-amber-950 whitespace-nowrap cursor-pointer"
                  title={`Giỗ ${item.lunarText} Âm lịch (${item.solarDate.getDate()}/${item.solarDate.getMonth() + 1}/${item.solarDate.getFullYear()} Dương lịch)`}
                >
                  {item.member.ho_ten} • Giỗ {item.lunarText} ÂL (
                  {item.solarDate.getDate()}/{item.solarDate.getMonth() + 1} DL) •{' '}
                  {daysLeftLabel(item.daysLeft)}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Ẩn nhắc giỗ hôm nay"
              onClick={dismissGioBanner}
              className="shrink-0 p-1 rounded-lg hover:bg-amber-200 text-amber-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {/* Main workspace: error boundary so a crash in one tab never blanks the whole app */}
      <ErrorBoundary resetKeys={[activeTab]} onReset={() => setActiveTab('ORG_CHART')}>
      {activeTab === 'ORG_CHART' ? (
        <OrgChartCanvas
          members={treeMembers}
          pathPair={xemCay.pathPair}
          selectedMemberId={selectedMemberId}
          highlightedMemberId={highlightedMemberId}
          focusedRootId={focusedRootId}
          onSetFocusedRootId={setFocusedRootId}
          onSelectMember={(m) => setSelectedMemberId(m.id)}
          matchingFilterIds={matchingFilterIds}
          pendingTargetIds={pendingTargetIds}
          warningMemberIds={warningMemberIds}
          focusRequest={focusRequest}
          hideLegendBar
          onRegisterTreeControls={registerTreeControls}
        />
      ) : (
        <>
        {/* Lệnh 062b: nút X tròn về cây gia phả chính */}
        <ThanhVeCay tieuDe="Sửa thông tin & Nối nhánh" onDong={() => setActiveTab('ORG_CHART')} />
        <AdminBranchEditorTab
          members={store.members}
          unlocked={store.editTabUnlocked}
          onVerifyPassword={store.verifyAdminForEditTab}
          undoStack={store.undoStack}
          editorName={store.editorName}
          onEditorNameChange={store.setEditorName}
          onCommitCompared={(plan, label, ctx, consumeUndo) =>
            store.commitComparedChanges({
              plan,
              label,
              source: ctx.source,
              confirmedBy: ctx.confirmedBy,
              changedBy: ctx.changedBy,
              consumeUndo,
            })
          }
          fetchChangesForMembers={store.fetchChangesForMembers}
          fetchFreshMembers={store.fetchFreshMembers}
          prepareProposed={store.prepareProposedWithSpouseSync}
          onOpenDirectEditModal={(member, isNew = false) =>
            setDirectEditState({ open: true, member, isNew })
          }
          generateNextMemberId={store.generateNextMemberId}
        />
        </>
      )}
      </ErrorBoundary>

      {/* Side Drawer / Bottom Sheet for Member Details */}
      <MemberDetailDrawer
        key={selectedMember?.id ?? 'none'}
        member={selectedMember}
        allMembers={store.members}
        pendingRequests={store.pendingOnly}
        role={store.role}
        media={selectedMember ? store.media.filter((x) => x.member_id === selectedMember.id) : []}
        stories={selectedMember ? store.stories.filter((x) => x.member_id === selectedMember.id) : []}
        mediaAvailable={store.mediaAvailable}
        storiesAvailable={store.storiesAvailable}
        avatarUrl={selectedMember ? store.avatarUrls.get(selectedMember.id) : undefined}
        onUploadAvatar={store.uploadAvatar}
        onRemoveAvatar={store.removeAvatar}
        onAddPhotos={store.addPhotos}
        onUpdateCaption={store.updateMediaCaption}
        onDeleteMedia={store.deleteMedia}
        onXoaAnh={store.xoaAnh}
        onAddGravePhoto={store.addGravePhoto}
        onSaveStory={store.saveStory}
        onDeleteStory={store.deleteStory}
        onAssignChildMother={(child, motherId) => {
          const motherName = motherId
            ? (store.members.find((m) => m.id === motherId)?.ho_ten ?? motherId)
            : '';
          return store.adminUpdateMembers(
            [{ ...child, id_me: motherId }],
            motherId
              ? `Gán mẹ cho ${child.ho_ten}: ${motherName}`
              : `Gỡ gán mẹ của ${child.ho_ten}`,
          );
        }}
        confirmationAvailable={store.confirmationAvailable}
        editorName={store.editorName}
        onConfirmMember={(member, byName) => store.confirmMember(member, byName)}
        onRevokeConfirmation={
          store.role === 'admin'
            ? (member, adminName) => store.adminRevokeConfirmation(member, adminName)
            : undefined
        }
        onConfirmChildMother={async (mother, changes, byName) => {
          // Lệnh 021 lần 3: Thành viên ghi qua RPC set_child_mother (chỉ đổi
          // id_me); đường lưu của Admin (save_members) không nhận Thành viên.
          await store.memberSetChildMother(mother, changes, byName, motherConfirmNote(mother, changes, byName));
        }}
        gioSelected={
          selectedMember ? store.gioSelectedIds.includes(selectedMember.id) : false
        }
        onToggleGioSelected={store.toggleGioSelected}
        onReorderWife={async (wife, newOrder) => {
          await store.adminUpdateMembers([{ ...wife, thu_tu: newOrder }], `Sắp xếp thứ tự vợ ${wife.ho_ten} thành vợ thứ ${newOrder}`);
        }}
        onProposeWifeOrder={async (husband, orderedWives, byName) => {
          const current = wivesOfHusband(store.members, husband.id);
          await store.submitPendingRequest({
            targetId: husband.id,
            baseVersion: husband.version || 1,
            type: WIFE_ORDER_REQUEST_TYPE,
            note: `Đề xuất thứ tự vợ của ${husband.ho_ten}: ${orderedWives.map((w, i) => `${nhanVoHienThi(i, orderedWives.length)}: ${w.ho_ten}`).join('; ')}`,
            by: byName,
            changes: {
              [WIFE_ORDER_CHANGE_FIELD]: {
                old: encodeWifeOrder(current.map((w) => w.id)),
                new: encodeWifeOrder(orderedWives.map((w) => w.id)),
              },
            },
          });
        }}
        onTogglePrintVisible={async (m, visible) => {
          await store.adminUpdateMembers([{ ...m, hien_thi_in: visible }], `${visible ? 'Hiển thị' : 'Ẩn'} ${m.ho_ten} trên phả đồ và file in`);
        }}
        fetchMemberChanges={store.fetchMemberChanges}
        onRestoreChange={async (member, change: MemberChange) => {
          // Khôi phục old_value qua đường sửa trực tiếp (ghi dòng nhật ký
          // mới, không xóa dòng cũ). Chưa điền "Bạn là ai" thì nhắc điền
          // trong form sửa Admin trước.
          if (!store.editorName.trim()) {
            store.showToast(
              'Chưa khôi phục được: cần điền "Bạn là ai" trong form Sửa trực tiếp (Admin) trước để ghi nhật ký.',
              'error',
            );
            throw new Error('Thiếu tên người sửa');
          }
          const field = change.field as CsvColumnKey;
          const raw = change.old_value ?? '';
          const restored: Member = {
            ...member,
            [field]:
              field === 'doi' || field === 'thu_tu'
                ? Math.max(1, parseInt(raw, 10) || 1)
                : field === 'chua_xac_minh' || field === 'hien_thi_in'
                  ? raw === '1' || raw === 'true'
                  : raw,
          } as Member;
          await store.adminUpdateMembers(
            [restored],
            `Khôi phục ${field} của ${member.ho_ten} từ lịch sử`,
            false,
            {
              source: 'admin_direct',
              confirmedBy: `Khôi phục từ lịch sử ngày ${formatChangeTime(change.created_at)}`,
              changedBy: store.editorName.trim(),
            },
          );
        }}
        showToast={store.showToast}
        onClose={() => setSelectedMemberId(null)}
        onNavigateToMember={(m) => jumpAndFocusMember(m, true)}
        onFocusSubtree={(id) => setFocusedRootId(id)}
        onOpenProposalModal={(member, mode = 'edit') =>
          setProposalState({ open: true, member, mode })
        }
        onOpenDirectAdminEdit={(member) =>
          setDirectEditState({ open: true, member, isNew: false })
        }
        onOpenKinshipFromMember={(member) => {
          setKinshipInitialMember(member);
          setKinshipModalOpen(true);
        }}
        phanThem={xemCay.phanThemChiTiet}
      />
      {xemCay.hienThiThem}

      {/* Modals */}
      <LunarCalendarModal
        open={lunarModalOpen}
        members={store.members}
        onClose={() => setLunarModalOpen(false)}
        onSelectMember={(m) => jumpAndFocusMember(m, true)}
        gioSelectedIds={store.gioSelectedIds}
        gioRemindDays={store.gioRemindDays}
        editorName={store.editorName}
        onToggleGioSelected={store.toggleGioSelected}
        onClearGioSelected={store.clearGioSelected}
        onGioRemindDaysChange={store.setGioRemindDays}
        showToast={store.showToast}
      />

      <CongDiSan
        open={congMo !== null}
        mucMo={congMo ?? 'trang-chu'}
        onClose={() => setCongMo(null)}
        members={store.members}
        tenHo={store.settings.ten_ho ?? ''}
        cauDoiTrai={store.settings.cau_doi_trai ?? ''}
        cauDoiPhai={store.settings.cau_doi_phai ?? ''}
        onXemCay={() => { setCongMo(null); setActiveTab('ORG_CHART'); }}
      />

      {(store.role === 'admin' || store.role === 'member') && (
        <QuanTri
          open={quanTriMo !== null}
          mucMo={quanTriMo ?? 'thanh-vien'}
          onClose={() => setQuanTriMo(null)}
          members={store.members}
          media={store.media}
          role={store.role}
          choDuyet={store.pendingOnly.length + anhChoXoa(store.media).length}
          onMoNhapExcelSaoLuu={() => setBackupModalOpen(true)}
          onMoDuyet={() => { setApprovalInitialTab('PENDING'); setApprovalModalOpen(true); }}
          onMoMatKhau={() => { setApprovalInitialTab('PASSWORDS'); setApprovalModalOpen(true); }}
          onXemNguoi={(m) => jumpAndFocusMember(m, true)}
        />
      )}

      <HoSo
        open={hoSoMo !== null}
        mucMo={hoSoMo ?? 'xac-nhan'}
        onClose={() => setHoSoMo(null)}
        members={store.members}
        media={store.media}
        stories={store.stories}
        confirmations={store.confirmations}
        role={store.role}
        fetchChangeHistory={store.fetchChangeHistory}
        onXemNguoi={(m) => jumpAndFocusMember(m, true)}
        onMoDanhSachXacNhan={() => setConfirmationListOpen(true)}
        onMoTienDoXacNhan={() => setConfirmationProgressOpen(true)}
        onMoInAn={() => setPrintModalOpen(true)}
      />

      <DotBon
        open={dotBonMo !== null}
        mucMo={dotBonMo ?? 'xung-ho'}
        onClose={() => setDotBonMo(null)}
        members={store.members}
        media={store.media}
        role={store.role}
        onXemNguoi={(m) => jumpAndFocusMember(m, true)}
      />

      <DotNam
        open={dotNamMo !== null}
        mucMo={dotNamMo ?? 'khoi-phuc'}
        onClose={() => setDotNamMo(null)}
        members={store.members}
        role={store.role}
        fetchChangeHistory={store.fetchChangeHistory}
        onGhiNguoi={(m, nhan, ghiChu, nguon) => store.adminUpdateMembers(
          [m], nhan, false, { source: nguon, confirmedBy: ghiChu },
        )}
        onXemNguoi={(m) => jumpAndFocusMember(m, true)}
      />

      <StatisticsModal
        open={statsModalOpen}
        members={store.members}
        onClose={() => setStatsModalOpen(false)}
      />

      <PrintModal
        open={printModalOpen}
        members={store.members}
        settings={store.settings}
        onClose={() => setPrintModalOpen(false)}
        isAdmin={store.role === 'admin'}
        editorName={store.editorName}
        onEditorNameChange={store.setEditorName}
        onLogFinalExport={logFinalExport}
        onOpenMember={(member) => {
          setPrintModalOpen(false);
          jumpAndFocusMember(member, true);
        }}
      />

      <ConfirmationListModal
        open={confirmationListOpen}
        members={store.members}
        onOpenMember={(member) => {
          setConfirmationListOpen(false);
          jumpAndFocusMember(member, true);
        }}
        onClose={() => setConfirmationListOpen(false)}
        onOpenProgress={
          store.role === 'admin' || store.role === 'member'
            ? () => {
                setConfirmationListOpen(false);
                setConfirmationProgressOpen(true);
              }
            : undefined
        }
      />

      {/* Lệnh 037 + anh Hán 16/12: Tiến độ mở cho cả Thành viên, xem danh sách từng chi;
          phần duyệt/chờ duyệt/tranh chấp chỉ hiện khi isAdmin. */}
      {(store.role === 'admin' || store.role === 'member') && (
        <ConfirmationProgressModal
          open={confirmationProgressOpen}
          isAdmin={store.role === 'admin'}
          members={store.members}
          confirmations={store.confirmations}
          pendingRequests={store.pendingOnly}
          available={store.confirmationAvailable}
          editorName={store.editorName}
          onEditorNameChange={store.setEditorName}
          onApproveConfirmation={store.adminApproveConfirmation}
          onConfirmMember={(member, byName) => store.confirmMember(member, byName)}
          onOpenMember={(member) => {
            setConfirmationProgressOpen(false);
            jumpAndFocusMember(member, true);
          }}
          onClose={() => setConfirmationProgressOpen(false)}
        />
      )}

      <KinshipModal
        open={kinshipModalOpen}
        members={store.members}
        initialMemberA={kinshipInitialMember}
        onClose={() => setKinshipModalOpen(false)}
        phanThem={xemCay.phanThemXungHo}
      />

      <ProposalModal
        open={proposalState.open}
        targetMember={proposalState.member}
        initialMode={proposalState.mode}
        allMembers={store.members}
        pendingRequests={store.pendingOnly}
        role={store.role}
        onLoginPassword={store.loginWithPassword}
        generateNextMemberId={store.generateNextMemberId}
        onSubmitProposal={store.submitPendingRequest}
        onClose={() => setProposalState({ open: false, member: null, mode: 'edit' })}
        startWithAdd={proposalState.startWithAdd === true}
        onSubmitted={(member) => {
          const fresh = store.members.find((m) => m.id === member.id) ?? member;
          jumpAndFocusMember(fresh, true);
        }}
      />

      {store.role === 'admin' && (
        <>
          <ApprovalQueueModal
            open={approvalModalOpen}
            members={store.members}
            requests={store.requests}
            settings={store.settings}
            anhChoXoa={anhChoXoa(store.media)}
            onDuyetXoaAnh={store.duyetXoaAnh}
            onGiuAnh={store.giuAnh}
            onApprove={store.approvePendingRequest}
            onReject={store.rejectPendingRequest}
            onChangePassword={store.changePassword}
            onUpdateReminderSettings={store.updateReminderSettings}
            initialTab={approvalInitialTab}
            onClose={() => setApprovalModalOpen(false)}
          />

          <AdminBackupModal
            open={backupModalOpen}
            members={store.members}
            requests={store.requests}
            supabaseNeedsSeed={store.supabaseNeedsSeed}
            isSupabaseConfigured={store.isSupabaseConfigured}
            editorName={store.editorName}
            onEditorNameChange={store.setEditorName}
            onSeedBundledToSupabase={store.seedBundledCsvToSupabase}
            onCommitImport={(plan, label, ctx) =>
              store.commitComparedChanges({
                plan,
                label,
                source: 'import_csv',
                confirmedBy: ctx.confirmedBy,
                changedBy: ctx.changedBy,
              })
            }
            fetchAllMemberChanges={store.fetchAllMemberChanges}
            fetchChangesForMembers={store.fetchChangesForMembers}
            fetchChangesSince={store.fetchChangesSince}
            fetchFreshMembers={store.fetchFreshMembers}
            getLastExportAt={store.getLastExportAt}
            recordExport={store.recordExport}
            prepareProposed={store.prepareProposedWithSpouseSync}
            onCheckAdminPassword={store.checkAdminPassword}
            onSyncFamilyAppFull={store.syncFamilyAppFull}
            onLogFinalExportReasons={(reasons) =>
              store.logFinalExportReasons(reasons, store.editorName).then(() => undefined)
            }
            onClose={() => setBackupModalOpen(false)}
          />

          <ChangeHistoryModal
            open={changeHistoryModalOpen}
            members={store.members}
            fetchChangeHistory={store.fetchChangeHistory}
            onClose={() => setChangeHistoryModalOpen(false)}
          />

          <AdminDirectEditModal
            open={directEditState.open}
            member={directEditState.member}
            allMembers={store.members}
            isNew={directEditState.isNew}
            editorName={store.editorName}
            onEditorNameChange={store.setEditorName}
            onSave={(updated, label, ctx) =>
              store.adminUpdateMembers([updated], label, false, ctx)
            }
            onDelete={store.adminDeleteMember}
            onClose={() => setDirectEditState({ open: false, member: null, isNew: false })}
            onSaved={(updated) => {
              const fresh = store.members.find((m) => m.id === updated.id) ?? updated;
              jumpAndFocusMember(fresh, true);
            }}
          />
        </>
      )}
      <LoginModal
        open={loginModalOpen}
        currentRole={store.role}
        onLogin={store.loginWithPassword}
        onLogout={store.logout}
        onClose={() => setLoginModalOpen(false)}
      />

      {guideOpen ? <GuideModal onClose={() => setGuideOpen(false)} showProcess={store.role === 'admin'} /> : null}
      <PwaInstallModal
        open={pwaModalOpen}
        canNativeInstall={Boolean(deferredInstallPrompt)}
        onTriggerNativeInstall={async () => {
          if (!deferredInstallPrompt) return;
          deferredInstallPrompt.prompt();
          await deferredInstallPrompt.userChoice;
          setDeferredInstallPrompt(null);
        }}
        onClose={() => setPwaModalOpen(false)}
      />

      {/* Toast Notification */}
      {store.toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl shadow-xl border text-xs sm:text-sm font-bold flex items-center gap-2 max-w-[92vw] ${
            store.toast.tone === 'error'
              ? 'bg-rose-900 text-white border-rose-400'
              : store.toast.tone === 'info'
                ? 'bg-stone-900 text-amber-100 border-amber-400/50'
                : 'bg-emerald-900 text-white border-emerald-400'
          }`}
        >
          <span>{store.toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
