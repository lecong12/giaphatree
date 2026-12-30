// Test luồng in thứ tư "Phả đồ một tờ": phủ đủ người, tổ tiên đúng
// tâm, màu 4 phái từ đời 5, ô không chồng nhau, PDF vector đúng khổ.
import { readFileSync } from 'node:fs';
import type { Member } from '../src/types/genealogy';
import { KHO_MOT_TO, xepMotTo } from '../src/features/in-moi/pha-do-mot-to/xepMotTo';
import { veMotTo, TI_LE_MOT_TO } from '../src/features/in-moi/pha-do-mot-to/veMotTo';
import { PdfCtx, docTtf, ghiPdf } from '../src/features/in-moi/ban-in-vr6/pdfVector';
import { FONT_PLAYFAIR_B64, FONT_THUPHAP_B64, giaiMaB64 } from '../src/utils/printAssets';

let dat = 0, hong = 0;
const kiem = (ten: string, dk: boolean, them = '') => {
  if (dk) { dat++; } else { hong++; console.log(`KHÔNG ĐẠT: ${ten} ${them}`); }
};
const mk = (id: string, doi: number, id_bo = '', vai_tro: Member['vai_tro'] = 'nam', id_chong = ''): Member => ({
  id, ho_ten: `Lê Công ${id}`, vai_tro, gioi_tinh: vai_tro === 'vo_dau' ? 'Nu' : 'Nam',
  doi, id_bo, id_chong, thu_tu: Number(id.replace(/\D/g, '')) || 1, trang_thai: 'da_mat',
  nam_sinh: '', ngay_mat: '', ngay_gio_am: '', thong_tin_chong: '', nghe_nghiep: '',
  noi_cong_tac: '', hoc_vi: '', hoc_ham: '', giai_thuong: '', so_dien_thoai: '',
  dia_chi: '', ghi_chu: '', chua_xac_minh: false, id_me: '', biet_danh: '',
  noi_an_tang: '', link_ban_do: '', hien_thi_in: true, xac_nhan: 'chua_xac_nhan',
  xac_nhan_boi: '', xac_nhan_luc: null, version: 1,
} as Member);

// Cây giả 13 đời: 1-2-3-4 chuỗi, đời 5 có 4 cụ phái, mỗi phái nở đều.
const ms: Member[] = [];
let n = 0;
const them = (doi: number, id_bo = '') => {
  const id = `n${++n}`;
  ms.push(mk(id, doi, id_bo));
  ms.push(mk(`v${n}`, doi, '', 'vo_dau', id));
  return id;
};
let cha = them(1);
for (let d = 2; d <= 4; d++) cha = them(d, cha);
let hang = [0, 1, 2, 3].map(() => them(5, cha));
for (let d = 6; d <= 13; d++) {
  const moi: string[] = [];
  for (const c of hang) {
    const soCon = d <= 9 ? 2 : 1;
    for (let i = 0; i < soCon; i++) moi.push(them(d, c));
  }
  hang = moi;
}
ms.push(mk('chua-noi-1', 7, '', 'vo_dau', '')); // vợ chưa rõ chồng

for (const kho of KHO_MOT_TO) {
  const bc = xepMotTo(ms, kho);
  kiem(`phủ đủ người ${kho.id}`, bc.tongNguoi === ms.length, `${bc.tongNguoi}/${ms.length}`);
  kiem(`tổ tiên đúng tâm ${kho.id}`, Math.abs(bc.tamToTienMm - kho.wMm / 2) < 0.01, `${bc.tamToTienMm}`);
  kiem(`người chưa nối có ô riêng ${kho.id}`, bc.chuaNoi.length === 1);
  kiem(`đời 1-5 ô ngang ${kho.id}`, bc.o.filter((b) => b.doi <= 5 && !b.chuaNoi).every((b) => b.ngang));
  kiem(`đời 6+ ô dọc ${kho.id}`, bc.o.filter((b) => b.doi >= 6 && !b.chuaNoi).every((b) => !b.ngang));
  const phaiDoi5 = new Set(bc.o.filter((b) => b.doi === 5).map((b) => b.phai));
  kiem(`đủ 4 màu phái ${kho.id}`, phaiDoi5.size === 4, [...phaiDoi5].join(','));
  kiem(`đời 1-4 không màu phái ${kho.id}`, bc.o.filter((b) => b.doi <= 4).every((b) => b.phai === -1));
  kiem(`cỡ chữ ô dọc hợp lý ${kho.id}`, bc.coChuDocMm >= 2.0 && bc.coChuDocMm <= 7.5, `${bc.coChuDocMm}`);
  // Ô cùng hàng không chồng nhau, nằm trong trang.
  let chong = 0, ngoai = 0;
  const theoDoi = new Map<number, typeof bc.o>();
  for (const b of bc.o.filter((x) => !x.chuaNoi)) {
    if (b.x < 0 || b.x + b.w > kho.wMm || b.y < 0 || b.y + b.h > kho.hMm) ngoai++;
    const a = theoDoi.get(b.doi) ?? []; a.push(b); theoDoi.set(b.doi, a);
  }
  for (const a of theoDoi.values()) {
    const sx = [...a].sort((x, y) => x.x - y.x);
    for (let i = 1; i < sx.length; i++) if (sx[i].x < sx[i - 1].x + sx[i - 1].w - 0.01) chong++;
  }
  kiem(`ô không chồng nhau ${kho.id}`, chong === 0, `${chong} cặp`);
  kiem(`ô trong trang ${kho.id}`, ngoai === 0, `${ngoai} ô`);
}

