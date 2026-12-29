// Lệnh 060 — "Bộ tranh theo chi" cho họ đông người (27/12/2026). Họ quá đông để vừa một tờ
// 120×240 (đời đông nhất quá ~130 người): in một tờ tổng từ Đời 1 tới đời lớn
// nhất còn vừa, cộng mỗi chi một tờ có đường lên tổ. Chi quá to thì tự chia
// xuống chi con; chi anh em nhỏ liền nhau được gộp chung một tờ nếu vừa.
//
// Module riêng: chỉ GỌI hàm xếp chỗ của bản in hàng ngang (layoutRowPoster),
// hàm xếp chỗ Vr6 gốc (xepVr6Goc, bố cục theo INSTRUCTION) và bộ lọc theo chi có sẵn
// (filterMembersForScope), không sửa file lõi nào.
//
// Bản sửa 28/12/2026 (chạy thật họ 1000 người, 13 đời): kiểm nhanh 2 lượt có
// lúc báo "vừa" mà kiểu Vr6 vẽ không được (một chi 493 người thiếu 5–17cm cao).
// Nay mọi chỗ quyết định vừa khổ đều qua vuaKho(): kiểm nhanh rồi xếp thật bằng
// xepBanInVr6Goc (bố cục Vr6 gốc, không phải mỗi-người-một-ô của hai luồng in chính). Thêm bước gộp các tờ nhỏ còn vừa chung một tờ.
//
// Bản sửa 28/12/2026 (theo phái, mục 2.5b): họ chọn "Bắt đầu chia chi từ
// Đời N" (họ Lê Công: Đời 5, 4 phái). Phái = suất đinh Đời N có cháu; nhánh
// chỉ một lớp con ở lại tờ tổng. Tờ tổng = mọi người trừ con cháu các phái
// (gồm cả người chưa nối vào cây). Mỗi phái một hoặc nhiều tờ riêng nhãn
// gọn đúng một tờ (phái đông thì tờ khổ lớn hơn 120×240, chữ giữ nguyên sàn),
// không gộp lẫn phái.
// Không chọn đời chia thì app tự tìm đời tổng lớn nhất còn vừa (mục 2.5).
// File không phụ thuộc trình duyệt để test chạy thẳng bằng Node.
import type { Member } from '../../../types/genealogy';
import { layoutRowPoster } from '../../../utils/posterRowLayout';
import { membersForPrint } from '../../../utils/printVisibility';
import { filterMembersForScope } from '../../../utils/printExport';
import { boDau, tenDep } from '../../../utils/lineage';
import { xepBanInVr6Goc, doLechTB, doLechTamTo, beNgangONgangNhoNhat, KHE_O_BO_TRANH } from './xepVr6Goc';

// Sàn chữ của bản in hàng ngang: phải trùng FLOOR_MAIN5 / FLOOR_SUB5 trong
// posterRowLayout.ts. Test 060 đối chiếu vuaKhoNhanh với measureRowPoster
// để bản gốc đổi sàn chữ là test báo ngay.
export const SAN_TEN = 3.4 / 0.74;
export const SAN_PHU = 2.8 / 0.74;

/**
 * Bản in hàng ngang có phương án vừa khổ 120×240 hay không, chỉ với 2 lượt
 * xếp (measureRowPoster cần tới ~30 lượt, chậm trên điện thoại): Barlow
 * Condensed ở sàn chữ vừa, hoặc Barlow Condensed gom cột vừa.
 */
export function vuaKhoNhanh(ms: Member[], wMm: number = KHO_TO[0].wMm, hMm: number = KHO_TO[0].hMm): boolean {
  if (ms.length === 0) return true;
  return (
    layoutRowPoster(ms, { font: 'cond', mainFont5: SAN_TEN, subFont5: SAN_PHU, posterWmm: wMm, posterHmm: hMm, ...KHE_O_BO_TRANH }).fits ||
    layoutRowPoster(ms, { font: 'cond', groupLeafRows: true, posterWmm: wMm, posterHmm: hMm, ...KHE_O_BO_TRANH }).fits
  );
}

/**
 * Tờ vẽ được thật bằng kiểu Bản in 120×240 mới: kiểm nhanh trước (loại nhanh
 * các tờ quá to), đạt thì xếp thật bằng xepBanInVr6Goc (hàm này báo lỗi khi không vừa).
 */
