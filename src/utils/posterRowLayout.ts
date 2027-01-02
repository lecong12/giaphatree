// Lệnh CL 012 — "Xuất bản in gia phả" hàng ngang treo nhà thờ họ, khổ
// 120×240 (mm). Hàm thuần: mỗi đời một hàng, thứ tự duyệt cây theo thu_tu,
// vị trí nhóm con gần dưới cha nhất (PAVA có ràng buộc), line mỗi nhà một
// tầng ngang riêng trong khe đời, màu đỏ/xanh xen kẽ. Dùng lại đo font thật,
// vùng cấm và nội dung ô của lệnh 011 (posterLayout/posterFonts).
// Anh Hán 16/12 (học bố trí line bản Vr5 họ gửi xác nhận): đời 5+ anh chị
// em kề nhau chung một khung, vạch dọc đỏ chia từng người thành cột riêng
// (khe anh em 0mm), line thả xuống đúng tâm từng cột, bus ngang ngắn lại;
// đời 1–4 ô ngang vẫn tách ô như cũ. Phả đồ trực quan (posterLayout) giữ
// nguyên, không đổi theo Vr5.
import type { Member } from '../types/genealogy';
import {
  POSTER_ZONES, POSTER_TITLE_ZONE, POSTER_COUPLET_ZONE, PAD_MM, boxHeightMm, boxWidthMm, buildPosterTree,
  beRongONgangMotDong, fontMainMm, fontSubMm, isStandaloneDau, O_CUNG_NGANG_W_MM, personTextLines, posterLifeText, stdBoxWidth5,
  textWidthMm, treeZone, posterGeom, GEN_LABEL, genLabelHits, genLabelCx, KHUNG_IN_CO_SAN_CHU, POSTER_KHUNG_GEMINI_CAM, growText, SPOUSE_GAP_MM, HE_SO_CAO_DONG, DEM_DOC_O_MM, duongVuongGoc, layoutPoster, chonOHep, membersSignature,
  type PosterGeom,
  type PosterBox, type PosterLabel, type PosterLayoutOptions, type PosterTextLine,
} from './posterLayout';
import { POSTER_FONTS, type PosterFontKey } from './posterFonts';
import { siblingComparator, tenHienThiIn } from './genealogyRules';

export { textWidthMm, POSTER_ZONES, POSTER_TITLE_ZONE, POSTER_COUPLET_ZONE, KHUNG_IN_CO_SAN_CHU, POSTER_KHUNG_GEMINI_CAM, genLabelHits, genLabelCx, growText, posterGeom };
export type { PosterGeom };

export interface RowLayoutOptions extends PosterLayoutOptions {
  /** Phương án 4 bước 5: gom anh em liền nhau không con ở hàng không vừa. */
  groupLeafRows?: boolean;
  /** Dãn khe dọc cho kín chiều cao khi đã vừa. Đo thì tắt. */
  stretch?: boolean;
  /** Cộng thêm vào mỗi khe đời (mm) khi dãn dọc. Nội bộ. */
  extraGapMm?: number;
  /** Khe ngang tối thiểu giữa ô anh em cùng nhà (mm), mọi đời. Mặc định
   *  theo rowSiblingGapMm (đời 5+ chung khung 0mm). Bộ tranh theo chi
   *  truyền 2,5 để các ô chữ nhật cách nhau ra một chút (28/12/2026). */
  siblingGapMm?: number;
  /** Khe ngang tối thiểu giữa hai nhà khác nhau (mm). Mặc định ROW_GAPS.house. */
  houseGapMinMm?: number;
  /** Khe dọc giữa hai người trong khối gom cột (mm). Mặc định 2. */
  blockGapMm?: number;
  /** Nhận xét CL 012 điểm 1: trần bề ngang hàng gom (mm), mặc định vùng cây − 20. */
  ungroupCapMm?: number;
  /** Số mũ trọng số lệch khi lặp xếp (0 = bình phương đều). Nội bộ/thử. */
  deviationWeightPower?: number;
  /** Lệnh 054 (Bản in Vr6, kiểu in mới): người đời 5+ được ô ngang riêng
   *  (tên một dòng, rộng theo chữ, không gom khối). Mặc định không có: hai
   *  kiểu in cũ không truyền tham số này nên xếp y như trước. */
  wideIds?: ReadonlySet<string>;
  /** Bộ tranh theo chi (28/12/2026, "việc gì phải gấp khúc đường nối như
   *  này"): nhánh nào đi thẳng xuống nhánh đó — neo hàng cha theo bề rộng
   *  nhóm con (hàng con đông trải kín khổ kéo cha ra đúng trên tâm nhóm
   *  con), không căn giữa riêng từng hàng (dịch lệch nhau làm đường nối
   *  gấp khúc ngang dài) mà chỉ căn giữa toàn cây một lần. Mặc định tắt:
   *  hai luồng in chính xếp y như trước. */
  branchStraight?: boolean;
  /** Bộ tranh (29/12/2026, "đường nối thì cứ vẽ thẳng xuống chứ uốn
   *  vuông góc làm gì cho rối"): một đoạn thẳng trực tiếp từ điểm giữa
   *  cặp vợ chồng (đúng người mẹ) xuống nóc ô từng con, bỏ bus ngang và
   *  các đoạn uốn vuông góc. Mặc định tắt: hai luồng in chính giữ
   *  đường vuông góc như trước. */
  duongThangTrucTiep?: boolean;
}

export const ROW_GAPS = {
  sibling: 5, // giữa anh em cùng nhà đời 1–4 (ô ngang tách ô, cách nhau một chút)
  house: 7, // giữa hai nhà khác nhau
  // Anh Hán 16/12 17:24 (ảnh Vr5): bus ngang gom phía dưới khe, đoạn dọc
  // phía con ngắn cho line gọn; 17:39 anh phản hồi các đường ngang sát
  // nhau quá nên nới bước tầng 5mm, 17:54 anh chọn giãn thêm nữa nên
  // bước tầng 7mm, tầng thấp nhất cách nóc ô con 5mm — vẫn gom dưới
  // khe, phần thừa dồn lên đoạn dọc phía Cha mẹ.
  tierStep: 5, // tầng line cách tầng (thoáng, hàng đời phân biệt rõ)
  tierMargin: 4, // tầng cao nhất cách đáy hàng Cha mẹ tối thiểu
  tierMarginBottom: 4, // tầng thấp nhất cách nóc hàng con
  // Nhận xét CL 012 mục 0b: đầu mút cách line nhà khác ≥3mm nên khoảng
  // cách đoạn dọc / đầu đường ngang cùng tầng lấy 3,2mm (lệnh 012 gốc ≥2).
  verticalSep: 3.2, // hai đoạn dọc chồng khoảng cao
  dropEdge: 3, // điểm thả cách mép ô
  lineWidth: 0.45, // nét nối mảnh, không lấn chữ/ô
} as const;

/** Khe giữa anh em cùng nhà theo đời: đời 5+ chung khung chia cột (Vr5)
 *  nên 0mm — viền đỏ hai ô kề trùng nhau thành vạch dọc chia từng người;
 *  đời 1–4 ô ngang giữ khe 5mm. Mỗi người một ô thì đời 5+ cũng tách ô
 *  riêng, khe 4mm cho ô cách nhau thêm một chút, không dính sát. */
export const rowSiblingGapMm = (doi: number, moiNguoiMotO = false, siblingGapMm = 0) =>
  Math.max(doi >= 5 ? (moiNguoiMotO ? 4 : 0) : ROW_GAPS.sibling, siblingGapMm);

// Đường nối một màu xám đen trung tính, không tô đỏ/xanh (yêu cầu
// 27/12/2026); nối theo mẹ vẫn phân biệt bằng nét đứt.
export const POSTER_LINE_COLOR = '#8a8178';
export const ROW_LINE_COLORS = {
  red: [POSTER_LINE_COLOR, POSTER_LINE_COLOR],
  green: [POSTER_LINE_COLOR, POSTER_LINE_COLOR],
  mother: [POSTER_LINE_COLOR, POSTER_LINE_COLOR],
} as const;

export interface RowLine {
  parentId: string;
  childIds: string[];
  segments: { x1: number; y1: number; x2: number; y2: number }[];
  busY: number;
  busX0: number;
  busX1: number;
  motherLink: boolean;
  /** Khe đời: từ đời gapDoi xuống gapDoi+1. */
  gapDoi: number;
  tier: number;
  color: string;
  colorFamily: 'red' | 'green' | 'mother';
  parentDropX: number;
  childDropXs: number[];
}

export interface RowLayout {
  boxes: PosterBox[];
  lines: RowLine[];
  /** Đường ngang nối vợ chồng (mỗi người một ô). */
  spouseSegments: { x1: number; y1: number; x2: number; y2: number }[];
  bands: { doi: number; foldRow: number; y: number; h: number }[];
  labels: PosterLabel[];
  zone: ReturnType<typeof treeZone>;
  geom: PosterGeom;
  stdBoxW5: number;
  /** Bề ngang hàng rộng nhất (mm) và chiều cao cần (mm). */
  needW: number;
  haveW: number;
  needH: number;
  haveH: number;
  fits: boolean;
  rowWidths: Record<number, number>;
  rowCounts: Record<number, number>;
  /** Độ lệch tâm nhóm con − tâm cha theo đời con (mm). */
  deviation: Record<number, { avg: number; max: number; count: number }>;
  tiersByGap: Record<number, number>;
  crossings: number;
  crossingsByGap: Record<number, number>;
  font: PosterFontKey;
  /** Cỡ chữ nhỏ nhất thực tế đời 5+ (mm em + chiều cao chữ hoa mm). */
  minMainEm: number;
  minSubEm: number;
  minMainCap: number;
  minSubCap: number;
  longestWord: { word: string; mm: number };
  groupedRows: number[];
  /** Nhận xét CL 012 điểm 1: khối gom còn lại sau bỏ gom dần tới sát trần. */
  groupedBlocks: { count: number; persons: number; sizes: number[]; allLeaf: boolean; initialCount: number; initialPersons: number };
  /** Khoảng cách giữa hai nhà thực dùng (mm), 6–10. */
  houseGapMm: number;
  /** Độ lệch sau lượt xếp trên→dưới đầu tiên, trước lặp dưới-lên/trên-xuống. */
  deviationBefore: Record<number, { avg: number; max: number; count: number }>;
  /** Chỗ cắt đếm đúng trước/sau khi thử đổi thứ tự tầng (điểm 3). */
  crossingsBeforeTierOrder: number;
  crossingsBeforeTierOrderByGap: Record<number, number>;
  /** Chiều cao từng khe đời sau chia lại (nhận xét CL 012 lần 2 mục 1a). */
  gapHeights: Record<number, number>;
  /** Cặp nhà không tránh được cắt (cả hai chiều đều cắt); rỗng = 0 chỗ cắt. */
  unavoidableCrossPairs: { gapDoi: number; a: string; b: string }[];
}

