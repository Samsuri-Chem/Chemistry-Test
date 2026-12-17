/**
 * api.js - Wrapper fetch() pengganti google.script.run untuk GitHub Pages
 */
import { API_URL } from './config.js';

let activeRequests = 0;

function setLoading(on) {
  const bar = document.getElementById('loadingBar');
  if (!bar) return;
  bar.classList.toggle('hidden', !on);
}

/**
 * Memanggil fungsi backend Google Apps Script via HTTP POST.
 * Menggunakan Content-Type: text/plain agar terhindar dari CORS preflight GAS.
 */
export async function api(fn, ...args) {
  activeRequests++;
  setLoading(true);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn, args }),
      redirect: 'follow'
    });
    if (!res.ok) throw new Error('Koneksi ke server gagal (HTTP ' + res.status + ').');
    const json = await res.json();
    if (!json || !json.ok) {
      const msg = (json && json.error) ? json.error : 'Terjadi kesalahan server.';
      if (msg === 'SESSION_EXPIRED') {
        window.dispatchEvent(new CustomEvent('chemtest:session-expired'));
      }
      throw new Error(msg);
    }
    return json.data;
  } finally {
    activeRequests = Math.max(0, activeRequests - 1);
    if (activeRequests === 0) setLoading(false);
  }
}