const nhoVuaKho = new Map<string, boolean>();
export function vuaKho(ms: Member[], wMm: number = KHO_TO[0].wMm, hMm: number = KHO_TO[0].hMm): boolean {
  if (ms.length === 0) return true;
  // Nhớ kết quả trong một lượt chia (xếp Vr6 chậm, bước gộp hỏi lại nhiều lần).
  const khoa = `${wMm}x${hMm}:` + ms.map((m) => m.id).join('|');
  const cu = nhoVuaKho.get(khoa);
  if (cu !== undefined) return cu;
  let ok = vuaKhoNhanh(ms, wMm, hMm);
  if (ok) {
    try {
      const { layout } = xepBanInVr6Goc(ms, wMm, hMm);
      // Vừa khổ chưa đủ: đường nối phải thẳng xuống nhánh (lệch tâm
      // cha–con trung bình ≤ 45mm; 29/12/2026 anh chấp nhận cây hai
      // bên tâm không cân, miễn tổ tiên luôn giữa và không tràn lề —
      // không tăng khổ chỉ để cân hai bên) và ô ngang đời 5–6 ≥ 40mm (ô gọn 29/12/2026),
      // không bó hẹp tên xuống nhiều dòng (28/12/2026). Chưa đạt thì
      // khổ tờ tự tăng dài ra, không thu ô lại.
      ok = doLechTB(layout) <= 45 && beNgangONgangNhoNhat(layout) >= 40
        && doLechTamTo(layout, wMm) <= 30; // tổ tiên đúng tâm dưới cuốn thư, mọi tờ
    } catch {
      ok = false;
    }
  }
  if (nhoVuaKho.size > 500) nhoVuaKho.clear();
  nhoVuaKho.set(khoa, ok);
  return ok;
}

/** Tờ chi có từ chừng này người trở xuống thì được thử gộp với tờ nhỏ khác. */
export const GOP_TOI_DA = 150;

/**
 * Thang khổ tờ tranh (mm), từ nhỏ tới lớn. Tờ thường 120×240; phái quá
 * đông để vừa một tờ 120×240 thì tờ của phái đó tự lên khổ lớn hơn theo
 * thang này (28/12/2026: 1 phái in gọn trong 1 tờ, phái Phú 489 người
 * dùng khổ dài riêng thay vì tách 2 tờ) — chữ giữ nguyên sàn.
 * Tăng chiều cao trước chiều dài: cây đông thiếu chiều cao vùng vẽ,
 * tờ dài ra mà cao giữ nguyên thì khung/co giãn ăn mất vùng cây.
 */
export const KHO_TO = [
  { wMm: 2400, hMm: 1200 }, { wMm: 2400, hMm: 1350 }, { wMm: 2700, hMm: 1350 },
  { wMm: 2400, hMm: 1500 }, { wMm: 2700, hMm: 1500 }, { wMm: 3000, hMm: 1500 },
  { wMm: 2400, hMm: 1800 },
  // Khổ dài cho phái đông: ô ngang mở rộng + đường nối thẳng cần bề dài
  // trải nhánh (Phái Nhất 493 người: 135×420, lệch ~23mm; 28/12/2026).
  { wMm: 3600, hMm: 1350 }, { wMm: 3000, hMm: 1800 }, { wMm: 4200, hMm: 1350 },
  // Dự phòng khi tờ thật sự tràn lề/lệch quá ngưỡng: 135×480 trước
  // khổ 240×480 tốn giấy gấp đôi (29/12/2026).
  { wMm: 4800, hMm: 1350 },
  { wMm: 3600, hMm: 1800 }, { wMm: 3600, hMm: 2400 }, { wMm: 4800, hMm: 2400 },
] as const;
export const nhanKho = (wMm: number, hMm: number) => `${hMm / 10}×${wMm / 10} cm`;

export type LoaiTo = 'tong' | 'chi' | 'con-le';

/** Đời chia phái mặc định của họ Lê Công (ô chọn trên giao diện). */
export const DOI_PHAI_MAC_DINH = 5;