interface Unit {
  persons: { member: Member; wives: Member[] }[];
  kind: 'box' | 'block';
  doi: number;
  w: number;
  h: number; // chiều cao tự nhiên
  parentId: string | null;
  x: number;
}
interface Group {
  parentId: string | null;
  units: Unit[];
  w: number;
  idealCx: number;
  cx: number;
  weight: number;
}

/** PAVA: min Σ(cx−ideal)² với cx tăng cách nhau ≥ sep và nằm trong [lo,hi] theo tâm. */
function pava(groups: Group[], zoneX: number, zoneW: number, houseGap: number = ROW_GAPS.house, gaps?: number[]) {
  const n = groups.length;
  if (!n) return;
  const prefix = [0];
  for (let i = 1; i < n; i++)
    prefix.push(prefix[i - 1] + (groups[i - 1].w + groups[i].w) / 2 + (gaps ? gaps[i - 1] : houseGap));
  // y_i = cx_i − prefix_i không giảm; biên theo từng nhóm.
  const lo = groups.map((g, i) => zoneX + g.w / 2 - prefix[i]);
  const hi = groups.map((g, i) => zoneX + zoneW - g.w / 2 - prefix[i]);
  interface Block { idx: number[]; value: number }
  const blocks: Block[] = [];
  const blockValue = (idx: number[]) => {
    const avg = idx.reduce((s, i) => s + groups[i].weight * (groups[i].idealCx - prefix[i]), 0)
      / idx.reduce((s, i) => s + groups[i].weight, 0);
    const bLo = Math.max(...idx.map((i) => lo[i]));
    const bHi = Math.min(...idx.map((i) => hi[i]));
    return bLo <= bHi ? Math.max(bLo, Math.min(bHi, avg)) : avg;
  };
  for (let i = 0; i < n; i++) {
    blocks.push({ idx: [i], value: blockValue([i]) });
    while (blocks.length > 1 && blocks[blocks.length - 2].value > blocks[blocks.length - 1].value + 1e-9) {
      const b = blocks.pop()!;
      const a = blocks.pop()!;
      const idx = [...a.idx, ...b.idx];
      blocks.push({ idx, value: blockValue(idx) });
    }
  }
  for (const b of blocks) for (const i of b.idx) groups[i].cx = b.value + prefix[i];
}

/** Lệnh 054: bề rộng ô ngang đời 5+ — tên, tên vợ, dòng năm mỗi thứ một dòng. */
function wideBoxWidthMm(_m: Member, _wives: Member[], stdW: number, _o: RowLayoutOptions): number {
  return Math.max(stdW, 48); // ô cứng, không giãn theo tên
}

