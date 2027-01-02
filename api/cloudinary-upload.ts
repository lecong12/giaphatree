// POST /api/cloudinary-upload — up ảnh đại diện lên Cloudinary (ký phía máy chủ),
// trả link lưu vào Supabase members.image. Chưa đặt biến CLOUDINARY_* -> 501,
// app tự fallback Supabase Storage (ảnh fallback sẽ được máy chủ tự chuyển
// sang Cloudinary khi đồng bộ, xem api/member-sync.ts). Biến bí mật đặt trên
// Cloudflare/Vercel: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY,
// CLOUDINARY_API_SECRET.
import { cloudinaryConfigured, uploadAvatarToCloudinary } from './member-image-sync.js';

function json(b: unknown, s = 200): Response {
  return new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
export async function POST(req: Request): Promise<Response> {
  if (!cloudinaryConfigured(process.env)) return json({ error: 'Chưa cấu hình Cloudinary' }, 501);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const sbUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const anon = process.env.VITE_SUPABASE_ANON_KEY || '';
  if (!token || !sbUrl) return json({ error: 'Chưa đăng nhập' }, 401);
  const me = await fetch(`${sbUrl}/auth/v1/user`, { headers: { authorization: `Bearer ${token}`, apikey: anon } });
  if (!me.ok) return json({ error: 'Phiên đăng nhập không hợp lệ' }, 401);
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  const memberId = String(form?.get('memberId') || 'unknown');
  if (!(file instanceof Blob) || file.size === 0 || file.size > 5 * 1024 * 1024) return json({ error: 'File ảnh không hợp lệ' }, 400);
  try {
    const url = await uploadAvatarToCloudinary(memberId, file, process.env);
    return json({ url });
  } catch {
    return json({ error: 'Cloudinary từ chối tải ảnh' }, 502);
  }
}