/**
 * Tên gọi và thứ tự phái của họ Lê Công (28/12/2026): Phái Nhất là cụ
 * Lê Công Phú, Phái Nhì cụ Lê Công Sinh, Phái Ba cụ Lê Công Lại,
 * Phái Bốn cụ Lê Công Nhơn. Tờ phái xếp đúng thứ tự này, nhãn CHỈ ghi
 * "Phái Nhất (Đời 5 trở xuống)" — không dấu gạch, không họ tên cụ đứng
 * đầu phái (28/12/2026). Họ khác / cụ khác giữ nhãn "Phái <tên>"
 * và thứ tự anh em như cũ.
 */
export const THU_TU_PHAI: ReadonlyArray<{ ten: string; goi: string }> = [
  { ten: 'le cong phu', goi: 'Nhất' },
  { ten: 'le cong sinh', goi: 'Nhì' },
  { ten: 'le cong lai', goi: 'Ba' },
  { ten: 'le cong nhon', goi: 'Bốn' },
];
const thuTuPhaiCua = (m: Member) => {
  const i = THU_TU_PHAI.findIndex((p) => p.ten === boDau(tenDep(m)).trim());
  return i < 0 ? THU_TU_PHAI.length : i;
};

export interface TuyChonChia {
  /**
   * Họ tự định đời bắt đầu chia chi (ví dụ họ chia "phái" từ Đời 5). Mỗi suất
   * đinh ở đời này có cháu là một phái: tờ tổng gồm các đời trên và các nhánh
   * không thuộc phái nào, mỗi phái in riêng (phái quá to thì chia tiếp xuống chi
   * con trong phái). Không truyền thì app tự tìm đời lớn nhất còn vừa.
   */
  doiChia?: number;
}

export interface ToTranh {
  loai: LoaiTo;
  /** Người đứng đầu (chi) hoặc cụ có các con lẻ (con-le). Tờ tổng không có. */
  gocId?: string;
  /** Cụ đứng đầu phái của tờ này. Tờ tổng / chi ngoài phái không có. */
  phaiId?: string;
  /** Nhãn phái, vd "Phái Lê Công Phú". */
  phaiNhan?: string;
  /** Các chi gộp chung tờ (tờ 'chi'): id người đứng đầu từng chi. */
  chiIds: string[];
  tuDoi: number;
  denDoi: number;
  /** Đã qua membersForPrint, đường lên tổ đứng đầu. */
  thanhVien: Member[];
  /** Nhãn hiện trong danh sách và trên tranh. */
  nhan: string;
  /** Tên file PDF không đuôi, chưa có số thứ tự. */
  tenFile: string;
  /** Khổ tờ (mm): thường 2400×1200 (120×240cm); phái đông tờ dài hơn. */
  wMm: number;
  hMm: number;
}

export interface PhaiTranh {
  id: string;
  /** Vd "Phái Lê Công Phú". */
  nhan: string;
  soTo: number;
  /** Số người của phái (cụ đứng đầu phái trở xuống, gồm vợ/dâu). */
  soNguoi: number;
}

export interface BoTranh {
  /** Đời lớn nhất của tờ tổng. Bằng đời lớn nhất cả họ = cả họ vừa một tờ. */
  doiTong: number;
  /** Đời bắt đầu chia chi họ chọn (nếu có). */
  doiChia?: number;
  maxDoi: number;
  /** Các phái theo đời họ chọn (rỗng nếu để Tự động). */
  phai: PhaiTranh[];
  to: ToTranh[];
  /** Người không có mặt trên tờ nào (thường rỗng: người chưa nối vào cây). */
  sot: Member[];
  tong: number;
}

const doiCua = (ms: Member[]) => ms.reduce((a, m) => Math.max(a, m.doi), 0);
const tenFileTu = (s: string) => boDau(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Các cụ trực hệ từ Đời 1 xuống tới bố của gốc (theo id_bo), KÈM vợ của
 * từng cụ (29/12/2026: đời 1–4 ở tờ phái chưa có tên vợ — chuỗi Mao,
 * Nên, Hạnh, Tống chỉ tên chồng; vợ hiện trong ô ngang của chồng, tên
 * rút gọn 3 âm tiết cuối, màu tím nhạt như các đời khác). Không kèm
 * anh em của các cụ.
 */
export function duongLenTo(ms: Member[], gocId: string): Member[] {
  const byId = new Map(ms.map((m) => [m.id, m]));
  const cu: Member[] = [];
  const seen = new Set<string>([gocId]);
  let p = byId.get(byId.get(gocId)?.id_bo ?? '');
  while (p && !seen.has(p.id)) {
    seen.add(p.id);
    cu.unshift(p);
    p = byId.get(p.id_bo);
  }
  const out: Member[] = [];
  for (const c of cu) {
    out.push(c);
    out.push(...ms
      .filter((m) => m.vai_tro === 'vo_dau' && m.id_chong === c.id)
      .sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id)));
  }
  return out;
}