function layoutOnce(members: Member[], o: RowLayoutOptions): RowLayout {
  const geom = posterGeom(o);
  const zone = geom.treeZone;
  const { main, wivesOf, childrenOf, roots } = buildPosterTree(members);
  const stdW = stdBoxWidth5(members, o);
  const dois = [...new Set(main.map((m) => m.doi))].sort((a, b) => a - b);
  const hasKids = (m: Member) => (childrenOf.get(m.id)?.length ?? 0) > 0;
  const motO = Boolean(o.moiNguoiMotO);
  const kheAnhEm = o.siblingGapMm ?? 0;
  const kheKhoi = o.blockGapMm ?? 2;
  const kheNhaMin = Math.max(ROW_GAPS.house, o.houseGapMinMm ?? 0);
  if (!o.earlyBoxWmm) {
    let ew = O_CUNG_NGANG_W_MM;
    for (const m of main) if (m.doi <= 5) ew = Math.max(ew, beRongONgangMotDong(m, motO ? [] : wivesOf.get(m.id) ?? [], o));
    if (motO) for (const m of members) if (m.doi <= 5 && m.vai_tro === 'vo_dau') ew = Math.max(ew, beRongONgangMotDong(m, [], o));
    o = { ...o, earlyBoxWmm: Math.ceil(ew * 2) / 2 };
  }
  const personW = new Map<string, number>();
  const personH = new Map<string, number>();
  for (const m of main) {
    const wives = motO ? [] : wivesOf.get(m.id) ?? [];
    const w = boxWidthMm(m, wives, stdW, o); // ô ngang đời 5–6 cũng rộng đủ tên một dòng (29/12/2026)
    personW.set(m.id, w);
    personH.set(m.id, boxHeightMm(m, wives, w, o));
    if (motO) for (const wife of wivesOf.get(m.id) ?? []) {
      const ww = boxWidthMm(wife, [], stdW, o);
      personW.set(wife.id, ww);
      personH.set(wife.id, boxHeightMm(wife, [], ww, o));
    }
  }

  // Bước 1: thứ tự hàng = duyệt cây: con của người thứ nhất hàng trên, rồi
  // người thứ hai... Người không nối được vào hàng trên xếp cuối hàng.
  const orderByDoi = new Map<number, Member[]>();
  const bySiblingOrder = siblingComparator(members);
  const placed = new Set<string>();
  for (const doi of dois) {
    const row: Member[] = [];
    const prev = orderByDoi.get(doi - 1) ?? (doi === dois[0] ? [] : []);
    if (doi === dois[0]) {
      for (const r of roots.filter((r) => r.doi === doi)) { row.push(r); placed.add(r.id); }
    } else {
      for (const p of prev)
        for (const c of childrenOf.get(p.id) ?? [])
          if (c.doi === doi && !placed.has(c.id)) { row.push(c); placed.add(c.id); }
    }
    for (const m of main.filter((x) => x.doi === doi && !placed.has(x.id))
      .sort(bySiblingOrder)) {
      row.push(m); placed.add(m.id);
    }
    orderByDoi.set(doi, row);
  }

  const makeUnit = (persons: Member[]): Unit => {
    if (motO && persons.length === 1) {
      const m = persons[0];
      const all = [m, ...(wivesOf.get(m.id) ?? [])];
      return {
        persons: all.map((x) => ({ member: x, wives: [] })),
        kind: 'box', doi: m.doi,
        w: all.reduce((t, x) => t + personW.get(x.id)!, 0) + (all.length - 1) * Math.max(SPOUSE_GAP_MM, o.spouseGapMm ?? SPOUSE_GAP_MM),
        h: Math.max(...all.map((x) => personH.get(x.id)!)),
        parentId: m.id_bo && main.some((x) => x.id === m.id_bo) ? m.id_bo : null,
        x: 0,
      };
    }
    return {
      persons: persons.map((m) => ({ member: m, wives: wivesOf.get(m.id) ?? [] })),
      kind: persons.length > 1 ? 'block' : 'box',
      doi: persons[0].doi,
      w: Math.max(...persons.map((m) => personW.get(m.id)!)),
      h: persons.reduce((s, m) => s + personH.get(m.id)!, 0) + (persons.length - 1) * kheKhoi,
      parentId: persons[0].id_bo && main.some((x) => x.id === persons[0].id_bo) ? persons[0].id_bo : null,
      x: 0,
    };
  };

  // Nhóm con theo cha, giữ thứ tự hàng; gom khối dọc chỉ khi phương án 4 và
  // hàng đó không vừa nếu mỗi người một ô. Chỉ gom anh em KHÔNG có con.
  const groupedRows: number[] = [];
  const widthOf = (units: Unit[][], houseGap: number = kheNhaMin) => {
    const doi = units.flat()[0]?.doi ?? 1;
    return units.reduce((s, us) => s + us.reduce((t, u) => t + u.w, 0) + (us.length - 1) * rowSiblingGapMm(doi, motO, kheAnhEm), 0)
      + Math.max(0, units.length - 1) * houseGap;
  };
  const unitGroupsByDoi = new Map<number, Unit[][]>();
  let initialBlockCount = 0;
  let initialBlockPersons = 0;
  for (const doi of dois) {
    const row = orderByDoi.get(doi)!;
    const rawGroups: Member[][] = [];
    for (const m of row) {
      const pid = m.id_bo && main.some((x) => x.id === m.id_bo) ? m.id_bo : null;
      const last = rawGroups[rawGroups.length - 1];
      if (last && pid && (last[0].id_bo || null) === pid) last.push(m);
      else rawGroups.push([m]);
    }
    let unitGroups = rawGroups.map((g) => g.map((m) => makeUnit([m])));
    if (!motO && o.groupLeafRows && widthOf(unitGroups) > zone.w) {
      groupedRows.push(doi);
      // Khối cột dọc quá dài thì chia thành nhiều cột cạnh nhau như 011
      // (splitGroup): mỗi cột cao không quá 2 lần ô đơn cao nhất của hàng,
      // giữ nguyên thứ tự anh em.
      const singleMaxH = Math.max(...row.map((m) => personH.get(m.id)!));
      unitGroups = rawGroups.map((g) => {
        const units: Unit[] = [];
        let i = 0;
        while (i < g.length) {
          // Hàng gom là đời đông (7): giữ gom anh em không con như chuẩn
          // 012; suất đinh đời trên không ở hàng này. Con dâu chưa rõ
          // chồng không gom: ô riêng cuối (chuẩn 13/12).
          const gom = (m: Member) => !isStandaloneDau(m) && !hasKids(m) && !o.wideIds?.has(m.id);
          if (gom(g[i])) {
            let j = i;
            while (j < g.length && gom(g[j])) j++;
            let chunk: Member[] = [];
            let chunkH = 0;
            for (const m of g.slice(i, j)) {
              const h = personH.get(m.id)!;
              if (chunk.length && chunkH + kheKhoi + h > 2 * singleMaxH) {
                units.push(makeUnit(chunk));
                chunk = []; chunkH = 0;
              }
              chunkH += (chunk.length ? kheKhoi : 0) + h;
              chunk.push(m);
            }
            if (chunk.length) units.push(makeUnit(chunk));
            i = j;
          } else { units.push(makeUnit([g[i]])); i++; }
        }
        return units;
      });
      for (const us of unitGroups) for (const u of us)
        if (u.persons.length > 1) { initialBlockCount++; initialBlockPersons += u.persons.length; }
      // Nhận xét CL 012 điểm 1: bỏ gom dần từng khối, khối dài nhất trước,
      // đo lại sau mỗi khối; khối nào bỏ ra vượt trần (vùng cây − 2cm,
      // tức 214cm) thì giữ khối đó và thử khối ngắn hơn, tới sát trần.
      const cap = o.ungroupCapMm ?? zone.w - 20;
      const blocks: { gi: number; unit: Unit }[] = [];
      unitGroups.forEach((us, gi) => us.forEach((unit) => {
        if (unit.persons.length > 1) blocks.push({ gi, unit });
      }));
      blocks.sort((a, b) => b.unit.persons.length - a.unit.persons.length
        || b.unit.h - a.unit.h);
      for (const { gi, unit } of blocks) {
        const us = unitGroups[gi];
        const at = us.indexOf(unit);
        if (at < 0) continue;
        const singles = unit.persons.map((p) => makeUnit([p.member]));
        const trial = unitGroups.map((g, i) =>
          i === gi ? [...g.slice(0, at), ...singles, ...g.slice(at + 1)] : g);
        if (widthOf(trial) <= cap + 0.01) unitGroups = trial;
      }
    }
    unitGroupsByDoi.set(doi, unitGroups);
  }
  // Điểm 1 (tiếp): sau bỏ gom mà vẫn dư trên 10cm thì nới khoảng cách
  // giữa các nhà từ 6mm lên tối đa 10mm, không tăng cỡ chữ. Mức nới bị
  // chặn bởi hàng chật nhất để không hàng nào vượt vùng cây.
  let houseGapMm: number = kheNhaMin;
  {
    const baseWidths = dois.map((doi) => widthOf(unitGroupsByDoi.get(doi)!));
    const spare = zone.w - Math.max(0, ...baseWidths);
    if (spare > 100) {
      let allow = 10;
      dois.forEach((doi, i) => {
        const gaps = unitGroupsByDoi.get(doi)!.length - 1;
        if (gaps > 0) allow = Math.min(allow, kheNhaMin + (zone.w - baseWidths[i]) / gaps);
      });
      houseGapMm = Math.max(kheNhaMin, Math.min(Math.max(10, kheNhaMin), allow));
    }
  }
  const groupsByDoi = new Map<number, Group[]>();
  const rowWidths: Record<number, number> = {};
  for (const doi of dois) {
    const unitGroups = unitGroupsByDoi.get(doi)!;
    rowWidths[doi] = widthOf(unitGroups, houseGapMm);
    groupsByDoi.set(doi, unitGroups.map((units) => ({
      parentId: units[0].parentId,
      units,
      w: units.reduce((t, u) => t + u.w, 0) + (units.length - 1) * rowSiblingGapMm(doi, motO, kheAnhEm),
      idealCx: zone.x + zone.w / 2,
      cx: 0,
      weight: 1,
    })));
  }
  const groupedBlockSizes: number[] = [];
  let groupedAllLeaf = true;
  for (const doi of dois) for (const g of groupsByDoi.get(doi)!) for (const u of g.units)
    if (u.persons.length > 1) {
      groupedBlockSizes.push(u.persons.length);
      if (u.persons.some((p) => hasKids(p.member))) groupedAllLeaf = false;
    }

  // Chiều cao hàng: ô cao nhất hàng (ô cùng hàng cao bằng nhau khi vẽ).
  const rowH = new Map<number, number>();
  for (const doi of dois)
    rowH.set(doi, Math.max(10, ...groupsByDoi.get(doi)!.flatMap((g) => g.units.map((u) => u.h))));

  // Xếp ngang từng hàng từ trên xuống (PAVA), ghi độ lệch cha–con.
  const unitByPerson = new Map<string, Unit>();
  for (const doi of dois) {
    const groups = groupsByDoi.get(doi)!;
    for (const g of groups) {
      if (g.parentId && unitByPerson.has(g.parentId)) {
        const p = unitByPerson.get(g.parentId)!;
        g.idealCx = p.x + p.w / 2;
      }
    }
    pava(groups, zone.x, zone.w, houseGapMm);
    for (const g of groups) {
      let x = g.cx - g.w / 2;
      for (const u of g.units) {
        u.x = x;
        x += u.w + rowSiblingGapMm(doi, motO, kheAnhEm);
        for (const p of u.persons) unitByPerson.set(p.member.id, u);
      }
    }
  }
  // Độ lệch theo đời con tại vị trí hiện tại.
  const computeDeviation = (): RowLayout['deviation'] => {
    const dev: RowLayout['deviation'] = {};
    for (const doi of dois) {
      if (doi === dois[0]) continue;
      for (const g of groupsByDoi.get(doi)!) {
        if (!g.parentId || !unitByPerson.has(g.parentId)) continue;
        const p = unitByPerson.get(g.parentId)!;
        const d = Math.abs(g.cx - (p.x + p.w / 2));
        const cur = dev[doi] ?? { avg: 0, max: 0, count: 0 };
        cur.avg += d; cur.max = Math.max(cur.max, d); cur.count += 1;
        dev[doi] = cur;
      }
    }
    for (const d of Object.values(dev)) d.avg = d.count ? d.avg / d.count : 0;
    return dev;
  };
  // Nhận xét CL 012 điểm 2: bảng lệch TRƯỚC lặp = sau lượt trên→dưới đầu.
  const deviationBefore = computeDeviation();
  // Lượt từ dưới lên + lặp lại (bước 3.4 lệnh 012, điểm 2 nhận xét): dời
  // nhóm về giữa cha và các nhóm con cháu để giảm tổng độ lệch, giữ thứ
  // tự/khoảng cách/biên (PAVA mỗi hàng), lặp tới khi không giảm nữa.
  // Trọng số nhà lệch lớn tăng theo deviationWeightPower để kéo các nhà
  // lệch xa (vd con D4_015) về gần cha hơn.
  const childGroupOf = new Map<string, Group>();
  for (const doi of dois) for (const g of groupsByDoi.get(doi)!)
    if (g.parentId) childGroupOf.set(g.parentId, g);
  const wPower = o.deviationWeightPower ?? 0;
  const thangNhanh = Boolean(o.branchStraight);
  const houseWeight = (dev: number) => 1 + Math.pow(dev / 100, wPower);
  const repositionRow = (doi: number) => {
    const groups = groupsByDoi.get(doi)!;
    for (const g of groups) {
      const anchors: { x: number; w: number }[] = [];
      if (g.parentId && unitByPerson.has(g.parentId)) {
        const p = unitByPerson.get(g.parentId)!;
        const pcx = p.x + p.w / 2;
        // Thẳng nhánh: neo về cha nhẹ (theo bề rộng chính nhóm), neo về
        // nhóm con nặng theo bề rộng nhóm con — cha thưa phải ra đứng
        // trên tâm đàn con đông, không bị kéo về giữa hàng trên.
        anchors.push({ x: pcx, w: thangNhanh ? Math.max(1, g.w / 100) : wPower ? houseWeight(Math.abs(g.cx - pcx)) : 1 });
      }
      for (const u of g.units) {
        const cg = childGroupOf.get(u.persons[0].member.id);
        if (cg && (u.persons.length === 1 || motO)) {
          const ucx = u.x + u.w / 2;
          anchors.push({
            x: cg.cx - (ucx - g.cx),
            w: thangNhanh ? Math.max(2, cg.w / 25) : wPower ? houseWeight(Math.abs(cg.cx - ucx)) : 1,
          });
        }
      }
      if (anchors.length) {
        const tw = anchors.reduce((a, b) => a + b.w, 0);
        g.idealCx = anchors.reduce((a, b) => a + b.w * b.x, 0) / tw;
        g.weight = tw;
      }
    }
    pava(groups, zone.x, zone.w, houseGapMm);
    for (const g of groups) {
      let x = g.cx - g.w / 2;
      for (const u of g.units) { u.x = x; x += u.w + rowSiblingGapMm(doi, motO, kheAnhEm); }
    }
  };
  const totalSqDev = () => {
    let t = 0;
    for (const doi of dois) {
      if (doi === dois[0]) continue;
      for (const g of groupsByDoi.get(doi)!) {
        if (!g.parentId || !unitByPerson.has(g.parentId)) continue;
        const p = unitByPerson.get(g.parentId)!;
        const d = g.cx - (p.x + p.w / 2);
        t += wPower ? Math.pow(Math.abs(d), 2 + wPower) : d * d;
      }
    }
    return t;
  };
  let prevObjective = totalSqDev();
  for (let iter = 0; iter < 80; iter++) {
    for (const doi of [...dois].reverse()) repositionRow(doi);
    for (const doi of dois) repositionRow(doi);
    const obj = totalSqDev();
    if (prevObjective - obj < 0.01) { prevObjective = obj; break; }
    prevObjective = obj;
  }
  // NGÀI ĐẦU HỌ căn giữa hẳn; các đời khác cân tâm từng hàng
  // về giữa vùng cây — dịch cứng cả hàng (giữ thứ tự/khoảng cách trong
  // hàng), kẹp trong vùng cây. Line/tầng tính sau bước này nên tự nối
  // theo vị trí mới và vẫn xếp tầng tô-pô giữ 0 chỗ cắt.
  // Mọi đời đều cân tâm: hàng cha không căn giữa mà hàng con căn giữa
  // thì tâm cha–con lệch hệ thống, bus các nhà chồng nhau và số tầng
  // line bùng lên (mỗi nhà một tầng, khe đời phình hàng trăm mm).
  if (thangNhanh) {
    // Thẳng nhánh: tối ưu vị trí TỪNG Ô (không giữ anh em dính contiguous
    // như xếp hàng PAVA theo nhóm — đó là nguyên nhân cha đông con không
    // ra đứng trên tâm đàn con, đường nối gấp khúc ngang dài hàng trăm
    // mm). Mỗi ô được trải ra theo nhánh của mình, chỉ ràng buộc khe tối
    // thiểu (anh em rowSiblingGapMm, khác nhà houseGapMm) và biên vùng
    // cây, nên bề rộng hàng/khổ tờ giữ nguyên. Mục tiêu: tâm cha trùng
    // trung điểm tâm ô con đầu–con cuối (đúng điểm thanh ngang các con),
    // giải bằng lặp PAVA từng hàng dưới-lên/trên-xuống tới hội tụ.
    const tamO = (u: Unit) => u.x + u.w / 2;
    // Nhóm con của từng người + vị trí ô trong nhóm anh em.
    const nhomConCua = new Map<string, Unit[]>();
    const nhomCuaO = new Map<Unit, { cha: Unit; anhEm: Unit[] }>();
    for (const doi of dois) for (const g of groupsByDoi.get(doi)!) {
      if (!g.parentId || !unitByPerson.has(g.parentId)) continue;
      nhomConCua.set(g.parentId, g.units);
      const cha = unitByPerson.get(g.parentId)!;
      for (const u of g.units) nhomCuaO.set(u, { cha, anhEm: g.units });
    }
    // Điểm khởi đầu: xếp ĐƯỜNG BAO cây con (contour) — cha đúng trên
    // trung điểm nhóm con (lệch 0) nhưng bề rộng có thể vượt khổ; nén
    // ngang toàn cây vừa vùng cây rồi lặp tối ưu từng ô ở dưới gỡ chồng
    // lấn/giữ khe. Khởi đầu từ xếp hàng thì lặp hội tụ rất chậm và kẹt
    // ở độ lệch hàng trăm mm trên tờ đông (Phái Nhất).
    {
      interface Nut { u: Unit; con: Unit[]; lechCon: number[] }
      const nutCua = new Map<Unit, Nut>();
      const nut = (u: Unit): Nut => {
        let n = nutCua.get(u);
        if (!n) { n = { u, con: [], lechCon: [] }; nutCua.set(u, n); }
        return n;
      };
      const laGoc = new Set<Unit>();
      for (const doi of dois) for (const g of groupsByDoi.get(doi)!) for (const u of g.units) {
        nut(u);
        if (!nhomCuaO.has(u)) laGoc.add(u);
      }
      for (const [pid, con] of nhomConCua) nut(unitByPerson.get(pid)!).con = con;
      const xepNut = (n: Nut): Map<number, [number, number]> => {
        const bao = new Map<number, [number, number]>([[n.u.doi, [-n.u.w / 2, n.u.w / 2]]]);
        if (!n.con.length) return bao;
        const tamCon: number[] = [];
        const baoCon = n.con.map((c) => xepNut(nut(c)));
        const baoTrai = new Map<number, number>();
        n.con.forEach((c, i) => {
          let tam = i === 0 ? 0 : tamCon[i - 1] + (n.con[i - 1].w + c.w) / 2
            + rowSiblingGapMm(c.doi, motO, kheAnhEm);
          for (const [d, [l]] of baoCon[i]) {
            const phai = baoTrai.get(d);
            if (phai === undefined) continue;
            const khe = d === c.doi ? rowSiblingGapMm(d, motO, kheAnhEm) : houseGapMm;
            tam = Math.max(tam, phai + khe - l);
          }
          tamCon.push(tam);
          for (const [d, [, r]] of baoCon[i])
            baoTrai.set(d, Math.max(baoTrai.get(d) ?? -Infinity, tam + r));
        });
        const giua = (tamCon[0] + tamCon[tamCon.length - 1]) / 2;
        n.lechCon = tamCon.map((t) => t - giua);
        n.con.forEach((c, i) => {
          for (const [d, [l, r]] of baoCon[i]) {
            const cu = bao.get(d);
            bao.set(d, cu
              ? [Math.min(cu[0], n.lechCon[i] + l), Math.max(cu[1], n.lechCon[i] + r)]
              : [n.lechCon[i] + l, n.lechCon[i] + r]);
          }
        });
        return bao;
      };
      const goc = [...laGoc].map(nut).sort((a, b) => a.u.doi - b.u.doi || a.u.x - b.u.x);
      const baoGoc = goc.map(xepNut);
      const tamGoc: number[] = [];
      const baoTraiGoc = new Map<number, number>();
      goc.forEach((n, i) => {
        let tam = i === 0 ? 0 : tamGoc[i - 1] + (goc[i - 1].u.w + n.u.w) / 2 + houseGapMm;
        for (const [d, [l]] of baoGoc[i]) {
          const phai = baoTraiGoc.get(d);
          if (phai !== undefined) tam = Math.max(tam, phai + houseGapMm - l);
        }
        tamGoc.push(tam);
        for (const [d, [, r]] of baoGoc[i])
          baoTraiGoc.set(d, Math.max(baoTraiGoc.get(d) ?? -Infinity, tam + r));
      });
      let lo = Infinity, hi = -Infinity;
      goc.forEach((n, i) => {
        for (const [, [l, r]] of baoGoc[i]) {
          lo = Math.min(lo, tamGoc[i] + l);
          hi = Math.max(hi, tamGoc[i] + r);
        }
      });
      // Nén ngang vừa vùng cây (chỉ nén tâm ô, bề rộng ô giữ nguyên).
      const nen = Math.min(1, zone.w / Math.max(1, hi - lo));
      const giuaVung = zone.x + zone.w / 2;
      const giuaCay = (lo + hi) / 2;
      const datTam = (n: Nut, tam: number) => {
        n.u.x = giuaVung + (tam - giuaCay) * nen - n.u.w / 2;
        n.con.forEach((c, i) => datTam(nut(c), tam + n.lechCon[i]));
      };
      goc.forEach((n, i) => datTam(n, tamGoc[i]));
    }
    const lechTong = () => {
      let t = 0;
      for (const [pid, con] of nhomConCua) {
        const cha = unitByPerson.get(pid)!;
        const d = tamO(cha) - (tamO(con[0]) + tamO(con[con.length - 1])) / 2;
        t += d * d;
      }
      return t;
    };
    const xepHangO = (doi: number) => {
      const units = groupsByDoi.get(doi)!.flatMap((g) => g.units);
      if (!units.length) return;
      const gia: Group[] = units.map((u) => {
        const anchors: { x: number; w: number }[] = [];
        // Neo làm cha: đứng trên trung điểm nhóm con, nặng theo bề rộng
        // nhóm con (đàn con đông trải rộng kéo cha ra đúng chỗ).
        for (const p of u.persons) {
          const con = nhomConCua.get(p.member.id);
          if (con?.length)
            anchors.push({
              x: (tamO(con[0]) + tamO(con[con.length - 1])) / 2,
              // Ưu tiên đường thẳng đứng (29/12/2026): neo cha nặng theo
              // bề rộng nhóm con — đàn con trải rộng kéo cha ra đúng tâm
              // nhóm, đường xuống gần thẳng đứng, hạn chế chéo dài.
              w: con.length === 1 ? 200 : Math.max(1, (tamO(con[con.length - 1]) - tamO(con[0])) / 100),
            });
        }
        // Neo làm con: chỉ ô đầu/cuối nhóm anh em quyết định trung điểm
        // thanh ngang; ô giữa tự do theo ràng buộc khe.
        const nhom = nhomCuaO.get(u);
        if (nhom) {
          const { cha, anhEm } = nhom;
          if (anhEm.length === 1) anchors.push({ x: tamO(cha), w: 200 }); // một con: thẳng đứng tuyệt đối
          else if (u === anhEm[0])
            anchors.push({ x: 2 * tamO(cha) - tamO(anhEm[anhEm.length - 1]), w: 0.25 });
          else if (u === anhEm[anhEm.length - 1])
            anchors.push({ x: 2 * tamO(cha) - tamO(anhEm[0]), w: 0.25 });
        }
        // Người đầu họ nằm đúng tâm dưới cuốn thư (29/12/2026, mọi tờ
        // phái đều lệch tâm tổ tiên): chuỗi đường lên tổ đời 1–5, hàng
        // nào chỉ có một ô (cụ trực hệ / cụ đứng đầu phái) thì neo CHẶT
        // về tâm trang (tâm cuốn thư), đàn con cháu trải quanh đó; neo
        // nhẹ 0,01 như trước bị nhánh đông kéo tổ tiên lệch tới 858mm.
        if (doi <= 5 && units.length === 1) anchors.push({ x: geom.w / 2, w: 10000 });
        if (!anchors.length) anchors.push({ x: tamO(u), w: 0.000001 });
        const tw = anchors.reduce((a, b) => a + b.w, 0);
        return {
          parentId: u.parentId, units: [u], w: u.w,
          idealCx: anchors.reduce((a, b) => a + b.w * b.x, 0) / tw,
          cx: tamO(u), weight: tw,
        };
      });
      const gaps = units.slice(1).map((u, i) =>
        units[i].parentId && units[i].parentId === u.parentId
          ? rowSiblingGapMm(doi, motO, kheAnhEm) : houseGapMm);
      pava(gia, zone.x, zone.w, houseGapMm, gaps);
      units.forEach((u, i) => { u.x = gia[i].cx - u.w / 2; });
    };
    let truoc = lechTong();
    for (let iter = 0; iter < 400; iter++) {
      for (const doi of [...dois].reverse()) xepHangO(doi);
      for (const doi of dois) xepHangO(doi);
      const nay = lechTong();
      if (truoc - nay < 0.0001) break;
      truoc = nay;
    }
    for (const doi of dois) {
      const units = groupsByDoi.get(doi)!.flatMap((g) => g.units);
      if (units.length)
        rowWidths[doi] = Math.max(...units.map((u) => u.x + u.w)) - Math.min(...units.map((u) => u.x));
      for (const g of groupsByDoi.get(doi)!) {
        const x0 = Math.min(...g.units.map((u) => u.x));
        const x1 = Math.max(...g.units.map((u) => u.x + u.w));
        g.cx = (x0 + x1) / 2;
      }
    }
  } else for (const doi of dois) {
    const units = groupsByDoi.get(doi)!.flatMap((g) => g.units);
    if (!units.length) continue;
    const lo = Math.min(...units.map((u) => u.x));
    const hi = Math.max(...units.map((u) => u.x + u.w));
    const dx = Math.max(zone.x - lo, Math.min(zone.x + zone.w - hi, zone.x + zone.w / 2 - (lo + hi) / 2));
    for (const u of units) u.x += dx;
    for (const g of groupsByDoi.get(doi)!) g.cx += dx;
  }
  const deviation = computeDeviation();

  // Line từng khe: cấp tầng bằng tô màu khoảng, màu đỏ/xanh xen kẽ.
  interface House {
    parent: Unit; parentMember: Member; childUnits: Unit[];
    parentDropX: number; naturalParentDropX: number; fromSpouse: boolean;
    childDropXs: number[];
    busX0: number; busX1: number; tier: number; index: number;
    motherLink: boolean;
  }
  const housesByGap = new Map<number, House[]>();
  const crossingsBeforeTierOrderByGap: Record<number, number> = {};
  const unavoidableAll: RowLayout['unavoidableCrossPairs'] = [];
  const tiersByGap: Record<number, number> = {};
  const clampDrop = (u: Unit, toward: number) =>
    Math.max(u.x + ROW_GAPS.dropEdge, Math.min(u.x + u.w - ROW_GAPS.dropEdge, toward));
  for (let gi = 0; gi < dois.length - 1; gi++) {
    const doi = dois[gi];
    if (dois[gi + 1] !== doi + 1) continue;
    const houses: House[] = [];
    for (const g of groupsByDoi.get(doi + 1)!) {
      if (!g.parentId) continue;
      const parent = unitByPerson.get(g.parentId)!;
      const parentMember = parent.persons.find((p) => p.member.id === g.parentId)!.member;
      // Mỗi người một ô: tách con theo mẹ, đường xuống con bắt đầu tại
      // điểm giữa đoạn ngang nối vợ chồng của đúng người mẹ (vợ 1 nối
      // với chồng, vợ 2 nối tiếp sau vợ 1). Con chưa rõ mẹ thì theo vợ
      // đầu; không có vợ thì thả từ tâm ô cha như cũ.
      const personCx = (idx: number) => {
        let x = parent.x;
        for (let i = 0; i < idx; i++) x += personW.get(parent.persons[i].member.id)! + Math.max(SPOUSE_GAP_MM, o.spouseGapMm ?? SPOUSE_GAP_MM);
        return x + personW.get(parent.persons[idx].member.id)! / 2;
      };
      const byMother = new Map<number, Unit[]>();
      for (const u of g.units) {
        let mi = 0;
        if (motO && parent.persons.length > 1) {
          const me = u.persons[0].member.id_me || '';
          const found = parent.persons.findIndex((pp) => pp.member.id === me);
          mi = found > 0 ? found : 1;
        }
        const a = byMother.get(mi) ?? []; a.push(u); byMother.set(mi, a);
      }
      for (const [mi, childUnits] of byMother) {
        const fromSpouse = motO && mi > 0;
        const parentDropX = fromSpouse
          ? (personCx(mi - 1) + personCx(mi)) / 2
          : parent.x + parent.w / 2;
        const childDropXs = childUnits.map((u) => clampDrop(u, parentDropX));
        houses.push({
          parent, parentMember, childUnits,
          parentDropX, naturalParentDropX: parentDropX, fromSpouse, childDropXs,
          busX0: Math.min(parentDropX, ...childDropXs),
          busX1: Math.max(parentDropX, ...childDropXs),
          tier: 0, index: houses.length,
          motherLink: parentMember.vai_tro === 'con_gai',
        });
      }
    }
    // Tầng cũ (tô màu khoảng) chỉ để ghi số cắt "trước" cho báo cáo.
    const assignTiersInterval = () => {
      const tierEnds: number[] = [];
      for (const h of [...houses].sort((a, b) => a.busX0 - b.busX0 || a.index - b.index)) {
        let t = tierEnds.findIndex((end) => end < h.busX0 - ROW_GAPS.verticalSep);
        if (t < 0) { t = tierEnds.length; tierEnds.push(h.busX1); }
        else tierEnds[t] = h.busX1;
        h.tier = t;
      }
      return tierEnds.length;
    };
    let tierCount = assignTiersInterval();
    // Nhận xét CL 012 lần 2 mục 1: xếp tầng theo ràng buộc tô-pô đưa cắt
    // về 0. costA_tren = số nét của nhà B/A sẽ cắt bus kia nếu A ở trên B;
    // một chiều bằng 0 thì chiều kia bắt buộc ở trên. Gán tầng thấp nhất
    // (gần hàng cha nhất) thoả: dưới mọi nhà bắt buộc ở trên, khác tầng
    // mọi nhà span chồng/sát đã gán.
    const unavoidable: { gapDoi: number; a: string; b: string }[] = [];
    const assignTiersTopo = () => {
      unavoidable.length = 0;
      const n = houses.length;
      const inside = (x: number, h: House) => x > h.busX0 + 0.01 && x < h.busX1 - 0.01;
      const costAbove = (a: House, b: House) =>
        (inside(b.parentDropX, a) ? 1 : 0)
        + a.childDropXs.filter((x) => inside(x, b)).length;
      const near = (a: House, b: House) =>
        Math.min(a.busX1, b.busX1) - Math.max(a.busX0, b.busX0) > -ROW_GAPS.verticalSep;
      const preds: Set<number>[] = houses.map(() => new Set<number>());
      const succs: Set<number>[] = houses.map(() => new Set<number>());
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = houses[i], b = houses[j];
        const ca = costAbove(a, b), cb = costAbove(b, a);
        if (!near(a, b) && ca === 0 && cb === 0) continue;
        if (ca > 0 && cb === 0) { preds[i].add(j); succs[j].add(i); }
        else if (cb > 0 && ca === 0) { preds[j].add(i); succs[i].add(j); }
        else if (ca > 0 && cb > 0)
          unavoidable.push({ gapDoi: doi, a: a.parentMember.id, b: b.parentMember.id });
      }
      // Sắp tô-pô (Kahn, hoà theo thứ tự nhà); vòng lặp ràng buộc (không
      // xảy ra với dữ liệu hiện tại) thì phá vòng theo thứ tự nhà.
      const indeg = preds.map((s) => s.size);
      const order: number[] = [];
      const done = new Array(n).fill(false);
      while (order.length < n) {
        let pick = -1;
        for (let i = 0; i < n; i++) if (!done[i] && indeg[i] === 0) { pick = i; break; }
        if (pick < 0) for (let i = 0; i < n; i++) if (!done[i]) { pick = i; break; }
        done[pick] = true;
        order.push(pick);
        for (const m of succs[pick]) indeg[m]--;
      }
      const assigned = new Array(n).fill(false);
      for (const i of order) {
        let t = 0;
        for (const pre of preds[i]) if (assigned[pre]) t = Math.max(t, houses[pre].tier + 1);
        const used = new Set<number>();
        for (let j = 0; j < n; j++)
          if (assigned[j] && near(houses[i], houses[j])) used.add(houses[j].tier);
        while (used.has(t)) t++;
        houses[i].tier = t;
        assigned[i] = true;
      }
      return n ? Math.max(...houses.map((h) => h.tier)) + 1 : 0;
    };
    // Điểm thả: dời được trong phạm vi mép ô, cách mép ≥3mm (bước 4.3).
    interface Drop { house: House; kind: 'parent' | 'child'; idx: number; lo: number; hi: number }
    const dropsOf = (h: House): Drop[] => [
      // Điểm thả từ đoạn ngang vợ chồng cố định đúng trung điểm, không
      // dời để tránh cắt; các điểm thả khác dời được trong mép ô.
      h.fromSpouse
        ? { house: h, kind: 'parent' as const, idx: -1, lo: h.parentDropX, hi: h.parentDropX }
        : { house: h, kind: 'parent' as const, idx: -1, lo: h.parent.x + ROW_GAPS.dropEdge, hi: h.parent.x + h.parent.w - ROW_GAPS.dropEdge },
      ...h.childUnits.map((u, idx) => ({
        house: h, kind: 'child' as const, idx,
        lo: u.x + ROW_GAPS.dropEdge, hi: u.x + u.w - ROW_GAPS.dropEdge,
      })),
    ];
    const dropX = (d: Drop) => d.kind === 'parent' ? d.house.parentDropX : d.house.childDropXs[d.idx];
    const setDropX = (d: Drop, x: number) => {
      if (d.kind === 'parent') d.house.parentDropX = x;
      else d.house.childDropXs[d.idx] = x;
      d.house.busX0 = Math.min(d.house.parentDropX, ...d.house.childDropXs);
      d.house.busX1 = Math.max(d.house.parentDropX, ...d.house.childDropXs);
    };
    const yRange = (d: Drop): [number, number] =>
      d.kind === 'parent' ? [-1, d.house.tier] : [d.house.tier, 99];
    // Đếm cắt ĐÚNG (nhận xét CL 012 mục 0b/điểm 3): đoạn dọc chỉ cắt
    // đường ngang nhà khác khi thật sự đi qua cao độ của nó — đoạn cha
    // (đáy ô cha → tầng nhà mình) chỉ qua các tầng TRÊN tầng mình, đoạn
    // thả con (tầng nhà mình → nóc ô con) chỉ qua các tầng DƯỚI. Cách cũ
    // đếm mọi đoạn dọc của nhà khác tầng nên thổi phồng 109 so với 53.
    const evalGap = () => {
      let crossings = 0;
      let endpointViol = 0;
      let vertViol = 0;
      for (const a of houses) for (const b of houses) {
        if (a === b) continue;
        const verts: { x: number; crosses: boolean }[] = [
          { x: a.parentDropX, crosses: b.tier < a.tier },
          ...a.childDropXs.map((x) => ({ x, crosses: b.tier > a.tier })),
        ];
        for (const v of verts) {
          if (!v.crosses) continue;
          if (v.x > b.busX0 + 0.01 && v.x < b.busX1 - 0.01) {
            crossings++;
            if (Math.min(v.x - b.busX0, b.busX1 - v.x) < 3 - 0.01) endpointViol++;
          }
        }
      }
      const drops = houses.flatMap(dropsOf);
      for (let i = 0; i < drops.length; i++) for (let j = i + 1; j < drops.length; j++) {
        const a = drops[i], b = drops[j];
        if (a.house === b.house) continue;
        const [a0, a1] = yRange(a), [b0, b1] = yRange(b);
        if (Math.min(a1, b1) - Math.max(a0, b0) <= 0) continue;
        if (Math.abs(dropX(a) - dropX(b)) < ROW_GAPS.verticalSep - 0.01) vertViol++;
      }
      return { crossings, endpointViol, vertViol, score: crossings + 20 * endpointViol + 20 * vertViol };
    };
    const countCrossings = () => {
      let c = 0;
      for (const a of houses) for (const b of houses) {
        if (a === b) continue;
        const verts = [
          { x: a.parentDropX, crosses: b.tier < a.tier },
          ...a.childDropXs.map((x) => ({ x, crosses: b.tier > a.tier })),
        ];
        for (const v of verts)
          if (v.crosses && v.x > b.busX0 + 0.01 && v.x < b.busX1 - 0.01) c++;
      }
      return c;
    };
    const sameTierClear = () => {
      for (let i = 0; i < houses.length; i++) for (let j = i + 1; j < houses.length; j++) {
        const a = houses[i], b = houses[j];
        if (a.tier !== b.tier) continue;
        const gap = Math.max(b.busX0 - a.busX1, a.busX0 - b.busX1);
        if (gap < ROW_GAPS.verticalSep - 0.01) return false;
      }
      return true;
    };
    // Sửa vi phạm khoảng cách đoạn dọc + cắt sát đầu mút (<3mm) bằng cách
    // dời điểm thả trong ô. allowReassign: cấp lại tầng sau mỗi lần dời
    // (giai đoạn đầu); sau khi đổi thứ tự tầng thì giữ tầng, chỉ nhận lần
    // dời không phá khoảng cách đường ngang cùng tầng.
    const fixDrops = (allowReassign: boolean) => {
      for (let iter = 0; iter < 80; iter++) {
        const drops = houses.flatMap(dropsOf);
        let acted = false;
        const tryShift = (d: Drop, candidates: number[]): boolean => {
          const sorted = candidates
            .filter((x) => x >= d.lo - 0.01 && x <= d.hi + 0.01)
            .map((x) => Math.max(d.lo, Math.min(d.hi, x)))
            .sort((x, y) => Math.abs(x - dropX(d)) - Math.abs(y - dropX(d)));
          for (const x of sorted) {
            if (Math.abs(x - dropX(d)) < 0.01) continue;
            const old = dropX(d);
            const crossBefore = countCrossings();
            setDropX(d, x);
            // Dời điểm thả không được tạo thêm chỗ cắt (mục 1: giữ 0 cắt).
            if (countCrossings() > crossBefore) { setDropX(d, old); continue; }
            if (!allowReassign && !sameTierClear()) { setDropX(d, old); continue; }
            return true;
          }
          return false;
        };
        outer: for (let i = 0; i < drops.length; i++) for (let j = i + 1; j < drops.length; j++) {
          const a = drops[i], b = drops[j];
          if (a.house === b.house) continue;
          const [a0, a1] = yRange(a), [b0, b1] = yRange(b);
          if (Math.min(a1, b1) - Math.max(a0, b0) <= 0) continue;
          if (Math.abs(dropX(a) - dropX(b)) >= ROW_GAPS.verticalSep) continue;
          for (const d of [b, a]) {
            const other = d === b ? a : b;
            if (tryShift(d, [dropX(other) - ROW_GAPS.verticalSep - 0.1, dropX(other) + ROW_GAPS.verticalSep + 0.1])) {
              acted = true; break outer;
            }
          }
        }
        if (!acted) {
          // Cắt sát đầu mút đường ngang nhà khác: dời đoạn dọc cắt, hoặc
          // dời điểm thả ở đầu mút đó, để cách đầu mút ≥3,3mm.
          outer2: for (const a of houses) for (const b of houses) {
            if (a === b) continue;
            for (const d of dropsOf(a)) {
              const crosses = d.kind === 'parent' ? b.tier < a.tier : b.tier > a.tier;
              if (!crosses) continue;
              const x = dropX(d);
              if (!(x > b.busX0 + 0.01 && x < b.busX1 - 0.01)) continue;
              if (Math.min(x - b.busX0, b.busX1 - x) >= 3.2) continue;
              if (tryShift(d, [b.busX0 - 3.3, b.busX1 + 3.3, b.busX0 + 3.3, b.busX1 - 3.3])) {
                acted = true; break outer2;
              }
              const endDrop = dropsOf(b).find((e) => Math.abs(dropX(e) - (x - b.busX0 < b.busX1 - x ? b.busX0 : b.busX1)) < 0.01);
              if (endDrop && tryShift(endDrop, [x - 3.3, x + 3.3])) { acted = true; break outer2; }
            }
          }
        }
        if (!acted) break;
        if (allowReassign) tierCount = assignTiersInterval();
      }
    };
    // Số cắt "trước" theo cách cũ (tô màu khoảng + đảo tầng lần 2: 70;
    // ở đây ghi số của tô màu khoảng thuần trước khi xếp tô-pô).
    fixDrops(true);
    crossingsBeforeTierOrderByGap[doi] = evalGap().crossings;
    // Trả điểm thả về tâm tự nhiên trước khi xếp tô-pô: lần dời điểm thả
    // theo tầng cũ có thể làm hai đoạn dọc sát nhau mà không dời lại được
    // nếu giữ nguyên (vd khe 4→5 nhà D4_013/D4_014 sát 0,77mm).
    for (const h of houses) {
      // Tâm ô cha/con (đúng span CL tính ở mục 1), không kẹp về phía nhau.
      h.parentDropX = h.naturalParentDropX;
      h.childDropXs = h.childUnits.map((u) => u.x + u.w / 2);
      h.busX0 = Math.min(h.parentDropX, ...h.childDropXs);
      h.busX1 = Math.max(h.parentDropX, ...h.childDropXs);
    }
    // Mục 1: xếp tầng tô-pô -> sửa điểm thả giữ 0 cắt -> xếp lại nếu điểm
    // thả đã dời, lặp tới khi 0 cắt và hết vi phạm khoảng cách.
    for (let iter = 0; iter < 20; iter++) {
      tierCount = assignTiersTopo();
      fixDrops(false);
      const ev = evalGap();
      if (ev.vertViol === 0 && ev.endpointViol === 0
        && (ev.crossings === 0 || unavoidable.length > 0)) break;
    }
    tierCount = assignTiersTopo();
    fixDrops(false);
    unavoidableAll.push(...unavoidable);
    tierCount = houses.length ? Math.max(...houses.map((h) => h.tier)) + 1 : 0;
    tiersByGap[doi] = tierCount;
    housesByGap.set(doi, houses);
  }

  // Mục 1a: mỗi khe nhận trước phần cần cho đủ tầng
  // (2*tierMargin + (tầng-1)*tierStep), phần dư chiều cao chia đều các khe.
  const gapNeed = (doi: number) => {
    const tiers = tiersByGap[doi] ?? 0;
    return ROW_GAPS.tierMargin + ROW_GAPS.tierMarginBottom
      + Math.max(0, tiers - 1) * ROW_GAPS.tierStep + (o.extraGapMm ?? 0);
  };
  const gapDois = dois.slice(0, -1);
  const rowsTotalH = dois.reduce((sum, d) => sum + rowH.get(d)!, 0);
  const gapsNeedTotal = gapDois.reduce((sum, d) => sum + gapNeed(d), 0);
  // Trần phần dãn mỗi khe: khổ lớn không dồn hết chiều cao dư vào khe
  // đời (đời cách nhau quá xa); phần dư còn lại căn cây giữa vùng cây.
  // Trần dãn co giãn theo khổ (ky): khổ lớn khe đời dãn tỉ lệ thuận
  // thì cây mới lấp đầy chiều cao, không trống nửa trang như 480×960.
  const surplusPerGap = o.stretch && gapDois.length
    ? Math.min(10 * geom.ky, Math.max(0, zone.h - 30 - rowsTotalH - gapsNeedTotal) / gapDois.length) : 0; // chừa 30mm đáy
  const gapHeights: Record<number, number> = {};
  for (const d of gapDois) gapHeights[d] = gapNeed(d) + surplusPerGap;
  const gapH = (doi: number) => gapHeights[doi] ?? gapNeed(doi);
  const bands: RowLayout['bands'] = [];
  {
    const totalH = rowsTotalH + gapDois.reduce((sum, d) => sum + gapH(d), 0);
    // Dồn khối cây lên phía trên một chút: khoảng trống phía trên chỉ
    // ~22% phần dư, không căn giữa hẳn gây trống nóc; vẫn cách cuốn thư.
    let y = zone.y + (o.stretch && totalH <= zone.h - 30 ? (zone.h - 30 - totalH) * 0.22 : 0);
    dois.forEach((doi, i) => {
      bands.push({ doi, foldRow: 0, y, h: rowH.get(doi)! });
      y += rowH.get(doi)!;
      if (i < dois.length - 1) y += gapH(doi);
    });
  }
  const needH = bands.length ? bands[bands.length - 1].y + bands[bands.length - 1].h - zone.y : 0;
  const needW = Math.max(0, ...Object.values(rowWidths));
  const bandY = new Map(bands.map((b) => [b.doi, b.y]));

  // Chỗ cắt dọc×ngang giữa hai nhà (đếm đúng mục 0b) + đồ thị màu.
  const crossingsOf = (houses: House[]) => {
    const pairs: [number, number][] = [];
    let count = 0;
    for (const a of houses) for (const b of houses) {
      if (a === b) continue;
      const verticals = [
        { x: a.parentDropX, crosses: b.tier < a.tier },
        ...a.childDropXs.map((x) => ({ x, crosses: b.tier > a.tier })),
      ];
      let hit = 0;
      for (const v of verticals)
        if (v.crosses && v.x > b.busX0 + 0.01 && v.x < b.busX1 - 0.01) hit++;
      if (hit) { count += hit; pairs.push([a.index, b.index]); }
    }
    return { count, pairs };
  };

  const lines: RowLine[] = [];
  const crossingsByGap: Record<number, number> = {};
  let crossings = 0;
  for (const [doi, houses] of housesByGap) {
    const { count, pairs } = crossingsOf(houses);
    crossingsByGap[doi] = count;
    crossings += count;
    // Màu: họ màu xen kẽ theo thứ tự nhà kề; sắc trong họ chọn để hai nhà
    // cắt nhau không trùng màu (đồ thị con cùng họ màu tô 2 sắc).
    const familyOf = houses.map((h) => h.motherLink ? 'mother' as const : h.index % 2 === 0 ? 'red' as const : 'green' as const);
    const shade = new Array(houses.length).fill(-1);
    const adj = houses.map(() => new Set<number>());
    for (const [a, b] of pairs) { adj[a].add(b); adj[b].add(a); }
    for (let i = 0; i < houses.length; i++) {
      if (shade[i] >= 0) continue;
      shade[i] = 0;
      const queue = [i];
      while (queue.length) {
        const cur = queue.shift()!;
        for (const nb of adj[cur]) {
          if (familyOf[nb] !== familyOf[cur]) continue;
          if (shade[nb] < 0) { shade[nb] = 1 - shade[cur]; queue.push(nb); }
        }
      }
    }
    const top = bandY.get(doi)! + rowH.get(doi)!;
    for (const h of houses) {
      const tiers = tiersByGap[doi];
      const childTop = bandY.get(doi + 1)!;
      // Vr5 (anh Hán 16/12 17:24, nới thoáng 17:39 + 17:54): các tầng bus gom
      // phía dưới khe — tầng cuối cách nóc ô con tierMarginBottom, tầng
      // trên cách nhau tierStep; đoạn dọc phía con vẫn ngắn, khe thừa
      // nằm ở đoạn dọc phía Cha mẹ. Thứ tự tầng giữ nguyên nên 0 chỗ cắt.
      const busY = childTop - ROW_GAPS.tierMarginBottom
        - Math.max(0, tiers - 1 - h.tier) * ROW_GAPS.tierStep;
      const childBusX0 = Math.min(...h.childDropXs);
      const childBusX1 = Math.max(...h.childDropXs);
      lines.push({
        parentId: h.parentMember.id,
        childIds: h.childUnits.map((u) => u.persons[0].member.id),
        segments: o.duongThangTrucTiep
          ? h.childDropXs.map((x) => ({
            x1: h.parentDropX,
            y1: h.fromSpouse ? top - rowH.get(doi)! / 2 : top,
            x2: x, y2: childTop,
          }))
          : [
          // Vuông góc: từ điểm giữa đoạn ngang vợ chồng thả dọc xuống
          // mức chung giữa khe đời, đi ngang tới trên trung điểm thanh
          // ngang các con, rồi dọc xuống chạm trung điểm. Không chéo.
          ...duongVuongGoc(
            h.parentDropX,
            h.fromSpouse ? top - rowH.get(doi)! / 2 : top,
            (childBusX0 + childBusX1) / 2,
            busY,
            top + (busY - top) / 2,
          ),
          { x1: childBusX0, y1: busY, x2: childBusX1, y2: busY },
          ...h.childDropXs.map((x) => ({ x1: x, y1: busY, x2: x, y2: childTop })),
          ],
        busY, busX0: h.busX0, busX1: h.busX1,
        motherLink: h.motherLink, gapDoi: doi, tier: h.tier,
        color: ROW_LINE_COLORS[familyOf[h.index]][shade[h.index]],
        colorFamily: familyOf[h.index],
        parentDropX: h.parentDropX, childDropXs: h.childDropXs,
      });
    }
  }

  // Ô vẽ: cao bằng hàng, chữ từ trên xuống như 011.
  const boxes: PosterBox[] = [];
  const spouseSegments: RowLayout['spouseSegments'] = [];
  for (const doi of dois) {
    for (const g of groupsByDoi.get(doi)!) {
      for (const u of g.units) {
        if (motO) {
          let bx = u.x;
          u.persons.forEach((p, i) => {
            const w = personW.get(p.member.id)!;
            const ls = personTextLines(p.member, [], w - 2 * (o.padMm ?? PAD_MM), o);
            boxes.push({
              id: p.member.id, member: p.member, wives: [],
              persons: [{ member: p.member, wives: [] }],
              kind: 'box', x: bx, y: bandY.get(doi)!, w, h: rowH.get(doi)!, doi, foldRow: 0,
              parentId: i === 0 ? u.parentId : null,
              spouseOf: i === 0 ? undefined : u.persons[0].member.id,
              textLines: ls, personTops: [bandY.get(doi)!],
            });
            bx += w + Math.max(SPOUSE_GAP_MM, o.spouseGapMm ?? SPOUSE_GAP_MM);
          });
          if (u.persons.length > 1) {
            const y = bandY.get(doi)! + rowH.get(doi)! / 2;
            let cxPrev = u.x + personW.get(u.persons[0].member.id)! / 2;
            let edge = u.x + personW.get(u.persons[0].member.id)!;
            for (let i = 1; i < u.persons.length; i++) {
              const w = personW.get(u.persons[i].member.id)!;
              const cx = edge + Math.max(SPOUSE_GAP_MM, o.spouseGapMm ?? SPOUSE_GAP_MM) + w / 2;
              spouseSegments.push({ x1: cxPrev, y1: y, x2: cx, y2: y });
              cxPrev = cx; edge += Math.max(SPOUSE_GAP_MM, o.spouseGapMm ?? SPOUSE_GAP_MM) + w;
            }
          }
          continue;
        }
        const textLines: PosterTextLine[] = [];
        const personTops: number[] = [];
        let cursor = bandY.get(doi)!;
        u.persons.forEach((p, i) => {
          if (i > 0) cursor += kheKhoi;
          personTops.push(cursor);
          const ls = personTextLines(p.member, p.wives, u.w - 2 * (o.padMm ?? PAD_MM), o);
          textLines.push(...ls);
          cursor += DEM_DOC_O_MM + ls.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * HE_SO_CAO_DONG) + l.gapBeforeMm, 0);
        });
        boxes.push({
          id: u.persons[0].member.id,
          member: u.persons[0].member,
          wives: u.persons[0].wives,
          persons: u.persons,
          kind: u.kind,
          x: u.x, y: bandY.get(doi)!, w: u.w, h: rowH.get(doi)!, doi, foldRow: 0,
          parentId: u.parentId, textLines, personTops,
        });
      }
    }
  }

  // Nhãn đời (lệnh 023): ô ngang một dòng "ĐỜI N", mọi đời cùng một cột
  // giữa làn trái, căn giữa dải đời. Chạm ô/line thì dời lên.
  const allSegs = lines.flatMap((ln) => ln.segments);
  const labelFree = (cx: number, cy: number) => {
    const h = genLabelHits(cx, cy, boxes, allSegs);
    return h.box === 0 && h.line === 0;
  };
  const labels: PosterLabel[] = bands.map((b) => {
    let cy = b.y + b.h / 2;
    let cx = genLabelCx(cy, geom);
    if (!labelFree(cx, cy)) {
      for (let y = b.y - GEN_LABEL.h / 2 - 1; y >= Math.max(geom.titleH - GEN_LABEL.h / 2 - 2, b.y - 60); y -= 1)
        if (labelFree(genLabelCx(y, geom), y)) { cy = y; cx = genLabelCx(y, geom); break; }
    }
    return { doi: b.doi, cx, cy, r: GEN_LABEL.w / 2, w: GEN_LABEL.w, h: GEN_LABEL.h };
  });

  const cap = POSTER_FONTS[o.font ?? 'bevn'].capHeightEm;
  const minMainEm = fontMainMm(5, o);
  const minSubEm = fontSubMm(5, o);
  // Từ dài nhất quyết định ô chuẩn (đo font thật, như 011).
  let longestWord = { word: '', mm: 0 };
  for (const m of members) {
    if (m.doi < 5) continue;
    const f = m.vai_tro === 'vo_dau' && !isStandaloneDau(m) ? minSubEm : minMainEm;
    for (const w of tenHienThiIn(m.ho_ten, m.doi).toUpperCase().split(/\s+/)) {
      const mm = textWidthMm(w, f, o);
      if (mm > longestWord.mm) longestWord = { word: w, mm };
    }
  }
  const rowCounts: Record<number, number> = {};
  for (const doi of dois) rowCounts[doi] = orderByDoi.get(doi)!.length;

  return {
    boxes, lines, spouseSegments, bands, labels, zone, geom, stdBoxW5: stdW,
    needW, haveW: zone.w, needH, haveH: zone.h,
    // Số tầng line bùng lên (mỗi nhà một tầng) làm khe đời phình hàng
    // trăm mm: coi như không vừa để chọn cỡ chữ/khổ khác, không in bản
    // có một khe đời khổng lồ dù tổng chiều cao vẫn lọt vùng cây.
    fits: needW <= zone.w + 0.01 && needH <= zone.h + 0.01
      && Math.max(0, ...Object.values(tiersByGap)) <= 14,
    rowWidths, rowCounts, deviation, tiersByGap, crossings, crossingsByGap,
    font: o.font ?? 'cond',
    minMainEm, minSubEm, minMainCap: minMainEm * cap, minSubCap: minSubEm * cap,
    longestWord, groupedRows,
    groupedBlocks: {
      count: groupedBlockSizes.length,
      persons: groupedBlockSizes.reduce((a, b) => a + b, 0),
      sizes: groupedBlockSizes,
      allLeaf: groupedAllLeaf,
      initialCount: initialBlockCount,
      initialPersons: initialBlockPersons,
    },
    houseGapMm,
    deviationBefore,
    crossingsBeforeTierOrder: Object.values(crossingsBeforeTierOrderByGap).reduce((a, b) => a + b, 0),
    crossingsBeforeTierOrderByGap,
    gapHeights,
    unavoidableCrossPairs: unavoidableAll,
  };
}