// Chữ câu đối nằm gọn trong cột đỏ, chừa lề hai bên, mọi khổ
// (anh Lê báo tràn cột 21:18 29/12/2026). Bút giả đo chữ thư pháp
// rộng 0,62em/ký tự — rộng hơn font thật, kiểm tra phía an toàn.
const CHU_CAU_DOI = new Set(['Tử', 'Hiếu', 'Tôn', 'Hiền', 'Vạn', 'Đại', 'Vinh',
  'Tổ', 'Tông', 'Công', 'Đức', 'Thiên', 'Niên', 'Thịnh']);
for (const kho2 of KHO_MOT_TO) {
  const ve: { t: string; x: number; w: number }[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const gia: any = {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '',
    textAlign: '', textBaseline: '',
    beginPath() {}, rect() {}, fill() {}, stroke() {}, arc() {},
    moveTo() {}, lineTo() {}, save() {}, restore() {}, translate() {},
    rotate() {}, drawImage() {},
    measureText(t: string) {
      const co = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 10);
      return { width: t.length * co * 0.62 };
    },
    fillText(t: string, x: number) {
      if (CHU_CAU_DOI.has(t)) ve.push({ t, x, w: this.measureText(t).width });
    },
  };
  veMotTo(gia, xepMotTo(ms, kho2), { nen: null, denLong: null, truc: null });
  // Tấm thu theo rà tỉ lệ tổng thể 13:57 30/12/2026
  // (0,042W×0,417H -> 0,036W×0,380H), hai bên đối xứng.
  const cot = [
    { x: kho2.wMm * TI_LE_MOT_TO.cauDoiX, w: kho2.wMm * TI_LE_MOT_TO.cauDoiW },
    { x: kho2.wMm * (1 - TI_LE_MOT_TO.cauDoiX - TI_LE_MOT_TO.cauDoiW), w: kho2.wMm * TI_LE_MOT_TO.cauDoiW },
  ];
  const le = 6 * (kho2.hMm / 1500); // lề trong tối thiểu mỗi bên
  const tran = ve.filter((v) => !cot.some((c) =>
    v.x - v.w / 2 >= c.x + le && v.x + v.w / 2 <= c.x + c.w - le));
  kiem(`chữ câu đối gọn trong cột đỏ ${kho2.id}`,
    ve.length === 14 && tran.length === 0,
    tran.map((v) => v.t).join(','));
}

// PDF vector đúng khổ 120×225, có chữ nhúng font.
const kho = KHO_MOT_TO.find((x) => x.id === '120x225')!;
const bc = xepMotTo(ms, kho);
const fonts = {
  'Barlow Condensed': docTtf(new Uint8Array(readFileSync('public/fonts/BarlowCondensed-SemiBold.ttf')), 'BarlowCondensed-SemiBold'),
  'Playfair Display': docTtf(giaiMaB64(FONT_PLAYFAIR_B64), 'PlayfairDisplay-ExtraBold'),
  'HL Thu Phap': docTtf(giaiMaB64(FONT_THUPHAP_B64), 'HLThuPhap'),
};
const ctx = new PdfCtx(kho.wMm, kho.hMm, fonts, 'Barlow Condensed');
veMotTo(ctx, bc, { nen: null, denLong: null, truc: null });
const pdf = await ghiPdf(ctx, async (b) => b, 'Pha do mot to test');
const dau = new TextDecoder().decode(pdf.slice(0, 200000));
kiem('PDF hợp lệ', dau.startsWith('%PDF-'));
const mb = /MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(new TextDecoder().decode(pdf));
kiem('PDF đúng khổ 2250×1200mm', !!mb && Math.abs(Number(mb[1]) - 2250 * 72 / 25.4) < 1 && Math.abs(Number(mb[2]) - 1200 * 72 / 25.4) < 1, mb?.[0] ?? '');

