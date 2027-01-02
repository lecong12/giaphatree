import { Member } from '../types/genealogy';
import { computeEldestSonIds, getPersonSymbols, isStandaloneDaughterInLaw, siblingComparator } from './genealogyRules';

export const CARD_WIDTH = 204;
// Ô người trên cây màn hình thu hẹp chiều ngang (anh Lê chốt 31/12/2026);
// bản in vẫn dùng CARD_WIDTH cũ để 4 luồng in giữ nguyên.
export const CARD_WIDTH_SCREEN = 168;
// Family card height is computed per card (see familyCardHeight): the header bar,
// the husband block (name up to 2 lines + life line) and one row per wife must all
// fit inside the frame. A fixed 104px clipped 2-wife cards on mobile — the husband
// name overlapped the header bar and the 2nd wife's years were cut off at the bottom.
export const CARD_HEIGHT = 104; // legacy fallback / default; layout uses familyCardHeight

// NGÀI ĐẦU HỌ (Đời 1) card is rendered 2x other cards, with a golden dragon strip on
// top. The layout reserves the doubled (visual) width/height so children and
// connectors sit below the enlarged card; the renderer draws the card at 1x
// and scales it with CSS so all inner text stays proportional and crisp.
export const ROOT_SCALE = 2;
// Thẻ thủy tổ không còn dải bảng hai con rồng (28/12/2026): đã có bảng
// đó phía trên cây, thẻ chỉ còn dải Đời 1 + họ tên như thẻ thường.

export const CARD_HEADER_H = 24; // top bar (py-1 + 10px text)
export const NAME_LINE_H = 19; // 12px bold, leading 1.4 — roomy so Vietnamese tone marks (dấu) on capitals are never clipped
export const LIFE_LINE_H = 14; // 10px life text (years)
export const ROW_PAD_H = 6; // py-0.5 + spacing inside a row block
export const WIFE_ROW_H = 39; // lệnh 023: tên 17 (11px, leading 1.45 + 1px) + năm 14 + đệm 4 + viền 1 + dư 3 cho dấu chồng (Ễ, Ỗ) — 35 cũ thiếu 2px nên iPhone cắt đầu dấu
export const WIFE_ROW_COMPACT_H = 23; // edit mode with 3 wives: name only, no life line (23 = tên 17 + đệm 4 + dư 2 cho dấu chồng)
export const EDIT_ROW_H = 22; // admin controls row at the card bottom (edit mode only)
export const CARD_BOTTOM_PAD_H = 6;
// Bản Nâng cấp: ảnh đại diện tròn trên ô cây. Ảnh nằm bên trái khối tên;
// chiều cao ô tính lại theo ảnh để tên vẫn hiện đầy đủ, không tràn khung.
export const AVATAR_PRIMARY_PX = 30; // ảnh người chính (chồng/con gái)
export const AVATAR_WIFE_PX = 24; // ảnh vợ trong ô gia đình

/** Bề rộng dấu tích "Đã xác nhận" cạnh tên (w-3.5 = 14px + khoảng cách 4px). */
export const XAC_NHAN_BADGE_PX = 18;

const NAME_FONT = '"Barlow Condensed", "Be Vietnam Pro", sans-serif';
let nameCtx: CanvasRenderingContext2D | null | undefined;
const nameEmCache = new Map<string, number>();

/**
 * Bề rộng tên tính theo em (chữ hoa đậm 700). Lệnh 023: đo thật bằng canvas
 * với đúng phông đang hiển thị (iPhone/Android khác nhau), cộng 4% biên an
 * toàn. Không có trình duyệt (test, in ấn chạy node) thì ước lượng 0,74em/ký tự
 * — rộng hơn 0,64 cũ, vì 0,64 làm tên dài tràn xuống dưới dấu tích và chip Giỗ.
 * Chỉ ghi nhớ kết quả khi phông Be Vietnam Pro đã tải xong.
 */
export function nameWidthEm(name: string): number {
  const key = (name || '').trim();
  const cached = nameEmCache.get(key);
  if (cached) return cached;
  let em = Math.max(1, key.length) * 0.52;
  let fontReady = false;
  try {
    if (nameCtx === undefined) {
      nameCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
    }
    if (nameCtx && key) {
      nameCtx.font = `600 100px ${NAME_FONT}`;
      const w = nameCtx.measureText(key).width;
      if (w > 0) em = (w / 100) * 1.04;
      fontReady = Boolean(document.fonts?.check?.('600 100px "Barlow Condensed"', key));
    }
  } catch {
    /* giữ ước lượng */
  }
  if (fontReady) nameEmCache.set(key, em);
  return Math.max(0.5, em);
}

/**
 * Chuẩn anh chốt 11/12: TÊN KHÔNG XUỐNG DÒNG — tên luôn 1 dòng, chữ tự thu
 * nhỏ vừa bề rộng còn lại (không wrap). availPx đã trừ dấu tích xác nhận
 * (XAC_NHAN_BADGE_PX) nếu có. Tên quá dài ở cỡ nhỏ nhất thì mới cắt "…"
 * (lớp .ten-vn), không bao giờ để dấu tích hay chip Giỗ đè lên chữ.
 */
export function fitNameFontSize(
  name: string,
  availPx: number,
  basePx: number,
  minPx = 8.5,
): number {
  const fit = availPx / nameWidthEm(name);
  return Math.max(minPx, Math.min(basePx, Math.floor(fit * 2) / 2));
}

/**
 * Chiều cao 1 dòng vợ trong ô gia đình. Tên vợ luôn 1 dòng (chữ tự thu nhỏ),
 * kể cả khi có ảnh đại diện.
 */
