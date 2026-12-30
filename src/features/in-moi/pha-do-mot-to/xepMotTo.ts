// Luồng in thứ tư "Phả đồ một tờ" (29/12/2026): một tờ ngang toàn họ
// kiểu mẫu họ Phan Viết. Vợ chồng chung một ô; đời 1-4 ô ngang, đời 5+
// ô dọc; nền ô tô màu theo 4 phái từ đời 5. File thuần, không phụ
// thuộc trình duyệt để test chạy bằng Node. Không đụng 3 luồng in cũ.
import type { Member } from '../../../types/genealogy';
import { siblingComparator, tenHienThiIn } from '../../../utils/genealogyRules';
import { tachTu, textWidthMm } from '../../../utils/posterLayout';

export interface KhoMotTo { id: string; label: string; wMm: number; hMm: number }
export const KHO_MOT_TO: KhoMotTo[] = [
  { id: '120x180', label: '120×180 cm', wMm: 1800, hMm: 1200 },
  { id: '150x225', label: '150×225 cm', wMm: 2250, hMm: 1500 },
  { id: '160x240', label: '160×240 cm', wMm: 2400, hMm: 1600 },
  { id: '180x270', label: '180×270 cm', wMm: 2700, hMm: 1800 },
  { id: '200x300', label: '200×300 cm', wMm: 3000, hMm: 2000 },
  { id: '240x360', label: '240×360 cm', wMm: 3600, hMm: 2400 },
];
// Anh Lê chốt 29/12/2026: họ đông nên mặc định khổ lớn 200×300 cm.
export const KHO_MOT_TO_MAC_DINH = KHO_MOT_TO.find((x) => x.id === '200x300') ?? KHO_MOT_TO[1];

// Màu 4 phái: Nhất hồng, Nhì cam, Ba xanh lá, Bốn xanh dương.
export const MAU_PHAI = [
  { ten: 'Phái Nhất', nen: '#fbdfe2', vien: '#b23a48' },
  { ten: 'Phái Nhì', nen: '#fdebd3', vien: '#c77414' },
  { ten: 'Phái Ba', nen: '#dff2dc', vien: '#2e7d32' },
  { ten: 'Phái Bốn', nen: '#dbeafe', vien: '#1d4ed8' },
];

// Cỡ chữ ô ngang đời 1-5 (hệ số k=H/1500), dùng chung xếp/vẽ.
// Anh Lê 12:02-12:03 30/12/2026: ô ngang họ tên đời đầu rộng và
// to quá so với ô dọc — thu rõ rệt (trước 11,5/10/9,5/9/9) xuống
// tương đối hài hòa ô dọc, vẫn đọc rõ, vợ bằng chồng.
export const CO_CHU_NGANG_K = [7, 6.5, 6.2, 6, 6];
export const coChuNgangK = (doi: number) => CO_CHU_NGANG_K[Math.min(Math.max(doi, 1), 5) - 1];

export interface OMotTo {
  id: string; // id người chính của ô
  nguoi: Member;
  vo: Member[];
  doi: number;
  phai: number; // -1 = đời 1-4 chưa chia phái / chưa nối
  x: number; y: number; w: number; h: number; // mm, x/y góc trên trái
  cx: number;
  ngang: boolean;
  chuaNoi?: boolean;
  con: OMotTo[];
  cha: OMotTo | null;
}
export interface BoCucMotTo {
  wMm: number; hMm: number;
  o: OMotTo[];
  chuaNoi: OMotTo[];
  tongNguoi: number;
  coChuDocMm: number; // cỡ chữ ô dọc đời 5+ (nhỏ nhất của tranh)
  beRongODocMm: number;
  tamToTienMm: number; // tâm x ô đời 1, phải = wMm/2
  maxDoi: number;
  daiPhai: { phai: number; x0: number; x1: number }[]; // dải dọc riêng từng phái từ đời 5
}

interface DonVi { nguoi: Member; vo: Member[]; con: DonVi[]; cha: DonVi | null; slots: number; phai: number }

