/**
 * guru/pengaturan.js - Pengaturan Aplikasi & Ganti Password
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { APP_VERSION } from '../config.js';
import { esc, toast } from '../utils.js';

export function renderPengaturan(container, reload) {
  const s = state.data.settings || {};
  const vSrv = state.data.versi_server || '-';
  const cocok = vSrv === APP_VERSION;

  container.innerHTML = `
    <div class="card">
      <h3 style="margin-top:0">Identitas Sekolah & Guru</h3>
      <div class="grid g-2">
        <div class="field"><label>Nama Sekolah</label><input id="stSekolah" value="${esc(s.nama_sekolah || '')}"></div>
        <div class="field"><label>Kota</label><input id="stKota" value="${esc(s.kota || '')}"></div>
        <div class="field"><label>Nama Guru</label><input id="stGuru" value="${esc(s.nama_guru || '')}"></div>
        <div class="field"><label>Interval Sinkron Jawaban (detik)</label><input id="stSync" type="number" value="${esc(s.interval_sinkron || '60')}"></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" id="btnSaveSet">Simpan Pengaturan</button>
        <button class="btn" id="btnIsiContoh">Isi Data Contoh Kimia</button>
      </div>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Ganti Password Guru</h3>
      <div class="grid g-2">
        <div class="field"><label>Password Lama</label><input id="pwLama" type="password"></div>
        <div class="field"><label>Password Baru</label><input id="pwBaru" type="password"></div>
      </div>
      <button class="btn btn-primary" id="btnGantiPw">Perbarui Password</button>
    </div>
    <div class="card">
      <div style="font-size:13.5px;color:var(--muted)">
        Versi Frontend: <b>${APP_VERSION}</b> | Versi Backend: <b>${esc(vSrv)}</b>
        <span class="badge ${cocok ? 'b-ok' : 'b-err'}" style="margin-left:8px">${cocok ? 'Sinkron' : 'Versi tidak sama'}</span>
      </div>
    </div>`;

  container.querySelector('#btnSaveSet').onclick = async () => {
    await api('saveSettings', state.token, {
      nama_sekolah: container.querySelector('#stSekolah').value,
      kota: container.querySelector('#stKota').value,
      nama_guru: container.querySelector('#stGuru').value,
      interval_sinkron: container.querySelector('#stSync').value
    });
    toast('Pengaturan tersimpan.', 'ok');
    await reload();
  };

  container.querySelector('#btnIsiContoh').onclick = async () => {
    if (!confirm('Tambahkan data contoh Kimia (kelas, siswa, soal, ujian)?')) return;
    await api('isiDataContoh', state.token);
    toast('Data contoh berhasil ditambahkan.', 'ok');
    await reload();
  };

  container.querySelector('#btnGantiPw').onclick = async () => {
    await api('changePassword', state.token, container.querySelector('#pwLama').value, container.querySelector('#pwBaru').value);
    toast('Password berhasil diperbarui.', 'ok');
    container.querySelector('#pwLama').value = '';
    container.querySelector('#pwBaru').value = '';
  };
}