// Cân đối tổng thể theo PDF thật anh Lê gửi 21:34-21:35 29/12/2026.
{
  const bc2 = xepMotTo(ms, KHO_MOT_TO.find((x) => x.id === '160x300')!);
  const to = bc2.o.find((b) => b.doi === 1)!;
  kiem('ô thủy tổ dưới cuốn thư', to.y >= bc2.hMm * 0.22, `${to.y}`);
  kiem('hàng cuối không chạm diềm',
    Math.max(...bc2.o.filter((b) => !b.chuaNoi).map((b) => b.y + b.h)) <= bc2.hMm * 0.925);
  kiem('ô cây không chồng cột câu đối',
    bc2.o.filter((b) => !b.chuaNoi).every((b) => b.x >= bc2.wMm * 0.10 && b.x + b.w <= bc2.wMm * 0.90));
}

// Anh Lê 21:55-22:01 29/12/2026: cuốn thư bỏ "GIA PHẢ" chỉ còn
// "HỌ LÊ CÔNG"; ô ngang đời 1-4 thu hẹp chiều cao.
{
  const bc3 = xepMotTo(ms, KHO_MOT_TO.find((x) => x.id === '160x300')!);
  // Anh Lê 12:02-12:03 30/12/2026: ô ngang đời đầu thu rõ rệt cả
  // bề rộng lẫn chiều cao/size chữ, tương đối với ô dọc.
  kiem('ô ngang đời 1-5 cao 0,017H',
    bc3.o.filter((b) => b.doi <= 5 && !b.chuaNoi).every((b) => Math.abs(b.h - bc3.hMm * 0.017) < 0.01));
  kiem('ô ngang đời 1-5 hẹp lại rõ rệt',
    bc3.o.filter((b) => b.doi <= 5 && !b.chuaNoi).every((b) => b.w <= 75),
    bc3.o.filter((b) => b.doi <= 5).map((b) => b.w.toFixed(0)).join(','));
  const chu: string[] = [];
  const viTriChu: Array<[number, number]> = [];
  const gocChu: number[] = [];
  let tamHienTai: [number, number] = [0, 0];
  let gocHienTai = 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const gia: any = {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '',
    textAlign: '', textBaseline: '', globalAlpha: 1,
    beginPath() {}, rect() {}, fill() {}, stroke() {}, arc() {},
    moveTo() {}, lineTo() {}, save() {}, restore() {},
    translate(x: number, y: number) { tamHienTai = [x, y]; },
    rotate(g: number) { gocHienTai = g; }, drawImage() {},
    measureText(t: string) {
      const co = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 10);
      return { width: t.length * co * 0.62 };
    },
    fillText(t: string, x: number, y: number) {
      if (t.length === 1 && x === 0 && y === 0) {
        chu.push(t); viTriChu.push(tamHienTai); gocChu.push(gocHienTai);
      }
    },
  };
  veMotTo(gia, bc3, { nen: null, denLong: null, truc: null });
  kiem('cuốn thư chỉ ghi HỌ LÊ CÔNG', chu.join('') === 'HỌ LÊ CÔNG', chu.join(''));
  // Anh Lê 10:58 30/12/2026: chữ cong lên ở đoạn giữa, hai đầu
  // thấp xuống — ký tự giữa cao nhất (y nhỏ nhất), hai đầu thấp
  // hơn rõ rệt và ngang nhau.
  const yChu = viTriChu.map((p) => p[1]);
  const yGiua = Math.min(...yChu);
  kiem('chữ cuốn thư cong lên ở giữa, hai đầu thấp xuống',
    yChu[0] - yGiua > 5 && yChu[yChu.length - 1] - yGiua > 5
    && Math.abs(yChu[0] - yChu[yChu.length - 1]) < 2,
    yChu.map((y) => y.toFixed(1)).join(','));
  // Cong đều cả cụm (13:30 30/12/2026): cả cụm theo một cung tròn,
  // tâm ký tự cách đều theo chiều dài cung (bước góc bằng nhau),
  // hai ký tự đối xứng qua tâm cao bằng nhau, từng ký tự xoay theo
  // tiếp tuyến — giữa thẳng, hai đầu nghiêng đối xứng vòng xuống.
  const buocGoc = gocChu.slice(1).map((g, i) => g - gocChu[i]);
  kiem('chữ cuốn thư cong đều cả cụm, xoay theo tiếp tuyến cung',
    buocGoc.every((b) => b > 0)
    && Math.abs(yChu[0] - yChu[yChu.length - 1]) < 0.01
    && Math.abs(gocChu[0] + gocChu[gocChu.length - 1]) < 0.01
    && Math.abs(gocChu[Math.floor((gocChu.length - 1) / 2)]) < 0.05
    && gocChu[0] < -0.05 && gocChu[gocChu.length - 1] > 0.05,
    `goc=${gocChu.map((g) => g.toFixed(3)).join(',')} y=${yChu.map((y) => y.toFixed(1)).join(',')}`);
}


