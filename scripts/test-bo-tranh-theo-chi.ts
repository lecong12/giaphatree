// Bộ tranh theo chi cho họ đông người (src/features/in-moi/bo-tranh-theo-chi).
// Kiểm: kiểm nhanh vừa khổ khớp measureRowPoster; họ nhỏ ra 1 tờ; họ giả
// ≥ 900 người chia đủ người, tờ nào cũng vẽ được thật bằng kiểu Vr6, tờ chi
// có đường lên tổ, không còn 2 tờ nhỏ gộp được mà chưa gộp; không đổi dữ liệu.
// Bản 28/12/2026: thêm kiểm vẽ thật bằng Vr6 (xepTo) và kiểm gộp tờ nhỏ.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { measureRowPoster } from '../src/utils/posterRowLayout';
import { membersForPrint } from '../src/utils/printVisibility';
import { filterMembersForScope } from '../src/utils/printExport';
import { tenDep } from '../src/utils/lineage';
import { chiaBoTranh, duongLenTo, timDoiTong, vuaKho, vuaKhoNhanh, GOP_TOI_DA } from '../src/features/in-moi/bo-tranh-theo-chi/chiaBoTranh';
import { veTo, xepTo } from '../src/features/in-moi/bo-tranh-theo-chi/veToTranh';
import { KHE_O_BO_TRANH, doLechTB, doLechTamTo, beNgangONgangNhoNhat } from '../src/features/in-moi/bo-tranh-theo-chi/xepVr6Goc';
import { xepHuyHieu } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { personTextLines } from '../src/utils/posterLayout';

