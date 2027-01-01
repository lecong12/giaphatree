// Link ảnh nằm trong note/ghi_chu dạng "image\n<URL>" phải vào image
// ở cả GEDCOM, CSV đầy đủ Data/dData và Excel.
import { trichAnhTuGhiChu } from '../src/utils/anhTuGhiChu';
import { parseGedcom } from '../src/utils/gedcom';
import { parseCSVToMembers } from '../src/utils/csv';
import { parseGiaPhaRows } from '../src/utils/excelImport';

let fail = 0;
const check = (name: string, ok: boolean, extra = '') => {
  console.log(ok ? 'OK' : 'FAIL', name, extra);
  if (!ok) fail++;
};
const link = 'https://res.cloudinary.com/doqmshx5y/image/upload/v1778373461/family-app/members/lecongmao_g1_p0.jpg';

for (const note of [`image\n${link}`, `image\t${link}`, `image: ${link}`, link, `Ghi nhớ\nimage\n${link}`]) {
  const t = trichAnhTuGhiChu(note);
  check(`trích ${JSON.stringify(note.slice(0, 24))}`, t.image === link && !t.ghi_chu.includes('cloudinary'), JSON.stringify(t));
}
check('ghi chú thường không bị đụng', trichAnhTuGhiChu('Cưới tại Họ Lê Đình').image === '');
check('link không phải ảnh không lấy', trichAnhTuGhiChu('xem https://example.com/bai-viet').image === '');

// GEDCOM NOTE nhiều dòng (CONT) dạng image + URL.
const ged = [
  '0 HEAD', '1 GEDC', '2 VERS 5.5.1',
  '0 @I1@ INDI', '1 NAME Lê Công Mao', '1 SEX M', '1 DEAT Y', '1 _ID 1', '1 _GENERATION 1',
  '1 NOTE image', `2 CONT ${link}`,
  '0 TRLR', '',
].join('\n');
const g = parseGedcom(ged, []);
check('GED NOTE image\\nURL vào image', g.added[0]?.image === link, JSON.stringify(g.added[0]?.image));
check('GED ghi_chu sạch nhãn image', !(g.added[0]?.ghi_chu ?? '').includes('image'));

// CSV đầy đủ: cột image trống, note chứa image\nURL.
const header = 'id,full_name,gender,fid,mid,birth_date,death_date,is_live,branch,generation,order,phone,address,job,note,image';
const csv = `${header}\n1,Lê Công Mao,Nam,,, , ,0,,1,1,,,,"image\n${link}",\n`;
const c = parseCSVToMembers(csv);
check('CSV note image\\nURL vào image', c.members[0]?.image === link, JSON.stringify(c.errors));
check('CSV ghi_chu sạch', !(c.members[0]?.ghi_chu ?? '').includes('cloudinary'));

// Excel Data (full_name) đi qua cùng đường CSV; Excel STT ghi chú cũng lấy.
const rows = [
  header.split(','),
  ['1', 'Lê Công Mao', 'Nam', '', '', '', '', '0', '', '1', '1', '', '', '', `image\n${link}`, ''],
];
const x = parseGiaPhaRows(rows, []);
check('Excel Data note vào image', x.added[0]?.image === link, JSON.stringify(x.errors));

if (fail) process.exit(1);
console.log('test-anh-tu-note: đạt');