export function xepMotTo(members: Member[], kho: KhoMotTo = KHO_MOT_TO_MAC_DINH): BoCucMotTo {
  const { wMm: W, hMm: H } = kho;
  const k = H / 1500;
  const byId = new Map(members.map((m) => [m.id, m]));
  const cmp = siblingComparator(members);
  // Đơn vị ô: người chính + vợ (vo_dau có id_chong trỏ đúng). Vợ không
  // rõ chồng thành ô riêng ở hàng Chưa nối, không bỏ sót ai.
  const voCua = new Map<string, Member[]>();
  const le: Member[] = [];
  for (const m of members) {
    if (m.vai_tro === 'vo_dau' && m.id_chong && byId.has(m.id_chong) && m.id_chong !== m.id) {
      const a = voCua.get(m.id_chong) ?? [];
      a.push(m);
      voCua.set(m.id_chong, a);
    } else le.push(m);
  }
  for (const a of voCua.values()) a.sort((x, y) => x.thu_tu - y.thu_tu);
  const donVi = new Map<string, DonVi>();
  for (const m of le) donVi.set(m.id, { nguoi: m, vo: voCua.get(m.id) ?? [], con: [], cha: null, slots: 1, phai: -1 });
  const goc: DonVi[] = [];
  const chuaNoiDv: DonVi[] = [];
  const minDoi = le.reduce((a, m) => Math.min(a, m.doi || 99), 99);
  for (const dv of donVi.values()) {
    const cha = dv.nguoi.id_bo ? donVi.get(dv.nguoi.id_bo) : undefined;
    if (cha && cha !== dv) { dv.cha = cha; cha.con.push(dv); }
    else if (dv.nguoi.doi <= minDoi && dv.nguoi.vai_tro !== 'vo_dau') goc.push(dv);
    else chuaNoiDv.push(dv);
  }
  for (const dv of donVi.values()) dv.con.sort((a, b) => cmp(a.nguoi, b.nguoi));
  goc.sort((a, b) => cmp(a.nguoi, b.nguoi));
  // Phái: tổ đời 5 của mỗi người (đi ngược id_bo); thứ tự phái theo
  // thứ tự anh em của các cụ đời 5 (Nhất Phú, Nhì Sinh, Ba Lại, Bốn Nhơn).
  const cuDoi5 = [...donVi.values()].filter((d) => d.nguoi.doi === 5 && d.cha)
    .sort((a, b) => cmp(a.nguoi, b.nguoi));
  const phaiCuaCu = new Map(cuDoi5.map((d, i) => [d.nguoi.id, i % MAU_PHAI.length]));
  const ganPhai = (dv: DonVi, phai: number) => {
    dv.phai = dv.nguoi.doi >= 5 ? (phaiCuaCu.get(dv.nguoi.id) ?? phai) : -1;
    for (const c of dv.con) ganPhai(c, dv.phai);
  };
  for (const g of goc) ganPhai(g, -1);
  // Xếp kín từng hàng đời như mẫu: thứ tự ô trong hàng theo nhánh
  // (DFS), hàng đông nhất quyết bề rộng ô dọc; cha nối bus ngang tới
  // các con. Tổ tiên đời 1 đặt đúng tâm trang riêng.
  const thuTuHang = new Map<DonVi, { i: number; n: number }>();
  const demHang = new Map<number, number>();
  // Thứ tự trong (phái, đời) để xếp ô đời 5+ gọn trong dải phái.
  const thuTuPhai = new Map<DonVi, { i: number; n: number }>();
  const demPhaiDoi = new Map<string, number>();
  const duyet = (dv: DonVi) => {
    const i = demHang.get(dv.nguoi.doi) ?? 0;
    demHang.set(dv.nguoi.doi, i + 1);
    thuTuHang.set(dv, { i, n: 0 });
    if (dv.nguoi.doi >= 5 && dv.phai >= 0) {
      const khoa = `${dv.phai}-${dv.nguoi.doi}`;
      const j = demPhaiDoi.get(khoa) ?? 0;
      demPhaiDoi.set(khoa, j + 1);
      thuTuPhai.set(dv, { i: j, n: 0 });
    }
    for (const c of dv.con) duyet(c);
  };
  for (const g of goc) duyet(g);
  for (const [dv, t] of thuTuHang) t.n = demHang.get(dv.nguoi.doi) ?? 1;
  for (const [dv, t] of thuTuPhai) t.n = demPhaiDoi.get(`${dv.phai}-${dv.nguoi.doi}`) ?? 1;
  // Vùng cây giữa hai tấm câu đối. Tấm thu hẹp 0,051W -> 0,042W
  // (anh Lê 13:33 30/12/2026), cây dùng phần ngang dôi ra:
  // 0,128–0,872W -> 0,118–0,882W, vẫn chừa khe với mép trong tấm.
  const cayX0 = W * 0.118, cayX1 = W * 0.882, cayW = cayX1 - cayX0;
  // Anh Lê 23:07 29/12/2026: mỗi phái một dải dọc riêng từ đời 5,
  // con cháu không lấn vùng phái khác (hàng thưa trước đây trải kín
  // trang nên ô hàng dưới cùng nằm qua vùng phái khác). Bề rộng dải
  // tỉ lệ nhu cầu đời đông nhất của phái, chừa khe nhỏ giữa các dải.
  const nhuCau = MAU_PHAI.map((_, phai) => {
    let m = 0;
    for (const [khoa, n] of demPhaiDoi) {
      const doiKhoa = Number(khoa.split('-')[1]);
      if (khoa.startsWith(`${phai}-`) && doiKhoa >= 6) m = Math.max(m, n);
    }
    return m;
  });
  // Phái chỉ có cụ đời 5 (chưa có con cháu đời 6+) vẫn giữ một dải
  // hẹp để ô đời 5 nằm đúng vùng phái của mình.
  const phaiCoMat = nhuCau.map((n, phai) => ({
    n: Math.max(n, [...demPhaiDoi.keys()].some((khoa) => khoa.startsWith(`${phai}-`)) ? 1 : 0),
    phai,
  })).filter((x) => x.n > 0);
  const kheDai = phaiCoMat.length > 1 ? Math.min(14 * k, cayW * 0.008) : 0;
  const tongNhuCau = phaiCoMat.reduce((a, x) => a + x.n, 0) || 1;
  const daiPhai: BoCucMotTo['daiPhai'] = [];
  {
    let x = cayX0;
    const khaDung = cayW - kheDai * Math.max(0, phaiCoMat.length - 1);
    for (const { n, phai } of phaiCoMat) {
      const rong = khaDung * n / tongNhuCau;
      daiPhai.push({ phai, x0: x, x1: x + rong });
      x += rong + kheDai;
    }
  }
  const daiCua = new Map(daiPhai.map((d) => [d.phai, d]));
  // Bề rộng slot ô dọc theo dải chật nhất (band/đời đông nhất của phái).
  let slotW = cayW;
  for (const d of daiPhai) slotW = Math.min(slotW, (d.x1 - d.x0) / Math.max(1, nhuCau[d.phai]));
  if (!daiPhai.length) slotW = cayW;
  const oDocW = Math.max(5.5 * k, Math.min(15 * k, slotW * 0.88));
  // Chữ họ tên ô dọc ĐỒNG NHẤT một font một size cho mọi ô, vợ bằng
  // chồng (anh Lê 10:45–10:46 30/12/2026: ô nhiều vợ chữ nhỏ hơn ô
  // ít vợ, to nhỏ khác nhau rõ). Cỡ chung tính theo ô nhiều từ nhất
  // và từ dài nhất toàn tranh: ô đông vợ thì khoảng cách dòng khít
  // lại, không thu nhỏ chữ riêng ô đó hay riêng từng tên.
  let maxTu = 1, maxTuRong = 0;
  for (const dv of donVi.values()) {
    if (dv.nguoi.doi < 6) continue;
    // tachTu tách cả trước dấu ngoặc ("TRƯƠNG(DỤNG)" -> 2 dòng) như
    // các luồng in khác; không tách thì một từ đó ép cỡ chữ dọc
    // chung xuống ~1,3mm ở khổ 200x300, mất tương đối với ô ngang.
    const tu = [dv.nguoi, ...dv.vo].flatMap((p) =>
      tachTu(tenHienThiIn(p.ho_ten, p.doi).toUpperCase()));
    maxTu = Math.max(maxTu, tu.length);
    for (const t of tu) maxTuRong = Math.max(maxTuRong, textWidthMm(t, 1, { font: 'cond' }));
  }
  const maxDoiSom = members.reduce((a, m) => Math.max(a, m.doi || 0), 0);
  const caoODoc = ((H * 0.905 - H * 0.448) / Math.max(1, maxDoiSom - 5)) * 0.70;
  const coChuDoc = Math.min(
    4.6 * k, oDocW * 0.62,
    (caoODoc - 4 * k) / (maxTu * 1.08),
    maxTuRong > 0 ? (oDocW - 1.2 * k) / maxTuRong : Infinity,
  );
  const maxDoi = members.reduce((a, m) => Math.max(a, m.doi || 0), 0);
  // Hàng đời: đời 1–5 ô ngang phía trên, đời 6+ ô dọc phía dưới.
  const hangY = (doi: number): { y: number; h: number } => {
    // Ô thu gọn một tí theo anh Lê 21:21 (trước: ngang 0,044H, dọc
    // 0,80 bước hàng — hơi dài thừa); vẫn đủ chỗ cho họ tên vợ chồng.
    // Đời 1 hạ rõ xuống dưới cuốn thư (anh Lê 21:35: ô thủy tổ
    // đang chồng/che cuốn thư); các hàng 1-4 giãn đều, cân với vùng cây.
    // Chiều cao ô ngang thu hẹp thêm (anh Lê 21:55: 0,036H -> 0,030H;
    // 22:18 giảm thêm một tí nữa: 0,030H -> 0,026H).
    // Chiều cao ô ngang thu theo cỡ chữ mới (12:02: 0,026H -> 0,017H),
    // vẫn đủ 3 dòng họ tên (chồng + 2 vợ) ở cỡ 6k.
    if (doi <= 5) return { y: H * (0.228 + (doi - 1) * 0.042), h: H * 0.017 };
    const soHangDoc = Math.max(1, maxDoi - 5);
    const y0 = H * 0.448, y1 = H * 0.905;
    const buoc = (y1 - y0) / soHangDoc;
    return { y: y0 + (doi - 6) * buoc + buoc * 0.15, h: buoc * 0.70 };
  };
  const o: OMotTo[] = [];
  const dat = (dv: DonVi, cha: OMotTo | null): OMotTo => {
    const doi = dv.nguoi.doi;
    const { y, h } = hangY(doi);
    const ngang = doi <= 5;
    const t = thuTuHang.get(dv) ?? { i: 0, n: 1 };
    const dai = doi >= 5 ? daiCua.get(dv.phai) : undefined;
    const tp = thuTuPhai.get(dv);
    const cx = doi === 1 ? W / 2
      : doi <= 4 ? W * 0.17 + ((t.i + 0.5) / t.n) * W * 0.66
      : dai && tp ? dai.x0 + ((tp.i + 0.5) / tp.n) * (dai.x1 - dai.x0)
      : cayX0 + ((t.i + 0.5) / t.n) * cayW;
    let w = oDocW;
    if (ngang) {
      const co = coChuNgangK(doi) * k;
      const ten = [dv.nguoi, ...dv.vo].map((p) => tenHienThiIn(p.ho_ten, p.doi).toUpperCase());
      const daiNhat = Math.max(...ten.map((t) => t.length), 1);
      // Bề rộng ô ngang thu rõ rệt (12:03: tối thiểu 58k -> 40k,
      // lề 14k -> 8k) tương đối với ô dọc hẹp.
      w = Math.min((W * 0.66) / t.n - 6 * k, Math.max(40 * k, daiNhat * co * 0.44 + 8 * k));
    }
    const box: OMotTo = {
      id: dv.nguoi.id, nguoi: dv.nguoi, vo: dv.vo, doi, phai: dv.phai,
      x: cx - w / 2, y, w, h, cx, ngang, con: [], cha,
    };
    o.push(box);
    for (const c of dv.con) box.con.push(dat(c, box));
    return box;
  };
  // Đặt cây rồi dịch ngang để tổ tiên đời 1 đúng tâm trang; nếu tràn
  // vùng cây thì thu slot đều hai phía quanh tâm.
  const gocO: OMotTo[] = goc.map((g) => dat(g, null));
  const toTien = gocO[0];
  if (toTien) {
    const lech = W / 2 - toTien.cx;
    const trai = Math.min(...o.map((b) => b.x)) + lech;
    const phai = Math.max(...o.map((b) => b.x + b.w)) + lech;
    const vuot = Math.max(cayX0 - trai, phai - cayX1, 0);
    const tiLe = vuot > 0 ? Math.max(0.5, 1 - vuot / (cayW / 2)) : 1;
    for (const b of o) {
      if (!b.ngang) continue; // ô dọc khóa trong dải phái, không dịch
      b.cx = W / 2 + (b.cx + lech - W / 2) * tiLe;
      b.x = b.cx - b.w / 2;
    }
  }
  // Hàng Chưa nối ở chân tranh, ô ngang nhỏ xếp từ trái.
  const chuaNoi: OMotTo[] = [];
  let cxNoi = W * 0.135;
  for (const dv of chuaNoiDv.sort((a, b) => a.nguoi.doi - b.nguoi.doi || cmp(a.nguoi, b.nguoi))) {
    const ten = tenHienThiIn(dv.nguoi.ho_ten, dv.nguoi.doi).toUpperCase();
    const w = Math.max(52 * k, ten.length * 3.4 * k + 12 * k);
    const box: OMotTo = {
      id: dv.nguoi.id, nguoi: dv.nguoi, vo: dv.vo, doi: dv.nguoi.doi, phai: -1,
      x: cxNoi, y: H * 0.914, w, h: H * 0.022, cx: cxNoi + w / 2,
      ngang: true, chuaNoi: true, con: [], cha: null,
    };
    chuaNoi.push(box);
    o.push(box);
    cxNoi += w + 6 * k;
  }
  const tongNguoi = o.reduce((s, b) => s + 1 + b.vo.length, 0);
  return {
    wMm: W, hMm: H, o, chuaNoi, tongNguoi,
    coChuDocMm: coChuDoc, beRongODocMm: oDocW,
    tamToTienMm: toTien ? toTien.cx : W / 2, maxDoi, daiPhai,
  };
}
