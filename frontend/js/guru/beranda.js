/**
 * guru/beranda.js - Dashboard utama guru
 */
import { esc } from '../utils.js';
import { state } from '../state.js';

export function renderBeranda(container, navigate) {
  const d = state.data;
  const ujianAktif = (d.ujian || []).filter(u => u.status === 'aktif');
  const perluKoreksi = (d.ujian || []).reduce((a, u) => a + (u.jml_koreksi || 0), 0);

  container.innerHTML = `
    <div class="grid g-4" style="margin-bottom:16px">
      <div class="stat"><div class="lbl">Bank Soal</div><div class="val">${(d.soal || []).length}</div></div>
      <div class="stat"><div class="lbl">Total Siswa</div><div class="val">${(d.siswa || []).length}</div></div>
      <div class="stat"><div class="lbl">Ujian Aktif</div><div class="val">${ujianAktif.length}</div></div>
      <div class="stat"><div class="lbl">Menunggu Koreksi</div><div class="val">${perluKoreksi}</div></div>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Ujian Aktif Saat Ini</h3>
      ${ujianAktif.length ? `
        <div class="table-wrap">
          <table>
            <thead><tr><th>Judul</th><th>Soal</th><th>Durasi</th><th>Peserta Selesai</th><th>Aksi</th></tr></thead>
            <tbody>
              ${ujianAktif.map(u => `
                <tr>
                  <td><b>${esc(u.judul)}</b></td>
                  <td>${(u.soal || []).length}</td>
                  <td>${u.durasi_menit} mnt</td>
                  <td>${u.jml_selesai || 0} / ${u.jml_sesi || 0}</td>
                  <td><button class="btn btn-sm btn-primary" data-pantau="${u.id}">Pantau</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : `<p style="color:var(--muted);margin:0">Belum ada ujian aktif. Buat ujian baru di menu <b>Ujian</b>.</p>`}
    </div>
    <div class="card">
      <h3 style="margin-top:0">Aksi Cepat</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" data-go="soal">Kelola Bank Soal</button>
        <button class="btn" data-go="ujian">Buat / Atur Ujian</button>
        <button class="btn" data-go="siswa">Data Siswa & Kelas</button>
        <button class="btn" data-go="pengaturan">Pengaturan</button>
      </div>
    </div>`;

  container.querySelectorAll('[data-go]').forEach(b => b.onclick = () => navigate(b.dataset.go));
  container.querySelectorAll('[data-pantau]').forEach(b => b.onclick = () => navigate('pantau', b.dataset.pantau));
}