/** Tìm đời lớn nhất K mà Đời 1–K vừa một tờ. */
export function timDoiTong(ms: Member[]): number {
  const maxDoi = doiCua(ms);
  for (let k = maxDoi; k >= 1; k--) if (vuaKho(ms.filter((m) => m.doi <= k))) return k;
  return 0;
}

/** Chia bộ tranh. allMembers là danh sách gốc (hàm tự lọc người ẩn khỏi bản in). */
export function chiaBoTranh(allMembers: Member[], tuyChon: TuyChonChia = {}): BoTranh {
  nhoVuaKho.clear(); // chỉ nhớ trong một lượt chia: dữ liệu có thể đã sửa từ lượt trước
  const ms = membersForPrint(allMembers);
  const maxDoi = doiCua(ms);
  const byId = new Map(ms.map((m) => [m.id, m]));
  const con = new Map<string, Member[]>();
  for (const m of ms) {
    if (!m.id_bo || !byId.has(m.id_bo)) continue;
    const l = con.get(m.id_bo) ?? [];
    l.push(m);
    con.set(m.id_bo, l);
  }
  // membersForPrint đã chuẩn thứ tự anh em (thu_tu), giữ nguyên thứ tự đó.
  const thuTu = new Map(ms.map((m, i) => [m.id, i]));
  for (const l of con.values()) l.sort((a, b) => (thuTu.get(a.id) ?? 0) - (thuTu.get(b.id) ?? 0));
  const vo = (ids: Set<string>) => ms.filter((m) => m.vai_tro === 'vo_dau' && m.id_chong && ids.has(m.id_chong));
  const chi = (id: string) => filterMembersForScope(ms, { kind: 'branch', branchRootId: id });
  const coCon = (id: string) => (con.get(id)?.length ?? 0) > 0;

  // Phái (mục 2.5b): suất đinh ở Đời doiChia có cháu (con của con). Nhánh
  // chỉ có một lớp con thì ở lại tờ tổng, không thành phái.
  const doiChia = tuyChon.doiChia && tuyChon.doiChia >= 1 && tuyChon.doiChia < maxDoi ? tuyChon.doiChia : undefined;
  const hauDueSau = (id: string, doiTu: number): boolean => {
    const stack = [...(con.get(id) ?? [])];
    const seen = new Set<string>();
    while (stack.length) {
      const c = stack.pop()!;
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      if (c.doi >= doiTu) return true;
      stack.push(...(con.get(c.id) ?? []));
    }
    return false;
  };
  const phaiGoc = doiChia
    ? ms
        .filter((m) => m.doi === doiChia && m.vai_tro === 'xuat_dinh' && hauDueSau(m.id, doiChia + 2))
        // Thứ tự phái họ Lê Công: Nhất Phú → Nhì Sinh → Ba Lại → Bốn Nhơn.
        .sort((a, b) => thuTuPhaiCua(a) - thuTuPhaiCua(b) || (thuTu.get(a.id) ?? 0) - (thuTu.get(b.id) ?? 0))
    : [];
  if (doiChia && phaiGoc.length === 0) {
    throw new Error(`Đời ${doiChia} không có suất đinh nào có cháu để chia phái.`);
  }
  const theoPhai = phaiGoc.length > 0;
  const doiTong = doiChia ?? timDoiTong(ms);

  const to: ToTranh[] = [];
  if (doiTong >= maxDoi) {
    to.push({ loai: 'tong', chiIds: [], tuDoi: 1, denDoi: maxDoi, thanhVien: ms, nhan: `Cả họ: Đời 1–${maxDoi}`, tenFile: `ca-ho-doi-1-${maxDoi}`, wMm: KHO_TO[0].wMm, hMm: KHO_TO[0].hMm });
    return { doiTong, doiChia, maxDoi, phai: [], to, sot: [], tong: ms.length };
  }
  if (!theoPhai) {
    to.push({
      loai: 'tong', chiIds: [], tuDoi: 1, denDoi: doiTong,
      thanhVien: ms.filter((m) => m.doi <= doiTong),
      nhan: `Tờ tổng: Đời 1–${doiTong} (Đời ${doiTong + 1} trở đi xem tờ từng phái)`,
      tenFile: `tong-doi-1-${doiTong}`, wMm: KHO_TO[0].wMm, hMm: KHO_TO[0].hMm,
    });
  }
  // Theo phái: tờ tổng dựng sau khi có chi/vo (mọi người trừ con cháu phái).

  // Tờ của một nhóm chi anh em (cùng bố R): đường lên tổ + R + vợ R + các chi.
  const toNhom = (r: Member, nhom: Member[], kemConLe: Member[] = []): Member[] => {
    const ids = new Set<string>();
    for (const s of nhom) for (const m of chi(s.id)) ids.add(m.id);
    for (const c of kemConLe) ids.add(c.id);
    for (const w of vo(new Set(kemConLe.map((c) => c.id)))) ids.add(w.id);
    const tren = [...duongLenTo(ms, r.id), r, ...vo(new Set([r.id]))];
    return [...tren, ...ms.filter((m) => ids.has(m.id))];
  };
  const toMotChi = (s: Member) => [...duongLenTo(ms, s.id), ...chi(s.id)];

  const nhanPhai = (phai: Member) => {
    const i = thuTuPhaiCua(phai);
    return i < THU_TU_PHAI.length ? `Phái ${THU_TU_PHAI[i].goi}` : `Phái ${tenDep(phai)}`;
  };
  const themChi = (r: Member | null, nhom: Member[], thanhVien: Member[], phai: Member | null = null, kho: Readonly<{ wMm: number; hMm: number }> = KHO_TO[0]) => {
    const dau = nhom[0];
    const gocNhan = phai && nhom.length === 1 && dau.id === phai.id
      ? `${nhanPhai(phai)} (Đời ${doiChia} trở xuống)`
      : nhom.length === 1
        ? `Phái ${tenDep(dau)} (Đời ${dau.doi} trở xuống)`
        : `Con cháu cụ ${tenDep(r)}: ${nhom.length} phái từ Đời ${dau.doi}`;
    const nhan = phai && dau.id !== phai.id ? `${nhanPhai(phai)}: ${gocNhan}` : gocNhan;
    const tenGoc = nhom.length === 1
      ? (phai && dau.id === phai.id ? `phai-${tenFileTu(tenDep(dau))}` : `phai-${tenFileTu(tenDep(dau))}-doi-${dau.doi}`)
      : `con-chau-cu-${tenFileTu(tenDep(r))}-doi-${dau.doi}`;
    to.push({
      loai: 'chi', gocId: nhom.length === 1 ? dau.id : r?.id, chiIds: nhom.map((s) => s.id),
      phaiId: phai?.id, phaiNhan: phai ? nhanPhai(phai) : undefined,
      tuDoi: Math.min(...thanhVien.map((m) => m.doi)), denDoi: doiCua(thanhVien), thanhVien, nhan,
      tenFile: (phai && dau.id !== phai.id ? `phai-${tenFileTu(tenDep(phai))}-${tenGoc}` : tenGoc)
        + (kho.wMm !== KHO_TO[0].wMm || kho.hMm !== KHO_TO[0].hMm ? `-${kho.hMm / 10}x${kho.wMm / 10}` : ''),
      wMm: kho.wMm, hMm: kho.hMm,
    });
  };

  const chia = (r: Member, phai: Member | null = null) => {
    const conR = con.get(r.id) ?? [];
    const conTrai = conR.filter((c) => c.vai_tro === 'xuat_dinh' && coCon(c.id));
    const conLe = conR.filter((c) => !conTrai.includes(c));
    // Gộp chi anh em liền nhau vào một tờ khi còn vừa; chi một mình không vừa thì chia tiếp.
    let nhom: Member[] = [];
    const dong = () => {
      if (nhom.length === 0) return;
      themChi(r, nhom, nhom.length === 1 ? toMotChi(nhom[0]) : toNhom(r, nhom), phai);
      nhom = [];
    };
    for (const s of conTrai) {
      if (!vuaKho(toMotChi(s))) { dong(); chia(s, phai); continue; }
      const thu = [...nhom, s];
      if (nhom.length === 0 || vuaKho(toNhom(r, thu))) nhom = thu;
      else { dong(); nhom = [s]; }
    }
    dong();
    // Con lẻ (không có con) đời > tờ tổng: gắn vào tờ chi cuối cùng của R nếu vừa, không thì tờ riêng.
    if (conLe.length && r.doi + 1 > doiTong) {
      const cuoi = to[to.length - 1];
      if (cuoi.loai === 'chi' && cuoi.phaiId === phai?.id && cuoi.chiIds.every((id) => byId.get(id)?.id_bo === r.id)) {
        const nhomCuoi = cuoi.chiIds.map((id) => byId.get(id)!);
        const tv = toNhom(r, nhomCuoi, conLe);
        if (vuaKho(tv)) {
          cuoi.thanhVien = tv;
          cuoi.chiIds = [...cuoi.chiIds];
          if (nhomCuoi.length === 1) {
            cuoi.nhan = `${phai ? `${nhanPhai(phai)}: ` : ''}Phái ${tenDep(nhomCuoi[0])} (Đời ${nhomCuoi[0].doi} trở xuống) và anh chị em`;
            cuoi.gocId = r.id;
          }
          return;
        }
      }
      to.push({
        loai: 'con-le', gocId: r.id, chiIds: [], tuDoi: 1, denDoi: r.doi + 1,
        phaiId: phai?.id, phaiNhan: phai ? nhanPhai(phai) : undefined,
        thanhVien: toNhom(r, [], conLe),
        nhan: `${phai ? `${nhanPhai(phai)}: ` : ''}Các con của cụ ${tenDep(r)} (Đời ${r.doi + 1})`,
        tenFile: `${phai ? `phai-${tenFileTu(tenDep(phai))}-` : ''}con-cu-${tenFileTu(tenDep(r))}-doi-${r.doi + 1}`,
        wMm: KHO_TO[0].wMm, hMm: KHO_TO[0].hMm,
      });
    }
  };

  if (theoPhai) {
    // Tờ tổng: mọi người trừ con cháu các phái (người đứng đầu phái và vợ vẫn
    // ở tờ tổng; nhánh ngoài phái và người chưa nối vào cây cũng ở tờ tổng).
    const conChauPhai = new Set<string>();
    for (const p of phaiGoc) {
      const vop = new Set(vo(new Set([p.id])).map((w) => w.id));
      for (const m of chi(p.id)) if (m.id !== p.id && !vop.has(m.id)) conChauPhai.add(m.id);
    }
    const tvTong = ms.filter((m) => !conChauPhai.has(m.id));
    if (!vuaKho(tvTong)) {
      throw new Error(
        `Tờ tổng (Đời 1–${doiChia} và các nhánh ngoài ${phaiGoc.length} phái, ${tvTong.length} người) không vừa một tờ 120×240. Chọn đời chia phái nhỏ hơn.`,
      );
    }
    to.push({
      loai: 'tong', chiIds: [], tuDoi: 1, denDoi: doiCua(tvTong), thanhVien: tvTong,
      nhan: `Tờ tổng: Đời 1–${doiChia} (${phaiGoc.length} phái từ Đời ${doiChia}, con cháu các phái xem tờ từng phái)`,
      tenFile: `tong-doi-1-${doiChia}`, wMm: KHO_TO[0].wMm, hMm: KHO_TO[0].hMm,
    });
    // Mỗi phái gọn đúng MỘT tờ (28/12/2026): phái quá đông cho tờ 120×240
    // thì tờ của phái tự lên khổ dài hơn (135×420…) cho vừa/thẳng, chữ
    // giữ nguyên sàn. Chỉ khi khổ lớn nhất vẫn không vừa mới chia chi con.
    for (const phai of phaiGoc) {
      const tv = toMotChi(phai);
      const kho = KHO_TO.find((k) => vuaKho(tv, k.wMm, k.hMm));
      if (kho) themChi(null, [phai], tv, phai, kho);
      else chia(phai, phai);
    }
  } else {
    const goc = ms.filter((m) => m.vai_tro === 'xuat_dinh' && !byId.has(m.id_bo)).sort((a, b) => a.doi - b.doi);
    for (const r of goc) {
      if (r.doi > doiTong) {
        // Gốc rời ở đời thấp (chưa nối vào cây): một tờ riêng nếu vừa.
        const tv = [r, ...chi(r.id).filter((m) => m.id !== r.id)];
        if (tv.length > 1 && vuaKho(tv)) themChi(null, [r], tv);
        continue;
      }
      chia(r);
    }
  }

  gopToNho(ms, to, theoPhai);

  // Phái phải in nhiều tờ: nhãn thành "Phái … (tờ k/n): …" (mục 2.5b).
  if (theoPhai) {
    for (const phai of phaiGoc) {
      const cuaPhai = to.filter((t) => t.phaiId === phai.id);
      if (cuaPhai.length < 2) continue;
      cuaPhai.forEach((t, k) => {
        const trong = t.nhan.replace(`${nhanPhai(phai)}: `, '');
        t.nhan = `${nhanPhai(phai)} (tờ ${k + 1}/${cuaPhai.length}): ${trong}`;
      });
    }
  }

  const co = new Set<string>();
  for (const t of to) for (const m of t.thanhVien) co.add(m.id);
  const sot = ms.filter((m) => !co.has(m.id));
  const phai: PhaiTranh[] = theoPhai
    ? phaiGoc.map((g) => ({
        id: g.id,
        nhan: nhanPhai(g),
        soTo: to.filter((t) => t.phaiId === g.id).length,
        soNguoi: chi(g.id).length,
      }))
    : [];
  return { doiTong, doiChia, maxDoi, phai, to, sot, tong: ms.length };
}

