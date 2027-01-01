// Vệt tím tên vợ (01/01/2027): chiều cao ô phải có đệm đáy dự phòng để
// dòng vợ chữ tím không bị cắt ở đáy ô (ô NGÀI ĐẦU HỌ phóng 2x càng rõ);
// schema cột "user" phải trích dẫn (từ khóa PostgreSQL).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { familyCardHeight, CARD_HEADER_H, CARD_BOTTOM_PAD_H, WIFE_ROW_H } from '../src/utils/treeLayout';
import type { Member } from '../src/types/genealogy';

let failed = 0, passed = 0;
const check = (n: string, c: boolean, extra = '') => {
  if (c) passed++; else { failed++; console.error(`KHÔNG ĐẠT: ${n} ${extra}`); }
};
const base = { gioi_tinh: 'Nam', id_chong: '', id_me: '', trang_thai: 'da_mat', nam_sinh: null, ngay_mat: null, ngay_gio_am: '', xac_nhan: '', ghi_chu: '' } as unknown as Member;
const chong = { ...base, id: 'A', ho_ten: 'LÊ CÔNG MAO', doi: 1, id_bo: '', thu_tu: 1, vai_tro: 'xuat_dinh' } as Member;
const vo = { ...base, id: 'AW', ho_ten: 'TỊNH BÀ', doi: 1, id_bo: '', thu_tu: 1, vai_tro: 'vo_dau', gioi_tinh: 'Nữ', id_chong: 'A' } as Member;

const h = familyCardHeight(chong, [vo], false);
check('ô chồng+vợ cao đủ header+thân+chồng+vợ+đệm đáy',
  h >= CARD_HEADER_H + 8 + 35 + WIFE_ROW_H + CARD_BOTTOM_PAD_H, `${h}`);
check('ô không vợ cũng có đệm đáy',
  familyCardHeight(chong, [], false) >= CARD_HEADER_H + 8 + 35 + CARD_BOTTOM_PAD_H);

for (const f of ['supabase/schema-chinh-thuc.sql', 'supabase/migrations/0011_csv_day_du_data_ddata.sql']) {
  const sql = readFileSync(join(process.cwd(), f), 'utf8');
  check(`${f}: cột "user" trích dẫn`, sql.includes('add column if not exists "user" text'));
  check(`${f}: không còn user trần gây lỗi 42601`, !sql.includes('add column if not exists user text'));
}
console.log(`test-vet-tim-vo: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
