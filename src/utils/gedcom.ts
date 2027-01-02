// Xuất/nhập GEDCOM 5.5.1 (tham khảo luồng family-app của anh Lê).
// Xuất: INDI + FAM chuẩn (NAME/SEX/BIRT/DEAT/PHON/RESI/OCCU/NOTE,
// HUSB/WIFE/CHIL, FAMS/FAMC) kèm thẻ riêng _ID/_VAI_TRO/_GENERATION…
// để nhập lại giaphatree không mất mã, vai trò, đời, thứ tự.
// Nhập: đọc GEDCOM chuẩn của app khác (không thẻ riêng) vẫn được —
// suy vai trò vợ theo FAM, đời theo quan hệ Cha/chồng, chỉ THÊM người mới.
import type { Member } from '../types/genealogy';
import type { ExcelImportResult, ExcelIssue } from './excelImport';
import { locNguoiTrungLap } from './chongTrungNhap';
import { normalizeSiblingThuTu } from './genealogyRules';
import { trichAnhTuGhiChu } from './anhTuGhiChu';

const esc = (s: string) => String(s ?? '').replace(/\r?\n/g, ' ').replace(/@/g, '@@').trim();
const unesc = (s: string) => s.replace(/@@/g, '@').trim();

function wrapLine(level: number, tag: string, value: string): string[] {
  const v = esc(value);
  if (!v) return [`${level} ${tag}`];
  const lines: string[] = [];
  let rest = v;
  let first = true;
  while (rest) {
    const prefix = first ? `${level} ${tag} ` : `${level + 1} CONC `;
    // Giới hạn 255 byte UTF-8 mỗi dòng GEDCOM.
    let take = rest;
    while (new TextEncoder().encode(prefix + take).length > 255 && take.length > 1) {
      take = take.slice(0, Math.floor(take.length * 0.9));
    }
    // Không cắt giữa cặp surrogate / ký tự tổ hợp dấu tiếng Việt.
    while (take.length > 1 && /[\u0300-\u036f]/.test(rest[take.length] ?? '')) take = take.slice(0, -1);
    lines.push(prefix + take);
    rest = rest.slice(take.length);
    first = false;
  }
  return lines;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function gedDate(s: string): string {
  const t = (s ?? '').trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(t);
  if (m) return `${Number(m[1])} ${MONTHS[Number(m[2]) - 1]} ${m[3]}`;
  m = /^(\d{4})$/.exec(t);
  if (m) return m[1];
  m = /(\d{4})\s*$/.exec(t);
  return m ? m[1] : '';
}
function parseGedDate(s: string): string {
  const t = (s ?? '').trim().toUpperCase();
  let m = /^(\d{1,2}) ([A-Z]{3}) (\d{4})$/.exec(t);
  if (m && MONTHS.includes(m[2])) return `${m[1].padStart(2, '0')}/${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}/${m[3]}`;
  m = /^(\d{4})$/.exec(t);
  if (m) return m[1];
  m = /(\d{4})\s*$/.exec(t);
  return m ? m[1] : '';
}

export function generateGedcom(members: Member[]): string {
  const list = members.filter((m) => m.id && m.ho_ten);
  const seen = new Set<string>();
  const uniq = list.filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
  const xref = new Map(uniq.map((m, i) => [m.id, `@I${i + 1}@`]));
  const byId = new Map(uniq.map((m) => [m.id, m]));

  // Gia đình: mỗi cặp chồng-vợ một FAM; con gắn theo id_bo + id_me.
  interface Fam { husb?: string; wife?: string; chil: string[] }
  const fams: Fam[] = [];
  const famKey = new Map<string, Fam>();
  const getFam = (husb?: string, wife?: string) => {
    const k = `${husb ?? ''}|${wife ?? ''}`;
    let f = famKey.get(k);
    if (!f) { f = { husb, wife, chil: [] }; famKey.set(k, f); fams.push(f); }
    return f;
  };
  for (const m of uniq) {
    if (m.vai_tro === 'vo_dau' && m.id_chong && byId.has(m.id_chong)) getFam(m.id_chong, m.id);
    // Con rể là HUSB, vợ con gái trong họ là WIFE.
    if (m.vai_tro === 'con_re' && m.id_chong && byId.has(m.id_chong)) getFam(m.id, m.id_chong);
  }
  for (const m of uniq) {
    if (m.vai_tro === 'vo_dau' || m.vai_tro === 'con_re') continue;
    const bo = m.id_bo && byId.has(m.id_bo) ? m.id_bo : '';
    const me = m.id_me && byId.has(m.id_me) ? m.id_me : '';
    if (bo || me) getFam(bo || undefined, me || undefined).chil.push(m.id);
  }
  const famXref = new Map(fams.map((f, i) => [f, `@F${i + 1}@`]));

  const out: string[] = [
    '0 HEAD',
    '1 SOUR giaphatree',
    '1 GEDC',
    '2 VERS 5.5.1',
    '2 FORM LINEAGE-LINKED',
    '1 CHAR UTF-8',
  ];
  const push = (level: number, tag: string, value?: string) => {
    if (value === undefined || value === '') return;
    out.push(...wrapLine(level, tag, value));
  };
  for (const m of uniq) {
    out.push(`0 ${xref.get(m.id)} INDI`);
    push(1, 'NAME', m.ho_ten);
    if (m.biet_danh) { push(1, 'NAME', m.biet_danh); out.push('2 TYPE aka'); }
    out.push(`1 SEX ${m.gioi_tinh === 'Nam' ? 'M' : m.gioi_tinh === 'Nu' ? 'F' : 'U'}`);
    const sinh = gedDate(m.nam_sinh);
    if (sinh) { out.push('1 BIRT'); push(2, 'DATE', sinh); }
    if (m.trang_thai === 'da_mat' || m.ngay_mat) {
      const mat = gedDate(m.ngay_mat);
      if (mat) { out.push('1 DEAT'); push(2, 'DATE', mat); } else out.push('1 DEAT Y');
    }
    push(1, 'PHON', m.so_dien_thoai);
    if (m.dia_chi) { out.push('1 RESI'); push(2, 'ADDR', m.dia_chi); }
    push(1, 'OCCU', m.nghe_nghiep);
    push(1, 'NOTE', m.ghi_chu);
    push(1, '_ID', m.id);
    push(1, '_VAI_TRO', m.vai_tro);
    push(1, '_GENERATION', String(m.doi));
    push(1, '_THU_TU', String(m.thu_tu));
    push(1, '_ID_BO', m.id_bo);
    push(1, '_ID_ME', m.id_me);
    push(1, '_ID_CHONG', m.id_chong);
    push(1, '_NAM_SINH', m.nam_sinh);
    push(1, '_NGAY_MAT', m.ngay_mat);
    push(1, '_NGAY_GIO_AM', m.ngay_gio_am);
    push(1, '_BIET_DANH', m.biet_danh);
    push(1, '_NOI_AN_TANG', m.noi_an_tang);
    push(1, '_LINK_BAN_DO', m.link_ban_do);
    push(1, '_HOC_VI', m.hoc_vi);
    push(1, '_HOC_HAM', m.hoc_ham);
    push(1, '_GIAI_THUONG', m.giai_thuong);
    push(1, '_NOI_CONG_TAC', m.noi_cong_tac);
    push(1, '_THONG_TIN_CHONG', m.thong_tin_chong);
    // Link ảnh (Cloudinary...) xuất dạng OBJE/FILE chuẩn để app khác đọc được.
    if (/^https?:\/\//i.test(String(m.image ?? '').trim())) {
      out.push('1 OBJE');
      push(2, 'FILE', String(m.image).trim());
    }
    for (const f of fams) {
      if (f.husb === m.id || f.wife === m.id) out.push(`1 FAMS ${famXref.get(f)}`);
      if (f.chil.includes(m.id)) out.push(`1 FAMC ${famXref.get(f)}`);
    }
  }
  for (const f of fams) {
    out.push(`0 ${famXref.get(f)} FAM`);
    if (f.husb) out.push(`1 HUSB ${xref.get(f.husb)}`);
    if (f.wife) out.push(`1 WIFE ${xref.get(f.wife)}`);
    for (const c of f.chil) out.push(`1 CHIL ${xref.get(c)}`);
  }
  out.push('0 TRLR');
  return out.join('\r\n') + '\r\n';
}

export function downloadGedcom(members: Member[], fileName = 'gia-pha.ged'): string {
  const blob = new Blob([generateGedcom(members)], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return fileName;
}

interface Rec { xref: string; tag: string; fields: Map<string, string[]> }
function parseRecords(text: string): Rec[] {
  const recs: Rec[] = [];
  let cur: Rec | null = null;
  let lastTag = '';
  let lastKey = '';
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const m = /^(\d+) (?:(@[^@]+@) )?([A-Za-z0-9_]+)(?: (.*))?$/.exec(raw.trim());
    if (!m) continue;
    const level = Number(m[1]);
    const value = m[4] ?? '';
    if (level === 0) {
      cur = m[2] ? { xref: m[2], tag: m[3], fields: new Map() } : null;
      if (cur) recs.push(cur);
      lastTag = '';
      lastKey = '';
      continue;
    }
    if (!cur) continue;
    if (m[3] === 'CONC' && lastKey) {
      const arr = cur.fields.get(lastKey)!;
      arr[arr.length - 1] += value;
      continue;
    }
    if (m[3] === 'CONT' && lastKey) {
      const arr = cur.fields.get(lastKey)!;
      arr[arr.length - 1] += ` ${value}`;
      continue;
    }
    // DATE/ADDR lồng dưới BIRT/DEAT/RESI: ghi theo thẻ cha gần nhất.
    const key = level >= 2 && lastTag ? `${lastTag}.${m[3]}` : m[3];
    if (!cur.fields.has(key)) cur.fields.set(key, []);
    cur.fields.get(key)!.push(value);
    lastKey = key;
    if (level === 1) lastTag = m[3];
  }
  return recs;
}

export function parseGedcom(text: string, existing: Member[], opts: { replaceAll?: boolean } = {}): ExcelImportResult {
  if (opts.replaceAll) existing = [];
  const errors: ExcelIssue[] = [];
  const warnings: ExcelIssue[] = [];
  const recs = parseRecords(text);
  const indis = recs.filter((r) => r.tag === 'INDI');
  const famRecs = recs.filter((r) => r.tag === 'FAM');
  if (!indis.length) {
    return { added: [], errors: [{ row: 0, message: 'Tệp GEDCOM không có bản ghi cá nhân (INDI).' }], warnings, unlinkedCount: 0 };
  }
  const get = (r: Rec, k: string) => unesc(r.fields.get(k)?.[0] ?? '');
  const existingById = new Map(existing.map((m) => [m.id, m]));

  // Mã người: ưu tiên _ID (file giaphatree/family-app), không có thì GEDCOM_<xref>.
  const idOf = new Map<string, string>();
  const seenIds = new Set<string>();
  for (const r of indis) {
    const id = get(r, '_ID') || `GEDCOM_${r.xref.replace(/@/g, '')}`;
    if (seenIds.has(id)) errors.push({ row: 0, message: `Mã người "${id}" bị trùng trong tệp GEDCOM.` });
    seenIds.add(id);
    idOf.set(r.xref, id);
    if (!get(r, 'NAME')) errors.push({ row: 0, message: `Người ${id} không có họ tên (NAME).` });
  }
  if (errors.length) return { added: [], errors, warnings, unlinkedCount: 0 };

  // Quan hệ từ FAM chuẩn.
  const chongOf = new Map<string, string>();
  const famPairs: { husb: string; wife: string }[] = [];
  const boOf = new Map<string, string>();
  const meOf = new Map<string, string>();
  const voThuTu = new Map<string, number>();
  const conThuTu = new Map<string, number>();
  for (const f of famRecs) {
    const husb = idOf.get((f.fields.get('HUSB')?.[0] ?? '').trim());
    const wife = idOf.get((f.fields.get('WIFE')?.[0] ?? '').trim());
    if (wife && husb) {
      chongOf.set(wife, husb);
      famPairs.push({ husb, wife });
      voThuTu.set(wife, [...chongOf.values()].filter((h) => h === husb).length);
    }
    for (const c of f.fields.get('CHIL') ?? []) {
      const chil = idOf.get(c.trim());
      if (!chil) continue;
      // Con có thể xuất hiện ở nhiều FAM (nuôi/con riêng): giữ FAM đầu
      // tiên, không để FAM sau ghi đè Cha/mẹ/order của FAM gốc.
      if (conThuTu.has(chil)) continue;
      if (husb) boOf.set(chil, husb);
      if (wife) meOf.set(chil, wife);
      const k = `${husb ?? ''}|${wife ?? ''}`;
      const n = (conThuTu.get(k) ?? 0) + 1;
      conThuTu.set(k, n);
      conThuTu.set(chil, n);
    }
  }

  const raw = indis.map((r) => {
    const id = idOf.get(r.xref)!;
    const sex = get(r, 'SEX').toUpperCase();
    const vaiRaw = get(r, '_VAI_TRO');
    const explicit = vaiRaw === 'vo_dau' || vaiRaw === 'con_gai' || vaiRaw === 'xuat_dinh' || vaiRaw === 'con_re';
    const idChong = get(r, '_ID_CHONG') || chongOf.get(id) || '';
    const vai_tro: Member['vai_tro'] = explicit
      ? vaiRaw
      : idChong
        ? 'vo_dau'
        : sex === 'F' && boOf.has(id)
          ? 'con_gai'
          : 'xuat_dinh';
    return {
      r, id, vai_tro,
      ho_ten: get(r, 'NAME').replace(/\//g, '').replace(/\s+/g, ' ').trim(),
      gioi_tinh: (vai_tro === 'con_re' || vai_tro === 'xuat_dinh' ? 'Nam' : sex === 'M' ? 'Nam' : 'Nu') as Member['gioi_tinh'],
      doiRaw: Number(get(r, '_GENERATION') || get(r, '_GEN') || get(r, '_DOI')) || 0,
      thuRaw: Number(get(r, '_THU_TU') || get(r, '_ORDER')) || 0,
      id_bo: get(r, '_ID_BO') || get(r, '_FID') || boOf.get(id) || '',
      id_me: get(r, '_ID_ME') || get(r, '_MID') || meOf.get(id) || '',
      id_chong: idChong,
      explicit,
    };
  });
  const rawById = new Map(raw.map((x) => [x.id, x]));
  // Suy con rể từ FAM chuẩn (file app khác, không _VAI_TRO): vợ có Cha mẹ
  // trong file (con gái trong họ) còn chồng không có Cha mẹ trong file
  // (người họ khác) -> chồng là con rể, vợ là con gái. _VAI_TRO tường
  // minh luôn thắng; một phía tường minh thì phía kia theo.
  for (const { husb, wife } of famPairs) {
    const h = rawById.get(husb);
    const w = rawById.get(wife);
    if (!h || !w) continue;
    const laConRe =
      h.vai_tro === 'con_re' ||
      w.vai_tro === 'con_gai' ||
      (!h.explicit && !w.explicit && boOf.has(wife) && !boOf.has(husb));
    if (laConRe) {
      if (!h.explicit) h.vai_tro = 'con_re';
      if (!w.explicit) w.vai_tro = 'con_gai';
      if (h.vai_tro === 'con_re') {
        h.id_chong = wife;
        h.gioi_tinh = 'Nam';
        if (w.vai_tro === 'con_gai') w.id_chong = '';
        // Con của cặp này nối theo mẹ con gái (id_bo = id_me = mẹ).
        for (const x of raw) {
          if (x.id_bo === husb && x.id_me === wife) {
            x.id_bo = wife;
            x.id_me = wife;
          }
        }
      }
    }
  }

  // Đời: thẻ riêng nếu có; không thì suy: vợ = đời chồng, con = đời Cha + 1, gốc = 1.
  const doiOf = new Map<string, number>();
  const tinhDoi = (id: string, depth = 0): number => {
    if (doiOf.has(id)) return doiOf.get(id)!;
    const x = rawById.get(id);
    if (!x || depth > 60) return 1;
    let d = x.doiRaw;
    if (!d && (x.vai_tro === 'vo_dau' || x.vai_tro === 'con_re') && x.id_chong && rawById.has(x.id_chong)) d = tinhDoi(x.id_chong, depth + 1);
    if (!d && x.id_bo && rawById.has(x.id_bo)) d = tinhDoi(x.id_bo, depth + 1) + 1;
    if (!d) d = 1;
    doiOf.set(id, d);
    return d;
  };

  const added: Member[] = [];
  for (const x of raw) {
    const r = x.r;
    const doi = tinhDoi(x.id);
    // Đời 1–3 không thể còn sống (quy tắc R5a): file GEDCOM thiếu thẻ DEAT
    // thì suy luận đã mất, tránh sinh hàng loạt lỗi chặn khi nhập.
    const dead = r.fields.has('DEAT') || doi <= 3;
    // Ảnh: OBJE/FILE chuẩn (file family-app chứa link Cloudinary) hoặc thẻ
    // riêng; có người link chỉ nằm trong NOTE/_NOTE (nguyên ghi chú là URL ảnh).
    const ghiChuRaw = [...(r.fields.get('NOTE') ?? []), ...(r.fields.get('_NOTE') ?? [])].map((v) => unesc(v)).filter(Boolean).join('\n');
    // NOTE dạng "image\n<URL>" / "image\t<URL>" (dữ liệu cũ) cũng lấy.
    const trichNote = trichAnhTuGhiChu(ghiChuRaw);
    const anhTuNote = trichNote.image;
    const image = [get(r, '_IMAGE'), ...(r.fields.get('OBJE.FILE') ?? []).map((v) => unesc(v)), anhTuNote]
      .map((v) => v.trim())
      .find((v) => /^https?:\/\//i.test(v)) ?? '';
    added.push({
      id: x.id,
      ho_ten: x.ho_ten,
      vai_tro: x.vai_tro,
      gioi_tinh: x.gioi_tinh,
      doi,
      id_bo: x.vai_tro === 'vo_dau' || x.vai_tro === 'con_re' || doi <= 1 ? '' : x.id_bo,
      id_me: x.vai_tro === 'vo_dau' || x.vai_tro === 'con_re' || doi <= 1 ? '' : x.id_me,
      id_chong: x.vai_tro === 'vo_dau' || x.vai_tro === 'con_re' ? x.id_chong : '',
      thu_tu: x.thuRaw || (x.vai_tro === 'vo_dau' ? voThuTu.get(x.id) ?? 1 : conThuTu.get(x.id) ?? 1),
      thu_tu_tu_file: Boolean(x.thuRaw) || voThuTu.has(x.id) || conThuTu.has(x.id),
      trang_thai: dead ? 'da_mat' : 'con_song',
      trang_thai_tu_file: r.fields.has('DEAT'),
      nam_sinh: get(r, '_NAM_SINH') || parseGedDate(get(r, 'BIRT.DATE')),
      ngay_mat: get(r, '_NGAY_MAT') || parseGedDate(get(r, 'DEAT.DATE')),
      ngay_gio_am: get(r, '_NGAY_GIO_AM'),
      thong_tin_chong: get(r, '_THONG_TIN_CHONG'),
      nghe_nghiep: get(r, 'OCCU'),
      noi_cong_tac: get(r, '_NOI_CONG_TAC'),
      hoc_vi: get(r, '_HOC_VI'),
      hoc_ham: get(r, '_HOC_HAM'),
      giai_thuong: get(r, '_GIAI_THUONG'),
      so_dien_thoai: get(r, 'PHON'),
      dia_chi: get(r, 'RESI.ADDR'),
      ghi_chu: trichNote.ghi_chu,
      chua_xac_minh: false,
      biet_danh: get(r, '_BIET_DANH'),
      noi_an_tang: get(r, '_NOI_AN_TANG'),
      link_ban_do: get(r, '_LINK_BAN_DO'),
      image,
      hien_thi_in: true,
      xac_nhan: 'chua',
      xac_nhan_boi: '',
      xac_nhan_luc: null,
      version: 1,
    });
  }
  // _ORDER/CHIL đánh theo từng FAM (từng mẹ); thu_tu lưu order chung
  // từ Cha, gộp các FAM cùng chồng theo thứ tự vợ, liên tục cả nhà.
  const addedChung = normalizeSiblingThuTu(added);
  added.length = 0;
  added.push(...addedChung);
  // Trùng mã với cây hiện có: không bỏ qua hẳn — cập nhật thông tin bổ sung
  // còn trống từ file (đặc biệt link ảnh OBJE/FILE vào members.image), qua
  // màn So sánh như người trùng khác mã. Trước đây bỏ qua nên nhập lại file
  // GEDCOM có 68 link Cloudinary mà cột image trên Supabase vẫn trống.
  const TRUONG_BO_SUNG_GED = [
    'image', 'nam_sinh', 'ngay_mat', 'ngay_gio_am', 'thong_tin_chong', 'nghe_nghiep',
    'noi_cong_tac', 'hoc_vi', 'hoc_ham', 'giai_thuong', 'so_dien_thoai',
    'dia_chi', 'ghi_chu', 'biet_danh', 'noi_an_tang', 'link_ban_do',
  ] as const;
  const updatedCungMa: Member[] = [];
  let skipped = 0;
  const nguoiMoi: Member[] = [];
  for (const m of added) {
    const co = existingById.get(m.id);
    if (!co) { nguoiMoi.push(m); continue; }
    skipped += 1;
    const moi: Member = { ...co };
    let doi = false;
    for (const truong of TRUONG_BO_SUNG_GED) {
      const giaTriFile = String(m[truong] ?? '').trim();
      if (giaTriFile && !String(co[truong] ?? '').trim()) {
        (moi as unknown as Record<string, string>)[truong] = m[truong] as string;
        doi = true;
      }
    }
    // Order/quan hệ ghi rõ trong file: nhập Thêm cập nhật qua So sánh,
    // để nhập lại file nguồn sửa được order sai sẵn trên cây.
    if (m.thu_tu_tu_file && m.thu_tu >= 1 && m.thu_tu !== co.thu_tu) { moi.thu_tu = m.thu_tu; doi = true; }
    const tonTai = (id: string) => Boolean(id) && (existingById.has(id) || added.some((x) => x.id === id));
    if (m.id_bo && tonTai(m.id_bo) && m.id_bo !== co.id_bo) { moi.id_bo = m.id_bo; doi = true; }
    if (m.id_me && tonTai(m.id_me) && m.id_me !== co.id_me) { moi.id_me = m.id_me; doi = true; }
    if (m.id_chong && tonTai(m.id_chong) && m.id_chong !== co.id_chong) { moi.id_chong = m.id_chong; doi = true; }
    if (doi) { const { trang_thai_tu_file: _bo2, thu_tu_goc_file: _bo3, ...sach } = moi; updatedCungMa.push({ ...sach, thu_tu_tu_file: m.thu_tu_tu_file } as Member); }
  }
  // Mã khác nhưng cùng một người (vd đã nhập bằng Excel trước) cũng bỏ qua.
  const loc = locNguoiTrungLap(nguoiMoi, existing);
  const updated = [...updatedCungMa, ...loc.updated];
  const tongBoQua = skipped + loc.skippedCount;
  if (tongBoQua) warnings.push({ row: 0, message: `${tongBoQua} người đã có trên app — không cấp mã mới${updated.length ? `, cập nhật thông tin bổ sung cho ${updated.length} người` : ''}, chỉ thêm người mới.` });
  const unlinkedCount = loc.added.filter((m) => m.vai_tro !== 'vo_dau' && m.vai_tro !== 'con_re' && !m.id_bo && m.doi > 1).length;
  return { added: loc.added, updated, updatedCount: updated.length, errors, warnings, unlinkedCount, skippedCount: tongBoQua };
}
