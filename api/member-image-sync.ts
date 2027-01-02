// POST /api/member-image-sync — đồng bộ link ảnh đại diện với family-app.
//
// Chung tài khoản Cloudinary chỉ là chung nơi lưu file; mỗi app giữ link
// trong database riêng (giaphatree: Supabase members.image, family-app:
// MongoDB Member.image) nên phải báo link mới cho nhau theo mã người.
//
// Hai chiều dùng chung một endpoint:
// - family-app gọi kèm header x-image-sync-secret = IMAGE_SYNC_SECRET:
//   ghi link vào Supabase (members.image + member_media avatar).
// - Trình duyệt giaphatree gọi kèm token đăng nhập Supabase sau khi lưu
//   ảnh xong: máy chủ kiểm tra link khớp members.image rồi chuyển tiếp
//   sang family-app kèm IMAGE_SYNC_SECRET (secret không lộ ra trình duyệt).
//
// Biến phía server: IMAGE_SYNC_SECRET (bắt buộc, đặt cùng giá trị ở hai
// app), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY; FAMILY_APP_SYNC_URL
// tùy chọn để đổi địa chỉ family-app (mặc định bản deploy tạm trên
// Render https://family-app-a02b.onrender.com, khi quay lại Vercel thì
// đặt biến này trên Cloudflare).
function json(b: unknown, s = 200): Response {
  return new Response(JSON.stringify(b), {
    status: s,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const MEMBER_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Chỉ nhận link Cloudinary thư mục ảnh thành viên, hoặc rỗng (gỡ ảnh). */
export function isSyncableImage(image: string): boolean {
  if (image === '') return true;
  try {
    const u = new URL(image);
    return (
      u.protocol === 'https:' &&
      u.hostname === 'res.cloudinary.com' &&
      /^\/[^/]+\/image\/upload\/(?:[^/]+\/)*family-app\/members\/[^/]+$/.test(u.pathname)
    );
  } catch {
    return false;
  }
}

function supabaseAdmin(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return url && key ? { url, key } : null;
}

async function sbFetch(path: string, init: RequestInit): Promise<Response> {
  const sb = supabaseAdmin();
  if (!sb) throw new Error('missing-service-role');
  return fetch(`${sb.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: sb.key,
      authorization: `Bearer ${sb.key}`,
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

/** Nhận link từ family-app: ghi members.image và thay avatar trong member_media. */
async function receive(memberId: string, image: string): Promise<Response> {
  if (!supabaseAdmin()) {
    return json({ error: 'Chưa đặt SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY' }, 501);
  }
  const upd = await sbFetch(`members?id=eq.${encodeURIComponent(memberId)}`, {
    method: 'PATCH',
    headers: { prefer: 'return=representation' },
    // Đóng dấu mốc riêng của ảnh để Đồng bộ toàn bộ sau này không để
    // bản ghi cũ hơn về ảnh đè mất link này (migration 0014).
    body: JSON.stringify({ image, image_updated_at: new Date().toISOString() }),
  });
  if (!upd.ok) return json({ error: 'Không ghi được members.image' }, 502);
  const rows = (await upd.json().catch(() => [])) as unknown[];
  if (!Array.isArray(rows) || rows.length === 0) {
    return json({ error: 'Không có người này trong giaphatree', memberId }, 404);
  }
  // member_media avatar được ưu tiên hiển thị hơn members.image, nên phải
  // thay luôn, nếu không ảnh cũ trong member_media sẽ che link mới.
  const del = await sbFetch(
    `member_media?member_id=eq.${encodeURIComponent(memberId)}&kind=eq.avatar`,
    { method: 'DELETE' },
  );
  if (!del.ok) return json({ error: 'Đã ghi members.image nhưng chưa thay được member_media' }, 502);
  if (image) {
    const ins = await sbFetch('member_media', {
      method: 'POST',
      body: JSON.stringify({ member_id: memberId, kind: 'avatar', url: image, caption: '' }),
    });
    if (!ins.ok) return json({ error: 'Đã ghi members.image nhưng chưa ghi được member_media' }, 502);
  }
  return json({ ok: true, memberId, image, source: 'family-app' });
}

/** Trình duyệt báo ảnh vừa lưu: kiểm tra khớp DB rồi chuyển sang family-app. */
async function push(req: Request, memberId: string, image: string): Promise<Response> {
  const secret = process.env.IMAGE_SYNC_SECRET || '';
  if (!secret) return json({ error: 'Chưa đặt IMAGE_SYNC_SECRET', synced: false }, 501);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const sbUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anon = process.env.VITE_SUPABASE_ANON_KEY || '';
  if (!token || !sbUrl) return json({ error: 'Chưa đăng nhập', synced: false }, 401);
  const me = await fetch(`${sbUrl}/auth/v1/user`, {
    headers: { authorization: `Bearer ${token}`, apikey: anon },
  });
  if (!me.ok) return json({ error: 'Phiên đăng nhập không hợp lệ', synced: false }, 401);
  if (!supabaseAdmin()) {
    return json({ error: 'Chưa đặt SUPABASE_SERVICE_ROLE_KEY', synced: false }, 501);
  }
  const read = await sbFetch(
    `members?id=eq.${encodeURIComponent(memberId)}&select=id,image`,
    { method: 'GET' },
  );
  if (!read.ok) return json({ error: 'Không đọc được members.image', synced: false }, 502);
  const rows = (await read.json().catch(() => [])) as Array<{ image?: string }>;
  if (!rows.length) return json({ error: 'Không có người này', synced: false }, 404);
  if (String(rows[0].image || '') !== image) {
    return json({ error: 'Link gửi đồng bộ không khớp ảnh đã lưu', synced: false }, 409);
  }
  const configured =
    (process.env.FAMILY_APP_SYNC_URL || '').trim() ||
    'https://family-app-a02b.onrender.com/api/member-image-sync';
  let target: string;
  try {
    const u = new URL(configured);
    if (u.protocol !== 'https:') throw new Error('not-https');
    if (u.pathname === '/' || u.pathname === '') u.pathname = '/api/member-image-sync';
    target = u.toString();
  } catch {
    return json(
      { error: 'FAMILY_APP_SYNC_URL không phải địa chỉ https hợp lệ', synced: false },
      501,
    );
  }
  const res = await fetch(target, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-image-sync-secret': secret },
    body: JSON.stringify({ memberId, image, source: 'giaphatree' }),
  }).catch(() => null);
  if (!res || !res.ok) {
    return json({ error: 'family-app chưa nhận đồng bộ ảnh', synced: false }, 502);
  }
  return json({ ok: true, synced: true, memberId, image });
}

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as
    | { memberId?: unknown; image?: unknown }
    | null;
  const memberId = String(body?.memberId || '').trim();
  const image = String(body?.image ?? '').trim();
  if (!MEMBER_ID_RE.test(memberId)) return json({ error: 'Mã người không hợp lệ' }, 400);
  if (!isSyncableImage(image)) return json({ error: 'Link ảnh không hợp lệ' }, 400);
  const secret = process.env.IMAGE_SYNC_SECRET || '';
  const given = req.headers.get('x-image-sync-secret') || '';
  if (given) {
    if (!secret) return json({ error: 'Chưa đặt IMAGE_SYNC_SECRET' }, 501);
    if (!safeEqual(given, secret)) return json({ error: 'Sai khóa đồng bộ' }, 401);
    return receive(memberId, image);
  }
  return push(req, memberId, image);
}
