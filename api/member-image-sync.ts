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

/** Bucket Supabase Storage riêng tư chứa ảnh fallback của giaphatree. */
export const MEDIA_BUCKET = 'gia-pha-media';

/**
 * Đường dẫn file trong bucket gia-pha-media từ giá trị avatar đang lưu:
 * đường dẫn thuần (`avatars/<mã>/avatar-….jpg`, fallback khi Cloudinary
 * chưa cấu hình lúc up) hoặc URL Storage của đúng bucket đó
 * (public/sign/authenticated). Giá trị khác (Cloudinary, link ngoài,
 * rỗng, chứa `..`) trả null. Ảnh dạng này family-app không đọc được
 * (bucket riêng tư, link ký hết hạn) nên khi đồng bộ máy chủ phải tự
 * chuyển file sang Cloudinary trước khi gửi — vụ Lê Công Sang đời 11
 * vẫn ảnh cũ bên family-app sau Đồng bộ toàn bộ 15:33 ngày 02/01/2027:
 * avatar quân phục nằm ở member_media dạng đường dẫn Storage, còn
 * members.image vẫn link cũ nên family-app giữ ảnh cũ vĩnh viễn.
 */
export function storageAvatarPath(value: string): string | null {
  const v = (value || '').trim();
  if (!v || v.includes('..')) return null;
  if (/^https?:\/\//i.test(v)) {
    for (const kind of ['public', 'sign', 'authenticated']) {
      const marker = `/storage/v1/object/${kind}/${MEDIA_BUCKET}/`;
      const idx = v.indexOf(marker);
      if (idx !== -1) {
        const path = decodeURIComponent(v.slice(idx + marker.length).split('?')[0]);
        return path && !path.includes('..') ? path : null;
      }
    }
    return null;
  }
  // Đường dẫn thuần trong bucket: không scheme, không bắt đầu bằng `/`,
  // chỉ chữ/số và `._-/` (tên file app tự sinh luôn đúng dạng này).
  if (/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(v) && v.includes('/')) return v;
  return null;
}

export interface CloudinaryEnv {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
}

export function cloudinaryConfigured(env: CloudinaryEnv): boolean {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

async function sha1Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Tải 1 file ảnh lên Cloudinary thư mục family-app/members (ký phía máy
 * chủ, secret không lộ ra trình duyệt), trả secure_url. Dùng chung cho
 * up ảnh mới (/api/cloudinary-upload) và chuyển avatar Storage sang
 * Cloudinary khi đồng bộ (/api/member-sync). Ném lỗi khi chưa cấu hình
 * hoặc Cloudinary từ chối — nơi gọi quyết định fallback/báo cáo.
 */
export async function uploadAvatarToCloudinary(
  memberId: string,
  file: Blob,
  env: CloudinaryEnv,
): Promise<string> {
  const cloud = env.CLOUDINARY_CLOUD_NAME || '';
  const key = env.CLOUDINARY_API_KEY || '';
  const secret = env.CLOUDINARY_API_SECRET || '';
  if (!cloud || !key || !secret) throw new Error('Chưa cấu hình Cloudinary');
  const safeId = memberId.replace(/[^A-Za-z0-9_-]/g, '_');
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'family-app/members';
  const publicId = `${safeId}_${timestamp}`;
  const signature = await sha1Hex(
    `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${secret}`,
  );
  const up = new FormData();
  up.set('file', file, 'avatar.jpg');
  up.set('api_key', key);
  up.set('timestamp', String(timestamp));
  up.set('folder', folder);
  up.set('public_id', publicId);
  up.set('signature', signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
    method: 'POST',
    body: up,
  });
  const data = (await res.json().catch(() => ({}))) as { secure_url?: string };
  if (!res.ok || !data.secure_url) throw new Error('Cloudinary từ chối tải ảnh');
  return data.secure_url;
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