let failed = 0, passed = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) passed += 1; else { failed += 1; console.error(`KHÔNG ĐẠT: ${name} ${extra}`); }
}
function loadCsv(path: string): Member[] {
  const raw = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i], n = raw[i + 1];
    if (q) { if (c === '"' && n === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
  const h = rows[0];
  return rows.slice(1).filter((r) => r.some((c) => c !== '')).map((cs) => {
    const o: Record<string, unknown> = {};
    h.forEach((k, i) => { o[k] = (cs[i] ?? '').trim(); });
    o.doi = Number(o.doi); o.thu_tu = Number(o.thu_tu);
    o.chua_xac_minh = o.chua_xac_minh === '1'; o.version = 1;
    return o as unknown as Member;
  });
}

/** Chép cả cây con của gốc thành anh em mới (id mới, giữ quan hệ trong cây con). */
function nhanBanNhanh(all: Member[], gocId: string, tag: string): Member[] {
  const ids = new Set<string>([gocId]);
  let them = true;
  while (them) {
    them = false;
    for (const m of all) {
      const cha = m.id_bo || (m.vai_tro === 'vo_dau' ? m.id_chong : '');
      if (cha && ids.has(cha) && !ids.has(m.id)) { ids.add(m.id); them = true; }
    }
  }
  const moi = (id: string) => (id && ids.has(id) ? `${id}_${tag}` : id);
  return all.filter((m) => ids.has(m.id)).map((m) => ({
    ...m,
    id: moi(m.id),
    id_bo: m.id === gocId ? m.id_bo : moi(m.id_bo),
    id_chong: moi(m.id_chong),
    id_me: m.id === gocId ? m.id_me : moi(m.id_me),
    thu_tu: m.id === gocId ? m.thu_tu + 100 + all.length : m.thu_tu,
  }));
}

const mau = loadCsv('data/gia-pha-mau.csv');
const goc = JSON.stringify(mau);

// 1. Họ nhỏ: vừa một tờ, chỉ 1 tờ "cả họ".
const boNho = chiaBoTranh(mau);
check('họ nhỏ: vừa một tờ', vuaKhoNhanh(membersForPrint(mau)));
check('họ nhỏ: đúng 1 tờ', boNho.to.length === 1 && boNho.to[0].loai === 'tong', String(boNho.to.length));
check('họ nhỏ: không sót ai', boNho.sot.length === 0);
check('họ nhỏ: doiTong = đời lớn nhất', boNho.doiTong === boNho.maxDoi);

// 2. Họ giả đông: nhân bản nhánh đời 3–4 tới ≥ 900 người.
let dong = mau.slice();
const gocNhan = membersForPrint(mau).filter((m) => m.vai_tro === 'xuat_dinh' && (m.doi === 3 || m.doi === 4)
  && mau.some((c) => c.id_bo === m.id));
for (let i = 0; membersForPrint(dong).length < 900 && i < 400; i++) {
  const g = gocNhan[i % gocNhan.length];
  dong = dong.concat(nhanBanNhanh(dong, g.id, `x${i}`));
}
const dongIn = membersForPrint(dong);
check('họ giả đủ ≥ 900 người', dongIn.length >= 900, String(dongIn.length));
check('họ giả không vừa một tờ', !vuaKhoNhanh(dongIn));

const t0 = Date.now();
const bo = chiaBoTranh(dong);
const ms = Date.now() - t0;
console.log(`  họ giả ${dongIn.length} người → ${bo.to.length} tờ (tờ tổng Đời 1–${bo.doiTong}), sót ${bo.sot.length}, ${ms}ms`);
check('họ giả: tờ đầu là tờ tổng', bo.to[0].loai === 'tong' && bo.to[0].denDoi === bo.doiTong);
check('họ giả: tờ tổng chỉ tới đời K', bo.to[0].thanhVien.every((m) => m.doi <= bo.doiTong));
check('họ giả: có tờ chi', bo.to.some((t) => t.loai === 'chi'));
check('họ giả: không sót ai', bo.sot.length === 0, bo.sot.map((m) => m.id).join(','));
const phu = new Set(bo.to.flatMap((t) => t.thanhVien.map((m) => m.id)));
check('họ giả: hợp các tờ đủ mọi người', dongIn.every((m) => phu.has(m.id)));
for (const [i, t] of bo.to.entries()) {
  check(`tờ ${i + 1} (${t.nhan}) vừa khổ thật`, measureRowPoster(t.thanhVien, { posterWmm: t.wMm, posterHmm: t.hMm, ...KHE_O_BO_TRANH }).chosen !== null);
  let veDuoc = true;
  try { xepTo(t.thanhVien, t.wMm, t.hMm); } catch { veDuoc = false; }
  check(`tờ ${i + 1} vẽ được thật bằng kiểu Vr6`, veDuoc);
  check(`tờ ${i + 1} không trùng người`, new Set(t.thanhVien.map((m) => m.id)).size === t.thanhVien.length);
  if (t.loai === 'chi' && t.chiIds.length === 1) {
    const dau = dongIn.find((m) => m.id === t.chiIds[0])!;
    const tren = duongLenTo(dongIn, dau.id);
    const cuTren = tren.filter((m) => m.vai_tro !== 'vo_dau');
    check(`tờ ${i + 1}: đường lên tổ đủ Đời 1..${dau.doi - 1} kèm vợ các cụ (29/12/2026)`,
      cuTren.length === dau.doi - 1 && cuTren.every((m, k) => m.doi === k + 1)
      && tren.every((m) => t.thanhVien.some((x) => x.id === m.id))
      && cuTren.every((c) => dongIn
        .filter((m) => m.vai_tro === 'vo_dau' && m.id_chong === c.id)
        .every((w) => tren.some((x) => x.id === w.id))));
  }
}

// 3. Kiểm nhanh khớp measureRowPoster (sàn chữ hai bên phải trùng nhau).
const bo10: Member[][] = [dongIn, mau.length ? membersForPrint(mau) : []];
for (let k = 1; k <= Math.max(...dongIn.map((m) => m.doi)); k++) bo10.push(dongIn.filter((m) => m.doi <= k));
for (const t of bo.to) bo10.push(t.thanhVien);
let khop = 0;
for (const s of bo10) if (vuaKhoNhanh(s) === (measureRowPoster(s, { ...KHE_O_BO_TRANH }).chosen !== null)) khop++;
check(`kiểm nhanh khớp measureRowPoster (${khop}/${bo10.length})`, khop === bo10.length && bo10.length >= 10);
check('timDoiTong = doiTong (họ giả không chia phái)', timDoiTong(dongIn) === bo.doiTong);

// 4. Xếp chỗ + vẽ một tờ chi bằng kiểu Vr6, có ô phạm vi.
const toChi = bo.to.find((t) => t.loai === 'chi')!;
const layout = xepTo(toChi.thanhVien);
check('xếp tờ chi kiểu Vr6 vừa khổ', layout.fits);
const chu: string[] = [];
const ctx = new Proxy({ measureText: (s: string) => ({ width: s.length * 4 }), fillText: (s: string) => { chu.push(s); } } as Record<string, unknown>, {
  get: (o, k) => (k in o ? o[k as string] : () => undefined),
  set: (o, k, v) => { o[k as string] = v; return true; },
});
const kq = veTo(ctx, layout, toChi.thanhVien, null, { khungCoSanChu: false, ngay: new Date(2026, 11, 27) }, toChi.nhan);
check('không còn hộp chú thích tên phái ở chân tờ (29/12/2026)', !kq.nhanPhamVi);

// 5. Gộp tờ nhỏ: không còn 2 tờ nhỏ nào gộp chung vừa khổ mà chưa gộp.
const toNho = bo.to.filter((t) => t.loai !== 'tong' && t.thanhVien.length <= GOP_TOI_DA);
let conGopDuoc = 0;
for (let i = 0; i < toNho.length; i++)
  for (let j = i + 1; j < toNho.length; j++) {
    const ids = new Set([...toNho[i].thanhVien, ...toNho[j].thanhVien].map((m) => m.id));
    if (vuaKho(dongIn.filter((m) => ids.has(m.id)))) conGopDuoc++;
  }
check('gộp tờ nhỏ: không còn cặp tờ nhỏ gộp được', conGopDuoc === 0, String(conGopDuoc));
check('vuaKho chặt hơn kiểm nhanh', bo.to.every((t) => vuaKho(t.thanhVien, t.wMm, t.hMm) && vuaKhoNhanh(t.thanhVien, t.wMm, t.hMm)));

// 6. Không đổi dữ liệu đầu vào.
check('dữ liệu mẫu không bị sửa', JSON.stringify(mau) === goc);


// 7. Họ chia 4 phái từ Đời 5: tờ tổng 1–5, mỗi phái tờ riêng, không lẫn phái.
{
  const mk = (id: string, ten: string, vai: Member['vai_tro'], doi: number, boId = '', chong = '', thuTu = 1): Member => ({
    id, ho_ten: ten, vai_tro: vai, gioi_tinh: vai === 'vo_dau' ? 'Nu' : 'Nam', doi,
    id_bo: boId, id_chong: chong, thu_tu: thuTu, trang_thai: 'da_mat', nam_sinh: '', ngay_mat: '',
    ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '', hoc_vi: '', hoc_ham: '',
    giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '', chua_xac_minh: false, id_me: '',
    biet_danh: '', noi_an_tang: '', link_ban_do: '', version: 1,
  } as Member);
  const fam: Member[] = [];
  let cha = '';
  for (let d = 1; d <= 4; d++) {
    fam.push(mk(`A${d}`, `TỔ ĐỜI ${d}`, 'xuat_dinh', d, cha));
    fam.push(mk(`A${d}V`, `VỢ TỔ ${d}`, 'vo_dau', d, '', `A${d}`));
    cha = `A${d}`;
  }
  const tenPhai = ['PHÚ', 'SINH', 'LẠI', 'NHƠN'];
  tenPhai.forEach((ten, pi) => {
    const goc = `P${pi}`;
    // Thứ tự anh em thật: Phú, Lại, Nhơn, Sinh — app phải xếp lại Nhất→Bốn.
    fam.push(mk(goc, `LÊ CÔNG ${ten}`, 'xuat_dinh', 5, cha, '', [1, 4, 2, 3][pi]));
    fam.push(mk(`${goc}V`, `VỢ ${ten}`, 'vo_dau', 5, '', goc));
    let tang = [goc];
    for (let d = 6; d <= 9; d++) {
      const sau: string[] = [];
      for (const b of tang) for (let k = 1; k <= 3; k++) {
        const id = `${b}_${k}`;
        fam.push(mk(id, `LÊ CÔNG ${ten} ${d}-${id.length}-${k}`, 'xuat_dinh', d, b, '', k));
        if (d <= 8) fam.push(mk(`${id}V`, `VỢ ${ten} ${d}${k}`, 'vo_dau', d, '', id));
        sau.push(id);
      }
      tang = sau;
    }
  });
  // Chi Đời 5 nhỏ dừng ở Đời 6: gắn tờ tổng, không thành phái thứ 5.
  fam.push(mk('NHO', 'LÊ CÔNG HỒ', 'xuat_dinh', 5, cha, '', 9));
  fam.push(mk('NHOV', 'VỢ HỒ', 'vo_dau', 5, '', 'NHO'));
  fam.push(mk('NHO1', 'LÊ CÔNG SỎ', 'xuat_dinh', 6, 'NHO'));
  // Người chưa nối vào cây: ở tờ tổng, không bị sót (mục 2.5b).
  fam.push(mk('ROI', 'VỢ CHƯA NỐI', 'con_gai', 9));
  const boP = chiaBoTranh(fam, { doiChia: 5 });
  console.log(`  họ 4 phái ${boP.tong} người → ${boP.to.length} tờ, sót ${boP.sot.length}`);
  check('4 phái: nhận đúng 4 phái Đời 5', boP.phai.length === 4, String(boP.phai.length));
  check('4 phái: ghi đúng đời chia', boP.doiChia === 5 && boP.doiTong === 5);
  check('4 phái: tờ tổng kèm chi nhỏ + người chưa nối, không con cháu phái', boP.to[0].loai === 'tong'
    && boP.to[0].thanhVien.some((m) => m.id === 'NHO1')
    && boP.to[0].thanhVien.some((m) => m.id === 'ROI')
    && boP.to[0].thanhVien.every((m) => m.doi <= 6 || m.id === 'ROI'));
  check('4 phái: không sót ai', boP.sot.length === 0, boP.sot.map((m) => m.id).join(','));
  const phaiCua = (m: Member): string => {
    const byId = new Map(fam.map((x) => [x.id, x]));
    let cur: Member | undefined = m.vai_tro === 'vo_dau' ? byId.get(m.id_chong) : m;
    while (cur && cur.doi > 5) cur = byId.get(cur.id_bo);
    return cur && cur.doi === 5 ? cur.id : '';
  };
  let lan = 0;
  for (const t of boP.to) {
    if (t.loai === 'tong') continue;
    if (!t.phaiId || !t.nhan.startsWith('Phái ')) lan++;
    for (const m of t.thanhVien) if (m.doi > 5 && phaiCua(m) !== t.phaiId) lan++;
    let ve = true;
    try { xepTo(t.thanhVien, t.wMm, t.hMm); } catch { ve = false; }
    if (!ve || !vuaKho(t.thanhVien, t.wMm, t.hMm)) lan++;
  }
  check('4 phái: không tờ nào lẫn phái, nhãn rõ Phái, vẽ vừa khổ', lan === 0, String(lan));
  check('4 phái: mỗi phái gọn đúng 1 tờ', boP.phai.every((p) => p.soTo === 1 && p.soNguoi > 100),
    boP.phai.map((p) => `${p.nhan}:${p.soTo}`).join(','));
  check('4 phái: tổng 5 tờ (1 tổng + 4 phái)', boP.to.length === 5, String(boP.to.length));
  check('4 phái: tên/thứ tự Nhất Phú → Nhì Sinh → Ba Lại → Bốn Nhơn',
    boP.phai.map((p) => p.nhan).join('|') === 'Phái Nhất|Phái Nhì|Phái Ba|Phái Bốn'
    && boP.to.slice(1).map((t) => t.nhan).join('|') === 'Phái Nhất (Đời 5 trở xuống)|Phái Nhì (Đời 5 trở xuống)|Phái Ba (Đời 5 trở xuống)|Phái Bốn (Đời 5 trở xuống)',
    boP.to.map((t) => t.nhan).join(' | '));
  check('4 phái: tờ nào cũng có khổ ghi rõ', boP.to.every((t) => t.wMm >= 2400 && t.hMm >= 1200));
  // Tự động trên cùng họ: vẫn phủ đủ người (kể cả người chưa nối có thể sót
  // theo cách chia cũ, nhưng 4 phái + chi nhỏ phải đủ).
  const boTuDong = chiaBoTranh(fam);
  check('tự động: không ghi đời chia, tờ đầu là tờ tổng', boTuDong.doiChia === undefined && boTuDong.to[0].loai === 'tong');
  check('tự động: phủ mọi người đã nối cây', fam.filter((m) => m.id !== 'ROI')
    .every((m) => boTuDong.to.some((t) => t.thanhVien.some((x) => x.id === m.id))));
}

// 8. Chọn đời chia khác (Đời 3) trên họ giả đông: mỗi phái tờ riêng (mục 2.8.2).
{
  const phaiDau = dongIn.filter((m) => m.doi === 3 && m.vai_tro === 'xuat_dinh'
    && dongIn.some((c) => c.id_bo === m.id && dongIn.some((ch) => ch.id_bo === c.id)));
  const boPhai = chiaBoTranh(dong, { doiChia: 3 });
  check('chọn đời chia 3: ghi đúng đời', boPhai.doiChia === 3 && boPhai.doiTong === 3);
  check('chọn đời chia 3: tờ đầu là tờ tổng', boPhai.to[0].loai === 'tong');
  check('chọn đời chia 3: không sót ai', boPhai.sot.length === 0, boPhai.sot.map((m) => m.id).join(','));
  check('chọn đời chia 3: mỗi phái có tờ riêng', phaiDau.length > 0
    && phaiDau.every((p) => boPhai.to.some((t) => t.phaiId === p.id && t.nhan.startsWith(`Phái ${tenDep(p)}`))), String(phaiDau.length));
  check('chọn đời chia 3: tờ ngoài tờ tổng đều thuộc một phái',
    boPhai.to.slice(1).every((t) => phaiDau.some((p) => p.id === t.phaiId)));
  check('chọn đời chia 3: tờ phái chỉ chứa con cháu một phái', boPhai.to.slice(1).every((t) => {
    const nhanh = new Set(filterMembersForScope(dongIn, { kind: 'branch', branchRootId: t.phaiId! }).map((m) => m.id));
    const tren = new Set(duongLenTo(dongIn, t.phaiId!).map((m) => m.id));
    return t.thanhVien.every((m) => nhanh.has(m.id) || tren.has(m.id));
  }));
  check('chọn đời chia 3: tờ tổng không có con cháu của phái', (() => {
    const conChau = new Set<string>();
    for (const p of phaiDau) for (const m of filterMembersForScope(dongIn, { kind: 'branch', branchRootId: p.id }))
      if (m.id !== p.id && !(m.vai_tro === 'vo_dau' && m.id_chong === p.id)) conChau.add(m.id);
    return boPhai.to[0].thanhVien.every((m) => !conChau.has(m.id));
  })());
  let veHet = true;
  for (const t of boPhai.to) { try { xepTo(t.thanhVien, t.wMm, t.hMm); } catch { veHet = false; } }
  check('chọn đời chia 3: tờ nào cũng vẽ được bằng kiểu Vr6', veHet);
}

// 9. PDF Bộ tranh phải nhúng font thư pháp câu đối + Playfair tiêu đề,
// thiếu là PdfCtx rơi về Barlow mất nét thư pháp (lỗi 28/12/2026).
{
  const src = readFileSync('src/features/in-moi/bo-tranh-theo-chi/BoTranhTheoChi.tsx', 'utf8');
  check('PDF bộ tranh nhúng HL Thu Phap cho câu đối', src.includes("'HL Thu Phap': docTtf(giaiMaB64(FONT_THUPHAP_B64)"));
  check('PDF bộ tranh nhúng Playfair Display cho tiêu đề', src.includes("'Playfair Display': docTtf(giaiMaB64(FONT_PLAYFAIR_B64)"));
}

// 10. Huy hiệu Đời 1–4 sát lề trái thẳng cột với Đời 5+, câu đối dịch vào
// trong + nền hòa màu nền tranh (yêu cầu 28/12/2026).
{
  const layout = xepTo(toChi.thanhVien, toChi.wMm, toChi.hMm);
  const hh = xepHuyHieu(layout, true, true).filter((b): b is NonNullable<typeof b> => !!b);
  check('huy hiệu mọi đời thẳng một cột sát lề trái', hh.length > 4 && hh.every((b) => Math.abs(b.cx - hh[0].cx) < 0.01),
    hh.map((b) => `${b.doi}:${Math.round(b.cx)}`).join(' '));
  const srcVe = readFileSync('src/features/in-moi/bo-tranh-theo-chi/veToTranh.ts', 'utf8');
  check('bộ tranh bật câu đối dịch vào trong + huy hiệu sát lề trái',
    srcVe.includes('cauDoiDichVaoTrong: true') && srcVe.includes('huyHieuSatLeTrai: true'));
  const srcDraw = readFileSync('src/utils/posterDraw.ts', 'utf8');
  check('nền câu đối hòa màu nền tranh, không dải giấy dán', srcDraw.includes('Nền câu đối hòa màu nền tranh'));
  check('xóa sạch câu đối cũ + triện cũ, chỉ một lớp', srcDraw.includes('xóa SẠCH câu đối cũ'));
  check('nền câu đối clone gương giấy sạch, đồng màu liền mạch phóng to (29/12/2026)',
    srcDraw.includes('CLONE GƯƠNG vùng giấy sạch') || srcDraw.includes('clone gương giấy sạch') && srcDraw.includes('ctx.scale(-1, 1)'));
  check('hoa văn nhân đúng lưới nền trang lên vùng phủ, không mảng phẳng',
    srcDraw.includes('nhân hoa văn gốc đúng lưới lát nền'));
  check('nền câu đối mặt nạ gradient một lớp, không dải chồng nhau gây đường kẻ ngang (29/12/2026)',
    srcDraw.includes('veCoMatMo') && srcDraw.includes('mặt nạ gradient')
    && !srcDraw.includes('BUOC = 96') && !srcDraw.includes('(i * MO_DUOI) / BUOC'));
  check('cuốn thư Bộ tranh bỏ tiêu đề gốc, hai hàng giữa cuốn thư cong theo cuốn thư (29/12/2026)',
    srcDraw.includes('BỎ hẳn chữ in sẵn') && srcDraw.includes('lên giữa cuốn thư')
    && srcDraw.includes('cong theo hình cuốn'));
  check('cuốn thư hai hàng: Họ trên, Phái Nhất/Nhì/Ba/Bốn dưới, tờ tổng ghi Tờ tổng',
    srcVe.includes('dongPhaiCuonThu') && srcVe.includes("nhan.startsWith('Tờ tổng') ? 'Tờ tổng'")
    && srcDraw.includes('dongPhaiCuonThu') && srcDraw.includes('Hai hàng trên cuốn thư'));
  check('cuốn thư giãn chữ vừa tự nhiên, ký tự không cách nhau xa (29/12/2026)',
    srcDraw.includes('veDong(dong, 20, 185, 140, 0.16)')
    && srcDraw.includes('veDong(chuanHoaChuIn(dongPhai), 14.5, 125, 162, 0.16)')
    && !srcDraw.includes('veDong(dong, 20, 340'));
  check('cuốn thư không biến dạng: clone lát gương đúng tỉ lệ, tọa độ theo tỉ lệ khung (29/12/2026)',
    srcDraw.includes('đúng gradient') && srcDraw.includes('const kY = geom.h >= geom.w / 2')
    && !srcDraw.includes('rect.x, 168 * ky, rect.w, -rect.h'));
  // Cuốn thư giống gốc, không phình giữa, không vệt trắng miếng dán hai
  // mép: Bộ tranh nạp asset khung trống chữ khôi phục ngoại tuyến và
  // tắt mảng giấy phủ xóa tiêu đề lúc chạy (29/12/2026).
  const srcBoTranh = readFileSync('src/features/in-moi/bo-tranh-theo-chi/BoTranhTheoChi.tsx', 'utf8');
  check('cuốn thư giống gốc: asset trống chữ, không mảng phủ phình giữa/vệt trắng hai mép (29/12/2026)',
    srcBoTranh.includes('KHUNG_CUON_THU_TRONG_B64')
    && srcVe.includes('khungCuonThuTrong: true')
    && srcDraw.includes('if (!text.khungCuonThuTrong)'));
  // Ô ngang: họ tên chồng nằm ngang thì vợ cũng nằm ngang một dòng.
  const chong = { id: 'C1', ho_ten: 'Hiển Tổ Thúc Lê Công Đại', doi: 6, vai_tro: 'con_trai' } as unknown as Member;
  const vo = { id: 'V1', ho_ten: 'Lê Thị Hột', doi: 6, vai_tro: 'vo_dau', id_chong: 'C1' } as unknown as Member;
  const dongVo = personTextLines(chong, [vo], 80, { wideIds: new Set(['C1']) })
    .filter((l) => l.kind === 'wife');
  check('ô ngang vợ nằm ngang một dòng như chồng (29/12/2026)',
    dongVo.length === 1 && dongVo[0].text.replace(/\s+/g, ' ') === 'LÊ THỊ HỘT', JSON.stringify(dongVo));
  // Vợ đời 1–4 hiện trong ô ngang của chồng, tên rút gọn 3 âm tiết cuối.
  const cu2 = { id: 'C2', ho_ten: 'Lê Công Nên', doi: 2, vai_tro: 'con_trai' } as unknown as Member;
  const vo2 = { id: 'V2', ho_ten: 'Hiển tằng tổ tỷ Lê Thị Chuông', doi: 2, vai_tro: 'vo_dau', id_chong: 'C2' } as unknown as Member;
  const dongVo2 = personTextLines(cu2, [vo2], 80, {}).filter((l) => l.kind === 'wife');
  check('vợ đời 1–4 hiện trong ô, rút gọn 3 âm tiết, nằm ngang (29/12/2026)',
    dongVo2.length === 1 && dongVo2[0].text === 'LÊ THỊ CHUÔNG', JSON.stringify(dongVo2));
}

// 11. Khe giữa các ô chữ nhật cách nhau ra một chút (28/12/2026): anh em
// đời 5+ tách ô 2,5mm, giữa nhà 9mm, khối gom cách dọc 3,5mm, khe đời +3mm.
{
  check('khe ô bộ tranh: anh em 2,5 / nhà 9 / khối 3,5 / khe đời +3',
    KHE_O_BO_TRANH.siblingGapMm === 2.5 && KHE_O_BO_TRANH.houseGapMinMm === 9
    && KHE_O_BO_TRANH.blockGapMm === 3.5 && KHE_O_BO_TRANH.extraGapMm === 3);
  const layout = xepTo(toChi.thanhVien, toChi.wMm, toChi.hMm);
  check('khe giữa hai nhà ≥ 9mm', layout.houseGapMm >= 9, String(layout.houseGapMm));
  // Hai ô cùng hàng đời, không chồng khoảng dọc: khe ngang nhỏ nhất > 0.
  let kheNhoNhat = Infinity;
  const theoDoi = new Map<number, typeof layout.boxes>();
  for (const b of layout.boxes) theoDoi.set(b.doi, [...(theoDoi.get(b.doi) ?? []), b]);
  for (const bs of theoDoi.values()) {
    const xep = [...bs].sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < xep.length; i++) {
      const a = xep[i], b = xep[i + 1];
      if (a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01)
        kheNhoNhat = Math.min(kheNhoNhat, b.x - (a.x + a.w));
    }
  }
  check('ô cùng hàng không dính sát nhau (khe ngang > 0)', kheNhoNhat > 0.01,
    kheNhoNhat === Infinity ? 'không có cặp ô kề' : kheNhoNhat.toFixed(2));
}