// Anh Lê 23:07 29/12/2026: mỗi phái nằm gọn dải dọc của phái đó từ
// đời 5 xuống, hàng thưa không lấn vùng phái khác.
for (const kho4 of KHO_MOT_TO) {
  const bc4 = xepMotTo(ms, kho4);
  const dai = new Map(bc4.daiPhai.map((d) => [d.phai, d]));
  kiem(`đủ 4 dải phái ${kho4.id}`, bc4.daiPhai.length === 4);
  kiem(`dải phái không chồng ${kho4.id}`,
    bc4.daiPhai.every((d, i) => i === 0 || d.x0 >= bc4.daiPhai[i - 1].x1));
  const lan = bc4.o.filter((b) => b.doi >= 6 && b.phai >= 0 && !b.chuaNoi)
    .filter((b) => { const d = dai.get(b.phai); return !d || b.x < d.x0 - 0.01 || b.x + b.w > d.x1 + 0.01; });
  kiem(`ô đời 6+ gọn trong dải phái ${kho4.id}`, lan.length === 0, `${lan.length} ô lấn`);
}
{
  // Cây lệch: phái đầu đông, phái cuối chỉ còn 1 người ở đời 13 —
  // người đó phải nằm trong dải phái cuối, không qua vùng phái khác.
  const lech: Member[] = [];
  let m = 0;
  const them2 = (doi: number, id_bo = '') => {
    const id = `m${++m}`;
    lech.push(mk(id, doi, id_bo));
    lech.push(mk(`w${m}`, doi, '', 'vo_dau', id));
    return id;
  };
  let cha2 = them2(1);
  for (let d = 2; d <= 4; d++) cha2 = them2(d, cha2);
  const cu5 = [0, 1, 2, 3].map(() => them2(5, cha2));
  let hangA = [cu5[0]];
  for (let d = 6; d <= 10; d++) {
    const moi: string[] = [];
    for (const c of hangA) { moi.push(them2(d, c)); moi.push(them2(d, c)); }
    hangA = moi;
  }
  let cuoi = cu5[3];
  for (let d = 6; d <= 13; d++) cuoi = them2(d, cuoi);
  const bc5 = xepMotTo(lech, KHO_MOT_TO.find((x) => x.id === '160x300')!);
  const oCuoi = bc5.o.find((b) => b.id === cuoi)!;
  const daiCuoi = bc5.daiPhai.find((d) => d.phai === oCuoi.phai)!;
  kiem('hàng dưới cùng thưa vẫn trong dải phái của mình',
    !!daiCuoi && oCuoi.x >= daiCuoi.x0 - 0.01 && oCuoi.x + oCuoi.w <= daiCuoi.x1 + 0.01,
    `ô ${oCuoi.x.toFixed(0)}-${(oCuoi.x + oCuoi.w).toFixed(0)} dải ${daiCuoi?.x0.toFixed(0)}-${daiCuoi?.x1.toFixed(0)}`);
  // Chỉ 2 cụ đời 5 có cháu đời 7+ nên chỉ 2 phái thật.
  kiem('dải phái đông rộng hơn dải phái thưa',
    bc5.daiPhai.length === 2
    && (bc5.daiPhai[0].x1 - bc5.daiPhai[0].x0)
      > (bc5.daiPhai[bc5.daiPhai.length - 1].x1 - bc5.daiPhai[bc5.daiPhai.length - 1].x0));
}