export function wifeRowHeight(wife: Member, compact: boolean, hasAvatar: boolean): number {
  if (compact) return hasAvatar ? AVATAR_WIFE_PX + 4 : WIFE_ROW_COMPACT_H;
  return Math.max(WIFE_ROW_H, hasAvatar ? AVATAR_WIFE_PX + 8 : 0);
}

/**
 * Height of one family card so no row ever overflows its frame.
 * Husband name wraps to at most 2 lines (line-clamp-2); each wife row is one
 * name line + one life line (both truncated). In edit mode with 3 wives the
 * rows are compact (name only) and an admin-controls row is added at the bottom.
 */
export function familyCardHeight(
  primary: Member,
  wives: Member[],
  editableMode: boolean,
  /** (Giữ tương thích chữ ký cũ; tên 1 dòng tự thu nhỏ nên không còn dùng.) */
  _badgeChars = 0,
  /** Tập ID người có ảnh đại diện (bản Nâng cấp); thiếu thì ô như cũ. */
  avatarIds?: Set<string>,
): number {
  // Con dâu chưa rõ chồng (chốt 13/12): vẫn ô gia đình kiểu
  // con trai — dòng đỏ "- CHƯA RÕ CHỒNG" ở trên (không phải người thật),
  // con dâu chữ tím nhạt ở dưới như dòng vợ. Chiều cao = header + dòng chồng
  // placeholder + dòng con dâu.
  if (isStandaloneDaughterInLaw(primary)) {
    return (
      CARD_HEADER_H +
      NAME_LINE_H +
      ROW_PAD_H +
      wifeRowHeight(primary, false, Boolean(avatarIds?.has(primary.id))) +
      (editableMode ? EDIT_ROW_H : 0) +
      CARD_BOTTOM_PAD_H
    );
  }
  const wivesCount = wives.length;
  const compact = editableMode && wivesCount >= 3;
  const hasAvatar = Boolean(avatarIds?.has(primary.id));
  // Tên luôn 1 dòng (chữ tự thu nhỏ vừa khung — chuẩn anh chốt 11/12).
  const husbandLines = 1;
  // Life line below the name shows only when there are years to show — a deceased
  // person without years is covered by the M badge; a living person without
  // years shows just the name (no such case in the current data).
  const showLifeLine = !compact && (primary.nam_sinh || primary.ngay_mat);
  const husbandTextH = husbandLines * NAME_LINE_H + (showLifeLine ? LIFE_LINE_H : 0);
  // Cột phải chuẩn chung: pill giỗ trên (~14px) + huy hiệu dưới (~14px).
  const rightColH =
    primary.trang_thai === 'da_mat' && primary.ngay_gio_am ? 30 : 0;
  // Khớp DOM thật (28/12/2026): vùng thân thẻ py-1 (8px) + dòng người
  // chính min-h-[35px]. Tính thiếu làm khối nền xám người đã mất tràn
  // ra ngoài đáy ô, nhất là khi phóng to thẻ.
  const husbandBlock = Math.max(
    35,
    husbandTextH + 4,
    hasAvatar ? AVATAR_PRIMARY_PX + 4 : 0,
    rightColH ? rightColH + 4 : 0,
  );
  const wivesBlock = wives.reduce(
    (sum, w) => sum + wifeRowHeight(w, compact, Boolean(avatarIds?.has(w.id))),
    0,
  );
  return (
    CARD_HEADER_H +
    8 +
    husbandBlock +
    wivesBlock +
    (editableMode ? EDIT_ROW_H : 0) +
    // Đệm đáy dự phòng (01/01/2027): trước đây chiều cao vừa khít
    // header+thân+chồng+vợ, iPhone lệch metric font là dòng vợ chữ tím
    // bị flex nén/cắt ở đáy ô thành vệt mực (ô NGÀI ĐẦU HỌ phóng 2x
    // càng rõ). Cộng đệm đáy như thẻ con gái gộp để không bao giờ cắt.
    CARD_BOTTOM_PAD_H
  );
}
/**
 * Gộp tối đa 3 con gái vào 1 ô (chốt 13/12): chị em
 * gái LIÊN TIẾP cùng Cha, không có con nối theo mình thì gộp thành 1 ô tối
 * đa 3 dòng (có thông tin chồng vẫn gộp, xem chi tiết; chỉ người có con
 * nối riêng mới giữ ô riêng). Trả danh sách nhóm con theo thu_tu.
 * Lệnh 047: `toiDa` đổi được; phả đồ online truyền Infinity (gộp hết, lời anh
 * 24/12), bản in giữ mặc định 3 ("bản in tạm ko động gì").
 */
/**
 * Lệnh 026: thứ tự trái → phải của các ô chính đúng như trên cây.
 * Duyệt sâu từ gốc đời 1 (theo thứ tự), con theo thứ tự anh chị em
 * (`childrenByFather` đã sắp), nên trong cùng một đời người thuộc nhánh
 * vai vế lớn đứng trước. Người chưa nối được với gốc xếp sau, theo đời,
 * thứ tự rồi mã. Trả về Map id → vị trí.
 */
export function treeLeftToRightOrder(
  primaryCandidates: Member[],
  sortedRoots: Member[],
  childrenByFather: Map<string, Member[]>,
): Map<string, number> {
  const order = new Map<string, number>();
  const visit = (start: Member) => {
    const stack: Member[] = [start];
    while (stack.length > 0) {
      const m = stack.pop()!;
      if (order.has(m.id)) continue;
      order.set(m.id, order.size);
      const kids = childrenByFather.get(m.id) ?? [];
      for (let i = kids.length - 1; i >= 0; i--) {
        if (!order.has(kids[i].id)) stack.push(kids[i]);
      }
    }
  };
  for (const r of sortedRoots) visit(r);
  const rest = primaryCandidates
    .filter((m) => !order.has(m.id))
    .sort((a, b) => a.doi - b.doi || a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));
  for (const m of rest) visit(m);
  return order;
}

