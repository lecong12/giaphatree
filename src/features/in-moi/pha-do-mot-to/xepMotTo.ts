// Luồng in thứ tư "Phả đồ một tờ" (29/12/2026): một tờ ngang toàn họ
// kiểu mẫu họ Phan Viết. Vợ chồng chung một ô; đời 1-4 ô ngang, đời 5+
// ô dọc; nền ô tô màu theo 4 phái từ đời 5. File thuần, không phụ
// thuộc trình duyệt để test chạy bằng Node. Không đụng 3 luồng in cũ.
import type { Member } from '../../../types/genealogy';
import { siblingComparator, tenHienThiIn } from '../../../utils/genealogyRules';
import { boDau, tenDep } from '../../../utils/lineage';
import { tachTu, textWidthMm } from '../../../utils/posterLayout';

export interface KhoMotTo { id: string; label: string; wMm: number; hMm: number }
export const KHO_MOT_TO: KhoMotTo[] = [
  // Anh Lê 14:20 30/12/2026: thu hẹp chiều cao toàn trang rõ rệt,
  // giữ bề rộng — tỉ lệ 3:2 -> 15:8 (cao giảm 20%), mặc định
  // 300x160cm thay 300x200cm, các khổ chọn thấp tương ứng.
  { id: '96x180', label: '96×180 cm', wMm: 1800, hMm: 960 },
  { id: '120x225', label: '120×225 cm', wMm: 2250, hMm: 1200 },
  { id: '128x240', label: '128×240 cm', wMm: 2400, hMm: 1280 },
  { id: '144x270', label: '144×270 cm', wMm: 2700, hMm: 1440 },
  { id: '160x300', label: '160×300 cm', wMm: 3000, hMm: 1600 },
  { id: '160x360', label: '160×360 cm', wMm: 3600, hMm: 1600 },
  // Anh Lê 14:42-14:43 30/12/2026: chữ ô dọc quá nhỏ, phải gần
  // tương đương ô ngang — tăng bề rộng mặc định, giữ chiều cao
  // đã thu hẹp tương đối (176x400 thay 160x300).
  // Anh Lê 15:12 30/12/2026: ô dọc còn cao quá, giảm tiếp — ô cao
  // theo số từ thực tế (xem caoODocTheoTu) nên khoảng trống dôi ra
  // nén chiều cao trang: mặc định 176 -> 160cm cao, rộng giữ 400.
  { id: '160x400', label: '160×400 cm', wMm: 4000, hMm: 1600 },
  { id: '176x400', label: '176×400 cm', wMm: 4000, hMm: 1760 },
  { id: '192x440', label: '192×440 cm', wMm: 4400, hMm: 1920 },
  // Anh Lê 16:20 30/12/2026: tăng thêm chiều ngang giấy để hiển
  // thị rõ — mặc định rộng 400 -> 480cm, cao 176cm tương đối.
  { id: '176x480', label: '176×480 cm', wMm: 4800, hMm: 1760 },
];
// Mặc định 176×480 cm (16:20): rộng 480 để chữ/khe chi rõ hơn,
// cao 176 tương đối, ô dọc cao theo số từ.
export const KHO_MOT_TO_MAC_DINH = KHO_MOT_TO.find((x) => x.id === '176x480') ?? KHO_MOT_TO[1];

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
// 14:43: giảm thêm chữ ngang để gần tương đương chữ dọc đã tăng
// mạnh (trước [7, 6.5, 6.2, 6, 6], đời 5 ở mặc định 6,4mm).
export const CO_CHU_NGANG_K = [5.4, 5.1, 4.9, 4.7, 4.7];
export const coChuNgangK = (doi: number) => CO_CHU_NGANG_K[Math.min(Math.max(doi, 1), 5) - 1];

