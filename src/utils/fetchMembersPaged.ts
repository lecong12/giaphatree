// Supabase/PostgREST cắt tối đa 1000 dòng mỗi lần trả, dù .limit(5000).
// Cây trên 1000 người mà tải một lần sẽ thiếu phần cuối (đời sâu), khiến
// nhập Excel/GEDCOM cấp trùng mã người đã có và kẹt vòng lặp xung đột giả.
// Vì vậy luôn tải members theo trang .range() 1000 dòng, sắp xếp ổn định
// doi rồi id để các trang không chồng/thiếu dòng.
export const MEMBERS_PAGE_SIZE = 1000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MembersClient = { from: (table: string) => any };

export async function fetchAllMemberRows(
  client: MembersClient,
): Promise<{ data: any[]; error: any }> {
  const rows: any[] = [];
  for (let from = 0; ; from += MEMBERS_PAGE_SIZE) {
    const { data, error } = await client
      .from('members')
      .select('*')
      .order('doi', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + MEMBERS_PAGE_SIZE - 1);
    if (error) return { data: rows, error };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < MEMBERS_PAGE_SIZE) break;
  }
  return { data: rows, error: null };
}