export function groupChildrenForMerge(
  kids: Member[],
  hasChildren: (id: string) => boolean,
  toiDa = 3,
): Member[][] {
  const eligible = (m: Member) =>
    m.vai_tro === 'con_gai' && !hasChildren(m.id);
  const groups: Member[][] = [];
  for (let i = 0; i < kids.length; i++) {
    if (eligible(kids[i])) {
      const grp = [kids[i]];
      while (grp.length < toiDa && i + grp.length < kids.length && eligible(kids[i + grp.length])) {
        grp.push(kids[i + grp.length]);
      }
      if (grp.length >= 2) {
        groups.push(grp);
        i += grp.length - 1;
      } else {
        groups.push([kids[i]]);
      }
    } else {
      groups.push([kids[i]]);
    }
  }
  return groups;
}

/** Chiều cao ô gộp con gái: header + mỗi người 1 dòng (tên + năm như dòng vợ). */
export function mergedDaughtersCardHeight(editableMode: boolean, avatarIds?: Set<string>, pair?: Member[]): number {
  const rows = (pair ?? []).reduce(
    (sum, m) => sum + Math.max(WIFE_ROW_H, avatarIds?.has(m.id) ? AVATAR_WIFE_PX + 8 : 0),
    0,
  );
  return CARD_HEADER_H + rows + (editableMode ? EDIT_ROW_H : 0) + CARD_BOTTOM_PAD_H;
}

export const SPOUSE_GAP = 18;
export const SIBLING_GAP = 28;
export const LEVEL_GAP = 76;

export interface PositionedCard {
  member: Member;
  x: number; // Top-left X
  y: number; // Top-left Y
  width: number;
  height: number;
  isPrimary: boolean; // true for bloodline card (xuat_dinh / con_gai / root), false for horizontal wife card
  wives: Member[]; // wives rendered INSIDE the family card (husband red on top, wives black below, in thu_tu order)
  mergedDaughters?: Member[]; // con gái thứ 2-3 gộp chung ô: dòng phụ bấm mở chi tiết riêng
  childrenCount: number; // direct children count
  descendantCount: number; // total descendants (including spouses of descendants)
  isCollapsed: boolean;
  hasMismatchWithParent: boolean;
  isFounder: boolean; // true for the Đời 1 founder card (2x size, no dragon strip)
  /** Lệnh 030: id người chính của ô cha (dùng sáng "đường về NGÀI ĐẦU HỌ"). */
  parentCardId?: string;
  /** Bố cục mỗi người một ô: vợ là ô riêng bên phải chồng, nối đường ngang. */
  moiNguoiMotO?: boolean;
}

export interface OrthogonalConnector {
  id: string;
  kind: 'spouse' | 'parent-drop' | 'bus-bar' | 'child-drop';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  isMismatch?: boolean; // orange dashed line when generation mismatches!
}

export interface OrgTreeLayoutResult {
  cards: PositionedCard[];
  cardById: Map<string, PositionedCard>;
  connectors: OrthogonalConnector[];
  unlinkedMembers: Member[];
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  };
}

interface InternalTreeNode {
  primary: Member;
  mergedDaughters?: Member[];
  wives: Member[]; // sorted ascending by thu_tu
  children: InternalTreeNode[]; // sorted ascending by thu_tu
  directChildrenCount: number;
  descendantCount: number;
  isCollapsed: boolean;
  cardHeight: number; // familyCardHeight(primary, wives.length, editableMode) — visual height (2x for the founder, no dragon strip)
  cardWidth: number; // visual width (CARD_WIDTH, or 2x for the founder)
  isFounder: boolean; // true for the Đời 1 founder card
  // Relative X of primary card CENTER (`cx`) within this subtree
  relCx: number;
  depth: number; // 0-indexed level from root
  // Contours per relative depth `d` (0 = this node's level, 1 = children's level, ...)
  leftContour: number[];
  rightContour: number[];
}

