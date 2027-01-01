// Nhập GEDCOM OBJE/FILE: link ảnh Cloudinary phải vào members.image,
// kể cả khi nhập lại vào cây đã có người (trùng mã) — không bỏ qua hẳn.
import { generateGedcom, parseGedcom } from '../src/utils/gedcom';
import type { Member } from '../src/types/genealogy';

let fail = 0;
const check = (name: string, ok: boolean, extra = '') => {
  console.log(ok ? 'OK' : 'FAIL', name, extra);
  if (!ok) fail++;
};

const link = 'https://res.cloudinary.com/doqmshx5y/image/upload/v1/family-app/members/a.jpg';
const ged = [
  '0 HEAD', '1 SOUR Family Tree Pro', '1 GEDC', '2 VERS 5.5.1', '1 CHAR UTF-8',
  '0 @I1@ INDI', '1 NAME Lê Công Mao', '1 SEX M', '1 DEAT Y', '1 _ID 1',
  '1 _GENERATION 1', '1 OBJE', `2 FILE ${link}`, '1 FAMS @F1@',
  '0 @I2@ INDI', '1 NAME Tịnh Bà', '1 SEX F', '1 DEAT Y', '1 _ID 2',
  '1 _GENERATION 1', '1 FAMS @F1@',
  '0 @F1@ FAM', '1 HUSB @I1@', '1 WIFE @I2@',
  '0 TRLR', '',
].join('\n');

// Cây trống: người mới có image.
const moi = parseGedcom(ged, []);
check('người mới nhận image từ OBJE/FILE', moi.added.find((m) => m.id === '1')?.image === link, JSON.stringify(moi.errors));

// Cây đã có người trùng mã, image trống: nhập lại phải cập nhật image.
const coSan = moi.added.map((m) => ({ ...m, image: '' })) as Member[];
const lai = parseGedcom(ged, coSan);
check('nhập lại không thêm người mới', lai.added.length === 0, `added=${lai.added.length}`);
check('nhập lại cập nhật image cho người đã có',
  (lai.updated ?? []).find((m) => m.id === '1')?.image === link,
  `updated=${lai.updatedCount}`);

// Đã có image khác (ảnh mới up): nhập lại file cũ không ghi đè.
const daCoAnh = coSan.map((m) => (m.id === '1' ? { ...m, image: 'https://res.cloudinary.com/x/moi.jpg' } : m));
const lai2 = parseGedcom(ged, daCoAnh);
check('không ghi đè image đã có', !(lai2.updated ?? []).some((m) => m.id === '1' && m.image === link));

// Xuất GEDCOM giữ OBJE/FILE, nhập lại vòng tròn giữ link.
const xuat = generateGedcom(moi.added);
check('xuất GEDCOM có OBJE/FILE', xuat.includes('1 OBJE') && xuat.includes(`2 FILE ${link}`));
const vong = parseGedcom(xuat, []);
check('vòng tròn xuất-nhập giữ image', vong.added.find((m) => m.id === '1')?.image === link);

if (fail) process.exit(1);
console.log('test-gedcom-anh-obje: đạt');