/**
 * Gộp các tờ chi nhỏ (≤ GOP_TOI_DA người) vào chung một tờ khi còn vẽ vừa, để
 * khỏi in nhiều tờ 120×240 gần như trống. Tờ tổng và tờ to giữ nguyên.
 * Tờ gộp đặt ở chỗ tờ nhỏ đầu tiên của nhóm, thứ tự người theo membersForPrint.
 */
function gopToNho(ms: Member[], to: ToTranh[], theoPhai = false): void {
  const nho = to.filter((t) => t.loai !== 'tong' && t.thanhVien.length <= GOP_TOI_DA);
  if (nho.length < 2) return;
  const thuTu = new Map(ms.map((m, i) => [m.id, i]));
  const hop = (ds: ToTranh[]) => {
    const ids = new Set<string>();
    for (const t of ds) for (const m of t.thanhVien) ids.add(m.id);
    return ms.filter((m) => ids.has(m.id)).sort((a, b) => (thuTu.get(a.id) ?? 0) - (thuTu.get(b.id) ?? 0));
  };
  const nhom: ToTranh[][] = [];
  for (const t of nho) {
    // Không gộp lẫn phái: chỉ gộp tờ nhỏ cùng một phái (tờ ngoài phái giữ riêng
    // khi họ đã chia theo phái; họ chia cách cũ thì phaiId đều trống, gộp như trước).
    const vao = theoPhai && !t.phaiId ? undefined : nhom.find((g) => g[0].phaiId === t.phaiId && vuaKho(hop([...g, t])));
    if (vao) vao.push(t); else nhom.push([t]);
  }
  for (const g of nhom) {
    if (g.length < 2) continue;
    const tv = hop(g);
    const gop: ToTranh = {
      loai: 'chi',
      phaiId: g[0].phaiId,
      phaiNhan: g[0].phaiNhan,
      chiIds: g.flatMap((t) => t.chiIds),
      tuDoi: Math.min(...tv.map((m) => m.doi)),
      denDoi: doiCua(tv),
      thanhVien: tv,
      nhan: g[0].phaiNhan
        ? `${g[0].phaiNhan}: các phái nhỏ gộp chung: ${g.map((t) => t.nhan.replace(`${g[0].phaiNhan}: `, '')).join('; ')}`
        : `Các phái nhỏ gộp chung: ${g.map((t) => t.nhan).join('; ')}`,
      tenFile: g[0].phaiNhan
        ? `${g[0].tenFile.split('-').slice(0, 4).join('-')}-cac-phai-nho-gop-chung`
        : `cac-phai-nho-${g.map((t) => t.tenFile).join('-').slice(0, 60).replace(/-$/, '')}`,
      wMm: KHO_TO[0].wMm, hMm: KHO_TO[0].hMm,
    };
    const dau = to.indexOf(g[0]);
    to.splice(dau, 1, gop);
    for (const t of g.slice(1)) to.splice(to.indexOf(t), 1);
  }
}