// Tên dính chữ kiểu "NguyễnThị Vy" tách thành hai từ khi in ô dọc
// (anh Lê: phải tách ra chứ) — không tách thì một từ đó ép cỡ chữ
// dọc chung xuống gần một nửa. Chỉ đổi hiển thị in, không sửa dữ liệu.
export const tachTenDoc = (hoTen: string, doi: number): string[] =>
  tachTu(tenHienThiIn(hoTen, doi)
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').toUpperCase());

// Chiều cao ô dọc THEO SỐ TỪ thực tế (anh Lê 15:12 30/12/2026:
// ô 3 từ "CU CON LONG" cao 73mm thừa trống, còn cao quá, giảm
// tiếp rõ rệt, giữ chữ to 3,93mm gần ô ngang). Trước đây mọi ô
// dọc cao đều 0,68 bước hàng bất kể ít/nhiều chữ. Nay bước dòng
// 1,34 cỡ chữ chung + lề trên/dưới 7k, sàn tương đương 3,6 từ để
// ô 1-3 từ vẫn là hình chữ nhật đứng, trần là cao tối đa của hàng
// (ô 12 từ, 3 vợ, vẫn đủ chỗ, không tràn chữ, không co chữ riêng).
// Anh Lê 15:47 30/12/2026: ô dọc rút ngắn quá, cho cao hơn một tí
// (tăng đệm trên/dưới chữ 1,22->1,34, lề 4k->7k), giữ chữ to.
export const caoODocTheoTu = (soTu: number, coChuDoc: number, k: number, caoToiDa: number): number =>
  Math.min(caoToiDa, Math.max(3.6, soTu) * coChuDoc * 1.34 + 7 * k);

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

interface DonVi { nguoi: Member; vo: Member[]; con: DonVi[]; cha: DonVi | null; slots: number; phai: number; dai: number }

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
    if ((m.vai_tro === 'vo_dau' || m.vai_tro === 'con_re') && m.id_chong && byId.has(m.id_chong) && m.id_chong !== m.id) {
      const a = voCua.get(m.id_chong) ?? [];
      a.push(m);
      voCua.set(m.id_chong, a);
    } else le.push(m);
  }
  for (const a of voCua.values()) a.sort((x, y) => x.thu_tu - y.thu_tu);
  const donVi = new Map<string, DonVi>();
  for (const m of le) donVi.set(m.id, { nguoi: m, vo: voCua.get(m.id) ?? [], con: [], cha: null, slots: 1, phai: -1, dai: -1 });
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
  // Phái (anh Lê đính chính 14:17 30/12/2026: Phái Bốn nhánh Lê
  // Công Nhơn bị xếp đầu tiên bên trái): CHỈ 4 cụ đời 5 có cháu
  // (đời 7+) mới là cụ đầu phái, thứ tự trái→phải Nhất Phú, Nhì
  // Sinh, Ba Lại, Bốn Nhơn như Bộ tranh theo phái. Bản cũ gán phái
  // theo i%4 trên MỌI cụ đời 5 nên màu/thứ tự phái sai. Cụ đời 5
  // còn lại không thuộc phái nào (phai=-1, ô vàng nhạt), chỉ mượn
  // một dải để xếp chỗ trong hàng đời 5, không tô màu phái.
  const THU_TU_CU_PHAI = ['le cong phu', 'le cong sinh', 'le cong lai', 'le cong nhon'];
  const coChau = (dv: DonVi): boolean =>
    dv.con.some((c) => c.nguoi.doi >= 7 || coChau(c));
  const cuPhai = [...donVi.values()]
    .filter((d) => d.nguoi.doi === 5 && d.cha && coChau(d))
    .sort((a, b) => {
      const ia = THU_TU_CU_PHAI.indexOf(boDau(tenDep(a.nguoi)).trim());
      const ib = THU_TU_CU_PHAI.indexOf(boDau(tenDep(b.nguoi)).trim());
      const ra = ia < 0 ? THU_TU_CU_PHAI.length : ia;
      const rb = ib < 0 ? THU_TU_CU_PHAI.length : ib;
      return ra - rb || cmp(a.nguoi, b.nguoi);
    })
    .slice(0, MAU_PHAI.length);
  const phaiCuaCu = new Map(cuPhai.map((d, i) => [d.nguoi.id, i]));
  let demMuonDai = 0;
  const ganPhai = (dv: DonVi, phai: number, dai: number) => {
    if (dv.nguoi.doi >= 5) {
      const cuaCu = phaiCuaCu.get(dv.nguoi.id);
      dv.phai = cuaCu ?? phai;
      // Cụ đời 5 ngoài phái mượn dải luân phiên để xếp hàng đời 5;
      // con cháu của cụ đó (vd nhánh Lê Công Hồ) ở cùng dải mượn.
      dv.dai = cuaCu ?? (dai >= 0 ? dai
        : (cuPhai.length ? demMuonDai++ % cuPhai.length : -1));
    }
    for (const c of dv.con) ganPhai(c, dv.phai, dv.dai);
  };
  for (const g of goc) ganPhai(g, -1, -1);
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
    if (dv.nguoi.doi >= 5 && dv.dai >= 0) {
      const khoa = `${dv.dai}-${dv.nguoi.doi}`;
      const j = demPhaiDoi.get(khoa) ?? 0;
      demPhaiDoi.set(khoa, j + 1);
      thuTuPhai.set(dv, { i: j, n: 0 });
    }
    for (const c of dv.con) duyet(c);
  };
  for (const g of goc) duyet(g);
  for (const [dv, t] of thuTuHang) t.n = demHang.get(dv.nguoi.doi) ?? 1;
  for (const [dv, t] of thuTuPhai) t.n = demPhaiDoi.get(`${dv.dai}-${dv.nguoi.doi}`) ?? 1;
  // Vùng cây giữa hai tấm câu đối. Rà tỉ lệ tổng thể 13:57
  // 30/12/2026: tấm câu đối thu 0,042W -> 0,036W, cây mở rộng
  // 0,118–0,882W -> 0,108–0,892W, vẫn chừa khe với mép trong tấm.
  const cayX0 = W * 0.100, cayX1 = W * 0.900, cayW = cayX1 - cayX0; // 14:43 mở tối đa vùng cây cho chữ dọc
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
  const oDocW = Math.max(5.5 * k, Math.min(24 * k, slotW * 0.94)); // 14:43 ô dọc nới gần kín slot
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
    const tu = [dv.nguoi, ...dv.vo].flatMap((p) => tachTenDoc(p.ho_ten, p.doi));
    maxTu = Math.max(maxTu, tu.length);
    for (const t of tu) maxTuRong = Math.max(maxTuRong, textWidthMm(t, 1, { font: 'cond' }));
  }
  const maxDoiSom = members.reduce((a, m) => Math.max(a, m.doi || 0), 0);
  // Trần chiều cao ô dọc 0,64 bước hàng (15:12: ô cao theo số từ,
  // trần chỉ còn là giới hạn cho ô nhiều từ nhất khi tính cỡ chữ).
  const caoODoc = ((H * 0.915 - H * 0.425) / Math.max(1, maxDoiSom - 5)) * 0.64;
  const coChuDoc = Math.min(
    6.2 * k, oDocW * 0.72,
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
    if (doi <= 5) return { y: H * (0.230 + (doi - 1) * 0.039), h: H * 0.017 };
    const soHangDoc = Math.max(1, maxDoi - 5);
    const y0 = H * 0.425, y1 = H * 0.915;
    const buoc = (y1 - y0) / soHangDoc;
    // Anh Lê 15:12: ô dọc cao theo số từ (caoODocTheoTu ở dat),
    // h ở đây chỉ là trần 0,64 bước hàng cho ô nhiều từ nhất.
    return { y: y0 + (doi - 6) * buoc + buoc * 0.16, h: buoc * 0.64 };
  };
  const o: OMotTo[] = [];
  const dat = (dv: DonVi, cha: OMotTo | null): OMotTo => {
    const doi = dv.nguoi.doi;
    const { y, h: hTran } = hangY(doi);
    const ngang = doi <= 5;
    // Ô dọc cao theo số từ chồng+vợ (15:12), ô ngang giữ nguyên.
    const h = ngang ? hTran : caoODocTheoTu(
      [dv.nguoi, ...dv.vo].reduce((s, p) => s + tachTenDoc(p.ho_ten, p.doi).length, 0),
      coChuDoc, k, hTran);
    const t = thuTuHang.get(dv) ?? { i: 0, n: 1 };
    const dai = doi >= 5 ? daiCua.get(dv.dai) : undefined;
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
  // Anh Lê 16:03 + 16:06 + 16:16-16:33 30/12/2026, nguyên tắc
  // nhất quán: đường nối cha mẹ xuống con cái ưu tiên ĐƯỜNG
  // THẲNG (thẳng đứng), anh chị em xếp sát nhau thành cụm, giữa
  // các chi/nhánh cách nhau một tí, nhánh tách biệt không chéo.
  // Xếp cây gọn kiểu tidy thuần không vừa khổ giấy (dải Phái Nhất
  // cần ~175 slot trong khi hàng đông nhất 92 ô), nên tối ưu có
  // ràng buộc từng hàng: mỗi ô kéo về phía cha mẹ và về giữa cụm
  // con của mình, chiếu lên ràng buộc khe tối thiểu + biên dải
  // phái, lặp tới hội tụ. Khác bản trước: cha mẹ đời 3-5 (ô
  // ngang) cũng dịch căn giữa cụm con — trước đây cụ đời 5 đứng
  // cố định theo hàng nên đường xuống con đời 6 chéo dài; khe
  // giữa chi thu từ tối đa 2 slot xuống ~1,35 slot để cụm con
  // không bị đẩy xa khỏi cha mẹ.
  {
    const daiTheoId = new Map([...donVi.values()].map((dv) => [dv.nguoi.id, dv.dai]));
    const kheAnhEm = oDocW + Math.max(0.5 * k, slotW * 0.035);
    interface HangXep { o: OMotTo[]; khe: number[]; lo: number[]; hi: number[] }
    const cacHang: HangXep[] = [];
    const themHang = (a: OMotTo[], khe: number[], lo: number[], hi: number[]) => {
      if (!a.length) return;
      // Thu khe đều nếu tổng tối thiểu vượt biên (hàng đông nhất)
      // để luôn khả thi, không chồng ô: khe nhánh thu trước, khe
      // anh em giữ trên bề rộng ô.
      const rong = hi[a.length - 1] - lo[0];
      let tong = khe.reduce((s, x) => s + x, 0);
      if (tong > rong && tong > 0) {
        const tiLe = Math.max(0, rong / tong);
        for (let i = 0; i < khe.length; i++) khe[i] = Math.max(
          (a[i].w + a[i + 1].w) / 2 + 0.3 * k, khe[i] * tiLe);
        tong = khe.reduce((s, x) => s + x, 0);
        if (tong > rong) {
          const tiLe2 = rong / tong;
          for (let i = 0; i < khe.length; i++) khe[i] *= tiLe2;
        }
      }
      cacHang.push({ o: a, khe, lo, hi });
    };
    // Hàng đời 3-4 ô ngang: biên vùng cây, khe theo bề rộng ô.
    for (const doi of [3, 4]) {
      const a = o.filter((b) => b.doi === doi).sort((x, y) => x.cx - y.cx);
      themHang(a,
        a.slice(1).map((b, i) => (a[i].w + b.w) / 2 + 6 * k),
        a.map((b) => cayX0 + b.w / 2 + 0.6 * k),
        a.map((b) => cayX1 - b.w / 2 - 0.6 * k));
    }
    // Hàng đời 5 ô ngang theo từng dải phái.
    for (const dai of daiPhai) {
      const a = o.filter((b) => b.doi === 5 && daiTheoId.get(b.id) === dai.phai)
        .sort((x, y) => x.cx - y.cx);
      themHang(a,
        a.slice(1).map((b, i) => (a[i].w + b.w) / 2 + 5 * k),
        a.map((b) => dai.x0 + b.w / 2 + 0.6 * k),
        a.map((b) => dai.x1 - b.w / 2 - 0.6 * k));
    }
    // Hàng đời 6+ ô dọc theo (dải, đời): anh em sát, chi cách một tí.
    const hangDoc = new Map<string, OMotTo[]>();
    for (const b of o.filter((x) => x.doi >= 6 && (daiTheoId.get(x.id) ?? -1) >= 0)) {
      const khoa = `${daiTheoId.get(b.id)}-${b.doi}`;
      const a = hangDoc.get(khoa) ?? []; a.push(b); hangDoc.set(khoa, a);
    }
    for (const [khoa, a] of hangDoc) {
      const dai = daiCua.get(Number(khoa.split('-')[0]));
      if (!dai) continue;
      a.sort((x, y) => x.cx - y.cx);
      themHang(a,
        a.slice(1).map((b, i) => (a[i].cha === b.cha ? kheAnhEm : slotW * 1.35)),
        a.map(() => dai.x0 + oDocW / 2 + 0.6 * k),
        a.map(() => dai.x1 - oDocW / 2 - 0.6 * k));
    }
    const trongHang = new Set(cacHang.flatMap((h) => h.o));
    const gocCx = new Map(o.map((b) => [b, b.cx]));
    const giuaCon = (b: OMotTo) => (b.con[0].cx + b.con[b.con.length - 1].cx) / 2;
    // Ô có con cháu là ô nhánh: giữ vị trí khi chiếu ràng buộc, ô
    // lá nhường chỗ — lá không được đẩy nhánh chính lệch khỏi
    // cụm con của nó.
    const trongSo = (b: OMotTo) => (b.con.length === 1 ? 12 : b.con.length ? 6 : 0.15);
    // Chiếu có trọng số lên ràng buộc khe/biên của một hàng:
    // hồi quy đẳng trương có trọng số (PAVA) trên biến đã trừ khe
    // tích lũy — nghiệm đúng, không chồng ô, ô nhánh ít bị xê
    // dịch hơn ô lá. Biên chỉ cần xét ô đầu/cuối vì biên các ô
    // giữa tự thỏa khi thứ tự và khe đã thỏa.
    const chieuHang = (h: HangXep) => {
      const a = h.o;
      const pref: number[] = [0];
      for (let i = 1; i < a.length; i++) pref.push(pref[i - 1] + h.khe[i - 1]);
      interface Khoi { w: number; tong: number; tu: number; den: number }
      const giaTri = (kh: Khoi) => {
        const v = kh.tong / kh.w;
        const duoi = kh.tu === 0 ? h.lo[0] - pref[0] : -Infinity;
        const tren = kh.den === a.length - 1
          ? h.hi[a.length - 1] - pref[a.length - 1] : Infinity;
        return Math.min(tren, Math.max(duoi, v));
      };
      const khoi: Khoi[] = [];
      for (let i = 0; i < a.length; i++) {
        const w = trongSo(a[i]);
        khoi.push({ w, tong: w * (a[i].cx - pref[i]), tu: i, den: i });
        while (khoi.length > 1
          && giaTri(khoi[khoi.length - 2]) > giaTri(khoi[khoi.length - 1])) {
          const sau = khoi.pop()!;
          const truoc = khoi.pop()!;
          khoi.push({
            w: truoc.w + sau.w, tong: truoc.tong + sau.tong,
            tu: truoc.tu, den: sau.den,
          });
        }
      }
      for (const kh of khoi) {
        const y = giaTri(kh);
        for (let i = kh.tu; i <= kh.den; i++) a[i].cx = y + pref[i];
      }
    };
    for (let vong = 0; vong < 900; vong++) {
      const dich = new Map<OMotTo, number>();
      for (const b of trongHang) {
        let tong = 0, trong = 0;
        if (b.doi === 3 && b.con.length && b.cha) {
          // Chuỗi thủy tổ đời 1-2-3 thẳng đứng tuyệt đối dưới
          // cuốn thư; các nhánh đời 4 tự tỏa theo dải phái của
          // mình, không kéo cụ đời 3 lệch khỏi tâm.
          tong += b.cha.cx * 2; trong += 2;
        } else if (b.con.length > 1) {
          // Cha mẹ nhiều con: đứng giữa cụm con, không bị cha mẹ
          // của mình kéo lệch (cụ đời 5 phải giữa dải phái của
          // mình, cha đời 4 sẽ tự căn giữa các cụ con).
          tong += giuaCon(b) * 2; trong += 2;
        } else if (b.con.length === 1) {
          tong += b.con[0].cx * 5; trong += 5;
          if (b.cha && b.cha.doi >= 2) { tong += b.cha.cx; trong += 1; }
        } else if (b.cha && b.cha.doi >= 2) {
          tong += b.cha.cx; trong += 1;
        }
        // Neo yếu vào vị trí đầu để cây không trôi dạt khỏi dải.
        const wNeo = b.con.length ? 0.02 : 0.12;
        tong += (gocCx.get(b) ?? b.cx) * wNeo; trong += wNeo;
        if (trong > 0) dich.set(b, tong / trong);
      }
      let maxDich = 0;
      for (const [b, d] of dich) {
        const buoc = (d - b.cx) * 0.85;
        b.cx += buoc;
        maxDich = Math.max(maxDich, Math.abs(buoc));
      }
      for (const h of cacHang) chieuHang(h);
      if (maxDich < 0.002) break;
    }
    // Chốt con một thẳng đứng tuyệt đối khi hàng còn chỗ
    // (nguyên tắc đường thẳng): cha mẹ và con một kéo về cùng
    // một trục, chiếu lại ràng buộc từng hàng.
    for (let vong = 0; vong < 120; vong++) {
      let maxDich = 0;
      for (const b of o) {
        if (b.con.length !== 1 || !trongHang.has(b.con[0])) continue;
        const c = b.con[0];
        const truc = trongHang.has(b) ? (b.cx + c.cx) / 2 : b.cx;
        maxDich = Math.max(maxDich, Math.abs(truc - c.cx));
        c.cx = truc;
        if (trongHang.has(b) && b.doi !== 3) b.cx = truc;
      }
      for (const h of cacHang) chieuHang(h);
      if (maxDich < 0.01) break;
    }
    for (const b of trongHang) b.x = b.cx - b.w / 2;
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
