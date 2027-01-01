import type { DataWarning, Member } from '../types/genealogy';

const OCR_KEYWORDS = ['MỜ', 'CHƯA CHẮC', 'KIỂM TRA'];

/**
 * Chuẩn viết hoa họ tên: thành viên cập nhật chỉ cần đánh tên thường,
 * app nhận dạng lên phả đồ/bản in thì viết hoa hoàn toàn cả họ và tên.
 * Chuẩn hoá NFC, gộp khoảng trắng thừa, hoa toàn bộ theo locale vi-VN
 * (giữ nguyên dấu).
 */
export function normalizeHoTen(value: unknown): string {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleUpperCase('vi-VN');
}

/** Áp chuẩn hoa họ tên cho một bản ghi người (không đổi dữ liệu khác). */
export function applyHoTenUpper<T extends { ho_ten?: string }>(m: T): T {
  const ho_ten = normalizeHoTen(m.ho_ten);
  return ho_ten === m.ho_ten ? m : { ...m, ho_ten };
}

/**
 * Tên hiển thị khi in (anh chốt 29/12/2026, áp dụng mọi luồng in):
 * - Đời 1–5: bỏ tiền tố xưng hô (Hiển cao/tổ/tỷ…, Tùng…) và chỉ hiện
 *   3 âm tiết cuối, vd "Hiển tằng tổ tỷ Lê Thị Chuông" → "Lê Thị Chuông".
 * - Đời 6+: bỏ tiền tố chính thất/thứ thất/kế thất/thiếp/vợ cả/vợ thứ
 *   (kể cả Hiển/Tùng… như đời đầu) trước họ tên, phần tên còn lại giữ đủ.
 * - Ngoại lệ giữ nguyên: "Lê HVVD", "Lê Hữu vị Vô danh".
 * - Tên dài không có tiền tố xưng hô thì giữ nguyên, không cắt mất chữ
 *   tên thật (vd "Lê Thị Yêm hồi tôn").
 * Chỉ đổi cách hiển thị khi in, không sửa dữ liệu gốc.
 */
export function tenHienThiIn(hoTen: unknown, doi?: number): string {
  const goc = String(hoTen ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!goc) return goc;
  const boDau = (w: string) => w.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const tu = goc.split(' ');
  const kd = tu.map(boDau);
  if (kd.join(' ') === 'le hvvd' || kd.join(' ') === 'le huu vi vo danh') return goc;
  // Từ xưng hô đi sau Hiển/Tùng: cao, tằng, tổ, thúc, cô/cố, tỷ, khảo…
  const xungHo = new Set(['cao', 'tang', 'to', 'thuc', 'co', 'ty', 'khao', 'thiep', 'ke', 'thu', 'chinh', 'that', 'phu', 'mau', 'ba', 'ong']);
  let i = 0;
  let coTienTo = false;
  for (;;) {
    const a = kd[i], b = kd[i + 1];
    if ((a === 'chinh' || a === 'thu' || a === 'ke') && (b === 'that' || b === 'thiep')) { i += 2; coTienTo = true; }
    else if (a === 'thiep' && tu.length - i >= 3) { i += 1; coTienTo = true; }
    else if (a === 'vo' && ['ca', 'thu', 'hai', 'ba', 'tu', 'nam', 'sau', 'bay', 'tam', 'chin', 'muoi'].includes(b ?? '')) {
      i += 2; coTienTo = true;
      if (b === 'thu' && /^\d+$/.test(kd[i] ?? '')) i += 1; // "vợ thứ 2"
    } else if (a === 'hien' || a === 'tung') {
      i += 1; coTienTo = true;
      while (i < tu.length - 2 && xungHo.has(kd[i])) i += 1;
    } else break;
    if (tu.length - i < 2) { i = 0; coTienTo = false; break; } // không cắt còn <2 âm tiết
  }
  let con = tu.slice(i);
  if (coTienTo && (doi ?? 99) <= 5 && con.length > 3) con = con.slice(-3);
  return con.join(' ');
}

/** Bỏ dấu tiếng Việt để tìm kiếm không dấu (dùng chung tìm kiếm chính + đề xuất). */
export function normalizeVi(value: string): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLocaleLowerCase('vi-VN')
    .trim();
}

/**
 * Xếp hạng tìm người: khớp nguyên cụm (kể cả đúng dấu) trước, rồi khớp
 * mọi từ theo thứ tự trong tên, cuối cùng mới khớp từ rời trong hồ sơ.
 * Trả null nếu không khớp. Điểm càng nhỏ càng ưu tiên.
 * Ví dụ "Văn kỷ" -> MẪU VĂN KỶ (đúng dấu) trên MẪU VĂN KỲ,
 * dù bỏ dấu cả hai đều là "van ky".
 */
export function memberSearchScore(member: Member, rawQuery: string): number | null {
  // NFC: bàn phím điện thoại có thể gửi chữ dạng tổ hợp (NFD), tên trong
  // dữ liệu dạng dựng sẵn — không chuẩn hoá thì "Kỷ" không khớp "KỶ".
  const qRaw = String(rawQuery ?? '').normalize('NFC').trim().toLocaleLowerCase('vi-VN');
  const q = normalizeVi(rawQuery);
  if (!q) return null;
  const tokens = q.split(/\s+/).filter(Boolean);
  const nameRaw = String(member.ho_ten ?? '').normalize('NFC').trim().toLocaleLowerCase('vi-VN');
  const name = normalizeVi(member.ho_ten);
  const id = normalizeVi(member.id);
  const haystack = normalizeVi(
    `${member.ho_ten} ${member.biet_danh ?? ''} ${member.id} ${member.nam_sinh} ${member.ngay_gio_am} ${member.dia_chi} ${member.ghi_chu} ${member.noi_an_tang ?? ''}`,
  );
  const nameWordsRaw = nameRaw.split(/\s+/).filter(Boolean);
  const nameWords = name.split(/\s+/).filter(Boolean);
  if (id === q) return 0;
  if (nameRaw === qRaw) return 1;
  // Chỉ ưu tiên đúng dấu khi người gõ có dấu; gõ không dấu ("quy") thì
  // xếp theo đời -> alphabet, không để QUY đời 5 nhảy trên đời 4.
  const hasDiacritics = qRaw !== q;
  // Khớp đúng một từ/cụm trong họ tên đúng dấu (gõ "Kỷ" -> MẪU VĂN KỶ
  // đầu tiên, trên KỲ/KỲ ANH chỉ khớp bỏ dấu/chuỗi con).
  if (hasDiacritics && nameWordsRaw.includes(qRaw)) return 2;
  if (hasDiacritics && nameRaw.includes(qRaw)) return 3;
  // Mọi khớp còn lại trong họ tên (đúng từ bỏ dấu, chuỗi con, nguyên cụm
  // bỏ dấu) cùng một nhóm: sắp đời trước -> sau rồi alphabet, không để
  // đời 4 rơi xuống sau đời 5/6.
  if (nameWords.includes(q) || name.includes(q)) return 5;
  // Lệnh 013: biệt danh ("ông Tư", "Cụ Cả") khớp như họ tên.
  const nick = normalizeVi(member.biet_danh ?? '');
  if (nick && nick.includes(q)) return 5;
  // Mọi từ xuất hiện trong tên theo đúng thứ tự gõ.
  let pos = 0;
  let inOrder = true;
  for (const t of tokens) {
    const idx = name.indexOf(t, pos);
    if (idx === -1) { inOrder = false; break; }
    pos = idx + t.length;
  }
  if (inOrder) return 5;
  // Chỉ khớp qua ghi chú/hồ sơ (vd "vợ của MẪU VĂN KỲ"): điểm cuối,
  // rankMemberSearch sẽ loại khi đã có người khớp trong họ tên.
  if (tokens.every((t) => haystack.includes(t))) return 10;
  return null;
}

/**
 * Tìm + xếp hạng người theo memberSearchScore (khớp nguyên cụm/đúng tên
 * trước nhóm khớp rời). Trong cùng nhóm khớp tương đương: đời trước
 * sang đời sau (doi tăng dần), rồi họ tên theo alphabet tiếng Việt
 * (chốt 13/12/2026).
 */
export function rankMemberSearch(members: Member[], rawQuery: string, limit = 50): Member[] {
  const scored = members
    .map((m) => ({ member: m, score: memberSearchScore(m, rawQuery) }))
    .filter((x): x is { member: Member; score: number } => x.score !== null);
  // Đã có người khớp trong họ tên thì bỏ người chỉ khớp qua ghi chú/hồ sơ
  // (điểm 10) để không chen giữa danh sách sai thứ tự đời.
  const hasNameMatch = scored.some((x) => x.score < 10);
  return scored
    .filter((x) => !hasNameMatch || x.score < 10)
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.member.doi - b.member.doi ||
        a.member.ho_ten.localeCompare(b.member.ho_ten, 'vi'),
    )
    .slice(0, limit)
    .map((x) => x.member);
}

/**
 * Chốt chống nhầm danh tính (sự cố 13/12/2026: thông tin vợ bị ghi vào ô
 * chồng). Trả danh sách thay đổi
 * "danh tính" cần người sửa xác nhận rõ trước khi lưu/gửi:
 * - đổi vai trò hoặc giới tính (bất kỳ lúc nào);
 * - đổi họ tên đồng thời với năm sinh / ngày mất / ngày giỗ.
 * Chỉ sửa dấu/chữ hoa của tên (bỏ dấu so sánh bằng nhau) thì không cảnh báo.
 */
