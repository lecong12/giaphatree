// Vẽ "Phả đồ một tờ" lên bất kỳ bút vẽ kiểu canvas nào (canvas trình
// duyệt cho JPEG/xem trước, PdfCtx cho PDF vector). Đơn vị mm, gốc góc
// trên trái. Nền khung Word (cuốn thư, rồng, trống đồng, diềm, sen) là
// ảnh; cột câu đối + chữ + ô + đường nối vẽ vector cho nét căng.
import { tenHienThiIn } from '../../../utils/genealogyRules';
import { tachTu } from '../../../utils/posterLayout';
import { MAU_PHAI, coChuNgangK, type BoCucMotTo, type OMotTo } from './xepMotTo';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = any;
export interface AnhMotTo { nen: unknown | null; denLong: unknown | null; truc: unknown | null }

// Tỉ lệ tổng thể (anh Lê 13:57 30/12/2026: xem xét toàn bộ chi
// tiết, chỉnh cho phù hợp tranh 1 tờ hơn 1.000 người — trang trí
// không lấn át cây, hai bên đối xứng tuyệt đối).
export const TI_LE_MOT_TO = {
  cauDoiX: 0.058, cauDoiY: 0.225, cauDoiW: 0.036, cauDoiH: 0.380,
  denLongW: 0.020, denLongH: 0.075, denLongY: 0.622,
  trucX: 0.908, trucY: 0.820, trucW: 0.044, trucH: 0.102,
  chuCuonThuK: 26, congCuonThuK: 7, // khôi phục đúng bản 987a45a (14:13: cong lung tung lại)
};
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
  // Anh Lê 14:23 30/12/2026: tua rua chẻ nhỏ nhiều sợi mảnh hơn,
  // dày, đầu sợi dài ngắn tự nhiên, vẫn phủ kín chiều ngang.
  const soSoi = Math.max(60, Math.round(w / (0.52 * k)));
  ctx.lineCap = 'round';
  for (let i = 0; i <= soSoi; i++) {
    const tx = x + w * i / soSoi;
    const dai = (8.6 + 1.5 * Math.sin(i * 1.7) + 0.7 * Math.sin(i * 4.3)) * k;
    ctx.strokeStyle = ['#d97706', '#f5a623', '#b45309', '#ffbe45'][i % 4];
    ctx.lineWidth = 0.36 * k;
    ctx.beginPath();
    ctx.moveTo(tx, y + h + 1.2 * k);
    ctx.lineTo(tx + 0.35 * k * Math.sin(i * 2.9), y + h + dai);
    ctx.stroke();
  }
  ctx.fillStyle = vang;
  ctx.beginPath();
  for (let i = 0; i <= soSoi; i += 3) {
    ctx.arc(x + w * i / soSoi, y + h + 1.6 * k, 0.55 * k, 0, Math.PI * 2);
  }
  ctx.fill();
}