// Rà tỉ lệ tổng thể 13:57 30/12/2026 + thanh trục ngắn lại, bỏ
// đường trắng ngang chỗ móc lồng đèn (13:55).
{
  kiem('tấm câu đối thu nhỏ hài hòa tổng thể',
    TI_LE_MOT_TO.cauDoiW <= 0.030 && TI_LE_MOT_TO.cauDoiH <= 0.38);
  kiem('hai tấm câu đối đối xứng hai mép',
    Math.abs(TI_LE_MOT_TO.cauDoiX - (1 - TI_LE_MOT_TO.cauDoiX - TI_LE_MOT_TO.cauDoiW
      - (1 - 2 * TI_LE_MOT_TO.cauDoiX - TI_LE_MOT_TO.cauDoiW))) < 1e-9);
  const rects: Array<[number, number, number, number, string]> = [];
  let mauHienTai = '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const gia: any = {
    font: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '',
    textAlign: '', textBaseline: '', globalAlpha: 1,
    set fillStyle(v: string) { mauHienTai = v; }, get fillStyle() { return mauHienTai; },
    beginPath() {}, fill() {}, stroke() {}, arc() {},
    moveTo() {}, lineTo() {}, save() {}, restore() {}, translate() {},
    rotate() {}, drawImage() {},
    rect(x: number, y: number, w: number, h: number) { rects.push([x, y, w, h, mauHienTai]); },
    measureText(t: string) {
      const co = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 10);
      return { width: t.length * co * 0.62 };
    },
    fillText() {},
  };
  const kho3 = KHO_MOT_TO.find((x) => x.id === '160x300')!;
  veMotTo(gia, xepMotTo(ms, kho3), { nen: null, denLong: null, truc: null });
  const k3 = kho3.hMm / 1500, wTam = kho3.wMm * TI_LE_MOT_TO.cauDoiW;
  const truc = rects.filter((r) => Math.abs(r[3] - 7 * k3) < 0.01 && r[2] > wTam);
  kiem('thanh trục ngắn lại vừa tấm vải', truc.length === 8
    && truc.every((r) => r[2] <= wTam + 2.01 * k3),
    truc.map((r) => r[2].toFixed(1)).join(','));
  kiem('không còn vệt trắng ngang trên thanh trục',
    !rects.some((r) => r[4] === '#ffd76a' && r[2] > wTam * 0.5));
}

// Anh Lê 14:17 30/12/2026: Phái Bốn (Lê Công Nhơn) bị xếp đầu tiên
// bên trái do gán phái i%4 trên mọi cụ đời 5. Cụ đầu phái đúng là
// Phú/Sinh/Lại/Nhơn, dải trái->phải Nhất/Nhì/Ba/Bốn, cụ đời 5 khác
// không tô màu phái. Ô đứng rút mạnh chiều cao (14:19).
{
  const ds: Member[] = [];
  const them3 = (id: string, ten: string, doi: number, id_bo = '', thu_tu = 1) => {
    ds.push({ ...mk(id, doi, id_bo), ho_ten: ten, thu_tu });
    ds.push(mk(`v-${id}`, doi, '', 'vo_dau', id));
    return id;
  };
  let cha3 = them3('a1', 'Lê Công Mao', 1);
  for (let d = 2; d <= 4; d++) cha3 = them3(`a${d}`, `Lê Công Cụ${d}`, d, cha3);
  // Cụ đời 5 ngoài phái + 4 cụ phái thu_tu đảo ngược cố ý.
  them3('x1', 'Lê Công Minh', 5, cha3, 1);
  them3('x2', 'Lê Thị Xa', 5, cha3, 2);
  const cu = [
    them3('p4', 'Lê Công Nhơn', 5, cha3, 3),
    them3('p3', 'Lê Công Lại', 5, cha3, 4),
    them3('p2', 'Lê Công Sinh', 5, cha3, 5),
    them3('p1', 'Lê Công Phú', 5, cha3, 6),
  ];
  for (const [i, c] of cu.entries()) {
    let h = c;
    for (let d = 6; d <= 8; d++) h = them3(`c${i}-${d}`, `Lê Công Con${i}${d}`, d, h);
  }
  const bc6 = xepMotTo(ds, KHO_MOT_TO.find((x) => x.id === '160x300')!);
  kiem('dải phái trái->phải Nhất Nhì Ba Bốn',
    bc6.daiPhai.map((d) => d.phai).join(',') === '0,1,2,3'
    && bc6.daiPhai.every((d, i) => i === 0 || d.x0 > bc6.daiPhai[i - 1].x1),
    bc6.daiPhai.map((d) => `${d.phai}:${d.x0.toFixed(0)}-${d.x1.toFixed(0)}`).join(' '));
  const oCu = ['p1', 'p2', 'p3', 'p4'].map((id) => bc6.o.find((b) => b.id === id)!);
  kiem('cụ Phú Sinh Lại Nhơn đúng phái và thứ tự trái->phải',
    oCu.every((b, i) => b.phai === i)
    && oCu.every((b, i) => i === 0 || b.cx > oCu[i - 1].cx),
    oCu.map((b) => `${b.nguoi.ho_ten}:${b.phai}@${b.cx.toFixed(0)}`).join(' '));
  kiem('cụ đời 5 ngoài phái không tô màu phái',
    bc6.o.filter((b) => b.id === 'x1' || b.id === 'x2').every((b) => b.phai === -1));
  kiem('con cháu cụ phái mang đúng màu phái',
    bc6.o.filter((b) => b.doi >= 6).every((b) => b.phai >= 0));
  const oDoc = bc6.o.filter((b) => b.doi >= 6);
  const buocHang = (1600 * 0.915 - 1600 * 0.425) / 3;
  kiem('ô đứng cao vừa chứa chữ lớn (<=0,70 bước hàng)',
    oDoc.every((b) => b.h <= buocHang * 0.70),
    `h=${oDoc[0]?.h.toFixed(1)} buoc=${buocHang.toFixed(1)}`);
  kiem('chữ cuốn thư khôi phục cỡ/cong bản 987a45a',
    TI_LE_MOT_TO.chuCuonThuK === 26 && TI_LE_MOT_TO.congCuonThuK === 9);
}