/** Xếp hàng ngang; stretch + vừa thì dãn khe dọc kín chiều cao vùng cây. */
export function layoutRowPoster(members: Member[], o: RowLayoutOptions = {}): RowLayout {
  // Mỗi người một ô (chuẩn hiện tại): dùng đúng máy bố cục contour của
  // màn hình chính/phả đồ (layoutPoster) — điểm giữa đoạn vợ chồng cha mẹ
  // trên trung điểm tâm ô con đầu–con cuối, một thanh ngang con ở giữa khe đời, không
  // xếp hàng PAVA lệch tâm và không chia tầng line riêng từng nhà như cũ.
  // Hai bản in vì thế vẽ cây giống hệt nhau, chỉ khác khung/cách vẽ.
  if (o.moiNguoiMotO) {
    const l = layoutPoster(members, o);
    const dois = [...new Set(l.boxes.map((b) => b.doi))].sort((a, b) => a - b);
    const rowWidths: Record<number, number> = {};
    const rowCounts: Record<number, number> = {};
    for (const d of dois) {
      const row = l.boxes.filter((b) => b.doi === d && !b.spouseOf);
      rowCounts[d] = row.length;
      rowWidths[d] = row.length
        ? Math.max(...l.boxes.filter((b) => b.doi === d).map((b) => b.x + b.w))
          - Math.min(...l.boxes.filter((b) => b.doi === d).map((b) => b.x))
        : 0;
    }
    const headCx = (head: PosterBox) => head.x + head.w / 2;
    const boxById = new Map(l.boxes.map((b) => [b.id, b]));
    const deviation: RowLayout['deviation'] = {};
    for (const line of l.lines) {
      const parent = boxById.get(line.parentId);
      const kids = line.childIds.map((id) => boxById.get(id)).filter(Boolean) as PosterBox[];
      if (!parent || !kids.length) continue;
      const mid = (headCx(kids[0]) + headCx(kids[kids.length - 1])) / 2;
      const dev = Math.abs((l.lines.find((x) => x.parentId === parent.id)?.segments[0]?.x1 ?? headCx(parent)) - mid);
      const d = kids[0].doi;
      const cur = deviation[d] ?? { avg: 0, max: 0, count: 0 };
      cur.avg = (cur.avg * cur.count + dev) / (cur.count + 1);
      cur.max = Math.max(cur.max, dev);
      cur.count++;
      deviation[d] = cur;
    }
    const tiersByGap: Record<number, number> = {};
    const gapHeights: Record<number, number> = {};
    for (let i = 0; i + 1 < l.bands.length; i++) {
      tiersByGap[l.bands[i].doi] = 1;
      gapHeights[l.bands[i].doi] = l.bands[i + 1].y - (l.bands[i].y + l.bands[i].h);
    }
    const minMainEm = fontMainMm(5, o);
    const minSubEm = fontSubMm(5, o);
    const cap = POSTER_FONTS[o.font ?? 'bevn'].capHeightEm;
    return {
      boxes: l.boxes,
      lines: l.lines.map((line) => ({
        ...line,
        gapDoi: boxById.get(line.parentId)?.doi ?? 0,
        tier: 0,
        color: POSTER_LINE_COLOR,
        colorFamily: line.motherLink ? 'mother' as const : 'red' as const,
        parentDropX: line.segments[0]?.x1 ?? line.busX0,
        childDropXs: line.childIds.map((id) => headCx(boxById.get(id)!)),
      })),
      spouseSegments: l.spouseSegments,
      bands: l.bands, labels: l.labels, zone: l.zone, geom: l.geom,
      stdBoxW5: l.stdBoxW5, needW: l.needW, haveW: l.haveW,
      needH: l.needH, haveH: l.haveH, fits: l.fits,
      rowWidths, rowCounts, deviation, tiersByGap,
      crossings: 0, crossingsByGap: {},
      font: l.font,
      minMainEm, minSubEm, minMainCap: minMainEm * cap, minSubCap: minSubEm * cap,
      longestWord: l.longestWord,
      groupedRows: [],
      groupedBlocks: { count: 0, persons: 0, sizes: [], allLeaf: true, initialCount: 0, initialPersons: 0 },
      houseGapMm: l.gapMm,
      deviationBefore: deviation,
      crossingsBeforeTierOrder: 0, crossingsBeforeTierOrderByGap: {},
      gapHeights, unavoidableCrossPairs: [],
    };
  }
  // stretch: layoutOnce tự chia phần dư chiều cao đều cho các khe (mục 1a).
  return layoutOnce(members, o);
}