export function identityChangeWarnings(
  original: Member,
  draft: Partial<Record<string, string | number>>,
): string[] {
  const warnings: string[] = [];
  const val = (col: string) => String(draft[col] ?? '').trim();
  const orig = (col: keyof Member) => String(original[col] ?? '').trim();
  if (draft.vai_tro !== undefined && val('vai_tro') !== orig('vai_tro')) {
    warnings.push(`Vai trò: ${orig('vai_tro')} -> ${val('vai_tro')}`);
  }
  if (draft.gioi_tinh !== undefined && val('gioi_tinh') !== orig('gioi_tinh')) {
    warnings.push(`Giới tính: ${orig('gioi_tinh')} -> ${val('gioi_tinh')}`);
  }
  const nameChanged =
    draft.ho_ten !== undefined && normalizeVi(val('ho_ten')) !== normalizeVi(orig('ho_ten'));
  if (nameChanged) {
    const dateCols: Array<[string, string]> = [
      ['nam_sinh', 'Năm sinh'],
      ['ngay_mat', 'Năm mất'],
      ['ngay_gio_am', 'Ngày giỗ'],
    ];
    const changedDates = dateCols.filter(
      ([col]) => draft[col] !== undefined && val(col) !== orig(col as keyof Member),
    );
    if (changedDates.length > 0) {
      warnings.push(`Họ tên: ${normalizeHoTen(orig('ho_ten'))} -> ${normalizeHoTen(val('ho_ten'))}`);
      for (const [col, label] of changedDates) {
        // Lệnh 028: năm sinh, năm mất chỉ hiện năm như khung chi tiết.
        const show = (v: string) => (col === 'nam_sinh' || col === 'ngay_mat' ? chiNam(v) : v);
        warnings.push(`${label}: ${show(orig(col as keyof Member)) || '(trống)'} -> ${show(val(col)) || '(trống)'}`);
      }
    }
  }
  return warnings;
}

/** Lệnh 028 (anh 15/12: "gia phả chỉ quan tâm năm sinh, năm mất và ngày giỗ
 *  thôi"): năm sinh và năm mất chỉ HIỆN năm. "19/8/1903", "19.8.1903",
 *  "1903-08-19", "8/1903" -> "1903"; chỉ có năm -> giữ; chữ khác ("Khoảng
 *  1950"), ngày sai hoặc có thêm chữ -> giữ nguyên như đã nhập.
 *  Chỉ đổi cách hiện, dữ liệu trong DB giữ nguyên (ngày giỗ ở ô riêng). */
export function chiNam(value: unknown): string {
  const t = String(value ?? '').trim();
  if (!t) return '';
  const okDM = (d: number, mo: number) => d >= 1 && d <= 31 && mo >= 1 && mo <= 12;
  let m = t.match(/^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})$/);
  if (m && okDM(Number(m[1]), Number(m[2]))) return m[3];
  m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m && okDM(Number(m[3]), Number(m[2]))) return m[1];
  m = t.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/);
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return m[2];
  return t;
}

/** Lệnh 027 giữ tên cũ; lệnh 028 đổi thành chỉ hiện năm. */
export const formatNamMat = chiNam;

/** Lệnh 028: ô Năm sinh / Năm mất khi nhập mới hoặc sửa chỉ nhận năm 4 chữ số.
 *  Trả câu lỗi, hoặc '' nếu được. Ô trống thì được. */
export function kiemNam(label: string, value: unknown): string {
  const t = String(value ?? '').trim();
  if (!t) return '';
  if (/^\d{4}$/.test(t)) {
    const y = Number(t);
    if (y >= 1000 && y <= new Date().getFullYear() + 1) return '';
  }
  return `${label}: chỉ gõ năm, 4 chữ số, ví dụ 1937. Ngày giỗ âm lịch ghi ở ô Ngày giỗ.`;
}

/** NGÀI ĐẦU HỌ đời 1: tuyệt đối không đổi vai trò/giới tính qua form sửa. */
export function isRootRoleGenderChange(
  original: Member,
  draft: Partial<Record<string, string | number>>,
): boolean {
  if (original.doi !== 1) return false;
  return (
    (draft.vai_tro !== undefined && String(draft.vai_tro).trim() !== original.vai_tro) ||
    (draft.gioi_tinh !== undefined && String(draft.gioi_tinh).trim() !== original.gioi_tinh)
  );
}

export function hasOcrWarningText(ghiChu: string): boolean {
  if (!ghiChu) return false;
  const upper = ghiChu.toLocaleUpperCase('vi-VN');
  return OCR_KEYWORDS.some((kw) => upper.includes(kw));
}

/**
 * A parent (id_bo) is normally an xuat_dinh father. Documented exception:
 * a con_gai mother may be the parent (e.g. D6_069 con nối theo mẹ).
 * Mother-links are valid: no broken-link warning, only the generation check.
 */
export function isMotherLink(parent: Member | undefined): boolean {
  return parent?.vai_tro === 'con_gai';
}

/**
 * Khóa liên động giỗ → đã mất (chốt 13/12/2026): đã điền
 * ngày giỗ thì trạng thái tự chuyển ĐÃ MẤT (huy hiệu M, không tuổi).
 * Không tự chuyển ngược khi xoá giỗ — tránh mất dữ liệu, người nhập tự
 * đổi trạng thái nếu thật sự còn sống.
 */
export function applyGioStatus<T extends { ngay_gio_am?: string | null; trang_thai?: string }>(m: T): T {
  if (String(m.ngay_gio_am || '').trim() && m.trang_thai !== 'da_mat') {
    return { ...m, trang_thai: 'da_mat' as T['trang_thai'] };
  }
  return m;
}

/**
 * Con dâu chưa rõ chồng (chốt 13/12/2026): vai_tro vo_dau, không có
 * id_chong nhưng có id_bo (bố/mẹ đời trước). Hiển thị ô gia đình, nối nhánh
 * từ đời trước theo id_bo, xếp cuối trong anh chị em — không phải thẻ đứt
 * nhánh. Khi rõ chồng thì điền id_chong, tự về ô chồng.
 */
export function isStandaloneDaughterInLaw(m: Member): boolean {
  return m.vai_tro === 'vo_dau' && !String(m.id_chong || '').trim() && Boolean(String(m.id_bo || '').trim());
}

/**
 * Thứ tự vợ của mẹ: wifeId -> { chồng, thứ vợ }. Dùng để gom con theo mẹ:
 * con vợ cả bên trái, con vợ hai tiếp theo… (chốt khi làm Nối chi đơn giản).
 */
export type MotherWifeOrder = Map<string, { husbandId: string; thuTu: number }>;

export function motherWifeOrder(members: Member[]): MotherWifeOrder {
  const order: MotherWifeOrder = new Map();
  for (const m of members) {
    if (m.vai_tro === 'vo_dau' && String(m.id_chong || '').trim()) {
      order.set(m.id, { husbandId: String(m.id_chong).trim(), thuTu: m.thu_tu || 999 });
    }
  }
  return order;
}

/** Hạng mẹ của một người con; chưa gán mẹ / mẹ không phải vợ của bố = chưa rõ. */
function motherRank(m: Member, order?: MotherWifeOrder): number {
  // Bản sao hiển thị khi mẹ bị ẩn: hang_me giữ thứ tự vợ của mẹ (mẹ không
  // còn trong danh sách hiển thị nên motherWifeOrder không thấy mẹ).
  if (typeof m.hang_me === 'number') return m.hang_me;
  if (!order || !m.id_me) return Number.MAX_SAFE_INTEGER;
  const wife = order.get(m.id_me);
  if (!wife || wife.husbandId !== String(m.id_bo || '').trim()) {
    return Number.MAX_SAFE_INTEGER;
  }
  return wife.thuTu;
}

/**
 * Sắp anh chị em (cùng bố) theo order gốc từng mẹ (chốt 02/01/2027,
 * thay quy tắc sắp theo tuổi cũ): gom theo thứ tự vợ của mẹ (con vợ cả
 * trước, con vợ hai sau), trong cùng mẹ tăng dần thu_tu (cột order của
 * Data/dData). Không sắp lại theo năm sinh, không đánh số gộp cả bố.
 * Chưa gán mẹ / mẹ không phải vợ của bố: xếp sau các nhóm mẹ đã rõ,
 * trong nhóm chưa rõ mẹ theo thu_tu. Con dâu chưa rõ chồng cuối cùng.
 * Không truyền `order` thì mọi người cùng hạng mẹ (chỉ so thu_tu) —
 * nơi hiển thị cây/in phải truyền qua siblingComparator(members).
 */
