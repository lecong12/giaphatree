// Adapter Cloudflare Workers cho gia-pha-tree.
//
// App gốc chạy trên Vercel: trang tĩnh (Vite SPA) + hàm serverless trong
// api/*.ts (export GET/POST, đọc biến môi trường qua process.env) + Cron
// khai trong vercel.json. File này bọc lại đúng các handler đó cho
// Cloudflare Workers mà không sửa api/*.ts, nên Vercel vẫn chạy như cũ:
//   - /api/keep-alive, /api/remind-gio, /api/doi-mat-khau -> handler api/
//   - đường dẫn còn lại -> file tĩnh trong dist (binding ASSETS, SPA fallback)
//   - Cron Triggers (wrangler.jsonc) -> scheduled() gọi handler tương ứng
//
// Biến môi trường đặt trên Cloudflare dashboard (không ghi vào repo):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (secret), CRON_SECRET (secret,
//   tùy chọn), RESEND_API_KEY + REMINDER_FROM_EMAIL (tùy chọn, nhắc giỗ),
//   VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_ADMIN_EMAIL,
//   VITE_MEMBER_EMAIL (biến build cho trang tĩnh; runtime cũng đọc được
//   VITE_MEMBER_EMAIL/VITE_SUPABASE_* làm dự phòng như trên Vercel).

import { GET as keepAlive } from '../api/keep-alive.js';
import { GET as remindGio } from '../api/remind-gio.js';
import { POST as doiMatKhau } from '../api/doi-mat-khau.js';
import { POST as cloudinaryUpload } from '../api/cloudinary-upload.js';
import { POST as memberImageSync } from '../api/member-image-sync.js';
import { POST as memberSync } from '../api/member-sync.js';

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: AssetsFetcher;
  [key: string]: string | AssetsFetcher | undefined;
}

interface ScheduledController {
  cron: string;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

// Handler trong api/ đọc process.env (kiểu Vercel/Node). Cloudflare truyền
// biến qua tham số env, nên chép các biến chuỗi sang process.env trước khi
// gọi handler. Cần compatibility flag "nodejs_compat" (wrangler.jsonc) để
// có global process.
declare const process: { env: Record<string, string | undefined> };

function applyEnv(env: Env): void {
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === 'string') process.env[key] = value;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

async function handleApi(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  applyEnv(env);
  if (pathname === '/api/keep-alive') {
    if (request.method !== 'GET') return json({ error: 'Chỉ nhận GET' }, 405);
    return keepAlive(request);
  }
  if (pathname === '/api/remind-gio') {
    if (request.method !== 'GET') return json({ error: 'Chỉ nhận GET' }, 405);
    return remindGio(request);
  }
  if (pathname === '/api/cloudinary-upload') {
    if (request.method !== 'POST') return json({ error: 'Chỉ nhận POST' }, 405);
    return cloudinaryUpload(request);
  }
  if (pathname === '/api/member-image-sync') {
    if (request.method !== 'POST') return json({ error: 'Chỉ nhận POST' }, 405);
    return memberImageSync(request);
  }
  if (pathname === '/api/member-sync') {
    if (request.method !== 'POST') return json({ error: 'Chỉ nhận POST' }, 405);
    return memberSync(request, ctx);
  }
  if (pathname === '/api/doi-mat-khau') {
    if (request.method !== 'POST') return json({ error: 'Chỉ nhận POST' }, 405);
    return doiMatKhau(request);
  }
  if (pathname.startsWith('/api/')) return json({ error: 'Không có API này' }, 404);
  return null;
}

function cronRequest(path: string, env: Env): Request {
  const headers: Record<string, string> = {};
  const secret = env.CRON_SECRET;
  if (typeof secret === 'string' && secret) {
    headers.authorization = `Bearer ${secret}`;
  }
  return new Request(`https://giaphatree.internal${path}`, { headers });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const apiResponse = await handleApi(request, env, ctx);
    if (apiResponse) return apiResponse;
    return env.ASSETS.fetch(request);
  },

  // Cron Triggers khai trong wrangler.jsonc, giờ UTC, khớp vercel.json:
  //   "0 0 * * *" -> giữ Supabase thức (7 giờ sáng Việt Nam)
  //   "0 1 * * *" -> nhắc giỗ qua email (8 giờ sáng Việt Nam)
  //   "*/5 * * * *" -> thử lại hàng đợi đồng bộ family-app (sync_outbox,
  //     Render miễn phí ngủ nên lần gửi đầu có thể hụt)
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    applyEnv(env);
    if (controller.cron === '*/5 * * * *') {
      const headers: Record<string, string> = { 'content-type': 'application/json' };
      if (typeof env.CRON_SECRET === 'string' && env.CRON_SECRET) {
        headers['x-cron-secret'] = env.CRON_SECRET;
      }
      ctx.waitUntil(
        memberSync(
          new Request('https://giaphatree.internal/api/member-sync', {
            method: 'POST',
            headers,
            body: JSON.stringify({ action: 'retry' }),
          }),
        ),
      );
    } else if (controller.cron === '0 1 * * *') {
      ctx.waitUntil(remindGio(cronRequest('/api/remind-gio', env)));
    } else {
      ctx.waitUntil(keepAlive(cronRequest('/api/keep-alive', env)));
    }
  },
};
