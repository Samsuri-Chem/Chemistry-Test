/**
 * app.js - Entry point utama & router Chemistry Test (ES6 Module)
 */
import { api } from './api.js';
import { state } from './state.js';
import { APP_NAME, APP_SHORT, APP_VERSION } from './config.js';
import { $, esc, lsGet, lsSet, lsDel, toast, applyTheme } from './utils.js';
import { renderBeranda } from './guru/beranda.js';
import { renderSoal } from './guru/soal.js';
import { renderUjian, renderPantau, renderHasil } from './guru/ujian.js';
import { renderSiswa } from './guru/siswa.js';
import { renderPengaturan } from './guru/pengaturan.js';
import { renderSiswaHome } from './siswa/dashboard.js';
import { renderExamRunner } from './siswa/ujian_runner.js';

const root = () => document.getElementById('app');

async function loadData() {
  state.data = await api('getData', state.token);
}

function renderLogin() {
  root().innerHTML = `
    <div class="login-wrap">
      <div class="login-card">
        <div class="login-head">
          <div class="brand-badge">CT</div>
          <h2 style="margin:0">${esc(APP_NAME)}</h2>
          <small style="color:var(--muted)">Ujian & Bank Soal Kimia · v${APP_VERSION}</small>
        </div>
        <form id="loginForm">
          <div class="field"><label>Username / NIS</label><input id="lgUser" required autocomplete="username" placeholder="Masukkan username atau NIS"></div>
          <div class="field"><label>Password</label><input id="lgPass" type="password" required autocomplete="current-password" placeholder="Masukkan password"></div>
          <button class="btn btn-primary" type="submit" style="width:100%;margin-top:6px">Masuk</button>
        </form>
      </div>
    </div>`;

  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api('login', $('#lgUser').value.trim(), $('#lgPass').value);
      state.token = res.token;
      lsSet('token', res.token);
      await loadData();
      renderShell(res.user.role === 'guru' ? 'beranda' : 'siswa_home');
    } catch (err) {
      toast(err.message, 'err');
    }
  };
}

function renderShell(page = 'beranda', param = null) {
  state.page = page;
  const user = state.data.user;
  const isGuru = user.role === 'guru';

  const navItems = isGuru ? [
    ['beranda', 'Beranda'],
    ['soal', 'Bank Soal'],
    ['ujian', 'Ujian'],
    ['siswa', 'Data Siswa & Kelas'],
    ['pengaturan', 'Pengaturan']
  ] : [
    ['siswa_home', 'Daftar Ujian']
  ];

  root().innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <div class="brand-badge">CT</div>
          <div><h1>${esc(APP_NAME)}</h1><small>${esc(user.nama)} · ${esc(user.role)}</small></div>
        </div>
        ${navItems.map(([id, lbl]) => `<button class="nav-item ${page === id ? 'active' : ''}" data-nav="${id}">${esc(lbl)}</button>`).join('')}
        <div class="sidebar-foot">
          <button class="btn btn-sm" id="btnTheme">Ganti Tema</button>
          <button class="btn btn-sm btn-danger" id="btnLogout">Keluar</button>
        </div>
      </aside>
      <main class="main">
        <div class="topbar">
          <div style="display:flex;align-items:center;gap:10px">
            <button class="btn btn-sm mobile-toggle" id="btnMenu">☰</button>
            <h2 id="pageTitle">${esc(APP_SHORT)}</h2>
          </div>
        </div>
        <div id="pageContent"></div>
      </main>
    </div>`;

  const sidebar = $('#sidebar');
  const menuBtn = $('#btnMenu');
  if (menuBtn) menuBtn.onclick = () => sidebar.classList.toggle('open');
  $('#btnTheme').onclick = () => applyTheme(lsGet('theme', 'light') === 'dark' ? 'light' : 'dark');
  $('#btnLogout').onclick = async () => {
    try { await api('logout', state.token); } catch {}
    state.token = null; state.data = null; lsDel('token'); renderLogin();
  };

  const content = $('#pageContent');
  const navigate = (p, prm = null) => { sidebar.classList.remove('open'); renderShell(p, prm); };
  const reload = async () => { await loadData(); renderShell(page, param); };

  root().querySelectorAll('[data-nav]').forEach(b => b.onclick = () => navigate(b.dataset.nav));

  if (page === 'beranda') { $('#pageTitle').textContent = 'Beranda'; renderBeranda(content, navigate); }
  else if (page === 'soal') { $('#pageTitle').textContent = 'Bank Soal'; renderSoal(content, reload); }
  else if (page === 'ujian') { $('#pageTitle').textContent = 'Ujian'; renderUjian(content, navigate, reload); }
  else if (page === 'pantau') { $('#pageTitle').textContent = 'Pantau Ujian'; renderPantau(content, param); }
  else if (page === 'hasil') { $('#pageTitle').textContent = 'Hasil Ujian'; renderHasil(content, param); }
  else if (page === 'siswa') { $('#pageTitle').textContent = 'Data Siswa & Kelas'; renderSiswa(content, reload); }
  else if (page === 'pengaturan') { $('#pageTitle').textContent = 'Pengaturan'; renderPengaturan(content, reload); }
  else if (page === 'siswa_home') {
    $('#pageTitle').textContent = 'Daftar Ujian';
    renderSiswaHome(content, (payload) => {
      renderExamRunner(root(), payload, async () => { await loadData(); renderShell('siswa_home'); });
    });
  }
}

window.addEventListener('chemtest:session-expired', () => {
  state.token = null; state.data = null; lsDel('token');
  toast('Sesi berakhir, silakan login ulang.', 'err');
  renderLogin();
});

async function init() {
  applyTheme(lsGet('theme', 'light'));
  const saved = lsGet('token');
  if (!saved) return renderLogin();
  state.token = saved;
  try {
    await loadData();
    renderShell(state.data.user.role === 'guru' ? 'beranda' : 'siswa_home');
  } catch {
    state.token = null; lsDel('token');
    renderLogin();
  }
}

init();