export function compareSiblings(a: Member, b: Member, order?: MotherWifeOrder): number {
  const da = isStandaloneDaughterInLaw(a) ? 1 : 0;
  const db = isStandaloneDaughterInLaw(b) ? 1 : 0;
  if (da !== db) return da - db;
  const ma = motherRank(a, order);
  const mb = motherRank(b, order);
  // Còn người chưa gán mẹ: order đang lưu là dãy giấy gộp cả bố, xếp
  // theo thu_tu để người đã gán mẹ không nhảy lên đầu hàng (nhà ông
  // Ngọ). Gán đủ mẹ cho cả nhà thì tự trở lại gom theo từng mẹ.
  if (order && (ma === Number.MAX_SAFE_INTEGER || mb === Number.MAX_SAFE_INTEGER)) {
    return (a.thu_tu || 999) - (b.thu_tu || 999) || a.id.localeCompare(b.id);
  }
  if (ma !== mb) return ma - mb;
  // Cùng hạng mẹ nhưng khác id_me (vd hai hồ sơ mẹ trùng): gom ổn định
  // theo id_me trước khi xét thu_tu, không trộn hai dãy order vào nhau.
  if (ma !== Number.MAX_SAFE_INTEGER && a.id_me !== b.id_me) {
    return String(a.id_me).localeCompare(String(b.id_me));
  }
  return (a.thu_tu || 999) - (b.thu_tu || 999) || a.id.localeCompare(b.id);
}

const byThuTu = (a: Member, b: Member): number =>
  (a.thu_tu || 999) - (b.thu_tu || 999) || a.id.localeCompare(b.id);

/**
 * Thứ tự gốc (cột `order` của Data/dData, lưu vào thu_tu): order đánh
 * theo từng mẹ (con vợ cả 1..N, con vợ hai 1..M), không đánh gộp cả bố
 * và không sắp lại theo tuổi. Chi tiết người căn cứ đúng order này:
 * gom theo thứ tự vợ của mẹ, trong mẹ tăng dần order.
 */
export function originalOrderComparator(members: Member[]): (a: Member, b: Member) => number {
  const order = motherWifeOrder(members);
  // Nhà còn người chưa gán mẹ: thu_tu là dãy giấy gộp cả bố (xếp theo
  // thu_tu); nhà gán đủ mẹ: gom theo thứ tự vợ, order từng mẹ riêng.
  const nhaChuaDuMe = new Set<string>();
  for (const m of members) {
    if ((m.vai_tro === 'xuat_dinh' || m.vai_tro === 'con_gai') && m.id_bo && motherRank(m, order) === Number.MAX_SAFE_INTEGER) {
      nhaChuaDuMe.add(String(m.id_bo).trim());
    }
  }
  return (a, b) => {
    const da = isStandaloneDaughterInLaw(a) ? 1 : 0;
    const db = isStandaloneDaughterInLaw(b) ? 1 : 0;
    if (da !== db) return da - db;
    if (a.id_bo && a.id_bo === b.id_bo && nhaChuaDuMe.has(String(a.id_bo).trim())) return byThuTu(a, b);
    const ma = motherRank(a, order);
    const mb = motherRank(b, order);
    if (ma !== mb) return ma - mb;
    if (ma !== Number.MAX_SAFE_INTEGER && a.id_me !== b.id_me) {
      return String(a.id_me).localeCompare(String(b.id_me));
    }
    return byThuTu(a, b);
  };
}

/**
 * Thứ tự một hàng con (cùng id_bo): gom theo mẹ theo thứ tự vợ, trong
 * mẹ tăng dần order gốc thu_tu; chưa rõ mẹ xếp sau; con dâu chưa rõ
 * chồng cuối hàng. Không sắp theo tuổi.
 */
function orderedKids(kids: Member[], order: MotherWifeOrder): Member[] {
  const numbered = kids.filter((m) => m.vai_tro === 'xuat_dinh' || m.vai_tro === 'con_gai');
  const standalone = kids.filter((m) => isStandaloneDaughterInLaw(m)).sort(byThuTu);
  if (numbered.some((m) => motherRank(m, order) === Number.MAX_SAFE_INTEGER)) {
    return [[...numbered].sort(byThuTu), standalone].flat();
  }
  const groups = new Map<string, Member[]>();
  for (const k of numbered) {
    const key = `${motherRank(k, order)}|${k.id_me || ''}`;
    const list = groups.get(key) ?? [];
    list.push(k);
    groups.set(key, list);
  }
  const sorted = [...groups.entries()]
    .sort((a, b) => Number(a[0].split('|')[0]) - Number(b[0].split('|')[0]) || a[0].localeCompare(b[0]))
    .flatMap(([, group]) => [...group].sort(byThuTu));
  return [...sorted, ...standalone];
}

function kidsByFather(members: Member[]): Map<string, Member[]> {
  const byFather = new Map<string, Member[]>();
  for (const m of members) {
    if (m.vai_tro === 'con_re') continue; // con rể nối theo vợ, không theo bố
    const fatherId = String(m.id_bo || '').trim();
    if (!fatherId) continue;
    const list = byFather.get(fatherId) ?? [];
    list.push(m);
    byFather.set(fatherId, list);
  }
  return byFather;
}

/**
 * Comparator anh chị em xét theo từng nhà (cùng id_bo) để thứ tự ổn
 * định đúng quy tắc chung. Ngoài cùng nhà thì so cặp như cũ.
 */
export function siblingComparator(members: Member[]): (a: Member, b: Member) => number {
  const order = motherWifeOrder(members);
  const position = new Map<string, number>();
  for (const kids of kidsByFather(members).values()) {
    orderedKids(kids, order).forEach((m, i) => position.set(m.id, i));
  }
  return (a, b) => {
    const fatherA = String(a.id_bo || '').trim();
    if (fatherA && fatherA === String(b.id_bo || '').trim()) {
      const pa = position.get(a.id);
      const pb = position.get(b.id);
      if (pa !== undefined && pb !== undefined && pa !== pb) return pa - pb;
    }
    return compareSiblings(a, b, order);
  };
}

/**
 * Chuẩn hoá nhãn Thứ cho bản sao hiển thị cây/in: đánh lại 1..N trong
 * từng nhóm mẹ theo order gốc (con vợ cả 1..N, con vợ hai 1..M riêng),
 * không đánh gộp cả bố và không sửa dữ liệu gốc. Tính trên toàn bộ
 * danh sách nên người bị ẩn vẫn giữ chỗ. Vợ giữ thứ vợ, người không
 * có bố giữ nguyên; con dâu chưa rõ chồng xếp sau dãy con của bố.
 */
export function normalizeSiblingThuTu(members: Member[]): Member[] {
  const order = motherWifeOrder(members);
  const thuTu = new Map<string, number>();
  for (const kids of kidsByFather(members).values()) {
    const ordered = orderedKids(kids, order);
    const count = new Map<string, number>();
    const numberedCount = ordered.filter((m) => !isStandaloneDaughterInLaw(m)).length;
    let dauRank = 0;
    for (const m of ordered) {
      if (isStandaloneDaughterInLaw(m)) {
        dauRank += 1;
        thuTu.set(m.id, numberedCount + dauRank);
        continue;
      }
      const chuaDuMe = ordered.some((x) => !isStandaloneDaughterInLaw(x) && motherRank(x, order) === Number.MAX_SAFE_INTEGER);
      const key = chuaDuMe ? '' : String(m.id_me || '');
      const n = (count.get(key) ?? 0) + 1;
      count.set(key, n);
      thuTu.set(m.id, n);
    }
  }
  if (thuTu.size === 0) return members;
  let changed = false;
  const next = members.map((m) => {
    const t = thuTu.get(m.id);
    if (t !== undefined && t !== m.thu_tu) {
      changed = true;
      return { ...m, thu_tu: t };
    }
    return m;
  });
  return changed ? next : members;
}

/** Con thuộc dãy thứ tự anh chị em (suất đinh/con gái nối theo id_bo). */
function isNumberedChild(m: Member): boolean {
  return (m.vai_tro === 'xuat_dinh' || m.vai_tro === 'con_gai') && Boolean(String(m.id_bo || '').trim());
}

export interface SiblingOrderShiftResult {
  /** Toàn bộ danh sách sau khi dịch thứ tự (giữ thứ tự mảng đầu vào). */
  members: Member[];
  /**
   * Các hàng cần ghi: mọi hàng trong updatedRows (thu_tu có thể đã được
   * chuẩn hoá) + anh chị em cũ bị dịch thu_tu. Hàng bị dịch giữ nguyên
   * version cũ — điểm chốt ghi tự tăng version + ghi nhật ký thu_tu.
   */
  changedRows: Member[];
}

/**
 * Chèn/dịch thứ tự anh chị em (chốt 13/12/2026):
 * thêm/chèn con ở Thứ N thì anh chị em cũ có thu_tu >= N lần lượt +1
 * (vd thêm con Thứ 1 thì con Thứ 1 cũ thành Thứ 2, các con sau +1), không trùng,
 * không hở. Sửa thu_tu một người cũng dịch các anh chị em liên quan;
 * chuyển nhà (đổi id_bo) đóng hở ở nhà cũ, chèn vào nhà mới; xoá người
 * (deletedIds) đóng hở. Con dâu chưa rõ chồng luôn xếp cuối dãy.
 * Vợ (vo_dau có id_chong) không thuộc dãy này — thu_tu của vợ là thứ vợ.
 */