export function buildOrgTreeLayout(
  members: Member[],
  collapsedIds: Set<string>,
  focusedRootId: string | null = null,
  editableMode: boolean = false,
  /** Tập thành viên để tính ký hiệu con trưởng/đích tôn. In ấn theo chi truyền
   * toàn bộ gia phả vào đây để tổ của chi không bị gắn sao trưởng nhầm (anh em
   * của tổ nằm ngoài chi). Mặc định = chính `members`. */
  symbolMembers?: Member[],
  /** Tập ID người có ảnh đại diện (bản Nâng cấp) để tính chiều cao ô. */
  avatarIds?: Set<string>,
  /** Chỉ hiển thị đúng một đời (chốt 13/12): mọi ô đời này xếp
   * một hàng theo gia đình, vợ vẫn trong ô chồng, không vẽ đời khác/đường nối. */
  onlyDoi?: number | null,
  /** Lệnh 047: số con gái liên tiếp tối đa trong 1 ô (bản in 3; phả đồ online Infinity). */
  toiDaConGaiMotO = 3,
  /** Mỗi người một ô: chồng trái, vợ phải (vợ 1 trước vợ 2), nối đường ngang;
   * đường dọc xuống con từ điểm giữa cặp vợ chồng. Mặc định tắt để bản in giữ cũ. */
  moiNguoiMotO = false,
  /** Bề rộng ô người; mặc định CARD_WIDTH cho bản in, cây màn hình truyền hẹp hơn. */
  beRongO = CARD_WIDTH,
): OrgTreeLayoutResult {
  if (members.length === 0) {
    return {
      cards: [],
      cardById: new Map(),
      connectors: [],
      unlinkedMembers: [],
      bounds: { minX: 0, maxX: 800, minY: 0, maxY: 600, width: 800, height: 600 },
    };
  }

  const byId = new Map<string, Member>(members.map((m) => [m.id, m]));
  const wivesByHusband = new Map<string, Member[]>();
  // Con rể: id_chong = mã vợ (con_gai); hiện trong ô của vợ như dòng vợ
  // trong ô chồng, không thành ô chính / hàng Chưa nối.
  const husbandsByWife = new Map<string, Member[]>();
  const childrenByFather = new Map<string, Member[]>();

  // Ký hiệu gia phả: tập ID con trưởng + đích tôn (tính 1 lần cho cả cây).
  const { eldestSonIds, directGrandsonIds } = computeEldestSonIds(symbolMembers ?? members);

  const unlinkedMembers: Member[] = [];
  const primaryCandidates: Member[] = [];

  for (const m of members) {
    if (m.vai_tro === 'vo_dau') {
      const husband = m.id_chong ? byId.get(m.id_chong) : undefined;
      if (husband && husband.vai_tro === 'xuat_dinh') {
        const list = wivesByHusband.get(husband.id) ?? [];
        list.push(m);
        wivesByHusband.set(husband.id, list);
      } else if (isStandaloneDaughterInLaw(m)) {
        // Con dâu chưa rõ chồng: ô gia đình (đỏ "- CHƯA RÕ CHỒNG" trên,
        // con dâu đen dưới) nối từ đời trước theo id_bo, xếp cuối.
        primaryCandidates.push(m);
      } else if (!onlyDoi || m.doi === onlyDoi) {
        unlinkedMembers.push(m);
      }
    } else if (m.vai_tro === 'con_re') {
      const wife = m.id_chong ? byId.get(m.id_chong) : undefined;
      if (wife && wife.vai_tro === 'con_gai') {
        const list = husbandsByWife.get(wife.id) ?? [];
        list.push(m);
        husbandsByWife.set(wife.id, list);
      } else if (!onlyDoi || m.doi === onlyDoi) {
        unlinkedMembers.push(m);
      }
    } else {
      primaryCandidates.push(m);
    }
  }

  // Sort wives by thu_tu ascending (1, 2, 3...)
  for (const list of [...wivesByHusband.values(), ...husbandsByWife.values()]) {
    list.sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));
  }
  // Phối ngẫu hiện trong ô người chính: vợ của suất đinh / chồng (con rể) của con gái.
  const spousesOf = (id: string): Member[] => [
    ...(wivesByHusband.get(id) ?? []),
    ...(husbandsByWife.get(id) ?? []),
  ];

  const roots: Member[] = [];

  for (const m of primaryCandidates) {
    const father = m.id_bo ? byId.get(m.id_bo) : undefined;
    // Parent is usually an xuat_dinh father; a con_gai mother is also allowed
    // (documented exception: con nối theo mẹ).
    if (father && father.vai_tro !== 'vo_dau' && father.vai_tro !== 'con_re' && father.id !== m.id) {
      const list = childrenByFather.get(father.id) ?? [];
      list.push(m);
      childrenByFather.set(father.id, list);
    } else {
      if (m.doi === 1) {
        roots.push(m);
      } else if (!onlyDoi || m.doi !== onlyDoi) {
        // Chế độ 1 đời: người đời đang xem là gốc hàng ngang, không phải "chưa nối".
        unlinkedMembers.push(m);
      }
    }
  }

  // Anh chị em trái -> phải: gom theo mẹ (con vợ cả trái, con vợ hai phải,
  // chưa rõ mẹ cuối), trong mẹ theo thu_tu/tuổi; con dâu chưa rõ chồng cuối.
  const bySiblingOrder = siblingComparator(members);
  for (const list of childrenByFather.values()) {
    list.sort(bySiblingOrder);
  }
  roots.sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));

  // Choose active roots (supports "Xem riêng từ nhánh này")
  let activeRoots: Member[] = roots;
  if (onlyDoi) {
    // Chỉ 1 đời: gốc = mọi ô chính của đời đó, xếp ĐÚNG thứ tự trái → phải
    // như trên cây (lệnh 026): theo nhánh tổ tiên rồi thứ tự anh chị em,
    // vai vế lớn bên trái. Trước đây xếp theo vị trí của Cha trong dữ liệu
    // nên lộn xộn. Đang xem riêng nhánh thì chỉ lấy trong nhánh đó.
    const treeOrder = treeLeftToRightOrder(primaryCandidates, roots, childrenByFather);
    let pool = primaryCandidates.filter((m) => m.doi === onlyDoi);
    if (focusedRootId && byId.get(focusedRootId)) {
      const inBranch = new Set<string>();
      const walk = (id: string) => {
        if (inBranch.has(id)) return;
        inBranch.add(id);
        for (const k of childrenByFather.get(id) ?? []) walk(k.id);
      };
      walk(focusedRootId);
      pool = pool.filter((m) => inBranch.has(m.id));
    }
    pool.sort((a, b) => {
      const oa = treeOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const ob = treeOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return oa - ob || bySiblingOrder(a, b);
    });
    activeRoots = pool;
  } else
  if (focusedRootId) {
    const target = byId.get(focusedRootId);
    if (target) {
      if ((target.vai_tro === 'vo_dau' || target.vai_tro === 'con_re') && target.id_chong && byId.get(target.id_chong)) {
        activeRoots = [byId.get(target.id_chong)!];
      } else {
        activeRoots = [target];
      }
    }
  }

  // Fallback if no doi=1 root exists yet
  if (activeRoots.length === 0 && primaryCandidates.length > 0) {
    const minDoi = Math.min(...primaryCandidates.map((m) => m.doi));
    activeRoots = primaryCandidates.filter((m) => m.doi === minDoi);
  }

  const visited = new Set<string>();

  // Count full descendants regardless of collapse state (for "+ [số con cháu]" badge)
  const memoDescendantCount = new Map<string, number>();
  const countDescendants = (memberId: string, stack = new Set<string>()): number => {
    if (memoDescendantCount.has(memberId)) return memoDescendantCount.get(memberId)!;
    if (stack.has(memberId)) return 0;
    stack.add(memberId);
    const kids = childrenByFather.get(memberId) ?? [];
    let total = 0;
    for (const k of kids) {
      total += 1 + spousesOf(k.id).length + countDescendants(k.id, stack);
    }
    memoDescendantCount.set(memberId, total);
    return total;
  };

  // Build visible hierarchy with contour-based compact orthogonal layout
  const buildSubtree = (primary: Member, depth: number, mergedDaughters?: Member[]): InternalTreeNode => {
    visited.add(primary.id);
    for (const d of mergedDaughters ?? []) visited.add(d.id);
    const wives = spousesOf(primary.id);
    for (const w of wives) visited.add(w.id);

    const rawKids = childrenByFather.get(primary.id) ?? [];
    const descendantCount = countDescendants(primary.id);
    const isCollapsed = !onlyDoi && rawKids.length > 0 && collapsedIds.has(primary.id);

    const visibleChildNodes: InternalTreeNode[] = [];
    if (!onlyDoi && !isCollapsed) {
      for (const group of groupChildrenForMerge(rawKids, (id) => (childrenByFather.get(id) ?? []).length > 0 || (husbandsByWife.get(id) ?? []).length > 0, toiDaConGaiMotO)) {
        if (!visited.has(group[0].id)) {
          visibleChildNodes.push(buildSubtree(group[0], depth + 1, group.slice(1)));
        }
      }
    }

    // Family card: wives render INSIDE the husband's card (stacked below),
    // so the family unit is just one card wide.
    const isFounder = primary.doi === 1;
    const cardWidth = isFounder ? beRongO * ROOT_SCALE : beRongO;
    // Huy hiệu ký hiệu trên dòng tên chồng chiếm chỗ (~3 ký tự/huy hiệu, đã tính
    // dư để tên không bị cắt "...") nên trừ vào chiều rộng tên khi tính chiều
    // cao ô, tránh tên tràn khung.
    const sym = getPersonSymbols(primary, eldestSonIds, directGrandsonIds);
    const iconChars =
      (sym.isDeceased ? 3 : 0) +
      (sym.flower ? 3 : 0) +
      (sym.isEldestSon ? 3 : 0) +
      (sym.needsVerification ? 3 : 0);
    // Cột phải xếp dọc (pill giỗ trên, huy hiệu dưới) nên bề rộng chiếm là
    // max của hai hàng, không cộng dồn.
    const badgeChars = Math.max(
      iconChars,
      primary.trang_thai === 'da_mat' && primary.ngay_gio_am ? 9 : 0,
    );
    const cardHeight = moiNguoiMotO
      ? Math.max(
          isFounder
            ? familyCardHeight(primary, [], editableMode, badgeChars, avatarIds) * ROOT_SCALE
            : familyCardHeight(primary, [], editableMode, badgeChars, avatarIds),
          // Vợ NGÀI ĐẦU HỌ cùng cỡ phóng với chồng, ngang hàng bên cạnh
          // (28/12/2026), không thẻ nhỏ lệch lên trên.
          ...wives.map((w) => isFounder
            ? familyCardHeight(w, [], editableMode, 0, avatarIds) * ROOT_SCALE
            : familyCardHeight(w, [], editableMode, 0, avatarIds)),
        )
      : isFounder
        ? familyCardHeight(primary, wives, editableMode, badgeChars, avatarIds) * ROOT_SCALE
        : mergedDaughters?.length
          ? mergedDaughtersCardHeight(editableMode, avatarIds, [primary, ...mergedDaughters])
          : familyCardHeight(primary, wives, editableMode, badgeChars, avatarIds);
    // Bề rộng cả đơn vị vợ chồng khi mỗi người một ô (chồng + các vợ nối ngang).
    const unitWidth = moiNguoiMotO
      ? cardWidth + wives.length * (SPOUSE_GAP + cardWidth)
      : cardWidth;
    const selfLeft = -unitWidth / 2;
    const selfRight = unitWidth / 2;

    if (visibleChildNodes.length === 0) {
      return {
        primary,
        mergedDaughters,
        wives,
        children: [],
        directChildrenCount: onlyDoi ? 0 : rawKids.length,
        descendantCount,
        isCollapsed,
        cardHeight,
        cardWidth,
        isFounder,
        relCx: 0,
        depth,
        leftContour: [selfLeft],
        rightContour: [selfRight],
      };
    }

    // Position children left-to-right using per-depth contour separation (zero overlap, compact width!)
    const childOffsets: number[] = [0];
    const mergedLeft: number[] = [...visibleChildNodes[0].leftContour];
    const mergedRight: number[] = [...visibleChildNodes[0].rightContour];

    for (let i = 1; i < visibleChildNodes.length; i++) {
      const child = visibleChildNodes[i];
      let requiredShift = 0;
      const overlapLevels = Math.min(mergedRight.length, child.leftContour.length);
      for (let d = 0; d < overlapLevels; d++) {
        const minShiftAtLevel = mergedRight[d] + SIBLING_GAP - child.leftContour[d];
        if (minShiftAtLevel > requiredShift) {
          requiredShift = minShiftAtLevel;
        }
      }
      childOffsets.push(requiredShift);

      // Merge child's contours into running contour
      for (let d = 0; d < child.leftContour.length; d++) {
        const shiftedLeft = child.leftContour[d] + requiredShift;
        const shiftedRight = child.rightContour[d] + requiredShift;
        if (d < mergedLeft.length) {
          mergedLeft[d] = Math.min(mergedLeft[d], shiftedLeft);
          mergedRight[d] = Math.max(mergedRight[d], shiftedRight);
        } else {
          mergedLeft.push(shiftedLeft);
          mergedRight.push(shiftedRight);
        }
      }
    }

    // Center the father's RED card directly above the midpoint of first & last child centers!
    const firstChildCx = childOffsets[0];
    const lastChildCx = childOffsets[childOffsets.length - 1];
    const childrenMidpoint = (firstChildCx + lastChildCx) / 2;

    // Shift all children so father's center sits at relCx = 0
    for (let i = 0; i < visibleChildNodes.length; i++) {
      visibleChildNodes[i].relCx = childOffsets[i] - childrenMidpoint;
    }

    const leftContour = [selfLeft, ...mergedLeft.map((v) => v - childrenMidpoint)];
    const rightContour = [selfRight, ...mergedRight.map((v) => v - childrenMidpoint)];

    return {
      primary,
      mergedDaughters,
      wives,
      children: visibleChildNodes,
      directChildrenCount: onlyDoi ? 0 : rawKids.length,
      descendantCount,
      isCollapsed,
      cardHeight,
      cardWidth,
      isFounder,
      relCx: 0,
      depth,
      leftContour,
      rightContour,
    };
  };

  const rootTrees = onlyDoi
    ? // Gộp tối đa 3 chị em gái liên tiếp cùng Cha một ô như trên cây.
      (() => {
        const trees: InternalTreeNode[] = [];
        let i = 0;
        while (i < activeRoots.length) {
          const fatherId = activeRoots[i].id_bo;
          const family: Member[] = [];
          while (i < activeRoots.length && activeRoots[i].id_bo === fatherId) {
            family.push(activeRoots[i]);
            i++;
          }
          for (const group of groupChildrenForMerge(family, (id) => (husbandsByWife.get(id) ?? []).length > 0, toiDaConGaiMotO)) {
            trees.push(buildSubtree(group[0], 0, group.slice(1)));
          }
        }
        return trees;
      })()
    : activeRoots.map((r) => buildSubtree(r, 0));

  // Level Y positions from the tallest card on each level (card height varies
  // with wife count), so a tall card never overlaps the level below it.
  const levelMaxHeight = new Map<number, number>();
  const collectHeights = (node: InternalTreeNode) => {
    levelMaxHeight.set(
      node.depth,
      Math.max(levelMaxHeight.get(node.depth) ?? 0, node.cardHeight),
    );
    for (const c of node.children) collectHeights(c);
  };
  for (const rt of rootTrees) collectHeights(rt);
  const maxDepth =
    levelMaxHeight.size === 0 ? 0 : Math.max(...levelMaxHeight.keys());
  const levelY: number[] = [];
  let accY = 0;
  for (let d = 0; d <= maxDepth; d++) {
    levelY[d] = accY;
    accY += (levelMaxHeight.get(d) ?? CARD_HEIGHT) + LEVEL_GAP;
  }

  // Position multiple roots side-by-side if more than one root exists
  const rootOffsets: number[] = [];
  if (rootTrees.length > 0) {
    rootOffsets.push(0);
    const accRight = [...rootTrees[0].rightContour];
    for (let i = 1; i < rootTrees.length; i++) {
      const rt = rootTrees[i];
      let shift = 0;
      const levels = Math.min(accRight.length, rt.leftContour.length);
      for (let d = 0; d < levels; d++) {
        shift = Math.max(shift, accRight[d] + SIBLING_GAP * 2 - rt.leftContour[d]);
      }
      rootOffsets.push(shift);
      for (let d = 0; d < rt.rightContour.length; d++) {
        const sr = rt.rightContour[d] + shift;
        if (d < accRight.length) accRight[d] = Math.max(accRight[d], sr);
        else accRight.push(sr);
      }
    }
  }

  const cards: PositionedCard[] = [];
  const cardById = new Map<string, PositionedCard>();
  const connectors: OrthogonalConnector[] = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const updateBounds = (x: number, y: number, w: number, h: number) => {
    if (x < minX) minX = x;
    if (x + w > maxX) maxX = x + w;
    if (y < minY) minY = y;
    if (y + h > maxY) maxY = y + h;
  };

  // Emit absolute coordinates and orthogonal SVG lines
  const emitNode = (node: InternalTreeNode, absCx: number, parentMember?: Member) => {
    const y = levelY[node.depth];
    const unitWidth = moiNguoiMotO
      ? node.cardWidth + node.wives.length * (SPOUSE_GAP + node.cardWidth)
      : node.cardWidth;
    const primaryX = absCx - unitWidth / 2;

    const hasMismatchWithParent = Boolean(
      parentMember && node.primary.doi !== parentMember.doi + 1
    );

    const primaryCard: PositionedCard = {
      member: node.primary,
      x: primaryX,
      y,
      width: node.cardWidth,
      height: node.cardHeight,
      isPrimary: true,
      // Mỗi người một ô: phối ngẫu đã có ô riêng bên phải nên ô người
      // chính KHÔNG chứa dòng vợ/chồng nữa (tránh lặp tên hai chỗ, vd
      // Tịnh Bà hiện cả trong ô Lê Công Mao lẫn ô tím riêng — anh chốt
      // 01/01/2027). Chiều cao ô ở chế độ này cũng không tính dòng vợ,
      // vẽ thêm dòng vợ sẽ bị cắt thành vệt tím ở đáy ô. Chỉ chế độ ô
      // gia đình (bản in) mới giữ wives trong ô.
      wives: moiNguoiMotO ? [] : node.wives,
      mergedDaughters: node.mergedDaughters,
      childrenCount: node.directChildrenCount,
      descendantCount: node.descendantCount,
      isCollapsed: node.isCollapsed,
      hasMismatchWithParent,
      isFounder: node.isFounder,
      parentCardId: parentMember?.id,
      moiNguoiMotO,
    };
    cards.push(primaryCard);
    cardById.set(node.primary.id, primaryCard);
    updateBounds(primaryX, y, node.cardWidth, node.cardHeight);

    if (moiNguoiMotO) {
      // Mỗi vợ một ô riêng bên phải chồng, vợ 1 trước vợ 2, nối đường
      // ngang. Vợ chồng NGANG HÀNG: cùng y, cùng bề rộng/chiều cao thẻ
      // (vợ NGÀI ĐẦU HỌ cùng cỡ phóng 2x với chồng), đường nối ngang ở giữa
      // chiều cao thẻ, cùng cao độ hai đầu (28/12/2026).
      let prevRight = primaryX + node.cardWidth;
      node.wives.forEach((wife, wi) => {
        const wx = prevRight + SPOUSE_GAP;
        const wifeCard: PositionedCard = {
          member: wife, x: wx, y, width: node.cardWidth, height: node.cardHeight,
          isPrimary: false, wives: [], childrenCount: 0, descendantCount: 0,
          isCollapsed: false, hasMismatchWithParent: false, isFounder: node.isFounder,
          parentCardId: node.primary.id, moiNguoiMotO,
        };
        cards.push(wifeCard);
        cardById.set(wife.id, wifeCard);
        updateBounds(wx, y, node.cardWidth, wifeCard.height);
        connectors.push({
          id: `spouse-${node.primary.id}-${wife.id}`, kind: 'spouse',
          x1: prevRight, y1: y + node.cardHeight / 2,
          x2: wx, y2: y + node.cardHeight / 2,
        });
        prevRight = wx + node.cardWidth;
        void wi;
      });
    } else {
      // Wives render INSIDE the family card (no separate cards, no spouse connectors).
      for (const wife of node.wives) cardById.set(wife.id, primaryCard);
    }
    // Con gái gộp chung ô: tra cứu/tìm kiếm vẫn nhảy tới đúng ô.
    for (const d of node.mergedDaughters ?? []) cardById.set(d.id, primaryCard);

    // Đường xuống con: mỗi người một ô thì tách con theo mẹ, bắt đầu tại
    // điểm giữa đoạn ngang nối vợ chồng của đúng người mẹ (vợ 1 nối với
    // chồng, vợ 2 nối tiếp sau vợ 1), thẳng tới trung điểm thanh ngang
    // nối các con của cặp đó. Con chưa rõ mẹ theo vợ đầu; không có vợ
    // thì thả từ đáy ô cha như cũ.
    if (node.children.length > 0) {
      const parentBottomY = y + node.cardHeight;
      const childTopY = levelY[node.depth + 1];
      const busY = parentBottomY + (childTopY - parentBottomY) / 2;
      const childAbsCenters = node.children.map((c) => absCx + c.relCx);
      const personCx = (idx: number) => idx === 0
        ? primaryX + node.cardWidth / 2
        : primaryX + node.cardWidth + idx * (SPOUSE_GAP + node.cardWidth) - node.cardWidth / 2;
      const byMother = new Map<number, number[]>();
      node.children.forEach((child, idx) => {
        let mi = 0;
        if (moiNguoiMotO && node.wives.length) {
          const found = node.wives.findIndex((w) => w.id === (child.primary.id_me || ''));
          mi = found >= 0 ? found + 1 : 1;
        }
        const a = byMother.get(mi) ?? []; a.push(idx); byMother.set(mi, a);
      });
      for (const [mi, idxs] of byMother) {
        const centers = idxs.map((i) => childAbsCenters[i]);
        const busMinX = Math.min(...centers);
        const busMaxX = Math.max(...centers);
        const fromSpouse = moiNguoiMotO && mi > 0;
        // Vuông góc: dọc từ điểm giữa đoạn vợ chồng xuống mức chung
        // giữa khe đời, ngang tới trên trung điểm thanh con, dọc xuống
        // chạm trung điểm. Không đường chéo.
        const px = fromSpouse ? (personCx(mi - 1) + personCx(mi)) / 2 : absCx;
        const py = fromSpouse ? y + node.cardHeight / 2 : parentBottomY;
        const busMidX = (busMinX + busMaxX) / 2;
        const elbowY = parentBottomY + (busY - parentBottomY) / 2;
        const baseId = mi === 0 ? `pdrop-${node.primary.id}` : `pdrop-${node.primary.id}-${mi}`;
        if (Math.abs(px - busMidX) < 0.01) {
          connectors.push({ id: baseId, kind: 'parent-drop', x1: px, y1: py, x2: busMidX, y2: busY });
        } else {
          connectors.push(
            { id: baseId, kind: 'parent-drop', x1: px, y1: py, x2: px, y2: elbowY },
            { id: `${baseId}-ngang`, kind: 'parent-drop', x1: px, y1: elbowY, x2: busMidX, y2: elbowY },
            { id: `${baseId}-xuong`, kind: 'parent-drop', x1: busMidX, y1: elbowY, x2: busMidX, y2: busY },
          );
        }
        if (busMaxX - busMinX > 0.5) {
          connectors.push({
            id: mi === 0 ? `bus-${node.primary.id}` : `bus-${node.primary.id}-${mi}`,
            kind: 'bus-bar',
            x1: busMinX, y1: busY, x2: busMaxX, y2: busY,
          });
        }
        for (const idx of idxs) {
          const child = node.children[idx];
          const childCx = childAbsCenters[idx];
          connectors.push({
            id: `cdrop-${node.primary.id}-${child.primary.id}`,
            kind: 'child-drop',
            x1: childCx, y1: busY, x2: childCx, y2: childTopY,
            isMismatch: child.primary.doi !== node.primary.doi + 1,
          });
        }
      }
      node.children.forEach((child, idx) => emitNode(child, childAbsCenters[idx], node.primary));
    }
  };

  rootTrees.forEach((rt, idx) => {
    emitNode(rt, rootOffsets[idx]);
  });

  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 800;
    minY = 0;
    maxY = 600;
  }

  // Normalize so minX >= 60, minY >= 60 for clean padding
  const shiftX = 60 - minX;
  const shiftY = 60 - minY;
  for (const c of cards) {
    c.x += shiftX;
    c.y += shiftY;
  }
  for (const line of connectors) {
    line.x1 += shiftX;
    line.x2 += shiftX;
    line.y1 += shiftY;
    line.y2 += shiftY;
  }

  const width = maxX - minX + 120;
  const height = maxY - minY + 120;

  return {
    cards,
    cardById,
    connectors,
    unlinkedMembers,
    bounds: {
      minX: 0,
      maxX: width,
      minY: 0,
      maxY: height,
      width,
      height,
    },
  };
}

