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

function tuaRua(ctx: Ctx, x: number, y: number, w: number, h: number, k: number) {
  const vang = '#ffcd3c';
  // Tua rua vàng dưới trục dưới, như đầu dải vải treo (07:42).
  // Anh Lê 07:53 30/12/2026: dải tua rua phải phủ đều hết chiều
  // ngang tấm vải — sợi dày, đều, kín từ mép trái tới mép phải,
  // không hở hai mép, có dải đầu tua chạy suốt bề ngang.
  // Anh Lê 08:03 30/12/2026: bỏ thanh trắng nằm ngang giữa dải tua
  // (dải sáng #ffe9a8 cũ) — đầu tua vàng sậm/đỏ hài hòa tấm nhung.
  ctx.fillStyle = '#991b1b';
  ctx.beginPath(); ctx.rect(x, y + h - 0.5 * k, w, 2.2 * k); ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.beginPath(); ctx.rect(x, y + h + 0.9 * k, w, 0.8 * k); ctx.fill();
  const soSoi = Math.max(24, Math.round(w / (1.35 * k)));
  ctx.lineCap = 'round';
  for (let i = 0; i <= soSoi; i++) {
    const tx = x + w * i / soSoi;
    const dai = (8.5 + 1.6 * Math.sin(i * 1.7)) * k;
    ctx.strokeStyle = i % 2 ? '#d97706' : '#f5a623';
    ctx.lineWidth = 0.95 * k;
    ctx.beginPath();
    ctx.moveTo(tx, y + h + 1.2 * k); ctx.lineTo(tx, y + h + dai);
    ctx.stroke();
  }
  ctx.fillStyle = vang;
  ctx.beginPath();
  for (let i = 0; i <= soSoi; i += 2) {
    ctx.arc(x + w * i / soSoi, y + h + 1.6 * k, 0.8 * k, 0, Math.PI * 2);
  }
  ctx.fill();
}