export function applySiblingOrderShift(
  prevMembers: Member[],
  updatedRows: Member[],
  deletedIds: string[] = [],
): SiblingOrderShiftResult {
  const deleted = new Set(deletedIds);
  const prevById = new Map(prevMembers.map((m) => [m.id, m]));
  const updatedById = new Map(updatedRows.map((m) => [m.id, m]));
  const inputIndex = new Map(updatedRows.map((m, i) => [m.id, i]));

  // Danh sách cuối dự kiến (trước khi dịch thu_tu).
  const nextById = new Map<string, Member>();
  for (const m of prevMembers) {
    if (!deleted.has(m.id)) nextById.set(m.id, updatedById.get(m.id) ?? m);
  }
  for (const m of updatedRows) {
    if (!deleted.has(m.id)) nextById.set(m.id, m);
  }

  // Các nhóm bị ảnh hưởng: (id_bo, id_me) cũ + mới của hàng sắp ghi/xoá.
  // Order gốc đánh theo từng mẹ nên dịch thứ tự chỉ trong cùng mẹ,
  // không đánh số lại gộp cả bố (con vợ hai giữ order 1..M riêng).
  const groupKey = (m: Member): string =>
    `${String(m.id_bo).trim()}|${isStandaloneDaughterInLaw(m) ? '__dau__' : String(m.id_me || '').trim()}`;
  const affectedFathers = new Set<string>();
  const noteFather = (m: Member | undefined) => {
    if (m && (isNumberedChild(m) || isStandaloneDaughterInLaw(m))) {
      affectedFathers.add(groupKey(m));
      // Dãy con đổi thì con dâu chưa rõ chồng cùng bố cũng dịch theo cuối dãy.
      affectedFathers.add(`${String(m.id_bo).trim()}|__dau__`);
    }
  };
  for (const row of updatedRows) {
    noteFather(prevById.get(row.id));
    noteFather(row);
  }
  for (const id of deleted) noteFather(prevById.get(id));

  const assignedThuTu = new Map<string, number>();

  for (const fatherId of affectedFathers) {
    const prevKids = prevMembers
      .filter((m) => !deleted.has(m.id) && (isNumberedChild(m) || isStandaloneDaughterInLaw(m)) && groupKey(m) === fatherId)
      .sort((a, b) => (a.thu_tu || 999) - (b.thu_tu || 999) || a.id.localeCompare(b.id));
    const finalKids = [...nextById.values()].filter(
      (m) => (isNumberedChild(m) || isStandaloneDaughterInLaw(m)) && groupKey(m) === fatherId,
    );
    const finalIds = new Set(finalKids.map((m) => m.id));

    // Hàng "chèn chủ động": người mới, hoặc đổi thu_tu / id_bo / vai_tro.
    const isExplicit = (m: Member): boolean => {
      if (!updatedById.has(m.id)) return false;
      const prev = prevById.get(m.id);
      if (!prev) return true;
      return (
        prev.thu_tu !== m.thu_tu ||
        String(prev.id_bo || '').trim() !== String(m.id_bo || '').trim() ||
        String(prev.id_me || '').trim() !== String(m.id_me || '').trim() ||
        prev.vai_tro !== m.vai_tro
      );
    };

    // Giữ nguyên vị trí tương đối của anh chị em không chèn chủ động,
    // rồi chèn hàng chủ động vào đúng Thứ N (dịch người cũ +1). Hàng
    // nền sắp theo order gốc trong nhóm mẹ này.
    const bySiblingOrder = originalOrderComparator([...nextById.values()]);
    const ordered: Member[] = prevKids
      .filter((m) => finalIds.has(m.id) && !isExplicit(nextById.get(m.id)!))
      .map((m) => nextById.get(m.id)!)
      .sort(bySiblingOrder);
    const explicit = finalKids
      .filter(isExplicit)
      .sort(
        (a, b) =>
          (a.thu_tu || 999) - (b.thu_tu || 999) ||
          (inputIndex.get(a.id) ?? 0) - (inputIndex.get(b.id) ?? 0),
      );
    const coXoaTrongNhom = [...deleted].some((id) => {
      const prev = prevById.get(id);
      return prev && (isNumberedChild(prev) || isStandaloneDaughterInLaw(prev)) && groupKey(prev) === fatherId;
    });
    // Người rời nhóm (đổi bố/mẹ/vai trò) cũng là biến động: nhà cũ phải
    // đóng hở như khi xoá. Nhóm con dâu chưa rõ chồng dịch theo khi dãy
    // con cùng bố thêm/bớt người.
    const coRoiNhom = updatedRows.some((row) => {
      const prev = prevById.get(row.id);
      return prev && (isNumberedChild(prev) || isStandaloneDaughterInLaw(prev)) &&
        groupKey(prev) === fatherId && groupKey(row) !== fatherId;
    });
    const laNhomDau = fatherId.endsWith('|__dau__');
    const boCuaNhom = fatherId.slice(0, fatherId.lastIndexOf('|'));
    const coBienDongCungBo = laNhomDau && (
      updatedRows.some((row) => {
        const prev = prevById.get(row.id);
        return [prev, row].some((m) => m && isNumberedChild(m) && String(m.id_bo).trim() === boCuaNhom) &&
          (!prev || isExplicit(row));
      }) ||
      [...deleted].some((id) => {
        const prev = prevById.get(id);
        return prev && isNumberedChild(prev) && String(prev.id_bo).trim() === boCuaNhom;
      })
    );
    const coBienDongNhom = coXoaTrongNhom || coRoiNhom || coBienDongCungBo;
    // Không ai đổi thứ tự/nhà/vai trò và không xoá ai trong nhóm thì
    // giữ nguyên thu_tu từng người: sửa năm sinh/ghi chú không được
    // đánh số lại cả nhà (đóng hở order gốc, đóng dấu dãy đang sai).
    if (explicit.length === 0 && !coBienDongNhom) continue;
    // Nhập file: người đã có mang order tuyệt đối ghi rõ trong file
    // (order/_ORDER/Thứ tự) thì ghi đúng số gốc đó, người còn lại giữ
    // nguyên số đang đúng — không chèn/dịch như sửa tay Thứ N, không
    // đóng hở làm mất order nguồn.
    if (
      explicit.length > 0 &&
      !coBienDongNhom &&
      explicit.every((m) => prevById.has(m.id) && m.thu_tu_tu_file)
    ) {
      for (const m of explicit) assignedThuTu.set(m.id, Math.max(1, Math.trunc(m.thu_tu) || 1));
      continue;
    }
    // Chèn theo khối cùng Thứ N: nhập hàng loạt có thể có nhiều người
    // cùng thu_tu (vd chưa rõ mẹ, order trùng giữa các mẹ) — chèn từng
    // người một tại cùng vị trí sẽ đảo ngược thứ tự trong file.
    for (let i = 0; i < explicit.length;) {
      const thu = Math.trunc(explicit[i].thu_tu) || ordered.length + 1;
      let j = i + 1;
      while (j < explicit.length && (Math.trunc(explicit[j].thu_tu) || 0) === thu) j++;
      const pos = Math.min(Math.max(thu, 1), ordered.length + 1);
      ordered.splice(pos - 1, 0, ...explicit.slice(i, j));
      i = j;
    }
    // Người còn lại (vd dữ liệu cũ chưa có trong prevKids vì đổi vai trò
    // mà không qua updatedRows) xếp cuối theo thu_tu hiện có.
    const placed = new Set(ordered.map((m) => m.id));
    for (const kid of finalKids
      .filter((m) => !placed.has(m.id))
      .sort(bySiblingOrder)) {
      ordered.push(kid);
    }
    // Con dâu chưa rõ chồng xếp sau dãy con của cùng bố.
    const dauOffset = ordered.some((m) => isStandaloneDaughterInLaw(m))
      ? [...nextById.values()].filter(
          (m) => isNumberedChild(m) && String(m.id_bo).trim() === String(ordered[0]?.id_bo || '').trim(),
        ).length
      : 0;
    // Nhóm mẹ hoàn toàn mới (nhập mới/thay toàn bộ, chưa có ai trong
    // nhóm): giữ nguyên order gốc trong file, kể cả hở số — không tự
    // đánh lại 1..N làm mất order nguồn. Chỉ khi đã có người cũ trong
    // nhóm mới dịch/đóng hở thành dãy liên tục.
    const nhomMoiHoanToan =
      prevKids.length === 0 &&
      finalKids.length > 0 &&
      finalKids.every((m) => isExplicit(m)) &&
      !finalKids.some((m) => isStandaloneDaughterInLaw(m));
    if (nhomMoiHoanToan) {
      for (const m of finalKids) assignedThuTu.set(m.id, Math.max(1, Math.trunc(m.thu_tu) || 1));
    } else {
      ordered.forEach((m, i) => assignedThuTu.set(m.id, dauOffset + i + 1));
    }
  }

  const changedById = new Map<string, Member>();
  const members: Member[] = [];
  const seen = new Set<string>();
  const pushMember = (m: Member) => {
    if (seen.has(m.id) || deleted.has(m.id)) return;
    seen.add(m.id);
    const assigned = assignedThuTu.get(m.id);
    const final = assigned !== undefined && assigned !== m.thu_tu ? { ...m, thu_tu: assigned } : m;
    members.push(final);
    if (updatedById.has(m.id) || final !== m) changedById.set(m.id, final);
  };
  for (const m of prevMembers) pushMember(nextById.get(m.id) ?? m);
  for (const m of updatedRows) pushMember(nextById.get(m.id) ?? m);

  return { members, changedRows: [...changedById.values()] };
}