/**
 * Compute default collapsed IDs:
 * Open Đời 1 -> Đời 4 (cards at Đời 1..4 are visible),
 * collapse from Đời 5 downwards (so cards at Đời >= 4 have their children collapsed by default).
 */
/**
 * Bấm huy hiệu "+N con" (28/12/2026): chỉ xổ con ra, không bao giờ thu
 * làm trống cây. Đang thu thì mở đời con; đã mở thì mở tiếp đời cháu
 * (bỏ thu ở các con trực tiếp), mỗi lần bấm xổ thêm một đời.
 */
export function moNhanhCon(
  collapsedIds: Set<string>,
  memberId: string,
  members: Member[],
): Set<string> {
  const next = new Set(collapsedIds);
  if (next.has(memberId)) {
    next.delete(memberId);
    return next;
  }
  for (const m of members) {
    if (m.id_bo === memberId) next.delete(m.id);
  }
  return next;
}

/**
 * Nút "+N con" / "−" (28/12/2026): bật/tắt thu gọn ĐÚNG một người.
 * Thu gọn chỉ ẩn hậu duệ của người được bấm; cha, ông và anh em giữ
 * nguyên trạng thái — tuyệt đối không đụng ID nào khác trong tập thu.
 */
export function batTatThuNhanh(
  collapsedIds: Set<string>,
  memberId: string,
): Set<string> {
  const next = new Set(collapsedIds);
  if (next.has(memberId)) next.delete(memberId);
  else next.add(memberId);
  return next;
}

