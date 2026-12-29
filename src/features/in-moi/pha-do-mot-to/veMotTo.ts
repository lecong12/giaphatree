// Vẽ "Phả đồ một tờ" lên bất kỳ bút vẽ kiểu canvas nào (canvas trình
// duyệt cho JPEG/xem trước, PdfCtx cho PDF vector). Đơn vị mm, gốc góc
// trên trái. Nền khung Word (cuốn thư, rồng, trống đồng, diềm, sen) là
// ảnh; cột câu đối + chữ + ô + đường nối vẽ vector cho nét căng.
import { tenHienThiIn } from '../../../utils/genealogyRules';
import { MAU_PHAI, type BoCucMotTo, type OMotTo } from './xepMotTo';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = any;
export interface AnhMotTo { nen: unknown | null; denLong: unknown | null; truc: unknown | null }

const CAU_DOI_TRAI = ['Tử', 'Hiếu', 'Tôn', 'Hiền', 'Vạn', 'Đại', 'Vinh'];
const CAU_DOI_PHAI = ['Tổ', 'Tông', 'Công', 'Đức', 'Thiên', 'Niên', 'Thịnh'];

function cotCauDoi(ctx: Ctx, x: number, y: number, w: number, h: number, chu: string[], k: number) {
  // Móc treo + trục vàng trên/dưới + thân đỏ viền hoa văn vàng (vector,
  // thay ảnh cột 207px trong Word cho nét ở khổ lớn).
  ctx.strokeStyle = '#3c322d'; ctx.lineWidth = 1.1 * k; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - 9 * k); ctx.lineTo(x + 5 * k, y + 2 * k);
  ctx.moveTo(x + w / 2, y - 9 * k); ctx.lineTo(x + w - 5 * k, y + 2 * k);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y - 11 * k, 2.6 * k, 0, Math.PI * 2); ctx.stroke();
  for (const by of [y, y + h - 7 * k]) {
    ctx.fillStyle = '#f5a623';
    ctx.beginPath(); ctx.rect(x - 3 * k, by, w + 6 * k, 7 * k); ctx.fill();
    ctx.strokeStyle = '#c87814'; ctx.lineWidth = 0.7 * k; ctx.stroke();
  }
  ctx.fillStyle = '#ed1c24';
  ctx.beginPath(); ctx.rect(x, y + 7 * k, w, h - 14 * k); ctx.fill();
  const m = 4.5 * k;
  ctx.strokeStyle = '#ffcd3c'; ctx.lineWidth = 0.9 * k;
  ctx.beginPath(); ctx.rect(x + m, y + 7 * k + m, w - 2 * m, h - 14 * k - 2 * m); ctx.stroke();
  // Họa tiết góc hồi văn đơn giản: 3 khung vuông lồng nhau mỗi góc.
  for (const [gx, gy, sx, sy] of [
    [x + m, y + 7 * k + m, 1, 1], [x + w - m, y + 7 * k + m, -1, 1],
    [x + m, y + h - 7 * k - m, 1, -1], [x + w - m, y + h - 7 * k - m, -1, -1],
  ] as const) {
    for (let i = 0; i < 3; i++) {
      const s = (7 - i * 2) * k;
      ctx.beginPath();
      ctx.rect(Math.min(gx, gx + sx * s), Math.min(gy, gy + sy * s), s, s);
      ctx.stroke();
    }
  }
  // Chữ thư pháp từng chữ một hàng dọc, đen trên đỏ như mẫu. Cỡ chữ
  // đo theo bề rộng thật của từ dài nhất (Hiếu/Thịnh...) để chữ nằm
  // gọn trong cột đỏ, chừa lề trong rõ ràng hai bên (anh Lê 21:18).
  const buoc = (h - 30 * k) / chu.length;
  // Chữ thu nhỏ thêm một mức rõ rệt (anh Lê 22:37: vẫn còn hơi to).
  let co = Math.min(w * 0.44, buoc * 0.70);
  ctx.font = `${co}px "HL Thu Phap", "Playfair Display", serif`;
  const rongNhat = Math.max(...chu.map((c) => ctx.measureText(c).width));
  const rongToiDa = w - 26 * k; // lề trong ít nhất 13k mỗi bên (nét thư pháp vươn quá bề rộng đo)
  if (rongNhat > rongToiDa) co *= rongToiDa / rongNhat;
  ctx.fillStyle = '#1a120b';
  ctx.font = `${co}px "HL Thu Phap", "Playfair Display", serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  chu.forEach((c, i) => ctx.fillText(c, x + w / 2, y + 15 * k + buoc * (i + 0.5)));
}

function chuCong(ctx: Ctx, text: string, cx: number, cy: number, co: number, cong: number) {
  // Chữ uốn cong nhẹ và đều theo hình cuốn thư (anh Lê 22:19): ký tự
  // nằm trên một cung tròn thật, cách đều theo chiều dài cung (thêm
  // giãn chữ đều), mỗi ký tự xoay đúng theo tiếp tuyến của cung tại
  // tâm của nó — không lệch, không gãy khúc như parabol xấp xỉ cũ.
  ctx.font = `800 ${co}px "Playfair Display", serif`;
  const kyTu = [...text];
  const gian = co * 0.06; // giãn chữ đều giữa các ký tự
  const rong = kyTu.map((c) => ctx.measureText(c).width + gian);
  const tong = rong.reduce((s, w) => s + w, 0) - gian;
  // Bán kính cung: độ võng ở hai đầu so với tâm là `cong`.
  const nua = tong / 2;
  const R = cong > 0 ? (nua * nua + cong * cong) / (2 * cong) : Infinity;
  let sCung = -nua; // vị trí dọc cung, 0 ở tâm
  kyTu.forEach((c, i) => {
    const tamCung = sCung + rong[i] / 2;
    const goc = Number.isFinite(R) ? tamCung / R : 0;
    const x = cx + (Number.isFinite(R) ? R * Math.sin(goc) : tamCung);
    const y = cy + (Number.isFinite(R) ? R * (1 - Math.cos(goc)) : 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(goc);
    ctx.fillText(c, 0, 0);
    ctx.restore();
    sCung += rong[i];
  });
}

function veO(ctx: Ctx, b: OMotTo, coDoc: number, k: number) {
  const mau = b.phai >= 0 ? MAU_PHAI[b.phai] : null;
  ctx.fillStyle = b.chuaNoi ? '#f5f0e1' : mau ? mau.nen : '#fff7dd';
  ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.fill();
  ctx.strokeStyle = b.chuaNoi ? '#a89a7a' : mau ? mau.vien : '#b45309';
  ctx.lineWidth = (b.doi === 1 ? 1.1 : 0.55) * k;
  ctx.stroke();
  if (b.doi === 1) {
    ctx.lineWidth = 0.45 * k;
    ctx.beginPath(); ctx.rect(b.x + 2.2 * k, b.y + 2.2 * k, b.w - 4.4 * k, b.h - 4.4 * k); ctx.stroke();
  }
  const mauNguoi = b.nguoi.gioi_tinh === 'Nu' && b.nguoi.vai_tro !== 'vo_dau' ? '#1e40af' : '#991b1b';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (b.ngang) {
    // Size chữ ô ngang giảm theo anh Lê 21:55 (trước 15/13/12/11),
    // 22:18 giảm thêm theo chiều cao ô thấp hơn.
    const co = b.chuaNoi ? 4.6 * k
      : (b.doi === 1 ? 11.5 : b.doi === 2 ? 10 : b.doi === 3 ? 9.5 : b.doi === 4 ? 9 : 9) * k;
    const dong = [
      { ten: tenHienThiIn(b.nguoi.ho_ten, b.doi).toUpperCase(), mau: mauNguoi },
      ...b.vo.map((v) => ({ ten: tenHienThiIn(v.ho_ten, v.doi).toUpperCase(), mau: '#9333ea' })),
    ];
    // Tên quá dài không vừa bề ngang ô ở cỡ chung mới co riêng tên đó.
    const coDong = dong.map((d) => {
      ctx.font = `600 ${co}px "Barlow Condensed", sans-serif`;
      const w = ctx.measureText(d.ten).width;
      return w > b.w - 6 * k ? co * (b.w - 6 * k) / w : co;
    });
    const caoDong = co * 1.12;
    const y0 = b.y + b.h / 2 - (caoDong * dong.length) / 2 + caoDong / 2;
    dong.forEach((d, i) => {
      ctx.font = `600 ${coDong[i]}px "Barlow Condensed", sans-serif`;
      ctx.fillStyle = d.mau;
      ctx.fillText(d.ten, b.cx, y0 + i * caoDong);
    });
  } else {
    // Ô dọc một cột: từ tên chồng xếp dọc, rồi từ tên vợ xếp dọc dưới
    // (tím nhạt), cùng một cỡ chữ; tên dài co riêng từ đó.
    const dong = [
      ...tenHienThiIn(b.nguoi.ho_ten, b.doi).toUpperCase().split(/\s+/).filter(Boolean)
        .map((t) => ({ t, mau: mauNguoi })),
      ...b.vo.flatMap((v) => tenHienThiIn(v.ho_ten, v.doi).toUpperCase().split(/\s+/).filter(Boolean)
        .map((t) => ({ t, mau: '#9333ea' }))),
    ];
    const gian = dong.length <= 5 ? 1.10 : 1.04; // ô dọc ít chữ giãn vừa phải
    // Ô nhiều dòng (nhiều vợ/tên dài): co cỡ chữ chung của cả ô để
    // chữ không tràn đáy ô; vợ chồng vẫn cùng một cỡ.
    const coO = Math.min(coDoc, (b.h - 4 * k) / (Math.max(1, dong.length) * 1.08));
    const buoc = Math.min(coO * 1.5 * gian, (b.h - 4 * k) / Math.max(1, dong.length));
    const y0 = b.y + b.h / 2 - (buoc * dong.length) / 2 + buoc / 2;
    dong.forEach((d, i) => {
      ctx.font = `600 ${coO}px "Barlow Condensed", sans-serif`;
      const w = ctx.measureText(d.t).width;
      const coTu = w > b.w - 1.2 * k ? coO * (b.w - 1.2 * k) / w : coO;
      ctx.font = `600 ${coTu}px "Barlow Condensed", sans-serif`;
      ctx.fillStyle = d.mau;
      ctx.fillText(d.t, b.cx, y0 + i * buoc);
    });
  }
}

export function veMotTo(
  ctx: Ctx,
  bc: BoCucMotTo,
  anh: AnhMotTo,
  opts: { tenHo?: string } = {},
) {
  const { wMm: W, hMm: H } = bc;
  const k = H / 1500;
  // Nền khung Word phủ kín trang.
  ctx.fillStyle = '#fdf6d8';
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.fill();
  if (anh.nen) ctx.drawImage(anh.nen, 0, 0, W, H);
  // Trống đồng chìm lại một tí (anh Lê 21:21): phủ lớp giấy kem mờ
  // đúng vòng trống đồng giữa nền, vẫn nhận ra họa tiết nhưng không
  // tranh với cây/chữ; phần nền khác giữ nguyên.
  ctx.fillStyle = '#fdf6d8';
  ctx.globalAlpha = 0.18;
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.545, W * 0.200, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.34;
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.545, W * 0.186, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // Câu đối hai bên + đèn lồng + trúc. Bề ngang cột giảm bớt
  // (anh Lê 22:38: 0,062W -> 0,051W, giữ mép ngoài hai bên như cũ),
  // đèn lồng căn giữa theo cột mới.
  cotCauDoi(ctx, W * 0.057, H * 0.222, W * 0.051, H * 0.417, CAU_DOI_TRAI, k);
  cotCauDoi(ctx, W * 0.896, H * 0.228, W * 0.051, H * 0.417, CAU_DOI_PHAI, k);
  if (anh.denLong) {
    ctx.drawImage(anh.denLong, W * 0.071, H * 0.636, W * 0.023, H * 0.087);
    ctx.drawImage(anh.denLong, W * 0.910, H * 0.642, W * 0.023, H * 0.087);
  }
  if (anh.truc) ctx.drawImage(anh.truc, W * 0.905, H * 0.808, W * 0.052, H * 0.121);
  // Tên họ trên mặt cuốn thư, cong nhẹ, đỏ sẫm.
  ctx.fillStyle = '#8b1a1a';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tenGoc = opts.tenHo?.trim().toUpperCase() ?? '';
  // Bỏ chữ "GIA PHẢ" trước tên họ (anh Lê 21:55): chỉ "HỌ LÊ CÔNG".
  const tenHo = !tenGoc ? 'HỌ LÊ CÔNG'
    : tenGoc.startsWith('HỌ ') ? tenGoc : `HỌ ${tenGoc}`;
  // Hạ hàng chữ xuống giữa mặt cuốn thư (anh Lê 21:35: đang cao,
  // bị mép trên cuốn thư cắt/che).
  chuCong(ctx, tenHo, W / 2, H * 0.164, 29 * k, 5 * k);
  // Chú thích màu phái căn giữa chân tranh, trong diềm (trước nằm
  // ngoài diềm, lệch trái, mất cân đối tổng thể).
  ctx.textAlign = 'left';
  MAU_PHAI.forEach((m, i) => {
    const x = W * 0.5 + (i - 1.5) * W * 0.052 - 20 * k, y = H * 0.924;
    ctx.fillStyle = m.nen;
    ctx.beginPath(); ctx.rect(x, y - 5 * k, 12 * k, 10 * k); ctx.fill();
    ctx.strokeStyle = m.vien; ctx.lineWidth = 0.6 * k; ctx.stroke();
    ctx.fillStyle = '#5b4636';
    ctx.font = `600 ${8.5 * k}px "Barlow Condensed", sans-serif`;
    ctx.fillText(m.ten, x + 15 * k, y);
  });
  if (bc.chuaNoi.length) {
    ctx.fillStyle = '#5b4636';
    ctx.font = `600 ${8.5 * k}px "Barlow Condensed", sans-serif`;
    ctx.fillText('Chưa nối:', bc.chuaNoi[0].x - 34 * k, bc.chuaNoi[0].y + bc.chuaNoi[0].h / 2);
  }
  // Đường nối: từ đáy ô cha xuống bus ngang rồi xuống nóc từng ô con;
  // một con thì thẳng đứng tuyệt đối. Mảnh, xám ấm nhạt.
  ctx.strokeStyle = '#8a8178';
  ctx.lineWidth = 0.45 * k;
  ctx.lineCap = 'butt';
  for (const b of bc.o) {
    if (!b.con.length) continue;
    const yDay = b.y + b.h;
    const yBus = yDay + (Math.min(...b.con.map((c) => c.y)) - yDay) / 2;
    ctx.beginPath();
    ctx.moveTo(b.cx, yDay);
    ctx.lineTo(b.cx, yBus);
    const trai = Math.min(b.cx, ...b.con.map((c) => c.cx));
    const phai = Math.max(b.cx, ...b.con.map((c) => c.cx));
    if (phai > trai) { ctx.moveTo(trai, yBus); ctx.lineTo(phai, yBus); }
    for (const c of b.con) { ctx.moveTo(c.cx, yBus); ctx.lineTo(c.cx, c.y); }
    ctx.stroke();
  }
  for (const b of bc.o) veO(ctx, b, bc.coChuDocMm, k);
}