/**
 * Sắp xếp thứ tự vợ (anh Hán 16/12/2026): vợ có id_chong dùng thu_tu làm
 * thứ vợ. Khi một vợ đổi thu_tu/chồng, chèn vợ đó vào vị trí mới và dịch
 * các vợ còn lại, chuẩn hoá 1..N, không trùng/hở, không đổi ID/id_me.
 */
export function applyWifeOrderShift(
  prevMembers: Member[],
  updatedRows: Member[],
): SiblingOrderShiftResult {
  const prevById = new Map(prevMembers.map((m) => [m.id, m]));
  const updatedById = new Map(updatedRows.map((m) => [m.id, m]));
  const nextById = new Map<string, Member>();
  for (const m of prevMembers) nextById.set(m.id, updatedById.get(m.id) ?? m);
  for (const m of updatedRows) nextById.set(m.id, m);
  const husbands = new Set<string>();
  const note = (m?: Member) => {
    if (m?.vai_tro === 'vo_dau' && String(m.id_chong || '').trim()) husbands.add(String(m.id_chong).trim());
  };
  for (const row of updatedRows) { note(prevById.get(row.id)); note(row); }
  const assigned = new Map<string, number>();
  for (const husbandId of husbands) {
    const prevWives = prevMembers
      .filter((m) => m.vai_tro === 'vo_dau' && String(m.id_chong || '').trim() === husbandId)
      .sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));
    const finalWives = [...nextById.values()].filter(
      (m) => m.vai_tro === 'vo_dau' && String(m.id_chong || '').trim() === husbandId,
    );
    const finalIds = new Set(finalWives.map((m) => m.id));
    const isExplicit = (m: Member) => {
      if (!updatedById.has(m.id)) return false;
      const prev = prevById.get(m.id);
      return !prev || prev.thu_tu !== m.thu_tu || String(prev.id_chong || '') !== String(m.id_chong || '') || prev.vai_tro !== m.vai_tro;
    };
    const ordered = prevWives.filter((m) => finalIds.has(m.id) && !isExplicit(nextById.get(m.id)!));
    const explicit = finalWives.filter(isExplicit).sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));
    if (explicit.length === 0) continue;
    // Cả nhóm vợ mới hoàn toàn (thay toàn bộ/nhập chi mới): giữ nguyên
    // thứ vợ ghi trong file, kể cả hở số, không đóng hở đánh lại.
    if (prevWives.length === 0) {
      for (const m of finalWives) assigned.set(m.id, Math.max(1, Math.trunc(m.thu_tu) || 1));
      continue;
    }
    if (explicit.every((m) => prevById.has(m.id) && m.thu_tu_tu_file)) {
      for (const m of explicit) assigned.set(m.id, Math.max(1, Math.trunc(m.thu_tu) || 1));
      continue;
    }
    for (const wife of explicit) {
      const pos = Math.min(Math.max(Math.trunc(wife.thu_tu) || ordered.length + 1, 1), ordered.length + 1);
      ordered.splice(pos - 1, 0, wife);
    }
    const placed = new Set(ordered.map((m) => m.id));
    for (const wife of finalWives.filter((m) => !placed.has(m.id)).sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id))) ordered.push(wife);
    ordered.forEach((m, i) => assigned.set(m.id, i + 1));
  }
  const changedById = new Map<string, Member>();
  const members: Member[] = [];
  const seen = new Set<string>();
  const push = (m: Member) => {
    if (seen.has(m.id)) return;
    seen.add(m.id);
    const a = assigned.get(m.id);
    const final = a !== undefined && a !== m.thu_tu ? { ...m, thu_tu: a } : m;
    members.push(final);
    if (updatedById.has(m.id) || final !== m) changedById.set(m.id, final);
  };
  for (const m of prevMembers) push(nextById.get(m.id) ?? m);
  for (const m of updatedRows) push(nextById.get(m.id) ?? m);
  return { members, changedRows: [...changedById.values()] };
}

// ---------------------------------------------------------------------------
// Ký hiệu gia phả (chốt 11/12/2026, theo đề xuất của cháu trong họ; anh sửa
// 11/12 13:45: bỏ chữ "Đã mất" trên thẻ, thay bằng M cho mọi người đã mất;
// hoa con gái đổi trắng → xanh):
//   M  = đã mất (mọi người đã mất, 74 người)
//   ✿ đỏ  = con dâu (vo_dau, 92 người)   |   ✿ xanh = con gái (con_gai, 135 người)
//   ★ đỏ  = con trưởng (con trai có thu_tu nhỏ nhất trong các con trai của bố, 79 người)
//   ★ viền vàng = đích tôn (con trưởng mà bố cũng là con trưởng, 32 người)
//   ?  = chưa xác minh (cột chua_xac_minh; mặc định đời 1–3)
// M / hoa / sao tính tự động từ dữ liệu sẵn có; chỉ "?" là cờ nhập tay.
// ---------------------------------------------------------------------------

export interface PersonSymbols {
  /** Đã mất → ký hiệu M (thay chữ "Đã mất" trên thẻ, theo yêu cầu anh 11/12 13:45). */
  isDeceased: boolean;
  /** 'red' = con dâu (vo_dau), 'blue' = con gái (con_gai), null = không phải. */
  flower: 'red' | 'blue' | null;
  /** Con trưởng (con trai đầu của bố). */
  isEldestSon: boolean;
  /** Đích tôn (con trưởng của một con trưởng). */
  isDirectGrandson: boolean;
  /** Chưa xác minh → dấu "?". */
  needsVerification: boolean;
}

/** Tính 1 lần cho cả cây: tập ID con trưởng + tập ID đích tôn. */
export function computeEldestSonIds(members: Member[]): {
  eldestSonIds: Set<string>;
  directGrandsonIds: Set<string>;
} {
  const kidsByFather = new Map<string, Member[]>();
  for (const m of members) {
    if (!m.id_bo) continue;
    const list = kidsByFather.get(m.id_bo);
    if (list) list.push(m);
    else kidsByFather.set(m.id_bo, [m]);
  }
  const eldestSonIds = new Set<string>();
  const bySiblingOrder = siblingComparator(members);
  for (const kids of kidsByFather.values()) {
    // Con trưởng = con trai đầu tiên theo thứ tự hiển thị (nhóm mẹ vợ cả
    // trước, trong mẹ theo thu_tu/tuổi), không chỉ thu_tu thô.
    const sons = kids.filter((k) => k.vai_tro === 'xuat_dinh' && k.gioi_tinh === 'Nam').sort(bySiblingOrder);
    if (sons.length > 0) eldestSonIds.add(sons[0].id);
  }
  const directGrandsonIds = new Set<string>();
  for (const id of eldestSonIds) {
    const m = members.find((x) => x.id === id);
    if (m && m.id_bo && eldestSonIds.has(m.id_bo)) directGrandsonIds.add(id);
  }
  return { eldestSonIds, directGrandsonIds };
}

export function getPersonSymbols(
  member: Member,
  eldestSonIds: Set<string>,
  directGrandsonIds: Set<string>,
): PersonSymbols {
  return {
    isDeceased: member.trang_thai === 'da_mat',
    flower:
      member.vai_tro === 'vo_dau' ? 'red' : member.vai_tro === 'con_gai' ? 'blue' : null,
    isEldestSon: eldestSonIds.has(member.id),
    isDirectGrandson: directGrandsonIds.has(member.id),
    needsVerification: member.chua_xac_minh === true,
  };
}

/** Dòng năm gọn (chỉ năm, không ngày/tháng) cho hàng vợ trên ô cây: dòng dưới
 *  của vợ đã có huy hiệu ký hiệu nên khoảng năm đầy đủ (vd "1946–6/8/1979")
 *  không còn chỗ và bị cắt "...". Ngày/tháng đầy đủ vẫn xem được trong bảng
 *  chi tiết. Chuẩn hiển thị của anh: "dưới là năm sinh năm mất" (11/12).
 *  Người đã mất chỉ có năm sinh thì hiện "YYYY–" (dấu gạch ngang mở); trạng
 *  thái đã mất đã có huy hiệu M trên dòng tên nên không ghi thêm chữ. */
export function lifeTextYearsOnly(m: Member, withAge = false): string {
  const yearOf = (v: string): string => {
    const match = String(v || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/);
    return match ? match[1] : '';
  };
  const yB = yearOf(m.nam_sinh);
  const yM = yearOf(m.ngay_mat);
  if (yB && yM) return `${yB}–${yM}`;
  if (yB) {
    if (m.trang_thai === 'da_mat') return `${yB}–`;
    const age = new Date().getFullYear() - Number(yB);
    return withAge && age >= 0 ? `Sinh: ${yB} (${age} tuổi)` : `Sinh: ${yB}`;
  }
  if (yM) return `Mất: ${yM}`;
  return '';
}
/** Chú giải ký hiệu dùng chung cho cây + bản in. */
export const SYMBOL_LEGEND: { symbol: string; label: string; cls?: string }[] = [
  { symbol: 'M', label: 'Đã mất', cls: 'text-amber-300' },
  { symbol: '★', label: 'Sao đỏ — Con trưởng / Đích tôn (đích tôn: viền vàng)', cls: 'text-red-400' },
  { symbol: '✿', label: 'Hoa đỏ — Con dâu', cls: 'text-red-400' },
  { symbol: '✿', label: 'Hoa xanh — Con gái', cls: 'text-sky-400' },
  { symbol: '?', label: 'Chưa xác minh — cần các cụ xác nhận', cls: 'text-amber-300' },
];

