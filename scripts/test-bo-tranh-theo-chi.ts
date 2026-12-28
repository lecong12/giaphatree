// Bộ tranh theo chi cho họ đông người (src/features/in-moi/bo-tranh-theo-chi).
// Kiểm: kiểm nhanh vừa khổ khớp measureRowPoster; họ nhỏ ra 1 tờ; họ giả
// ≥ 900 người chia đủ người, tờ nào cũng vẽ được thật bằng kiểu Vr6, tờ chi
// có đường lên tổ, không còn 2 tờ nhỏ gộp được mà chưa gộp; không đổi dữ liệu.
// Bản 28/12/2026: thêm kiểm vẽ thật bằng Vr6 (xepTo) và kiểm gộp tờ nhỏ.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { measureRowPoster } from '../src/utils/posterRowLayout';
import { membersForPrint } from '../src/utils/printVisibility';
import { chiaBoTranh, duongLenTo, timDoiTong, vuaKho, vuaKhoNhanh, GOP_TOI_DA } from '../src/features/in-moi/bo-tranh-theo-chi/chiaBoTranh';
import { veTo, xepTo } from '../src/features/in-moi/bo-tranh-theo-chi/veToTranh';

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
  check(`tờ ${i + 1} (${t.nhan}) vừa khổ thật`, measureRowPoster(t.thanhVien).chosen !== null);
  let veDuoc = true;
  try { xepTo(t.thanhVien); } catch { veDuoc = false; }
  check(`tờ ${i + 1} vẽ được thật bằng kiểu Vr6`, veDuoc);
  check(`tờ ${i + 1} không trùng người`, new Set(t.thanhVien.map((m) => m.id)).size === t.thanhVien.length);
  if (t.loai === 'chi' && t.chiIds.length === 1) {
    const dau = dongIn.find((m) => m.id === t.chiIds[0])!;
    const tren = duongLenTo(dongIn, dau.id);
    check(`tờ ${i + 1}: đường lên tổ đủ Đời 1..${dau.doi - 1}`,
      tren.length === dau.doi - 1 && tren.every((m, k) => m.doi === k + 1)
      && tren.every((m) => t.thanhVien.some((x) => x.id === m.id)));
  }
}

// 3. Kiểm nhanh khớp measureRowPoster (sàn chữ hai bên phải trùng nhau).
const bo10: Member[][] = [dongIn, mau.length ? membersForPrint(mau) : []];
for (let k = 1; k <= Math.max(...dongIn.map((m) => m.doi)); k++) bo10.push(dongIn.filter((m) => m.doi <= k));
for (const t of bo.to) bo10.push(t.thanhVien);
let khop = 0;
for (const s of bo10) if (vuaKhoNhanh(s) === (measureRowPoster(s).chosen !== null)) khop++;
check(`kiểm nhanh khớp measureRowPoster (${khop}/${bo10.length})`, khop === bo10.length && bo10.length >= 10);
check('timDoiTong = doiTong', timDoiTong(dongIn) === bo.doiTong);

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
check('vẽ tờ có nhãn phạm vi', chu.includes(toChi.nhan) && !!kq.nhanPhamVi, toChi.nhan);
if (kq.nhanPhamVi && kq.chuThich) {
  const a = kq.nhanPhamVi, b = kq.chuThich;
  check('nhãn phạm vi không đè ô chú thích', !(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
}
const deCat = layout.boxes.some((bx) => kq.nhanPhamVi && bx.x < kq.nhanPhamVi.x + kq.nhanPhamVi.w && kq.nhanPhamVi.x < bx.x + bx.w
  && bx.y < kq.nhanPhamVi.y + kq.nhanPhamVi.h && kq.nhanPhamVi.y < bx.y + bx.h);
check('nhãn phạm vi không đè ô người', !deCat);

// 5. Gộp tờ nhỏ: không còn 2 tờ nhỏ nào gộp chung vừa khổ mà chưa gộp.
const toNho = bo.to.filter((t) => t.loai !== 'tong' && t.thanhVien.length <= GOP_TOI_DA);
let conGopDuoc = 0;
for (let i = 0; i < toNho.length; i++)
  for (let j = i + 1; j < toNho.length; j++) {
    const ids = new Set([...toNho[i].thanhVien, ...toNho[j].thanhVien].map((m) => m.id));
    if (vuaKho(dongIn.filter((m) => ids.has(m.id)))) conGopDuoc++;
  }
check('gộp tờ nhỏ: không còn cặp tờ nhỏ gộp được', conGopDuoc === 0, String(conGopDuoc));
check('vuaKho chặt hơn kiểm nhanh', bo.to.every((t) => vuaKho(t.thanhVien) && vuaKhoNhanh(t.thanhVien)));

// 6. Không đổi dữ liệu đầu vào.
check('dữ liệu mẫu không bị sửa', JSON.stringify(mau) === goc);

console.log(`test-bo-tranh-theo-chi: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
