import { readFileSync } from 'node:fs';
import { canChoDuLieu } from '../src/features/tai-du-lieu/choDuLieu';
let failed = 0, passed = 0;
const check = (n: string, c: boolean) => { if (c) passed++; else { failed++; console.error('KHÔNG ĐẠT: ' + n); } };
const tt = (o: Partial<{ isSupabaseConfigured: boolean; members: unknown[]; loading: boolean; realtimeStatus: string }>) =>
  canChoDuLieu({ isSupabaseConfigured: true, members: [], loading: false, realtimeStatus: 'connected', ...o });
check('đang tải, chưa có dữ liệu: che app', tt({ loading: true }));
check('tải lỗi, chưa có dữ liệu: che app', tt({ realtimeStatus: 'error' }));
check('đã có dữ liệu: không che', !tt({ members: [1], loading: true }) && !tt({ members: [1], realtimeStatus: 'error' }));
check('chạy không Supabase: không che', !tt({ isSupabaseConfigured: false, loading: true }));
const store = readFileSync('src/hooks/useGenealogyStore.ts', 'utf8');
check('store: nối Supabase thì bắt đầu rỗng', store.includes('return isSupabaseConfigured ? [] : bundledMembers;'));
check('store: lỗi tải không còn hiện CSV gốc', !store.includes('Đang hiển thị dữ liệu CSV gốc'));
check('store: bảng trống (cài mới) vẫn nạp họ Mẫu', /setMembers\(bundledMembers\);\s*setSupabaseNeedsSeed\(true\)/.test(store));
const app = readFileSync('src/App.tsx', 'utf8');
check('App gọi màn chờ dữ liệu', app.includes('if (canChoDuLieu(store)) return <ManChoDuLieu'));
console.log(`test-khong-hien-mau: ${passed} đạt, ${failed} không đạt`);
if (failed) process.exit(1);