export function detectDataWarnings(members: Member[]): DataWarning[] {
  const byId = new Map(members.map((m) => [m.id, m]));
  const warnings: DataWarning[] = [];

  for (const m of members) {
    // 1. Đứt đường dẫn (Broken links)
    if (m.vai_tro === 'vo_dau') {
      if (!m.id_chong && isStandaloneDaughterInLaw(m)) {
        // Con dâu chưa rõ chồng nối theo id_bo: hợp lệ, không cảnh báo đứt nhánh.
      } else if (!m.id_chong) {
        warnings.push({
          id: `missing-husband-${m.id}`,
          category: 'broken_link',
          memberId: m.id,
          memberName: m.ho_ten,
          doi: m.doi,
          vaiTro: m.vai_tro,
          message: `Thẻ Vợ / Con dâu chưa nối chồng.`,
        });
      } else {
        const husband = byId.get(m.id_chong);
        if (!husband) {
          warnings.push({
            id: `broken-husband-${m.id}`,
            category: 'broken_link',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Mã chồng "người thân" không tồn tại trong danh sách.`,
          });
        } else if (husband.vai_tro !== 'xuat_dinh') {
          warnings.push({
            id: `wrong-husband-${m.id}`,
            category: 'broken_link',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Mã chồng "người thân" (người thân) không phải thẻ Suất đinh.`,
          });
        } else if (husband.doi !== m.doi) {
          warnings.push({
            id: `generation-wife-${m.id}`,
            category: 'generation_mismatch',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Đời vợ (Đời ${m.doi}) lệch với Đời chồng ${husband.ho_ten} (Đời ${husband.doi}).`,
          });
        }
      }
    }

    if (m.vai_tro === 'con_re') {
      // Con rể: id_chong = mã vợ (con_gai cùng đời); không cần bố/mẹ.
      if (!m.id_chong) {
        warnings.push({
          id: `missing-wife-${m.id}`,
          category: 'broken_link',
          memberId: m.id,
          memberName: m.ho_ten,
          doi: m.doi,
          vaiTro: m.vai_tro,
          message: `Thẻ Con rể chưa nối vợ (con gái trong họ).`,
        });
      } else {
        const wife = byId.get(m.id_chong);
        if (!wife) {
          warnings.push({
            id: `broken-wife-${m.id}`,
            category: 'broken_link',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Mã vợ của con rể không tồn tại trong danh sách.`,
          });
        } else if (wife.vai_tro !== 'con_gai') {
          warnings.push({
            id: `wrong-wife-${m.id}`,
            category: 'broken_link',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Vợ của con rể (${wife.ho_ten}) không phải thẻ Con gái trong họ.`,
          });
        } else if (wife.doi !== m.doi) {
          warnings.push({
            id: `generation-son-in-law-${m.id}`,
            category: 'generation_mismatch',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Đời con rể (Đời ${m.doi}) lệch với Đời vợ ${wife.ho_ten} (Đời ${wife.doi}).`,
          });
        }
      }
    }

    if (m.vai_tro !== 'vo_dau' && m.vai_tro !== 'con_re') {
      if (m.id_bo) {
        const father = byId.get(m.id_bo);
        if (!father) {
          warnings.push({
            id: `broken-father-${m.id}`,
            category: 'broken_link',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Người thân đã chọn không tồn tại hoặc không đúng vai trò.`,
          });
        } else if (father.vai_tro !== 'xuat_dinh' && !isMotherLink(father)) {
          warnings.push({
            id: `wrong-father-${m.id}`,
            category: 'broken_link',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Người thân đã chọn không tồn tại hoặc không đúng vai trò.`,
          });
        } else if (father.doi !== m.doi - 1) {
          warnings.push({
            id: `generation-father-${m.id}`,
            category: 'generation_mismatch',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Đời con (Đời ${m.doi}) ≠ Đời bố ${father.ho_ten} + 1 (chuẩn là Đời ${father.doi + 1}).`,
          });
        }
      }
    }

    // 1b. Mẹ (id_me): sai mã / sai vai trò / lệch đời = cảnh báo đứt đường dẫn;
    // mẹ không phải vợ của bố chỉ cảnh báo (không chặn lưu).
    if (m.id_me && m.vai_tro !== 'con_re') {
      const mother = byId.get(m.id_me);
      if (!mother) {
        warnings.push({
          id: `broken-mother-${m.id}`,
          category: 'broken_link',
          memberId: m.id,
          memberName: m.ho_ten,
          doi: m.doi,
          vaiTro: m.vai_tro,
          message: `Người thân đã chọn không tồn tại hoặc không đúng vai trò.`,
        });
      } else if (mother.vai_tro === 'vo_dau') {
        if (mother.doi !== m.doi - 1) {
          warnings.push({
            id: `generation-mother-${m.id}`,
            category: 'generation_mismatch',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Đời con (Đời ${m.doi}) ≠ Đời mẹ ${mother.ho_ten} + 1 (chuẩn là Đời ${mother.doi + 1}).`,
          });
        } else if (!m.id_bo || mother.id_chong !== m.id_bo) {
          warnings.push({
            id: `mother-not-father-wife-${m.id}`,
            category: 'broken_link',
            memberId: m.id,
            memberName: m.ho_ten,
            doi: m.doi,
            vaiTro: m.vai_tro,
            message: `Mẹ ${mother.ho_ten} không phải vợ của bố — kiểm tra lại gán mẹ.`,
          });
        }
      } else if (!(mother.vai_tro === 'con_gai' && m.id_bo === mother.id)) {
        warnings.push({
          id: `wrong-mother-${m.id}`,
          category: 'broken_link',
          memberId: m.id,
          memberName: m.ho_ten,
          doi: m.doi,
          vaiTro: m.vai_tro,
          message: `Người thân đã chọn không tồn tại hoặc không đúng vai trò.`,
        });
      }
    }

    // 2. Cảnh báo OCR
    if (hasOcrWarningText(m.ghi_chu)) {
      warnings.push({
        id: `ocr-${m.id}`,
        category: 'ocr_warning',
        memberId: m.id,
        memberName: m.ho_ten,
        doi: m.doi,
        vaiTro: m.vai_tro,
        message: `Ghi chú chứa từ khóa cảnh báo OCR ("MỜ" / "CHƯA CHẮC" / "KIỂM TRA"), cần xác minh lại.`,
      });
    }
  }

  return warnings;
}

export function validateNewMember(
  members: Member[],
  data: {
    ho_ten: string;
    vai_tro: string;
    gioi_tinh: string;
    doi: number;
    id_bo: string;
    id_chong: string;
    thu_tu: number | null;
  },
): { ok: boolean; error?: string } {
  const byId = new Map(members.map((m) => [m.id, m]));
  if (!data.ho_ten.trim()) return { ok: false, error: 'Họ và tên không được để trống.' };
  if (data.vai_tro === 'vo_dau' && !data.id_chong.trim() && data.id_bo.trim()) {
    // Con dâu chưa rõ chồng: nối theo bố/mẹ đời trước (id_bo), đời = đời bố + 1.
    const father = byId.get(data.id_bo.trim());
    if (!father) return { ok: false, error: `Người thân đã chọn không tồn tại.` };
    if (father.vai_tro !== 'xuat_dinh' && !isMotherLink(father)) {
      return { ok: false, error: 'Bố của con dâu phải là người Suất đinh (hoặc mẹ nối theo mẹ).' };
    }
    if (father.doi !== data.doi - 1) {
      return { ok: false, error: `Đời con dâu phải bằng Đời bố + 1 (${father.ho_ten}, Đời ${father.doi} → Đời ${father.doi + 1}).` };
    }
  } else if (data.vai_tro === 'con_re') {
    // Con rể: id_chong lưu mã vợ (con_gai cùng đời), không cần bố.
    if (!data.id_chong.trim()) {
      return { ok: false, error: 'Con rể bắt buộc phải chọn vợ (con gái trong họ).' };
    }
    const wife = byId.get(data.id_chong.trim());
    if (!wife) return { ok: false, error: 'Người thân đã chọn không tồn tại.' };
    if (wife.vai_tro !== 'con_gai') {
      return { ok: false, error: 'Vợ của con rể phải là con gái trong họ.' };
    }
    if (wife.doi !== data.doi) {
      return { ok: false, error: `Đời của con rể phải bằng Đời của vợ (${wife.ho_ten}, Đời ${wife.doi}).` };
    }
  } else if (data.vai_tro === 'vo_dau') {
    if (!data.id_chong.trim()) {
      return { ok: false, error: 'Vợ / Con dâu bắt buộc phải chọn chồng, hoặc chọn bố chồng nếu chưa rõ chồng.' };
    }
    const husband = byId.get(data.id_chong.trim());
    if (!husband) {
      return { ok: false, error: `Người thân đã chọn không tồn tại.` };
    }
    if (husband.vai_tro !== 'xuat_dinh') {
      return { ok: false, error: 'Chồng phải là suất đinh.' };
    }
    if (husband.doi !== data.doi) {
      return {
        ok: false,
        error: `Đời của vợ phải bằng Đời của chồng (${husband.ho_ten}, Đời ${husband.doi}).`,
      };
    }
  } else {
    if (!data.id_bo.trim()) {
      return { ok: false, error: 'Suất đinh / Con gái bắt buộc phải nối bố/mẹ.' };
    }
    const father = byId.get(data.id_bo.trim());
    if (!father) {
      return { ok: false, error: `Người thân đã chọn không tồn tại.` };
    }
    if (father.vai_tro !== 'xuat_dinh' && !isMotherLink(father)) {
      return { ok: false, error: 'Bố phải là suất đinh (hoặc mẹ, trong trường hợp nối theo mẹ đã xác nhận).' };
    }
    if (father.doi !== data.doi - 1) {
      return {
        ok: false,
        error: `Đời của con phải bằng Đời bố + 1 (${father.ho_ten}, Đời ${father.doi} → con phải là Đời ${father.doi + 1}).`,
      };
    }
  }
  if (data.vai_tro === 'xuat_dinh' && data.gioi_tinh !== 'Nam') {
    return { ok: false, error: 'Suất đinh bắt buộc là Nam.' };
  }
  if (data.vai_tro === 'vo_dau' && data.gioi_tinh !== 'Nu') {
    return { ok: false, error: 'Vợ / Con dâu bắt buộc là Nữ.' };
  }
  if (data.vai_tro === 'con_gai' && data.gioi_tinh !== 'Nu') {
    return { ok: false, error: 'Con gái bắt buộc là Nữ.' };
  }
  if (data.vai_tro === 'con_re' && data.gioi_tinh !== 'Nam') {
    return { ok: false, error: 'Con rể bắt buộc là Nam.' };
  }
  return { ok: true };
}