/** Số tầng line lớn nhất trong các khe đời. Phóng chữ mà số tầng bùng lên
 *  (mỗi nhà một tầng) thì khe đời phình hàng trăm mm dù vẫn "vừa khổ" —
 *  phương án như vậy phải loại, giữ cỡ chữ trước đó. */
export const maxRowTiers = (l: RowLayout) => Math.max(0, ...Object.values(l.tiersByGap));

export interface RowMeasureRow {
  key: string;
  label: string;
  font: PosterFontKey;
  mainFont5?: number;
  subFont5?: number;
  groupLeafRows: boolean;
  needWcm: number;
  haveWcm: number;
  needHcm: number;
  haveHcm: number;
  fits: boolean;
  stdBoxW5: number;
  minMainCap: number;
  minSubCap: number;
  crossings: number;
}
export interface RowMeasure {
  rows: RowMeasureRow[];
  chosenKey: string | null;
  chosen: RowLayoutOptions | null;
}

// Sàn cỡ chữ phương án 3: chữ hoa tên 3,4mm, phụ 2,8mm (Barlow cap 0,70em).
// mainFont5/subFont5 tính theo thang BeVN rồi nhân 0,74/0,70 trong fontMainMm.
const FLOOR_MAIN5 = (3.4 / 0.7) * (0.7 / 0.74);
const FLOOR_SUB5 = (2.8 / 0.7) * (0.7 / 0.74);