function cotCauDoi(ctx: Ctx, x: number, y: number, w: number, h: number, chu: string[], k: number) {
  // Tấm câu đối vẽ lại cầu kỳ hơn (anh Lê 30/12/2026: bản cũ đơn
  // giản quá): viền vàng hai lớp, hồi văn chạy dọc hai mép, họa tiết
  // góc mây/sen cách điệu, nền đỏ vân gấm chìm, trục vàng trơn có núm hai
  // đầu. Chỉ dùng nét thẳng/cung tròn để PDF vector vẽ được y hệt
  // canvas. Bề ngang cột + cỡ chữ giữ nguyên chốt trước.
  const vang = '#ffcd3c', vangDam = '#c87814', vangNhat = '#ffe9a8';
  // Bóng đổ nhẹ cho tấm nổi khỏi nền khung.
  ctx.fillStyle = '#7a2d12'; ctx.globalAlpha = 0.18;
  ctx.beginPath(); ctx.rect(x + 2.5 * k, y + 3 * k, w, h); ctx.fill();
  ctx.globalAlpha = 1;
  // Móc treo + dây.
  ctx.strokeStyle = '#3c322d'; ctx.lineWidth = 1.1 * k; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - 9 * k); ctx.lineTo(x + 5 * k, y + 2 * k);
  ctx.moveTo(x + w / 2, y - 9 * k); ctx.lineTo(x + w - 5 * k, y + 2 * k);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y - 11 * k, 2.6 * k, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = vang;
  ctx.beginPath(); ctx.arc(x + w / 2, y - 11 * k, 1.1 * k, 0, Math.PI * 2); ctx.fill();
  // Trục vàng trên/dưới: thân trục có gờ, núm tròn hai đầu.
  for (const by of [y, y + h - 7 * k]) {
    ctx.fillStyle = '#f5a623';
    ctx.beginPath(); ctx.rect(x - 3 * k, by, w + 6 * k, 7 * k); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.rect(x - 3 * k, by + 1 * k, w + 6 * k, 1.6 * k); ctx.fill();
    ctx.strokeStyle = vangDam; ctx.lineWidth = 0.7 * k;
    ctx.beginPath(); ctx.rect(x - 3 * k, by, w + 6 * k, 7 * k); ctx.stroke();
    // Anh Lê 08:15 30/12/2026: bỏ các nét gạch xiên (vân xoắn cũ)
    // trên trục vàng — trục để trơn vàng, chỉ vệt sáng ngang.
    // Anh Lê 08:19 30/12/2026: bỏ chấm đỏ ở hai đầu trục; đầu trục
    // bo tròn phình nhẹ có khấc cổ kiểu dùi trống, cả trên lẫn dưới.
    for (const nx of [x - 5.5 * k, x + w + 5.5 * k]) {
      const huong = nx < x ? -1 : 1;
      // Cổ khấc: đoạn thắt nhỏ nối thân trục với đầu tròn.
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(nx - huong * 3.4 * k, by + 3.5 * k, 2.5 * k, 0, Math.PI * 2); ctx.fill();
      // Đầu tròn phình nhẹ kiểu dùi trống.
      ctx.fillStyle = '#f5a623';
      ctx.beginPath(); ctx.arc(nx, by + 3.5 * k, 4.6 * k, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = vangDam; ctx.lineWidth = 0.7 * k; ctx.stroke();
      // Khấc cổ: vòng rãnh vàng sậm quanh đầu tròn, không chấm đỏ.
      ctx.lineWidth = 0.8 * k;
      ctx.beginPath(); ctx.arc(nx, by + 3.5 * k, 2.9 * k, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = vangNhat;
      ctx.beginPath(); ctx.arc(nx - 1.2 * k, by + 2.1 * k, 1.1 * k, 0, Math.PI * 2); ctx.fill();
    }
  }
  tuaRua(ctx, x, y, w, h, k);
  // Thân tấm: đỏ sẫm ngoài, đỏ tươi trong, vân gấm kim cương chìm.
  const thanY = y + 7 * k, thanH = h - 14 * k;
  ctx.fillStyle = '#c40f18';
  ctx.beginPath(); ctx.rect(x, thanY, w, thanH); ctx.fill();
  ctx.fillStyle = '#ed1c24';
  ctx.beginPath(); ctx.rect(x + 2 * k, thanY + 2 * k, w - 4 * k, thanH - 4 * k); ctx.fill();
  // Dải vải nhung lụa (anh Lê 07:42): nếp gấp dọc nhẹ + ánh nhung
  // đỏ, thay mặt đỏ phẳng. Dải sáng/tối xen nhau theo sóng sin, mép
  // hai bên tối dần như vải cong, vệt sáng lụa chạy dọc lệch tâm.
  const soDai = 26;
  for (let i = 0; i < soDai; i++) {
    const fx = x + 2 * k + (w - 4 * k) * i / soDai;
    const fw = (w - 4 * k) / soDai + 0.4 * k;
    const song = Math.sin(i / soDai * Math.PI * 5.2);
    ctx.fillStyle = song > 0 ? '#ffffff' : '#5f060d';
    ctx.globalAlpha = Math.abs(song) * 0.13;
    ctx.beginPath(); ctx.rect(fx, thanY + 2 * k, fw, thanH - 4 * k); ctx.fill();
  }
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.10;
  ctx.beginPath(); ctx.rect(x + w * 0.30, thanY + 2 * k, w * 0.13, thanH - 4 * k); ctx.fill();
  ctx.globalAlpha = 0.06;
  ctx.beginPath(); ctx.rect(x + w * 0.68, thanY + 2 * k, w * 0.08, thanH - 4 * k); ctx.fill();
  ctx.fillStyle = '#5f060d'; ctx.globalAlpha = 0.20;
  ctx.beginPath(); ctx.rect(x + 2 * k, thanY + 2 * k, 3.5 * k, thanH - 4 * k); ctx.fill();
  ctx.beginPath(); ctx.rect(x + w - 5.5 * k, thanY + 2 * k, 3.5 * k, thanH - 4 * k); ctx.fill();
  ctx.globalAlpha = 1;
  // Đầu vải xếp ly dưới trục trên: dãy bán nguyệt đỏ sẫm viền vàng.
  ctx.fillStyle = '#a30d16'; ctx.strokeStyle = vang; ctx.lineWidth = 0.6 * k;
  const soLy = 7, rongLy = (w - 8 * k) / soLy;
  for (let i = 0; i < soLy; i++) {
    const lx = x + 4 * k + rongLy * (i + 0.5);
    ctx.beginPath(); ctx.arc(lx, thanY + 1 * k, rongLy / 2, 0, Math.PI); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = vang; ctx.globalAlpha = 0.13; ctx.lineWidth = 0.5 * k;
  const buocGam = 9 * k;
  ctx.beginPath();
  for (let gy = thanY + buocGam; gy < thanY + thanH - 2 * k; gy += buocGam) {
    for (let gx = x + buocGam / 2; gx < x + w - 2 * k; gx += buocGam) {
      const r = buocGam * 0.32;
      ctx.moveTo(gx, gy - r); ctx.lineTo(gx + r, gy); ctx.lineTo(gx, gy + r); ctx.lineTo(gx - r, gy); ctx.lineTo(gx, gy - r);
    }
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Viền vàng hai lớp: lớp ngoài dày, lớp trong mảnh.
  ctx.strokeStyle = vang; ctx.lineWidth = 1.5 * k;
  ctx.beginPath(); ctx.rect(x + 3.2 * k, thanY + 3.2 * k, w - 6.4 * k, thanH - 6.4 * k); ctx.stroke();
  ctx.lineWidth = 0.55 * k;
  ctx.beginPath(); ctx.rect(x + 11.5 * k, thanY + 11.5 * k, w - 23 * k, thanH - 23 * k); ctx.stroke();
  // Hồi văn chạy dọc hai mép giữa hai lớp viền: ô vuông xoắn lặp.
  ctx.strokeStyle = vang; ctx.lineWidth = 0.7 * k;
  const daiX = [x + 7.3 * k, x + w - 7.3 * k];
  const oHoi = 7.6 * k;
  for (const cx of daiX) {
    for (let oy = thanY + 15 * k; oy + oHoi < thanY + thanH - 13 * k; oy += oHoi + 1.6 * k) {
      const r1 = 3.4 * k, r2 = 1.9 * k, cy = oy + oHoi / 2;
      ctx.beginPath();
      ctx.rect(cx - r1, cy - r1, 2 * r1, 2 * r1);
      ctx.rect(cx - r2, cy - r2, 2 * r2, 2 * r2);
      ctx.moveTo(cx - r1, cy); ctx.lineTo(cx - r2, cy);
      ctx.moveTo(cx + r2, cy - r2); ctx.lineTo(cx + r1, cy - r2);
      ctx.stroke();
    }
  }
  // Dải kim cương ngang sát đầu/cuối tấm, giữa hai lớp viền.
  for (const cy of [thanY + 7.3 * k, thanY + thanH - 7.3 * k]) {
    ctx.beginPath();
    for (let gx = x + 15 * k; gx < x + w - 12 * k; gx += 8.5 * k) {
      const r = 2.6 * k;
      ctx.moveTo(gx, cy - r); ctx.lineTo(gx + r, cy); ctx.lineTo(gx, cy + r); ctx.lineTo(gx - r, cy); ctx.lineTo(gx, cy - r);
    }
    ctx.stroke();
  }
  // Họa tiết góc (anh Lê 08:23 30/12/2026: cụm cũ thô kệch): dây
  // mây/sen uốn lượn mềm mại, nét mảnh vàng — thân dây cong chữ S
  // từ góc vươn vào, đầu dây cuộn xoắn ốc nhỏ, lá sen cong mềm hai
  // bên. Đường cong lấy mẫu thành đoạn ngắn để PDF vector vẽ y hệt.
  const congMem = (pts: Array<[number, number]>) => {
    // Nội suy Catmull-Rom qua các điểm mốc, nét uốn đều không gãy.
    const p = [pts[0], ...pts, pts[pts.length - 1]];
    ctx.beginPath();
    for (let i = 1; i < p.length - 2; i++) {
      for (let t = 0; t <= 1; t += 0.125) {
        const t2 = t * t, t3 = t2 * t;
        const f = (a: number, b: number, c: number, d: number) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        const px = f(p[i - 1][0], p[i][0], p[i + 1][0], p[i + 2][0]);
        const py = f(p[i - 1][1], p[i][1], p[i + 1][1], p[i + 2][1]);
        if (i === 1 && t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
  };
  for (const [gx, gy, sx, sy] of [
    [x + 11.5 * k, thanY + 11.5 * k, 1, 1], [x + w - 11.5 * k, thanY + 11.5 * k, -1, 1],
    [x + 11.5 * k, thanY + thanH - 11.5 * k, 1, -1], [x + w - 11.5 * k, thanY + thanH - 11.5 * k, -1, -1],
  ] as const) {
    const D = (dx: number, dy: number): [number, number] => [gx + sx * dx * k, gy + sy * dy * k];
    ctx.strokeStyle = vang; ctx.lineCap = 'round';
    // Thân dây mây chính: cong mềm từ góc vươn chéo vào trong.
    ctx.lineWidth = 0.75 * k;
    congMem([D(1.2, 6.5), D(4.5, 3.2), D(8.5, 3.8), D(11.5, 7.5), D(12.8, 11.5)]);
    congMem([D(6.5, 1.2), D(3.2, 4.5), D(3.8, 8.5), D(7.5, 11.5), D(11.5, 12.8)]);
    // Đầu dây cuộn xoắn ốc nhỏ ở cuối mỗi thân dây.
    ctx.lineWidth = 0.6 * k;
    for (const [cx0, cy0] of [[12.8, 13.6], [13.6, 12.8]] as const) {
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 3.4; a += 0.35) {
        const r = (2.1 - a * 0.16) * k;
        const [px, py] = D(cx0 + Math.cos(a) * r / k, cy0 + Math.sin(a) * r / k);
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // Lá sen cong mềm: hai cánh cong ôm góc, gân lá mảnh ở giữa.
    ctx.lineWidth = 0.6 * k;
    congMem([D(2.2, 2.2), D(6.5, 5.2), D(10.5, 10.5)]);
    congMem([D(2.2, 2.2), D(5.0, 7.2), D(8.2, 12.6)]);
    congMem([D(2.2, 2.2), D(7.2, 5.0), D(12.6, 8.2)]);
    // Nụ sen nhỏ ở tâm góc + chấm vàng rải dọc dây.
    ctx.fillStyle = vang;
    ctx.beginPath(); ctx.arc(...D(4.6, 4.6), 1.15 * k, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy] of [[8.5, 2.6], [2.6, 8.5], [11.8, 5.2], [5.2, 11.8]] as const) {
      ctx.beginPath(); ctx.arc(...D(dx, dy), 0.55 * k, 0, Math.PI * 2); ctx.fill();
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
  // Vẽ lại tua rua đè lên đèn lồng: dải tua phải phủ đều kín hết
  // chiều ngang tấm vải, không bị đèn che hở đoạn giữa (07:53).
  tuaRua(ctx, W * 0.057, H * 0.222, W * 0.051, H * 0.417, k);
  tuaRua(ctx, W * 0.896, H * 0.228, W * 0.051, H * 0.417, k);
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