// Anh Lê 15:46 30/12/2026: đường nối cha mẹ xuống con thẳng trực
// tiếp, bỏ bẻ góc vuông qua bus ngang. Ghi mọi đoạn vẽ bằng màu
// đường nối #c9beb0: mỗi đoạn phải nối đúng đáy ô cha -> nóc ô con.
{
  const bcN = xepMotTo(ms, KHO_MOT_TO.find((x) => x.id === '160x400')!);
  const doan: Array<[number, number, number, number]> = [];
  let diem: [number, number] = [0, 0];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const gia: any = {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '',
    textAlign: '', textBaseline: '', globalAlpha: 1,
    beginPath() {}, rect() {}, fill() {}, stroke() {}, arc() {},
    moveTo(x: number, y: number) { diem = [x, y]; },
    lineTo(x: number, y: number) {
      if (this.strokeStyle === '#c9beb0') doan.push([diem[0], diem[1], x, y]);
      diem = [x, y];
    },
    save() {}, restore() {}, translate() {}, rotate() {}, drawImage() {},
    measureText(t: string) {
      const co = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 10);
      return { width: t.length * co * 0.62 };
    },
    fillText() {},
  };
  veMotTo(gia, bcN, { nen: null, denLong: null, truc: null });
  const mong = new Set<string>();
  for (const b of bcN.o) for (const c of b.con) {
    mong.add([b.cx, b.y + b.h, c.cx, c.y].map((v) => v.toFixed(3)).join(','));
  }
  kiem('đường nối thẳng trực tiếp cha->con, không bus bẻ góc',
    doan.length === mong.size
    && doan.every((d) => mong.has(d.map((v) => v.toFixed(3)).join(','))),
    `${doan.length}/${mong.size} đoạn`);
}