/** Bảng bước 5 lệnh 012: thử theo thứ tự, dừng ở dòng VỪA đầu tiên. */
function measureRowPosterBase(members: Member[], size: RowLayoutOptions = {}): RowMeasure {
  const rows: RowMeasureRow[] = [];
  const toRow = (key: string, label: string, o: RowLayoutOptions, l: RowLayout): RowMeasureRow => ({
    key, label, font: o.font ?? 'cond', mainFont5: o.mainFont5, subFont5: o.subFont5,
    groupLeafRows: Boolean(o.groupLeafRows),
    needWcm: l.needW / 10, haveWcm: l.haveW / 10, needHcm: l.needH / 10, haveHcm: l.haveH / 10,
    fits: l.fits, stdBoxW5: l.stdBoxW5, minMainCap: l.minMainCap, minSubCap: l.minSubCap,
    crossings: l.crossings,
  });
  if (members.length > 600 && size.moiNguoiMotO) {
    const hep = chonOHep(members, size);
    if (hep) {
      const lh = layoutRowPoster(members, hep);
      if (lh.fits) {
        rows.push(toRow('cond-o-hep', 'Barlow Condensed, ô cứng hẹp theo khổ, mỗi người một ô', hep, lh));
        return { rows, chosenKey: 'cond-o-hep', chosen: { ...hep, stretch: true } };
      }
    }
  }
  const defs: { key: string; label: string; o: RowLayoutOptions }[] = [
    { key: 'cond', label: 'Barlow Condensed, chữ cao như 011, mỗi người một ô', o: { ...size, font: 'cond' } },
  ];
  for (const d of defs) {
    const l = layoutRowPoster(members, d.o);
    rows.push(toRow(d.key, d.label, d.o, l));
    if (l.fits) return { rows, chosenKey: d.key, chosen: { ...d.o, stretch: true } };
  }
  // Phương án 3: hạ dần chữ đời 5+ tới sàn, lấy cỡ lớn nhất còn vừa.
  let lo = 0, hi = 1, best: { o: RowLayoutOptions; l: RowLayout } | null = null;
  const at = (t: number): RowLayoutOptions => ({
    ...size, font: 'cond',
    mainFont5: 5.6 + (FLOOR_MAIN5 - 5.6) * t,
    subFont5: 4.2 + (FLOOR_SUB5 - 4.2) * t,
  });
  const floorLayout = layoutRowPoster(members, at(1));
  let haChu: { o: RowLayoutOptions; l: RowLayout } | null = null;
  if (floorLayout.fits) {
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      const l = layoutRowPoster(members, at(mid));
      if (l.fits) { hi = mid; best = { o: at(mid), l }; } else lo = mid;
    }
    haChu = best ?? { o: at(1), l: floorLayout };
    rows.push(toRow('cond-ha-chu', 'Barlow Condensed, hạ chữ đời 5+ (không dưới sàn cap tên 3,4 / phụ 2,8mm), mỗi người một ô', haChu.o, haChu.l));
  } else {
    rows.push(toRow('cond-ha-chu', 'Barlow Condensed, hạ chữ tới sàn cap tên 3,4 / phụ 2,8mm, mỗi người một ô', at(1), floorLayout));
  }
  // Phương án 4: Condensed chữ cao như 011, gom cột dọc ở hàng không vừa.
  const o4: RowLayoutOptions = { ...size, font: 'cond', groupLeafRows: !size.moiNguoiMotO };
  const l4 = layoutRowPoster(members, o4);
  rows.push(toRow('cond-gom', size.moiNguoiMotO ? 'Barlow Condensed, chữ cao như 011, mỗi người một ô' : 'Barlow Condensed, chữ cao như 011, gom anh em không con thành cột dọc ở hàng không vừa', o4, l4));
  // Anh Hán 16/12 (Vr5): chung khung chia cột làm hàng hẹp lại, hạ chữ
  // cũng vừa — nhưng không đánh đổi cỡ chữ lấy line gọn. Phương án nào
  // chữ tên đời 5+ to hơn thì chọn; bằng nhau giữ mỗi người một ô.
  if (l4.fits && (!haChu || l4.minMainCap > haChu.l.minMainCap + 0.01))
    return { rows, chosenKey: 'cond-gom', chosen: { ...o4, stretch: true } };
  if (haChu) return { rows, chosenKey: 'cond-ha-chu', chosen: { ...haChu.o, stretch: true } };
  if (l4.fits) return { rows, chosenKey: 'cond-gom', chosen: { ...o4, stretch: true } };
  // Họ đông (~1.000 người): ô chuẩn không vừa kể cả khổ lớn nhất thì
  // ô hẹp theo khổ, tên xuống dòng, chữ không dưới sàn cap tên 3,4mm.
  const hep = chonOHep(members, size);
  if (hep) {
    const lh = layoutRowPoster(members, hep);
    rows.push(toRow('cond-o-hep', 'Barlow Condensed, ô hẹp theo khổ (tên xuống dòng, chữ không dưới sàn cap tên 3,4 / phụ 2,8mm), mỗi người một ô', hep, lh));
    if (lh.fits) return { rows, chosenKey: 'cond-o-hep', chosen: { ...hep, stretch: true } };
  }
  return { rows, chosenKey: null, chosen: null };
}

