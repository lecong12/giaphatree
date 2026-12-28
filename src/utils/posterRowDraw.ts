// Vẽ "Xuất bản in gia phả" hàng ngang (lệnh CL 012) theo posterRowLayout,
// đơn vị mm. Dùng chung trình duyệt + script xuất PNG Node để giống hệt.
// Cách vẽ ô/nhãn/chân trang như bản theo cành 011 (posterDraw), chỉ khác
// line: nét mảnh 0,45mm một màu nâu nhạt, nối theo mẹ đứt nét.
import type { Member } from '../types/genealogy';
import { posterSizeLabel, HE_SO_CAO_DONG, DEM_DOC_O_MM } from './posterLayout';
import { ROW_GAPS, type RowLayout } from './posterRowLayout';
import { POSTER_FONTS } from './posterFonts';
import { drawGenLabel, drawPosterTitle, veKhungIn, veNenHoaVan, mauChuTheoVaiTro, type PosterTextSettings } from './posterDraw';
import { nenOTheoTrangThai } from './trangThaiHienThi';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ctx = any;

export function drawRowPoster(
  ctx: Ctx,
  layout: RowLayout,
  members: Member[],
  frameImg: unknown | null,
  dateStr: string,
  text?: PosterTextSettings,
) {
  const fontSpec = POSTER_FONTS[layout.font];
  ctx.fillStyle = '#f7ead0';
  const geom = layout.geom;
  ctx.fillRect(0, 0, geom.w, geom.h);
  veKhungIn(ctx, frameImg, geom);
  veNenHoaVan(ctx, geom, text?.nenHoaVanImg); // hoa văn gốc trải đều khắp trang
  drawPosterTitle(ctx, members, text, geom, frameImg);
  const mmFont = (weight: number, mm: number, family = fontSpec.family) => {
    ctx.font = `${weight} ${mm}px "${family}", "Be Vietnam Pro", sans-serif`;
  };

  // Line gấp khúc vuông góc, vẽ trước ô.
  ctx.lineCap = 'square';
  for (const line of layout.lines) {
    ctx.beginPath();
    for (const seg of line.segments) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.lineWidth = ROW_GAPS.lineWidth;
    ctx.strokeStyle = line.color;
    ctx.setLineDash(line.motherLink ? [4, 3] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Đường ngang nối vợ chồng (mỗi người một ô), vẽ trước ô.
  ctx.strokeStyle = '#8a8178'; ctx.lineWidth = ROW_GAPS.lineWidth; ctx.setLineDash([]); ctx.beginPath();
  for (const seg of layout.spouseSegments ?? []) { ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); }
  ctx.stroke(); ctx.setLineDash([]);

  // Ô: nền trắng ngà đặc, viền cùng màu chữ: chồng đỏ, vợ tím nhạt, con gái xanh dương.
  // Ô cùng hàng cao bằng nhau (layout đã cho h = chiều cao hàng).
  const byId = new Map(members.map((m) => [m.id, m]));
  for (const box of layout.boxes) {
    ctx.fillStyle = nenOTheoTrangThai(box.member); // đã mất: nền xám nhẹ
    ctx.strokeStyle = mauChuTheoVaiTro(box.member.vai_tro);
    ctx.lineWidth = box.doi <= 4 ? 0.7 : 0.5;
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.fill();
    ctx.stroke();
    // Khối cột dọc: chia chiều cao theo nội dung từng người (không chia đều —
    // người có vợ nhiều dòng hơn, chia đều làm chữ tràn đáy ô, vd
    // một ô vợ chồng đời sâu tràn năm 2004 ra ngoài, 14/12).
    // Phần tự nhiên = tổng dòng + đệm dọc trong ô; chiều cao dư của hàng chia tỉ lệ.
    const personLines = box.persons.map((person) => {
      const ids = new Set([person.member.id, ...person.wives.map((w) => w.id)]);
      return box.textLines.filter((l) => ids.has(l.memberId));
    });
    const natural = personLines.map(
      (lines) => DEM_DOC_O_MM + lines.reduce((s, l) => s + (l.lineHeightMm ?? l.fontMm * HE_SO_CAO_DONG) + l.gapBeforeMm, 0),
    );
    const naturalTotal = natural.reduce((a, b) => a + b, 0) + (box.persons.length - 1) * 2;
    const slotScale = box.kind === 'block' && naturalTotal > 0 ? box.h / naturalTotal : 1;
    const slotTops: number[] = [];
    const slotHeights: number[] = [];
    {
      let acc = box.y;
      natural.forEach((h, i) => {
        if (i > 0) acc += 2 * slotScale;
        slotTops.push(acc);
        slotHeights.push(h * slotScale);
        acc += h * slotScale;
      });
    }
    if (box.kind === 'block') {
      ctx.strokeStyle = '#b8ab98';
      ctx.lineWidth = 0.4;
      for (let i = 1; i < slotTops.length; i++) {
        const y = slotTops[i] - 1 * slotScale;
        ctx.beginPath();
        ctx.moveTo(box.x + 1, y);
        ctx.lineTo(box.x + box.w - 1, y);
        ctx.stroke();
      }
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    // Chữ căn giữa chiều cao ô (ô cùng hàng cao bằng nhau); khối cột dọc
    // chia chiều cao theo nội dung từng người, chữ căn giữa phần của mình.
    const drawLines = (lines: typeof box.textLines, top: number, slotH: number) => {
      const totalH = lines.reduce((sum, l) => sum + (l.lineHeightMm ?? l.fontMm * HE_SO_CAO_DONG) + l.gapBeforeMm, 0);
      let cursor = top + Math.max(1.2, (slotH - totalH) / 2);
      for (const line of lines) {
        cursor += line.gapBeforeMm;
        const person = byId.get(line.memberId);
        const color =
          line.kind === 'placeholder' || line.kind === 'martyr' ? '#e60000'
          : line.kind === 'wife' || line.kind === 'note' ? mauChuTheoVaiTro('vo_dau')
          : person?.vai_tro === 'con_gai' ? '#0000cc'
          : line.kind === 'life' && person?.vai_tro === 'vo_dau' ? mauChuTheoVaiTro('vo_dau')
          : '#e60000';
        mmFont(fontSpec.weight, line.fontMm);
        ctx.fillStyle = color;
        ctx.fillText(line.text, box.x + box.w / 2, cursor + line.fontMm * fontSpec.capHeightEm + line.fontMm * 0.12);
        cursor += (line.lineHeightMm ?? line.fontMm * HE_SO_CAO_DONG);
      }
    };
    if (box.kind === 'block') {
      personLines.forEach((lines, i) => drawLines(lines, slotTops[i], slotHeights[i]));
    } else {
      drawLines(box.textLines, box.y, box.h);
    }
    ctx.textAlign = 'left';
  }

  // Nhãn đời ô ngang một dòng ở làn trái (toạ độ layout đã tránh chồng ô/line).
  for (const label of layout.labels) drawGenLabel(ctx, label);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Chân trang trong khung, phía trên viền hoa văn.
  mmFont(600, 5.5, 'Be Vietnam Pro');
  ctx.fillStyle = '#57534e';
  ctx.textAlign = 'center';
  ctx.fillText(
    `Khổ ${posterSizeLabel(geom.w, geom.h)} cm • ${members.length} người • In ngày ${dateStr}`,
    geom.w / 2,
    geom.h - 38 * geom.ky,
  );
  ctx.textAlign = 'left';
}