// Đèn lồng VECTOR (anh Lê 14:24 30/12/2026: ảnh raster nhỏ vỡ nét
// khi phóng to) — thân đèn bầu, nan dọc, nắp trên/dưới, hạt đỏ,
// tua dưới, nét căng mọi khổ in, PDF vector vẽ y hệt canvas.
function denLongVector(ctx: Ctx, x: number, y: number, w: number, h: number, k: number) {
  const cx = x + w / 2;
  const thanY = y + h * 0.16, thanH = h * 0.58, thanCy = thanY + thanH / 2;
  // Dây treo + hạt đỏ trên.
  ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 0.8 * k; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, thanY - h * 0.04); ctx.stroke();
  ctx.fillStyle = '#c40f18';
  ctx.beginPath(); ctx.arc(cx, y + h * 0.055, w * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8a80';
  ctx.beginPath(); ctx.arc(cx - w * 0.025, y + h * 0.04, w * 0.028, 0, Math.PI * 2); ctx.fill();
  // Thân đèn bầu vàng cam, lấy mẫu elip.
  const diemThan = (t: number) => {
    const goc = t * Math.PI * 2;
    return [cx + Math.sin(goc) * w * 0.5, thanCy - Math.cos(goc) * thanH / 2] as const;
  };
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const [px, py] = diemThan(i / 40);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.fill();
  // Ánh sáng giữa thân + tối hai mép (dải alpha dọc).
  for (const [fx, fw, mau, alpha] of [
    [0.06, 0.16, '#7c2d12', 0.28], [0.78, 0.16, '#7c2d12', 0.28],
    [0.36, 0.28, '#fff3c4', 0.55],
  ] as const) {
    ctx.fillStyle = mau; ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, yy = thanY + thanH * t;
      const nua = Math.sin(Math.PI * t) * w * 0.5;
      const px = cx - nua + (fx * w) * Math.sin(Math.PI * t);
      if (i === 0) ctx.moveTo(px, yy); else ctx.lineTo(px, yy);
    }
    for (let i = 20; i >= 0; i--) {
      const t = i / 20, yy = thanY + thanH * t;
      const nua = Math.sin(Math.PI * t) * w * 0.5;
      ctx.lineTo(cx - nua + ((fx + fw) * w) * Math.sin(Math.PI * t), yy);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Nan dọc cong theo thân.
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 0.65 * k;
  for (let j = -3; j <= 3; j++) {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, yy = thanY + thanH * t;
      const px = cx + (j / 3.4) * Math.sin(Math.PI * t) * w * 0.5;
      if (i === 0) ctx.moveTo(px, yy); else ctx.lineTo(px, yy);
    }
    ctx.stroke();
  }
  // Viền thân + gân ngang giữa.
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 0.9 * k;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const [px, py] = diemThan(i / 40);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.strokeStyle = '#d97706'; ctx.lineWidth = 0.6 * k;
  ctx.beginPath(); ctx.moveTo(cx - w * 0.5, thanCy); ctx.lineTo(cx + w * 0.5, thanCy); ctx.stroke();
  // Nắp trên/dưới đỏ viền vàng.
  for (const [ny, lat] of [[thanY - h * 0.045, 1], [thanY + thanH - h * 0.01, -1]] as const) {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.30, ny + (lat > 0 ? h * 0.045 : 0));
    ctx.lineTo(cx - w * 0.20, ny + (lat > 0 ? 0 : h * 0.045));
    ctx.lineTo(cx + w * 0.20, ny + (lat > 0 ? 0 : h * 0.045));
    ctx.lineTo(cx + w * 0.30, ny + (lat > 0 ? h * 0.045 : 0));
    ctx.fill();
    ctx.strokeStyle = '#ffcd3c'; ctx.lineWidth = 0.8 * k; ctx.stroke();
  }
  // Hạt đỏ + tua vàng dưới đèn, sợi mảnh.
  const tuaY = thanY + thanH + h * 0.05;
  ctx.fillStyle = '#c40f18';
  ctx.beginPath(); ctx.arc(cx, tuaY, w * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = -7; i <= 7; i++) {
    ctx.strokeStyle = i % 2 ? '#d97706' : '#f5a623';
    ctx.lineWidth = 0.4 * k;
    ctx.beginPath();
    ctx.moveTo(cx + i * w * 0.028, tuaY + h * 0.015);
    ctx.lineTo(cx + i * w * 0.045, y + h - Math.abs(i) * h * 0.006);
    ctx.stroke();
  }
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
    // Thanh trục ngắn lại vừa chiều rộng tấm vải (anh Lê 13:55
    // 30/12/2026: trục nhô dài quá hai bên mép vải) và bỏ vệt sáng
    // trắng ngang trên thân trục chỗ móc lồng đèn — trục vàng trơn.
    // Anh Lê 14:21 30/12/2026: trục giống thật hơn — bóng đổ dưới
    // trục, thân trục tròn khối bằng dải sáng/tối dọc thân (PDF
    // vector không gradient nên chồng dải alpha), chất vàng/gỗ.
    ctx.fillStyle = '#5f2d0c'; ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.rect(x - 0.5 * k, by + 2.2 * k, w + 1 * k, 6 * k); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#d98a16';
    ctx.beginPath(); ctx.rect(x - 1 * k, by, w + 2 * k, 7 * k); ctx.fill();
    const daiSang: Array<[number, number, string, number]> = [
      [0, 1.1, '#ffdf8a', 0.95], [1.1, 1.7, '#ffc94d', 0.85],
      [2.8, 1.4, '#f5a623', 0.55], [4.6, 1.2, '#b45309', 0.55],
      [5.8, 1.2, '#7c2d12', 0.65],
    ];
    for (const [dy, cao, mau, alpha] of daiSang) {
      ctx.fillStyle = mau; ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.rect(x - 1 * k, by + dy * k, w + 2 * k, cao * k); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = vangDam; ctx.lineWidth = 0.7 * k;
    ctx.beginPath(); ctx.rect(x - 1 * k, by, w + 2 * k, 7 * k); ctx.stroke();
    // Anh Lê 08:15 30/12/2026: bỏ các nét gạch xiên (vân xoắn cũ)
    // trên trục vàng — trục để trơn vàng, chỉ vệt sáng ngang.
    // Anh Lê 08:19 30/12/2026: bỏ chấm đỏ ở hai đầu trục; đầu trục
    // bo tròn phình nhẹ có khấc cổ kiểu dùi trống, cả trên lẫn dưới.
    // Anh Lê 08:37 30/12/2026: đầu trục dùi trống vẽ NHÌN NGANG —
    // thân trục thon vào khấc cổ rồi phình đầu tròn như dùi trống
    // nằm ngang, không vòng tròn đồng tâm nhìn từ đầu trục.
    for (const huong of [-1, 1] as const) {
      const bx = huong < 0 ? x - 1 * k : x + w + 1 * k; // chân đầu trục
      const cy = by + 3.5 * k;
      // Biên dạng nửa trên: [ra ngoài, nửa cao] từ chân tới mũi.
      const bien: Array<[number, number]> = [
        [0, 3.5], [1.1, 3.1], [2.0, 2.3], [2.9, 2.6], [3.8, 4.0],
        [4.9, 4.7], [6.0, 4.1], [6.8, 2.6], [7.3, 0.9], [7.5, 0],
      ];
      ctx.fillStyle = '#f5a623';
      ctx.strokeStyle = vangDam; ctx.lineWidth = 0.7 * k; ctx.lineJoin = 'round';
      ctx.beginPath();
      bien.forEach(([ra, cao], i) => {
        const px = bx + huong * ra * k, py = cy - cao * k;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      [...bien].reverse().forEach(([ra, cao]) => {
        ctx.lineTo(bx + huong * ra * k, cy + cao * k);
      });
      ctx.lineTo(bx, cy - 3.5 * k); ctx.fill(); ctx.stroke();
      // Vệt sáng dọc thân đầu trục + rãnh khấc cổ nhìn ngang.
      ctx.strokeStyle = '#ffdf8a'; ctx.lineWidth = 1.7 * k; ctx.lineCap = 'round';
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(bx + huong * 3.0 * k, cy - 2.4 * k);
      ctx.lineTo(bx + huong * 6.1 * k, cy - 2.7 * k);
      ctx.stroke();
      ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.5 * k;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(bx + huong * 3.2 * k, cy + 3.0 * k);
      ctx.lineTo(bx + huong * 6.2 * k, cy + 2.4 * k);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = vangDam; ctx.lineWidth = 0.8 * k;
      ctx.beginPath();
      ctx.moveTo(bx + huong * 2.1 * k, cy - 2.3 * k);
      ctx.lineTo(bx + huong * 2.1 * k, cy + 2.3 * k);
      ctx.stroke();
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
  // Họa tiết góc kiểu cổ điển (anh Lê 08:34 30/12/2026: cụm dây
  // mây đợt trước xấu hơn, vẽ kiểu khác): cánh sen xếp lớp đối xứng
  // ôm góc theo trục chéo + dây leo mảnh uốn nhẹ dọc hai mép trong.
  // Ít nét, nét vàng đều, không rối — góc trông sang và gọn. Đường
  // cong lấy mẫu thành đoạn ngắn để PDF vector vẽ y hệt canvas.
  const cong = (pts: Array<[number, number]>, dong = false) => {
    const q = [pts[0], ...pts, pts[pts.length - 1]];
    ctx.beginPath();
    for (let i = 1; i < q.length - 2; i++) {
      for (let t = 0; t <= 1; t += 0.125) {
        const t2 = t * t, t3 = t2 * t;
        const f = (u: number, v: number, w2: number, z: number) =>
          0.5 * (2 * v + (-u + w2) * t + (2 * u - 5 * v + 4 * w2 - z) * t2 + (-u + 3 * v - 3 * w2 + z) * t3);
        const px = f(q[i - 1][0], q[i][0], q[i + 1][0], q[i + 2][0]);
        const py = f(q[i - 1][1], q[i][1], q[i + 1][1], q[i + 2][1]);
        if (i === 1 && t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    if (dong) ctx.lineTo(pts[0][0], pts[0][1]); // khép kín không cần closePath (ctx giả trong test)
    ctx.stroke();
  };
  for (const [gx, gy, sx, sy] of [
    [x + 11.5 * k, thanY + 11.5 * k, 1, 1], [x + w - 11.5 * k, thanY + 11.5 * k, -1, 1],
    [x + 11.5 * k, thanY + thanH - 11.5 * k, 1, -1], [x + w - 11.5 * k, thanY + thanH - 11.5 * k, -1, -1],
  ] as const) {
    const D = (dx: number, dy: number): [number, number] => [gx + sx * dx * k, gy + sy * dy * k];
    ctx.strokeStyle = vang; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Quạt cánh sen: 5 cánh tỏa từ tâm góc, đối xứng qua trục chéo,
    // cánh giữa dài nhất dọc chéo, hai cánh biên ôm dọc hai mép viền.
    // Mỗi cánh là hình thoi cong khép kín, gân giữa mảnh.
    const tam: [number, number] = [3.4, 3.4];
    const canh: Array<[number, number, number]> = [
      // [góc hướng độ so trục ngang, dài cánh, rộng cánh]
      [8, 12.5, 2.5], [29, 14.5, 2.9], [45, 15.5, 3.1], [61, 14.5, 2.9], [82, 12.5, 2.5],
    ];
    for (const [doGoc, dai, rong] of canh) {
      const a = doGoc * Math.PI / 180;
      const ux = Math.cos(a), uy = Math.sin(a);
      const vx = -uy, vy = ux;
      const mui: [number, number] = [tam[0] + ux * dai, tam[1] + uy * dai];
      const giua: [number, number] = [tam[0] + ux * dai * 0.52, tam[1] + uy * dai * 0.52];
      const ben1: [number, number] = [giua[0] + vx * rong, giua[1] + vy * rong];
      const ben2: [number, number] = [giua[0] - vx * rong, giua[1] - vy * rong];
      ctx.lineWidth = 0.7 * k;
      cong([D(...tam), D(...ben1), D(...mui), D(...ben2), D(...tam)], true);
      // Lớp cánh trong nhỏ hơn, cùng hướng, tạo xếp lớp.
      const mui2: [number, number] = [tam[0] + ux * dai * 0.66, tam[1] + uy * dai * 0.66];
      const giua2: [number, number] = [tam[0] + ux * dai * 0.36, tam[1] + uy * dai * 0.36];
      const b1: [number, number] = [giua2[0] + vx * rong * 0.55, giua2[1] + vy * rong * 0.55];
      const b2: [number, number] = [giua2[0] - vx * rong * 0.55, giua2[1] - vy * rong * 0.55];
      ctx.lineWidth = 0.5 * k;
      cong([D(...tam), D(...b1), D(...mui2), D(...b2), D(...tam)], true);
    }
    // Đài sen tròn nhỏ ở tâm góc che gốc cánh.
    ctx.fillStyle = vang;
    ctx.beginPath(); ctx.arc(...D(...tam), 1.7 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c40f18';
    ctx.beginPath(); ctx.arc(...D(...tam), 0.75 * k, 0, Math.PI * 2); ctx.fill();
    // Dây leo mảnh uốn nhẹ dọc hai mép trong, đầu dây chấm vàng.
    ctx.strokeStyle = vang; ctx.lineWidth = 0.55 * k;
    cong([D(17.5, 1.6), D(21, 3.4), D(24.5, 2.2), D(27.5, 4.2)]);
    cong([D(1.6, 17.5), D(3.4, 21), D(2.2, 24.5), D(4.2, 27.5)]);
    ctx.fillStyle = vang;
    for (const [dx, dy] of [[28.3, 4.6], [4.6, 28.3]] as const) {
      ctx.beginPath(); ctx.arc(...D(dx, dy), 0.8 * k, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Chữ thư pháp từng chữ một hàng dọc, đen trên đỏ như mẫu. Cỡ chữ
  // đo theo bề rộng thật của từ dài nhất (Hiếu/Thịnh...) để chữ nằm
  // gọn trong cột đỏ, chừa lề trong rõ ràng hai bên (anh Lê 21:18).
  const buoc = (h - 30 * k) / chu.length;
  // Chữ thu nhỏ thêm (anh Lê 13:33 30/12/2026: size chữ câu đối
  // vẫn quá to so với tổng thể, thu cùng bề ngang tấm).
  let co = Math.min(w * 0.34, buoc * 0.55);
  ctx.font = `${co}px "HL Thu Phap", "Playfair Display", serif`;
  const rongNhat = Math.max(...chu.map((c) => ctx.measureText(c).width));
  const rongToiDa = w - 22 * k; // lề trong ít nhất 11k mỗi bên (nét thư pháp vươn quá bề rộng đo)
  if (rongNhat > rongToiDa) co *= rongToiDa / rongNhat;
  ctx.fillStyle = '#1a120b';
  ctx.font = `${co}px "HL Thu Phap", "Playfair Display", serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  chu.forEach((c, i) => ctx.fillText(c, x + w / 2, y + 15 * k + buoc * (i + 0.5)));
}

function chuCong(ctx: Ctx, text: string, cx: number, cy: number, co: number, cong: number) {
  // Anh Lê 13:30 30/12/2026: cong đều CẢ CỤM chữ luôn — cả cụm
  // uốn theo MỘT cung tròn, cao ở giữa, hai đầu vòng xuống, từng
  // ký tự XOAY theo tiếp tuyến cung (bản trước ký tự đứng thẳng
  // nên trông chưa cong đều cả cụm). Mỗi ký tự một ô rộng BẰNG
  // NHAU, tâm ký tự cách đều nhau theo CHIỀU DÀI CUNG (bước góc
  // bằng nhau), hai ký tự đối xứng qua tâm cao bằng nhau và nghiêng
  // đối xứng nhau.
  ctx.font = `800 ${co}px "Playfair Display", serif`;
  const kyTu = [...text];
  const gian = co * 0.06; // giãn chữ đều giữa các ký tự
  const oChu = Math.max(...kyTu.map((c) => ctx.measureText(c).width)) + gian;
  const nua = (kyTu.length - 1) / 2 * oChu; // nửa chiều dài cung hàng chữ
  // Bán kính cung tròn: đỉnh giữa cao hơn hai đầu xấp xỉ `cong`.
  const R = cong > 0 ? (nua * nua + cong * cong) / (2 * cong) : Infinity;
  const buocGoc = Number.isFinite(R) ? oChu / R : 0;
  const yDinh = cy - cong / 2; // tâm ký tự giữa, cao nhất
  kyTu.forEach((c, i) => {
    const goc = (i - (kyTu.length - 1) / 2) * buocGoc;
    const x = Number.isFinite(R) ? cx + R * Math.sin(goc) : cx + (i - (kyTu.length - 1) / 2) * oChu;
    const y = Number.isFinite(R) ? yDinh + R * (1 - Math.cos(goc)) : cy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(goc); // xoay theo tiếp tuyến cung
    ctx.fillText(c, 0, 0);
    ctx.restore();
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
    // Size chữ ô ngang thu rõ rệt tương đối ô dọc (anh Lê
    // 12:02-12:03 30/12/2026), dùng chung hằng số với phần xếp ô.
    const co = b.chuaNoi ? 4.6 * k : coChuNgangK(b.doi) * k;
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
      ...tachTu(tenHienThiIn(b.nguoi.ho_ten, b.doi).toUpperCase())
        .map((t) => ({ t, mau: mauNguoi })),
      ...b.vo.flatMap((v) => tachTu(tenHienThiIn(v.ho_ten, v.doi).toUpperCase())
        .map((t) => ({ t, mau: '#9333ea' }))),
    ];
    const gian = dong.length <= 5 ? 1.10 : 1.04; // ô dọc ít chữ giãn vừa phải
    // Một cỡ chữ duy nhất cho mọi ô dọc, vợ bằng chồng (anh Lê
    // 10:46 30/12/2026): không co riêng ô nhiều vợ, không co riêng
    // từ dài. Cỡ chung đã tính theo ô nhiều từ nhất/từ dài nhất ở
    // xepMotTo; ô đông chữ chỉ khít khoảng cách dòng lại.
    const buoc = Math.min(coDoc * 1.5 * gian, (b.h - 4 * k) / Math.max(1, dong.length));
    const y0 = b.y + b.h / 2 - (buoc * dong.length) / 2 + buoc / 2;
    dong.forEach((d, i) => {
      ctx.font = `600 ${coDoc}px "Barlow Condensed", sans-serif`;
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
  // Câu đối hai bên + đèn lồng + trúc: rà tỉ lệ tổng thể 13:57
  // 30/12/2026 — tấm 0,042W×0,417H -> 0,036W×0,380H, chữ thư pháp
  // thu theo, hai tấm đối xứng tuyệt đối (trước lệch y hai bên),
  // phần ngang/dọc dôi ra nhường cho vùng cây ở xepMotTo.
  const tl = TI_LE_MOT_TO;
  const cdTraiX = W * tl.cauDoiX, cdPhaiX = W * (1 - tl.cauDoiX - tl.cauDoiW);
  cotCauDoi(ctx, cdTraiX, H * tl.cauDoiY, W * tl.cauDoiW, H * tl.cauDoiH, CAU_DOI_TRAI, k);
  cotCauDoi(ctx, cdPhaiX, H * tl.cauDoiY, W * tl.cauDoiW, H * tl.cauDoiH, CAU_DOI_PHAI, k);
  // Đèn lồng vector căn giữa tấm câu đối, hai bên đối xứng (14:24:
  // thay ảnh raster vỡ nét), giữ vị trí/kích thước cũ.
  denLongVector(ctx, cdTraiX + W * (tl.cauDoiW - tl.denLongW) / 2, H * tl.denLongY, W * tl.denLongW, H * tl.denLongH, k);
  denLongVector(ctx, cdPhaiX + W * (tl.cauDoiW - tl.denLongW) / 2, H * tl.denLongY, W * tl.denLongW, H * tl.denLongH, k);
  // Vẽ lại tua rua đè lên đèn lồng: dải tua phải phủ đều kín hết
  // chiều ngang tấm vải, không bị đèn che hở đoạn giữa (07:53).
  tuaRua(ctx, cdTraiX, H * tl.cauDoiY, W * tl.cauDoiW, H * tl.cauDoiH, k);
  tuaRua(ctx, cdPhaiX, H * tl.cauDoiY, W * tl.cauDoiW, H * tl.cauDoiH, k);
  if (anh.truc) ctx.drawImage(anh.truc, W * tl.trucX, H * tl.trucY, W * tl.trucW, H * tl.trucH);
  // Tên họ trên mặt cuốn thư, cong nhẹ, đỏ sẫm.
  ctx.fillStyle = '#e30613'; // đỏ tươi thắm (anh Lê 10:54 30/12/2026)
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tenGoc = opts.tenHo?.trim().toUpperCase() ?? '';
  // Bỏ chữ "GIA PHẢ" trước tên họ (anh Lê 21:55): chỉ "HỌ LÊ CÔNG".
  const tenHo = !tenGoc ? 'HỌ LÊ CÔNG'
    : tenGoc.startsWith('HỌ ') ? tenGoc : `HỌ ${tenGoc}`;
  // Hạ hàng chữ xuống giữa mặt cuốn thư (anh Lê 21:35: đang cao,
  // bị mép trên cuốn thư cắt/che).
  // Anh Lê 10:53 30/12/2026: thu nhỏ chữ một tí (29k -> 26k).
  // Anh Lê 10:58 30/12/2026: cong lên ở giữa, hai đầu thấp xuống.
  // Anh Lê 13:30 30/12/2026: cong đều cả cụm luôn — cả cụm theo
  // một cung tròn đỉnh giữa cao hơn hai đầu 7k, ký tự xoay theo
  // tiếp tuyến, vẫn đỏ tươi thắm, giữa mặt thư.
  chuCong(ctx, tenHo, W / 2, H * 0.164, tl.chuCuonThuK * k, tl.congCuonThuK * k);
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