// Anh Lê 16:03 + 16:06 30/12/2026: con cái cùng cha mẹ xếp gần
// nhau thành cụm, cha mẹ thẳng trên cụm con, nhánh tách biệt rõ
// không chéo. Cây giả: hàng đời 13 thưa (64 ô) trước đây trải đều
// khắp dải; nay anh em ruột cách nhau đúng một slot, khe giữa hai
// nhánh khác cha mẹ rộng hơn khe anh em, thứ tự không đổi.
{
  const bcC = xepMotTo(ms, KHO_MOT_TO.find((x) => x.id === '160x400')!);
  const slot = bcC.beRongODocMm / 0.94;
  let kheAnhEmMax = 0, kheNhanhMin = Infinity, lechChaMax = 0, cheo = 0;
  for (const b of bcC.o.filter((x) => x.doi >= 8 && x.con.length > 1)) {
    const con = [...b.con].sort((a, c) => a.cx - c.cx);
    for (let i = 1; i < con.length; i++) kheAnhEmMax = Math.max(kheAnhEmMax, con[i].cx - con[i - 1].cx);
    lechChaMax = Math.max(lechChaMax, Math.abs(b.cx - (con[0].cx + con[con.length - 1].cx) / 2));
  }
  const theoHang = new Map<string, typeof bcC.o>();
  for (const b of bcC.o.filter((x) => x.doi >= 7 && !x.chuaNoi)) {
    const khoa = `${b.phai}-${b.doi}`;
    const a = theoHang.get(khoa) ?? []; a.push(b); theoHang.set(khoa, a);
  }
  for (const a of theoHang.values()) {
    const sx = [...a].sort((x, y) => x.cx - y.cx);
    for (let i = 1; i < sx.length; i++) {
      if (sx[i].cha !== sx[i - 1].cha) kheNhanhMin = Math.min(kheNhanhMin, sx[i].cx - sx[i - 1].cx);
      if (sx[i].cx - sx[i - 1].cx < bcC.beRongODocMm - 0.01) cheo++;
    }
  }
  kiem('anh em ruột xếp gần nhau thành cụm (<=2,2 slot, cây giả nở đều)',
    kheAnhEmMax <= slot * 2.2, `kheMax=${kheAnhEmMax.toFixed(1)} slot=${slot.toFixed(1)}`);
  kiem('cha mẹ thẳng trên giữa cụm con (lệch <=1,2 slot)',
    lechChaMax <= slot * 1.2, `lechMax=${lechChaMax.toFixed(1)} slot=${slot.toFixed(1)}`);
  kiem('nhánh tách biệt, ô cùng hàng không chồng/chéo',
    cheo === 0 && kheNhanhMin >= slot * 0.99,
    `cheo=${cheo} kheNhanhMin=${kheNhanhMin.toFixed(1)} slot=${slot.toFixed(1)}`);
}

// Anh Lê 16:33 30/12/2026 nguyên tắc nhất quán: đường nối cha
// mẹ xuống con cái ưu tiên đường thẳng. Cha mẹ căn giữa cụm con,
// con một thẳng đứng, anh em sát, khe chi rộng hơn khe anh em
// nhưng chỉ một tí (~1,35 slot, không đẩy cụm con xa cha mẹ).
{
  const bcT = xepMotTo(ms, KHO_MOT_TO.find((x) => x.id === '176x480')!);
  const slotT = bcT.beRongODocMm / 0.94;
  const loiCan: number[] = [];
  let motCon = 0, motThang = 0;
  for (const b of bcT.o.filter((x) => x.doi >= 5)) {
    if (b.con.length > 1) {
      loiCan.push(Math.abs(b.cx
        - (b.con[0].cx + b.con[b.con.length - 1].cx) / 2));
    }
    if (b.con.length === 1) {
      motCon++;
      if (Math.abs(b.con[0].cx - b.cx) < 2) motThang++;
    }
  }
  loiCan.sort((a, b) => a - b);
  const trungViCan = loiCan[Math.floor(loiCan.length / 2)];
  kiem('cha mẹ căn giữa cụm con (lỗi trung vị <=1 slot)',
    trungViCan <= slotT, `trungVi=${trungViCan.toFixed(1)} slot=${slotT.toFixed(1)}`);
  kiem('con một thẳng đứng dưới cha mẹ (>=50%)',
    motCon > 0 && motThang / motCon >= 0.5, `${motThang}/${motCon}`);
  const kheA: number[] = [], kheN: number[] = [];
  const hangT = new Map<string, typeof bcT.o>();
  for (const b of bcT.o.filter((x) => x.doi >= 6 && !x.chuaNoi)) {
    const khoa = `${b.phai}-${b.doi}`;
    const a = hangT.get(khoa) ?? []; a.push(b); hangT.set(khoa, a);
  }
  for (const a of hangT.values()) {
    const sx = [...a].sort((x, y) => x.cx - y.cx);
    for (let i = 1; i < sx.length; i++) {
      (sx[i].cha === sx[i - 1].cha ? kheA : kheN).push(sx[i].cx - sx[i - 1].cx);
    }
  }
  const trungVi = (a: number[]) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  kiem('anh em sát nhau, khe chi rộng hơn một tí',
    trungVi(kheN) > trungVi(kheA)
    && trungVi(kheN) <= trungVi(kheA) * 1.5 + slotT * 0.5,
    `anhEm=${trungVi(kheA).toFixed(1)} chi=${trungVi(kheN).toFixed(1)} slot=${slotT.toFixed(1)}`);
  const oDoi3 = bcT.o.find((b) => b.doi === 3)!;
  kiem('chuỗi thủy tổ đời 1-2-3 thẳng đứng đúng tâm',
    Math.abs(oDoi3.cx - bcT.wMm / 2) < 1, `${oDoi3.cx.toFixed(1)}`);
}
console.log(`test-pha-do-mot-to: ${dat} đạt, ${hong} không đạt (dữ liệu giả ${ms.length} người)`);
if (hong) process.exit(1);

