/**
 * utils.js - Helper UI, format tanggal, escape HTML, KaTeX & localStorage
 */
import { STORAGE_PREFIX } from './config.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function lsGet(key, fallback = null) {
  try {
    const v = localStorage.getItem(STORAGE_PREFIX + key);
    return v === null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}

export function lsSet(key, val) {
  try { localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(val)); } catch {}
}

export function lsDel(key) {
  try { localStorage.removeItem(STORAGE_PREFIX + key); } catch {}
}

export function toast(msg, type = '') {
  const wrap = document.getElementById('toastWrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

export function openModal(title, html, onMount) {
  const root = document.getElementById('modalRoot');
  root.innerHTML = `
    <div class="modal-bg" id="modalBg">
      <div class="modal-box">
        <div class="modal-head">
          <h3 style="margin:0">${esc(title)}</h3>
          <button class="btn btn-sm btn-ghost" id="modalClose">✕</button>
        </div>
        <div id="modalBody">${html}</div>
      </div>
    </div>`;
  const close = () => { root.innerHTML = ''; };
  $('#modalClose', root).onclick = close;
  $('#modalBg', root).onclick = (e) => { if (e.target.id === 'modalBg') close(); };
  if (onMount) onMount($('#modalBody', root), close);
  return close;
}

export function fmtDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function fmtMs(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function renderMath(el) {
  if (window.renderMathInElement && el) {
    window.renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }
}

export function getDeviceId() {
  let id = lsGet('device_id');
  if (!id) {
    id = 'DEV_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    lsSet('device_id', id);
  }
  return id;
}

export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme || 'light');
  lsSet('theme', theme || 'light');
}