/** Lệnh 023 "ô dọc sang ô ngang": sau khi chọn phương án như cũ, thử tên
 *  một dòng (ô ngang) mọi đời, rồi đời 1–5; vẫn vừa khổ thì dùng, không thì
 *  giữ ô cũ. Họ đông (vd 381 người) thường chỉ đời 1–5 được ô ngang. */
const rowMeasureCache = new Map<string, RowMeasure>();
export function measureRowPoster(members: Member[], size: RowLayoutOptions = {}): RowMeasure {
  const ck = `${membersSignature(members)}|${size.posterWmm ?? 0}x${size.posterHmm ?? 0}|${size.moiNguoiMotO ? 1 : 0}|khe${size.siblingGapMm ?? 0}/${size.houseGapMinMm ?? 0}/${size.blockGapMm ?? 0}/${size.extraGapMm ?? 0}|thang${size.branchStraight ? 1 : 0}|thangTT${size.duongThangTrucTiep ? 1 : 0}|gon${size.oGon ? 1 : 0}/${size.padMm ?? ''}`;
  const hit = rowMeasureCache.get(ck);
  if (hit) return hit;
  const result = measureRowPosterInner(members, size);
  if (rowMeasureCache.size > 40) rowMeasureCache.clear();
  rowMeasureCache.set(ck, result);
  return result;
}
function measureRowPosterInner(members: Member[], size: RowLayoutOptions = {}): RowMeasure {
  const base = measureRowPosterBase(members, size);
  if (!base.chosen || base.chosen.hepOMm) return base;
  const rows = [...base.rows];
  const { stretch: _s, ...o } = base.chosen;
  const variants: { key: string; label: string; v: 'all' | 'early' }[] = [
    { key: '-ngang', label: ', ô ngang mọi đời (tên một dòng)', v: 'all' },
    { key: '-ngang-dau', label: ', ô ngang đời 1–5 (tên một dòng)', v: 'early' },
  ];
  const baseRow = rows.find((r) => r.key === base.chosenKey)!;
  for (const x of variants) {
    const ov: RowLayoutOptions = { ...o, oneLineNames: x.v };
    const l = layoutRowPoster(members, ov);
    rows.push({
      ...baseRow, key: base.chosenKey + x.key, label: baseRow.label + x.label,
      needWcm: l.needW / 10, haveWcm: l.haveW / 10, needHcm: l.needH / 10, haveHcm: l.haveH / 10,
      fits: l.fits, stdBoxW5: l.stdBoxW5, minMainCap: l.minMainCap, minSubCap: l.minSubCap, crossings: l.crossings,
    });
    if (l.fits) {
      // Chỉ phóng chữ mọi đời khi khổ còn rộng (chưa phải gom cột hay hạ chữ);
      // họ đông mà phóng thì hàng gom đổi, đời dưới lệch tâm (thử 381 người: 80mm).
      if (!(ov.groupLeafRows || ov.mainFont5 !== undefined)) {
        const tierCap = Math.max(12, maxRowTiers(l) + 2);
        const grown = growText(members, ov, (m, oo) => {
          const gl = layoutRowPoster(m, oo);
          return { fits: gl.fits && maxRowTiers(gl) <= tierCap };
        });
        return { rows, chosenKey: base.chosenKey + x.key, chosen: { ...grown, stretch: true } };
      }
      // Ô ngang đời 1–5, tận dụng bề ngang phóng chữ riêng 4 đời đầu, chiều cao ô giữ nguyên (khoảng cách dòng không đổi).
      // Thử từ lớn xuống, vừa khổ và ô không chồng nhau mới dùng.
      for (const earlyTextScale of [1.35, 1.3, 1.25, 1.2, 1.15, 1.1]) {
        const oe: RowLayoutOptions = { ...ov, earlyTextScale };
        const le = layoutRowPoster(members, oe);
        if (!le.fits || maxRowTiers(le) > Math.max(12, maxRowTiers(l) + 2)) continue;
        let overlap = false;
        for (let i = 0; i < le.boxes.length && !overlap; i++)
          for (let j = i + 1; j < le.boxes.length; j++) {
            const a = le.boxes[i], b = le.boxes[j];
            if (a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 &&
                a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01) { overlap = true; break; }
          }
        if (!overlap) return { rows, chosenKey: base.chosenKey + x.key, chosen: { ...oe, stretch: true } };
      }
      return { rows, chosenKey: base.chosenKey + x.key, chosen: { ...ov, stretch: true } };
    }
  }
  return { ...base, rows };
}
