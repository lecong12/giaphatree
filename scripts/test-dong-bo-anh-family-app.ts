import { readFileSync } from 'node:fs';
import { isSyncableImage } from '../api/member-image-sync';

const store = readFileSync('src/hooks/useGenealogyStore.ts', 'utf8');
const api = readFileSync('api/member-image-sync.ts', 'utf8');
const worker = readFileSync('worker/index.ts', 'utf8');
const schema = readFileSync('supabase/schema.sql', 'utf8');
const checks: [string, boolean][] = [
  ['nhan link Cloudinary thanh vien', isSyncableImage('https://res.cloudinary.com/doqmshx5y/image/upload/v1/family-app/members/495_1.jpg')],
  ['nhan link co bien doi', isSyncableImage('https://res.cloudinary.com/doqmshx5y/image/upload/c_fill,w_400/v1/family-app/members/abc.jpg')],
  ['nhan go anh', isSyncableImage('')],
  ['tu choi host khac', !isSyncableImage('https://example.com/family-app/members/495.jpg')],
  ['tu choi thu muc bai viet', !isSyncableImage('https://res.cloudinary.com/doqmshx5y/image/upload/family-app/posts/a.jpg')],
  ['client bao dong bo sau khi luu', store.includes("fetch('/api/member-image-sync'")],
  ['khong con ghi link khong cho', !store.includes("void sb.from('members').update({ image: url })")],
  ['go anh xoa members.image kem moc anh', store.includes("update({ image: '', image_updated_at: imageStamp })")],
  ['api kiem khoa chung', api.includes('x-image-sync-secret') && api.includes('IMAGE_SYNC_SECRET')],
  ['khong con dia chi vercel cung', !api.includes('holecong.vercel.app')],
  ['mac dinh render family-app', api.includes('https://family-app-a02b.onrender.com/api/member-image-sync')],
  ['api ghi member_media', api.includes('member_media?member_id=eq.')],
  ['worker route dong bo', worker.includes("'/api/member-image-sync'")],
  ['schema 0012 nhan Cloudinary', schema.includes('0012: Thành viên tải ảnh lên Cloudinary')],
];
let fail = 0;
for (const [n, ok] of checks) { console.log(ok ? 'OK' : 'FAIL', n); if (!ok) fail++; }
if (fail) process.exit(1);