// 12. Đường nối thẳng xuống theo nhánh, không gấp khúc ngang dài
// (28/12/2026): branchStraight bật trong KHE_O_BO_TRANH, tâm cha gần
// trung điểm tâm ô con đầu–con cuối trên tờ chi họ giả đông.
{
  check('bộ tranh bật thẳng nhánh (branchStraight)', KHE_O_BO_TRANH.branchStraight === true);
  const layout = xepTo(toChi.thanhVien, toChi.wMm, toChi.hMm);
  const lech = layout.lines.map((ln) => Math.abs(
    ln.parentDropX - (Math.min(...ln.childDropXs) + Math.max(...ln.childDropXs)) / 2,
  ));
  const lechTB = lech.reduce((a, b) => a + b, 0) / Math.max(1, lech.length);
  check('đường nối thẳng nhánh: lệch tâm cha–con trung bình ≤ 45mm', lechTB <= 45,
    `lệchTB=${lechTB.toFixed(1)}mm max=${Math.max(...lech).toFixed(0)}mm`);
}

// 13. Ô ngang đời 5–6 mở rộng cho thoáng, không bó hẹp (28/12/2026):
// mọi người đời 5–6 ô ngang ≥ 48mm tên gọn ít dòng; tờ đông khổ tự tăng
// dài ra tới khi đường nối thẳng, tuyệt đối không thử ô hẹp 12–18mm.
{
  const layout = xepTo(toChi.thanhVien, toChi.wMm, toChi.hMm);
  check('ô ngang đời 5–6 rộng ≥ 40mm (ô gọn 29/12/2026), tên một dòng', beNgangONgangNhoNhat(layout) >= 40,
    `minW=${beNgangONgangNhoNhat(layout).toFixed(0)}mm`);
  check('đường nối thẳng sau khi mở ô ngang (lệch ≤ 45mm)', doLechTB(layout) <= 45,
    `lệchTB=${doLechTB(layout).toFixed(1)}mm`);
  const srcXep = readFileSync('src/features/in-moi/bo-tranh-theo-chi/xepVr6Goc.ts', 'utf8');
  check('không còn thử bó ô hẹp 18/16/14/12mm', !srcXep.includes('[18, 16, 14, 12]'));
  check('ô ngang cho mọi người đời 5–6 kể cả đã mất', srcXep.includes("m.vai_tro !== 'vo_dau' && m.doi >= 5 && m.doi <= 6"));
}

