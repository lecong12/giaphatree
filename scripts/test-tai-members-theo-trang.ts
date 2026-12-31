// Chống hồi quy: Supabase cắt 1000 dòng/lần — tải members phải theo trang
// .range() sắp xếp doi,id, đủ cả đời 11-13, không cấp trùng mã khi nhập.
import assert from 'node:assert';
import { fetchAllMemberRows, MEMBERS_PAGE_SIZE } from '../src/utils/fetchMembersPaged';

const all = Array.from({ length: 2310 }, (_, i) => ({
  id: `D${1 + Math.floor(i / 200)}_${String(i).padStart(3, '0')}`,
  doi: 1 + Math.floor(i / 200),
}));
const calls: string[] = [];
const client = {
  from(table: string) {
    assert.equal(table, 'members');
    const q: any = {
      select: () => q,
      order: (col: string) => { calls.push(`order:${col}`); return q; },
      range: async (from: number, to: number) => {
        calls.push(`range:${from}-${to}`);
        // Giả lập PostgREST: mỗi lần tối đa 1000 dòng.
        return { data: all.slice(from, Math.min(to + 1, from + 1000)), error: null };
      },
    };
    return q;
  },
};
const { data, error } = await fetchAllMemberRows(client as any);
assert.equal(error, null);
assert.equal(data.length, 2310, 'phải tải đủ 2310 người, không dừng ở 1000');
assert.equal(new Set(data.map((r: any) => r.id)).size, 2310, 'không trùng/thiếu dòng giữa các trang');
assert.ok(data.some((r: any) => r.doi >= 11), 'phải có đời 11 trở đi');
assert.equal(MEMBERS_PAGE_SIZE, 1000);
assert.deepEqual(calls.filter((c) => c.startsWith('range')), ['range:0-999', 'range:1000-1999', 'range:2000-2999']);
assert.ok(calls.includes('order:doi') && calls.includes('order:id'), 'sắp xếp ổn định doi,id');

// Lỗi giữa chừng phải trả error, không nuốt thành dữ liệu thiếu.
const bad = { from: () => { const q: any = { select: () => q, order: () => q, range: async () => ({ data: null, error: { message: 'boom' } }) }; return q; } };
const r2 = await fetchAllMemberRows(bad as any);
assert.equal(r2.error?.message, 'boom');
console.log('test-tai-members-theo-trang: đạt');