export function canAddMember(
  members: Member[],
  current: Member,
  targetType: 'xuat_dinh' | 'vo_dau' | 'con_gai' | 'con_re',
): boolean {
  void members;
  if (targetType === 'vo_dau') return current.vai_tro === 'xuat_dinh';
  if (targetType === 'con_re') return current.vai_tro === 'con_gai';
  // Con nối theo bố suất đinh hoặc theo mẹ con_gai.
  return current.vai_tro === 'xuat_dinh' || current.vai_tro === 'con_gai';
}

/** Phối ngẫu hai chiều: vợ của suất đinh, chồng của vo_dau, vợ của con_re, chồng (con rể) của con_gai. */
export function getSpouses(members: Member[], member: Member): Member[] {
  const byId = new Map(members.map((m) => [m.id, m]));
  if (member.vai_tro === 'xuat_dinh') {
    return members
      .filter((m) => m.vai_tro === 'vo_dau' && m.id_chong === member.id)
      .sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));
  }
  if (member.vai_tro === 'con_gai') {
    return members
      .filter((m) => m.vai_tro === 'con_re' && m.id_chong === member.id)
      .sort((a, b) => a.thu_tu - b.thu_tu || a.id.localeCompare(b.id));
  }
  if ((member.vai_tro === 'vo_dau' || member.vai_tro === 'con_re') && member.id_chong) {
    const s = byId.get(member.id_chong);
    return s ? [s] : [];
  }
  return [];
}

/**
 * Gợi ý vợ cho người đang ghi tạm suất đinh nhưng ghi chú nói rõ là con rể,
 * vd "Con rể của họ Lê Công, chồng của Lê Thị Thông (D8_142)."
 * Ưu tiên mã trong ngoặc, sau đó khớp đúng tên con_gai cùng đời.
 * Chỉ gợi ý để Admin bấm xác nhận, không tự sửa dữ liệu.
 */
export function goiYVoConRe(members: Member[], member: Member): Member | null {
  const note = String(member.ghi_chu ?? '').normalize('NFC');
  if (!/con rể/i.test(note)) return null;
  const byId = new Map(members.map((m) => [m.id, m]));
  // Tên vợ có thể chứa ngoặc (vd "Lê Thị Tình(Ba) (D9_191)"): mã là ngoặc cuối.
  const m =
    note.match(/chồng của\s+(.+?)\s*\(([A-Za-z0-9_]+)\)\s*(?:\.|;|$)/i) ??
    note.match(/chồng của\s+([^;.\n]+?)\s*(?:\.|;|$)/i);
  if (m?.[2]) {
    const wife = byId.get(m[2].toUpperCase());
    if (wife && wife.vai_tro === 'con_gai' && wife.id !== member.id) return wife;
  }
  if (m?.[1]) {
    const key = normalizeVi(m[1]);
    const wife = members.find(
      (x) => x.vai_tro === 'con_gai' && x.doi === member.doi && normalizeVi(x.ho_ten) === key,
    );
    if (wife) return wife;
  }
  return null;
}

/**
 * Thứ tự anh chị em căn cứ order gốc từng mẹ (thu_tu), không tự sắp lại
 * theo năm sinh nữa (chốt 02/01/2027): sửa năm sinh không được ghi đè
 * order trong dữ liệu. Giữ hàm này làm no-op để các đường ghi cũ gọi
 * vào không làm lệch thứ tự; muốn đổi thứ tự thì sửa thu_tu trực tiếp
 * hoặc nhập lại file nguồn có cột order/Thứ tự.
 */
export function reassignThuTuByAge(members: Member[]): Member[] {
  return members;
}

export interface FamilyRelations {
  /** Bố suất đinh (id_bo). Null nếu nối theo mẹ / chưa nối. */
  father: Member | null;
  /** Mẹ theo id_me; trường hợp nối theo mẹ thì là mẹ con_gai ở id_bo. */
  mother: Member | null;
  /** Hàng id_bo thô (bố suất đinh hoặc mẹ con_gai nối theo mẹ). */
  parentLink: Member | null;
  /** Các vợ của bố (để Admin chọn mẹ khi id_me còn trống). */
  fatherWives: Member[];
  spouse: Member | null;
  children: Member[];
  siblings: Member[];
  daughters: Member[];
  /** Order hiển thị của chính người này trong nhóm mẹ. */
  memberOrder: number;
}

export function getFamilyRelations(members: Member[], memberId: string): FamilyRelations {
  const byId = new Map(members.map((m) => [m.id, m]));
  const member = byId.get(memberId);
  if (!member) {
    return {
      father: null,
      mother: null,
      parentLink: null,
      fatherWives: [],
      spouse: null,
      children: [],
      siblings: [],
      daughters: [],
      memberOrder: 0,
    };
  }
  const parentLink = member.id_bo ? (byId.get(member.id_bo) ?? null) : null;
  const father = parentLink && parentLink.vai_tro === 'xuat_dinh' ? parentLink : null;
  // Mẹ: ưu tiên id_me; nối theo mẹ (id_bo trỏ về mẹ con_gai) thì mẹ chính là
  // hàng id_bo — không hiện trùng một người ở cả dòng Bố lẫn dòng Mẹ.
  const mother =
    (member.id_me ? (byId.get(member.id_me) ?? null) : null) ??
    (parentLink && isMotherLink(parentLink) ? parentLink : null);
  const fatherWives = father
    ? members
        .filter((m) => m.vai_tro === 'vo_dau' && m.id_chong === father.id)
        .sort((a, b) => (a.thu_tu ?? 999) - (b.thu_tu ?? 999))
    : [];
  const spouse: Member | null = getSpouses(members, member)[0] ?? null;
  // Con của một người: suất đinh/con_gai theo bố/mẹ (cây vẫn nhóm theo bố);
  // vợ/con dâu theo id_me (các con đã gán mẹ là người này).
  const bySiblingOrder = originalOrderComparator(members);
  // Chỉ suất đinh/con gái mới là con/anh chị em trong dãy order; vợ và
  // con dâu chưa rõ chồng (id_bo trỏ bố chồng) không lẫn vào danh sách.
  const laCon = (m: Member) => m.vai_tro === 'xuat_dinh' || m.vai_tro === 'con_gai';
  const children = members
    .filter((m) =>
      laCon(m) &&
      (member.vai_tro === 'vo_dau'
        ? m.id_me === member.id
        : member.vai_tro === 'con_re'
          ? // Con của cặp con gái + con rể nối theo mẹ (id_bo = mã mẹ con_gai).
            Boolean(member.id_chong) && m.id_bo === member.id_chong
          : m.id_bo === member.id),
    )
    .sort(bySiblingOrder);
  const siblings = parentLink
    ? members
        .filter((m) => laCon(m) && m.id !== member.id && m.id_bo === parentLink.id)
        .sort(bySiblingOrder)
    : [];
  // Hiển thị order gốc từng mẹ: đánh lại 1..N trong từng nhóm mẹ theo
  // thứ tự đã sắp, không dùng thu_tu đã bị đánh gộp/đẩy lệch trong DB
  // (vd con vợ cả lưu 5..12 vẫn hiện 1..8, con vợ hai hiện 1,3,4).
  const groupKey = (m: Member): string => {
    if (m.id_me) return String(m.id_me);
    const bo = m.id_bo ? byId.get(m.id_bo) : undefined;
    // Nối theo mẹ: id_bo là mẹ con_gai, con chưa ghi id_me vẫn cùng
    // một nhóm mẹ với anh chị em đã ghi id_me = mẹ.
    return bo && isMotherLink(bo) ? bo.id : '';
  };
  const rankPerMother = (list: Member[], self?: Member): Member[] => {
    const full = self ? [...list, self].sort(bySiblingOrder) : list;
    // Nhà chưa gán đủ mẹ: nhãn theo dãy giấy gộp cả bố; gán đủ mẹ mới
    // đánh lại 1..N trong từng nhóm mẹ.
    const chuaDuMe = full.some((m) => !groupKey(m)) && full.some((m) => groupKey(m));
    const count = new Map<string, number>();
    const rank = new Map<string, number>();
    for (const m of full) {
      const key = chuaDuMe ? '' : groupKey(m);
      const n = (count.get(key) ?? 0) + 1;
      count.set(key, n);
      rank.set(m.id, n);
    }
    return list.map((m) => ({ ...m, thu_tu: rank.get(m.id) ?? m.thu_tu }));
  };
  const rankedChildren = rankPerMother(children);
  const rankedSiblings = rankPerMother(siblings, member);
  const memberOrder = (() => {
    const full = [...siblings, member].sort(bySiblingOrder);
    const chuaDuMe = full.some((m) => !groupKey(m)) && full.some((m) => groupKey(m));
    return (chuaDuMe ? full : full.filter((m) => groupKey(m) === groupKey(member))).findIndex((m) => m.id === member.id) + 1;
  })();
  return {
    father, mother, parentLink, fatherWives, spouse,
    children: rankedChildren,
    siblings: rankedSiblings,
    memberOrder,
    daughters: rankedChildren.filter((c) => c.vai_tro === 'con_gai'),
  };
}

