// save_members phải ghi cột mở rộng Data/dData gồm link ảnh image:
// trước đây 0011 chỉ thêm cột, RPC cũ nuốt mất image (Supabase image='').
// Đồng thời client phải có đường ghi dự phòng đọc-lại/ghi-thẳng khi RPC cũ.
import { readFileSync } from 'node:fs';

let fail = 0;
const check = (name: string, ok: boolean, extra = '') => {
  console.log(ok ? 'OK' : 'FAIL', name, extra);
  if (!ok) fail++;
};

const EXTRA = ['branch','image','biography','user','timestamp','check_pid','birth_calendar','birth_lunar_year','birth_lunar_month','birth_lunar_day','birth_lunar_is_leap','death_calendar','death_lunar_year','death_lunar_month','death_lunar_day','death_lunar_is_leap','death_anniv_lunar_month','death_anniv_lunar_day','death_anniv_lunar_is_leap','latitude','longitude','gps_province','gps_province_code','gps_ward','gps_ward_code','gps_hamlet','gps_precision'];

for (const rel of ['supabase/schema-chinh-thuc.sql', 'supabase/migrations/0011_csv_day_du_data_ddata.sql']) {
  const sql = readFileSync(rel, 'utf8');
  const starts = [...sql.matchAll(/create or replace function public\.save_members\(rows jsonb\)/g)];
  const last = sql.slice(starts[starts.length - 1].index);
  const insertPart = last.split('on conflict')[0];
  const updatePart = last.split('update public.members set')[1]?.split('where id = r_id')[0] ?? '';
  check(`${rel}: INSERT ghi đủ cột mở rộng`,
    EXTRA.every((c) => insertPart.includes(c) && insertPart.includes(`r ->> '${c}'`)));
  check(`${rel}: UPDATE ghi đủ cột mở rộng, app cũ không gửi thì giữ nguyên`,
    EXTRA.every((c) => updatePart.includes(`r ? '${c}'`)));
}

const store = readFileSync('src/hooks/useGenealogyStore.ts', 'utf8');
check('client gửi image trong payload RPC', /image: m\.image \?\? ''/.test(store));
check('client có ghi dự phòng cột mở rộng sau RPC',
  store.includes('DATA_EXTRA_COLUMNS') && store.includes(".update(extra).eq('id', id)"));
check('client báo rõ nếu chưa ghi được link ảnh', store.includes('chưa ghi được link ảnh'));

if (fail) process.exit(1);
console.log('test-save-members-image: đạt');