// 14. Nền chìm hoa sen vàng như app cho từng tờ Bộ tranh (29/12/2026):
// cùng asset hoa văn gốc của hai bản in chính, truyền vào veTo.
{
  const src = readFileSync('src/features/in-moi/bo-tranh-theo-chi/BoTranhTheoChi.tsx', 'utf8');
  check('bộ tranh nạp nền hoa sen vàng gốc của app',
    src.includes('DUONG_NEN_HOA_VAN') && src.includes('taiNenHoaVanJpeg'));
  check('bộ tranh truyền nền chìm vào từng tờ PDF', src.includes('nenHoaVanImg,'));
}

// 15. Tổ tiên đúng tâm dưới cuốn thư mọi tờ (29/12/2026): người đầu họ
// trên từng tờ phái + tờ tổng không lệch tâm trang quá 30mm.
{
  for (const t of bo.to) {
    const layout = xepTo(t.thanhVien, t.wMm, t.hMm);
    check(`tổ tiên đúng tâm cuốn thư: ${t.nhan}`, doLechTamTo(layout, t.wMm) <= 30,
      `lệch=${doLechTamTo(layout, t.wMm).toFixed(0)}mm khổ=${t.wMm}x${t.hMm}`);
  check(`đường nối thẳng trực tiếp, không uốn vuông góc: ${t.nhan}`, layout.lines.every((ln) => ln.segments.every((sg) => sg.y2 > sg.y1)));
  }
}