/**
 * Dạng Title Case của họ tên (vd "MẪU VĂN THANH" -> "Mẫu Văn Thanh"),
 * để khớp ghi chú viết kiểu "Vợ của Mẫu Văn Thanh".
 */
export function titleCaseName(name: string): string {
  return String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w.toLocaleUpperCase('vi-VN') === 'HVVD') return 'HVVD';
      const lower = w.toLocaleLowerCase('vi-VN');
      return lower.charAt(0).toLocaleUpperCase('vi-VN') + lower.slice(1);
    })
    .join(' ');
}

/**
 * Đồng bộ ghi chú phối ngẫu khi đổi tên: thay tên cũ -> tên mới trong ghi_chu
 * của vợ/chồng, gồm cả dạng Title Case của tên cũ (thay bằng Title Case của
 * tên mới). Chỉ gọi cho ghi chú của người phối ngẫu, không đụng người khác.
 */
export function syncSpouseNoteName(note: string, oldName: string, newName: string): string {
  const oldClean = String(oldName ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');
  // Tên đồng bộ vào ghi chú vợ/chồng theo chuẩn hoa hoàn toàn.
  const newClean = normalizeHoTen(newName);
  if (!note || !oldClean || !newClean) return note;
  // Thay mọi dạng viết của tên cũ (nguyên văn, Title Case, thường, HOA)
  // bằng tên mới viết hoa; tên không đổi nội dung nhưng ghi chú còn dạng
  // thường/Title Case cũng được đưa về hoa.
  const variants = [...new Set([
    oldClean,
    titleCaseName(oldClean),
    oldClean.toLocaleLowerCase('vi-VN'),
    normalizeHoTen(oldClean),
  ])].filter((v) => v && v !== newClean);
  let next = note;
  for (const v of variants) next = next.split(v).join(newClean);
  return next;
}

/**
 * Chuẩn hoá đoạn "vợ của X" trong ghi chú theo tên chồng đúng (theo id_chong),
 * bất kể X đang ghi tên cũ/sai nào (ca D3_003_V1 14/12/2026: khôi phục tên
 * chồng nhưng ghi chú vợ còn tên trung gian sai nên thay tên cũ->mới không
 * chữa được). Giữ phần đuôi sau tên đúng (vd năm sinh chồng "… 1999").
 */
export function canonicalWifeOfNote(note: string, husbandName: string): string {
  const husband = normalizeHoTen(husbandName);
  if (!note || !husband) return note;
  const variants = [...new Set([husband, titleCaseName(husband), husband.toLocaleLowerCase('vi-VN')])];
  return note.replace(/(vợ của\s+)([^;.\n,]+)/gi, (whole, prefix: string, segment: string) => {
    const seg = segment.trim();
    for (const v of variants) {
      if (seg === v) return prefix + husband;
      if (seg.startsWith(v + ' ') || seg.startsWith(v + '(')) {
        return prefix + husband + seg.slice(v.length);
      }
    }
    const year = seg.match(/\s+((?:1[6-9]|20)\d{2})$/);
    return prefix + husband + (year ? ' ' + year[1] : '');
  });
}

/** Chuẩn hoá đoạn "Chồng: X" / "Vợ: X" trong ghi chú theo tên phối ngẫu đúng. */
export function canonicalSpouseLabelNote(note: string, label: 'Chồng' | 'Vợ', spouseName: string): string {
  const spouse = normalizeHoTen(spouseName);
  if (!note || !spouse) return note;
  const re = new RegExp('(' + label + ':\\s*)([^;.\\n,]+)', 'gi');
  return note.replace(re, (_whole, prefix: string, segment: string) => {
    const seg = segment.trim();
    const year = seg.match(/\s+((?:1[6-9]|20)\d{2})$/);
    const startsRight = [spouse, titleCaseName(spouse)].some(
      (v) => seg === v || seg.startsWith(v + ' ') || seg.startsWith(v + '('),
    );
    return prefix + spouse + (startsRight ? seg.slice(spouse.length) : year ? ' ' + year[1] : '');
  });
}

export { calculateVietnameseKinship } from './kinship';
export type { KinshipResult } from './kinship';

export const LUNAR_MONTH_NAMES: string[] = [
  '',
  'Tháng Giêng',
  'Tháng Hai',
  'Tháng Ba',
  'Tháng Tư',
  'Tháng Năm',
  'Tháng Sáu',
  'Tháng Bảy',
  'Tháng Tám',
  'Tháng Chín',
  'Tháng Mười',
  'Tháng Mười Một',
  'Tháng Chạp',
];

export interface LunarAnniversaryItem {
  member: Member;
  day: number;
  month: number;
  rawText: string;
  spouseOrFatherInfo: string;
}

/**
 * Group death anniversaries by lunar month from ngay_gio_am (DD/MM).
 * Members who are deceased without a valid lunar date are listed separately.
 */
export function buildLunarAnniversaryCalendar(members: Member[]): {
  byMonth: Record<number, LunarAnniversaryItem[]>;
  missingLunarDate: Member[];
} {
  const byId = new Map(members.map((m) => [m.id, m]));
  const spouseOrFatherInfo = (m: Member): string => {
    if (m.vai_tro === 'vo_dau' && m.id_chong) {
      const h = byId.get(m.id_chong);
      if (h) return `Chồng: ${h.ho_ten}`;
    }
    if (m.vai_tro === 'xuat_dinh') {
      const w = members.find((x) => x.vai_tro === 'vo_dau' && x.id_chong === m.id);
      if (w) return `Vợ: ${w.ho_ten}`;
    }
    if (m.vai_tro === 'con_re' && m.id_chong) {
      const w = byId.get(m.id_chong);
      if (w) return `Vợ: ${w.ho_ten}`;
    }
    if (m.vai_tro === 'con_gai') {
      const h = members.find((x) => x.vai_tro === 'con_re' && x.id_chong === m.id);
      if (h) return `Chồng: ${h.ho_ten}`;
    }
    if (m.id_bo) {
      const p = byId.get(m.id_bo);
      if (p) return `${p.vai_tro === 'con_gai' ? 'Mẹ' : 'Bố'}: ${p.ho_ten}`;
    }
    return '';
  };
  const byMonth: Record<number, LunarAnniversaryItem[]> = {};
  for (let m = 1; m <= 12; m++) byMonth[m] = [];
  const missingLunarDate: Member[] = [];
  for (const m of members) {
    const raw = (m.ngay_gio_am || '').trim();
    const match = raw.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (match) {
      const day = parseInt(match[1], 10);
      const month = parseInt(match[2], 10);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 30) {
        byMonth[month].push({ member: m, day, month, rawText: raw, spouseOrFatherInfo: spouseOrFatherInfo(m) });
        continue;
      }
    }
    if (m.trang_thai === 'da_mat') missingLunarDate.push(m);
  }
  for (let m = 1; m <= 12; m++) {
    byMonth[m].sort(
      (a, b) => a.day - b.day || a.member.ho_ten.localeCompare(b.member.ho_ten, 'vi'),
    );
  }
  return { byMonth, missingLunarDate };
}

/**
 * Tự nối con rể từ ghi chú khi nhập dữ liệu: người ghi tạm Con trai,
 * không có bố, ghi chú "Con rể..., chồng của X (mã)" thì đổi thành
 * con_re, id_chong = mã vợ, cùng đời vợ. Chỉ nối khi nhận diện chắc
 * chắn một vợ con_gai; còn lại giữ nguyên.
 */
export function tuNoiConReTuGhiChu(members: Member[]): { members: Member[]; linked: { husband: Member; wife: Member }[] } {
  const linked: { husband: Member; wife: Member }[] = [];
  const out = members.map((m) => {
    if (m.vai_tro !== 'xuat_dinh' || m.id_bo || m.doi <= 1) return m;
    const wife = goiYVoConRe(members, m);
    if (!wife) return m;
    const husband: Member = { ...m, vai_tro: 'con_re', gioi_tinh: 'Nam', id_bo: '', id_me: '', id_chong: wife.id, doi: wife.doi };
    linked.push({ husband, wife });
    return husband;
  });
  return { members: out, linked };
}
