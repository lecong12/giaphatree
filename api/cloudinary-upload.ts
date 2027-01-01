// POST /api/cloudinary-upload — up ảnh đại diện lên Cloudinary (ký phía máy chủ),
// trả link lưu vào Supabase members.image. Chưa đặt biến CLOUDINARY_* -> 501,
// app tự fallback Supabase Storage. Biến bí mật đặt trên Cloudflare/Vercel:
// CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET.
function json(b: unknown, s = 200): Response {
  return new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
async function sha1Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export async function POST(req: Request): Promise<Response> {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME || '';
  const key = process.env.CLOUDINARY_API_KEY || '';
  const secret = process.env.CLOUDINARY_API_SECRET || '';
  if (!cloud || !key || !secret) return json({ error: 'Chưa cấu hình Cloudinary' }, 501);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const anon = process.env.VITE_SUPABASE_ANON_KEY || '';
  if (!token || !sbUrl) return json({ error: 'Chưa đăng nhập' }, 401);
  const me = await fetch(`${sbUrl}/auth/v1/user`, { headers: { authorization: `Bearer ${token}`, apikey: anon } });
  if (!me.ok) return json({ error: 'Phiên đăng nhập không hợp lệ' }, 401);
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  const memberId = String(form?.get('memberId') || 'unknown').replace(/[^A-Za-z0-9_-]/g, '_');
  if (!(file instanceof Blob) || file.size === 0 || file.size > 5 * 1024 * 1024) return json({ error: 'File ảnh không hợp lệ' }, 400);
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'family-app/members';
  const publicId = `${memberId}_${timestamp}`;
  const signature = await sha1Hex(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${secret}`);
  const up = new FormData();
  up.set('file', file, 'avatar.jpg');
  up.set('api_key', key); up.set('timestamp', String(timestamp));
  up.set('folder', folder); up.set('public_id', publicId); up.set('signature', signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: up });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) return json({ error: 'Cloudinary từ chối tải ảnh' }, 502);
  return json({ url: data.secure_url });
}