/**
 * Neo thẻ vừa bấm thu/xổ giữ nguyên vị trí trên màn hình: bố cục co/dãn
 * làm cha/ông dịch chỗ (có thể trôi khỏi khung nhìn, trông như bị thu
 * luôn). Trả độ dịch cần cộng vào transform để tâm thẻ đứng yên.
 */
export function dichChuyenNeoThe(
  tamTruoc: { x: number; y: number },
  tamSau: { x: number; y: number },
  scale: number,
): { dx: number; dy: number } {
  return {
    dx: (tamTruoc.x - tamSau.x) * scale,
    dy: (tamTruoc.y - tamSau.y) * scale,
  };
}

export function getDefaultCollapsedIds(members: Member[], rootDoi = 1): Set<string> {
  const maxOpenDoi = rootDoi + 3; // e.g., rootDoi=1 -> cards up to Đời 4 are shown; children of Đời 4 (which are Đời 5) are collapsed
  const collapsed = new Set<string>();
  for (const m of members) {
    if (m.vai_tro === 'xuat_dinh' && m.doi >= maxOpenDoi) {
      collapsed.add(m.id);
    }
  }
  return collapsed;
}

/**
 * Ensure all ancestors of `targetId` are expanded so search-and-focus can scroll directly to `targetId`.
 */
export function expandAncestorsOf(
  targetId: string,
  members: Member[],
  currentCollapsed: Set<string>
): Set<string> {
  const byId = new Map(members.map((m) => [m.id, m]));
  const next = new Set(currentCollapsed);
  let curr = byId.get(targetId);
  if (!curr) return next;

  // If target is a wife / son-in-law, start from the spouse in the tree
  if ((curr.vai_tro === 'vo_dau' || curr.vai_tro === 'con_re') && curr.id_chong) {
    const h = byId.get(curr.id_chong);
    if (h) curr = h;
  }

  const visited = new Set<string>();
  while (curr && curr.id_bo && !visited.has(curr.id)) {
    visited.add(curr.id);
    next.delete(curr.id_bo);
    curr = byId.get(curr.id_bo);
  }
  return next;
}
