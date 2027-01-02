import { readFileSync } from 'node:fs';
const store = readFileSync('src/hooks/useGenealogyStore.ts', 'utf8');
const api = readFileSync('api/cloudinary-upload.ts', 'utf8');
const imageApi = readFileSync('api/member-image-sync.ts', 'utf8');
const worker = readFileSync('worker/index.ts', 'utf8');
const checks: [string, boolean][] = [
  ['avatar fallback link https', store.includes('/^https:\\/\\//i.test(link)') && store.includes('image_updated_at')],
  ['up moi thu Cloudinary truoc', store.includes("fetch('/api/cloudinary-upload'")],
  ['fallback Supabase', store.includes("if (!url) url = await uploadMediaFile(memberId, 'avatar', blob)")],
  ['luu link vao members.image', store.includes("update({ image: url, image_updated_at: imageStamp })")],
  ['api ky SHA1 server', api.includes('uploadAvatarToCloudinary') && imageApi.includes('CLOUDINARY_API_SECRET') && imageApi.includes('SHA-1')],
  ['chua cau hinh 501', api.includes('501')],
  ['worker route', worker.includes("'/api/cloudinary-upload'")],
];
let fail = 0;
for (const [n, ok] of checks) { console.log(ok ? 'OK' : 'FAIL', n); if (!ok) fail++; }
if (fail) process.exit(1);
