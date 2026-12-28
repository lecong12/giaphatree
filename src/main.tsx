import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Register PWA Service Worker for installability on iOS / Android / Windows / Mac
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('SW registration skipped:', err);
    });
  });
}

// Sau deploy, trang đang mở từ bản cũ xin chunk hash cũ đã bị xóa:
// Vite báo vite:preloadError — tự tải lại một lần để lấy bản mới,
// tránh lỗi "Failed to fetch dynamically imported module" lộ ra người dùng.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    if (!window.sessionStorage.getItem('gia_pha_tai_lai_chunk')) {
      window.sessionStorage.setItem('gia_pha_tai_lai_chunk', '1');
      window.location.reload();
    }
  } catch { /* bỏ qua */ }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
