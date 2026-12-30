// Chữ họ tên đồng nhất + hiệu năng in ấn (30/12/2026):
// - Phả đồ một tờ: ô dọc nhiều vợ không còn co chữ riêng ô/từng tên;
//   một cỡ chung tính theo ô nhiều từ nhất và từ dài nhất.
// - Ba luồng còn lại: họ tên cùng nhóm đời một font một size, vợ
//   bằng chồng (chỉ tên quá dài mới co riêng theo chốt cũ).
import type { Member } from '../src/types/genealogy';
import { layoutPoster } from '../src/utils/posterLayout';
import { xepBanInVr6 } from '../src/features/in-moi/ban-in-vr6/kieuVr6';
import { xepMotTo, KHO_MOT_TO_MAC_DINH, tachTenDoc } from '../src/features/in-moi/pha-do-mot-to/xepMotTo';
import { veMotTo } from '../src/features/in-moi/pha-do-mot-to/veMotTo';
import { tachTu, textWidthMm } from '../src/utils/posterLayout';
import { tenHienThiIn } from '../src/utils/genealogyRules';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, x = '') => { if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${x}`); } };
let seq = 0;
const mk = (p: Partial<Member>): Member => ({
  id: `m${++seq}`, ho_ten: 'Lê Công Văn Đức', vai_tro: 'xuat_dinh', gioi_tinh: 'Nam',
  doi: 1, id_bo: '', id_chong: '', thu_tu: seq, trang_thai: 'da_mat', nam_sinh: '1900',
  ngay_mat: '1970', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '', noi_cong_tac: '',
  hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '', dia_chi: '', ghi_chu: '',
  chua_xac_minh: false, id_me: '', biet_danh: '', noi_an_tang: '', link_ban_do: '',
  hien_thi_in: true, ...p,
} as Member);
const soChinh: Record<number, number> = { 1: 1, 2: 1, 3: 9, 4: 8, 5: 23, 6: 32, 7: 74, 8: 167, 9: 213, 10: 167, 11: 73, 12: 25, 13: 5 };
const ten = ['Lê Công Văn Đức', 'Nguyễn Thị Thanh Huyền', 'Lê Công Trương(Dụng)', 'Trần Thị Phương Linh', 'Lê Công Quốc Bảo', 'Phạm Thị Thu Hằng'];
const members: Member[] = [];
let frontier: Member[] = [];
for (let doi = 1; doi <= 13; doi++) {
  const next: Member[] = [];
  for (let i = 0; i < soChinh[doi]; i++) {
    const female = doi >= 5 && i % 3 === 2;
    const m = mk({
      doi, ho_ten: ten[(seq + i) % ten.length],
      vai_tro: female ? 'con_gai' : 'xuat_dinh', gioi_tinh: female ? 'Nu' : 'Nam',
      id_bo: frontier.length ? frontier[i % frontier.length].id : '',
    });
    members.push(m);
    if (!female) next.push(m);
  }
  frontier = next.length ? next : frontier;
}
const chong = members.filter((m) => m.vai_tro === 'xuat_dinh' && m.doi >= 5 && m.doi <= 11);
for (let i = 0; i < 202; i++) {
  const h = chong[i % chong.length];
  members.push(mk({ doi: h.doi, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: h.id, ho_ten: ten[i % ten.length] }));
}
// Một ông đời 8 có thêm 4 vợ (ô dọc 15 từ) — trường hợp anh Lê chụp.
const ongNhieuVo = chong.find((m) => m.doi === 8)!;
for (const t of ['Lê Thị Ngọ', 'Thị Hiu', 'Nguyễn Thị Thanh Huyền', 'Trần Thị Phương Linh'])
  members.push(mk({ doi: 8, vai_tro: 'vo_dau', gioi_tinh: 'Nu', id_chong: ongNhieuVo.id, ho_ten: t }));

// Phả đồ một tờ: cỡ chữ dọc duy nhất, vừa ô nhiều từ nhất + từ dài nhất.
const bc = xepMotTo(members, KHO_MOT_TO_MAC_DINH);
const oDoc = bc.o.filter((b) => !b.ngang);
const maxTu = Math.max(...oDoc.map((b) => [b.nguoi, ...b.vo]
  .flatMap((p) => tachTu(tenHienThiIn(p.ho_ten, p.doi))).length));
check('ô nhiều vợ có mặt trong dữ liệu thử', maxTu >= 12, `maxTu=${maxTu}`);
// 15:12 30/12/2026: ô dọc cao theo số từ, không còn cao đều —
// kiểm từng ô: bước dòng của ô đó >= 1,05 cỡ chữ chung (không tràn).
const oTran = oDoc.filter((b) => {
  const soTu = [b.nguoi, ...b.vo]
    .reduce((s, p) => s + tachTenDoc(p.ho_ten, p.doi).length, 0);
  return (b.h - 4 * (bc.hMm / 1500)) / soTu < bc.coChuDocMm * 1.05;
});
check('cỡ chữ dọc vừa chiều cao từng ô theo số từ',
  oTran.length === 0,
  `co=${bc.coChuDocMm.toFixed(2)} maxTu=${maxTu} oTran=${oTran.length}`);
const tuDaiNhat = Math.max(...oDoc.flatMap((b) => [b.nguoi, ...b.vo]
  .flatMap((p) => tachTu(tenHienThiIn(p.ho_ten, p.doi).toUpperCase()))
  .map((t) => textWidthMm(t, bc.coChuDocMm, { font: 'cond' }))));
check('từ dài nhất vừa bề ngang ô ở cỡ chung', tuDaiNhat <= bc.beRongODocMm - 1.2 * (bc.hMm / 1500) + 0.01,
  `tu=${tuDaiNhat.toFixed(2)} o=${bc.beRongODocMm.toFixed(2)}`);
// Vẽ thử bằng ctx giả: mọi họ tên ô dọc đúng một cỡ chữ.
const coDaVe = new Set<string>();
const ctxGia = new Proxy({}, {
  get: (_t, prop) => {
    if (prop === 'measureText') return (t: string) => ({ width: t.length * 2 });
    if (prop === 'font') return '';
    return () => undefined;
  },
  set: (_t, prop, v) => {
    if (prop === 'font' && typeof v === 'string') {
      const m = v.match(/600 ([\d.]+)px "Barlow Condensed"/);
      if (m) coDaVe.add(m[1]);
    }
    return true;
  },
});
veMotTo(ctxGia as never, bc, { nen: null, denLong: null, truc: null }, {});
check('vẽ Phả đồ một tờ: họ tên chỉ một cỡ chữ dọc + cỡ ô ngang theo đời',
  [...coDaVe].filter((c) => Math.abs(Number(c) - bc.coChuDocMm) < 0.001).length === 1 && coDaVe.size <= 6,
  [...coDaVe].join(','));

// Hai luồng chính: một cỡ cho cả hai nhóm đời.
const sizes = (l: { boxes: { doi: number; textLines: { kind: string; fontMm: number }[] }[] }) => {
  const s = new Set<string>();
  for (const b of l.boxes) for (const x of b.textLines)
    if (x.kind === 'main' || x.kind === 'wife') s.add(x.fontMm.toFixed(2));
  return s;
};
check('phả đồ trực quan: họ tên một cỡ',
  sizes(layoutPoster(members, { posterWmm: 7200, posterHmm: 2250, moiNguoiMotO: true, hepOMm: 13.5, font: 'cond' })).size === 1);
check('bản in gia phả: họ tên một cỡ',
  sizes(xepBanInVr6(members, { posterWmm: 14400, posterHmm: 2700, moiNguoiMotO: true }).layout).size === 1);

console.log(`test-chu-dong-nhat-hieu-nang: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