// 16. Thu hẹp bề ngang các ô + đường nối ưu tiên thẳng đứng
// (29/12/2026): ô gọn bật, đệm 1mm, trần phóng chữ 1,2; ô dọc đời 7+
// hẹp hơn hẳn bản cũ, lệch tâm cha–con vẫn ≤ 45mm mọi tờ họ giả.
{
  check('bộ tranh bật ô gọn + đệm 1mm', (KHE_O_BO_TRANH as any).oGon === true && (KHE_O_BO_TRANH as any).padMm === 1);
  for (const t of bo.to) {
    const layout = xepTo(t.thanhVien, t.wMm, t.hMm);
    const doc = layout.boxes.filter((b) => b.doi >= 7).map((b) => b.w);
    if (doc.length) check(`ô dọc đời 7+ gọn (họ giả tên dài, ≤ 44mm): ${t.nhan}`, Math.max(...doc) <= 44,
      `maxW=${Math.max(...doc).toFixed(1)}mm`);
    // Chuỗi nối dòng phái đầu tờ (đời ≤5, hàng chỉ một ô): thẳng đứng
    // tuyệt đối dưới cuốn thư, tâm ô = tâm tờ (29/12/2026).
    for (let d = 1; d <= 5; d++) {
      const row = layout.boxes.filter((b) => b.doi === d);
      if (row.length === 1)
        check(`chuỗi nối dòng đời ${d} đúng tâm tờ: ${t.nhan}`,
          Math.abs(row[0].x + row[0].w / 2 - t.wMm / 2) <= 2,
          `cx=${(row[0].x + row[0].w / 2).toFixed(1)} tâm=${t.wMm / 2}`);
    }
    check(`đường nối ưu tiên thẳng đứng, lệch ≤ 45mm: ${t.nhan}`, doLechTB(layout) <= 45,
      `lệchTB=${doLechTB(layout).toFixed(1)}mm`);
  }
}

console.log(`test-bo-tranh-theo-chi: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