// Anh Lê 14:42-14:43 30/12/2026: chữ ô dọc quá nhỏ, phải gần
// tương đương ô ngang; tên dính "NguyễnThị" tách hai từ khi in.
{
  const { tachTenDoc, KHO_MOT_TO_MAC_DINH, coChuNgangK } =
    await import('../src/features/in-moi/pha-do-mot-to/xepMotTo');
  kiem('tách tên dính NguyễnThị thành hai từ',
    tachTenDoc('NguyễnThị Vy', 6).join(' ') === 'NGUYỄN THỊ VY',
    tachTenDoc('NguyễnThị Vy', 6).join(' '));
  kiem('khổ mặc định rộng 480 cao 176', KHO_MOT_TO_MAC_DINH.id === '176x480');
  const bc7 = xepMotTo(ms, KHO_MOT_TO_MAC_DINH);
  const ngang5 = coChuNgangK(5) * (bc7.hMm / 1500);
  kiem('chữ dọc tăng mạnh, gần tương đương ô ngang đời 5 (>=65%)',
    bc7.coChuDocMm >= ngang5 * 0.65,
    `doc=${bc7.coChuDocMm.toFixed(2)} ngang5=${ngang5.toFixed(2)}`);
  // Anh Lê 15:12 30/12/2026: ô dọc còn cao quá (ô 3 từ cao 73mm),
  // giảm tiếp rõ rệt, giữ chữ to. Ô cao theo số từ: ô ít từ thấp
  // hẳn, ô nhiều vợ cao hơn nhưng vẫn dưới trần hàng, không tràn
  // chữ (bước dòng >= 1,08 cỡ chữ chung), chữ dọc không bị thu.
  const { caoODocTheoTu } = await import('../src/features/in-moi/pha-do-mot-to/xepMotTo');
  const k7 = bc7.hMm / 1500;
  const buoc7 = (bc7.hMm * 0.915 - bc7.hMm * 0.425) / 8;
  // Anh Lê 15:47 30/12/2026: ô dọc rút ngắn quá, cao hơn một tí
  // (đệm trên/dưới chữ) — ô 3 từ khoảng 26mm, vẫn thấp hơn hẳn 73mm cũ.
  kiem('ô dọc 3 từ cao hơn một tí (24-30mm ở mặc định, trước 73mm)',
    caoODocTheoTu(3, 3.93, k7, buoc7 * 0.64) > 24
    && caoODocTheoTu(3, 3.93, k7, buoc7 * 0.64) <= 30,
    `${caoODocTheoTu(3, 3.93, k7, buoc7 * 0.64).toFixed(1)}mm`);
  kiem('ô dọc 12 từ đủ chỗ, dưới trần hàng',
    caoODocTheoTu(12, 3.93, k7, buoc7 * 0.64) >= 12 * 3.93 * 1.08
    && caoODocTheoTu(12, 3.93, k7, buoc7 * 0.64) <= buoc7 * 0.64,
    `${caoODocTheoTu(12, 3.93, k7, buoc7 * 0.64).toFixed(1)}mm tran=${(buoc7 * 0.64).toFixed(1)}`);
  const oDoc7 = bc7.o.filter((b) => !b.ngang);
  kiem('mọi ô dọc không tràn chữ, cao <= trần 0,64 bước hàng',
    oDoc7.every((b) => {
      const soTu = [b.nguoi, ...b.vo]
        .reduce((s, p) => s + tachTenDoc(p.ho_ten, p.doi).length, 0);
      return b.h <= buoc7 * 0.64 + 0.01
        && (b.h - 4 * k7) / soTu >= bc7.coChuDocMm * 1.08;
    }));
}
