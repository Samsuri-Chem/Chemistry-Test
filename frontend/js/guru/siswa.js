/**
 * guru/siswa.js - Manajemen Data Siswa, Kelas & Mapel
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { esc, toast, openModal } from '../utils.js';

export function renderSiswa(container, reload) {
  const d = state.data;
  const kelasMap = {}; (d.kelas || []).forEach(k => { kelasMap[k.id] = k.nama; });

  container.innerHTML = `
    <div class="grid g-2">
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">Kelas (${(d.kelas || []).length})</h3>
          <button class="btn btn-sm btn-primary" id="btnAddKelas">+ Kelas</button>
        </div>
        ${(d.kelas || []).map(k => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)"><span><b>${esc(k.nama)}</b></span><button class="btn btn-sm btn-danger" data-del-kls="${k.id}">Hapus</button></div>`).join('') || '<small style="color:var(--muted)">Belum ada kelas.</small>'}
      </div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">Mata Pelajaran (${(d.mapel || []).length})</h3>
          <button class="btn btn-sm btn-primary" id="btnAddMapel">+ Mapel</button>
        </div>
        ${(d.mapel || []).map(m => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--line)"><span><b>${esc(m.nama)}</b> (${esc(m.kode || '-')})</span><button class="btn btn-sm btn-danger" data-del-mpl="${m.id}">Hapus</button></div>`).join('') || '<small style="color:var(--muted)">Belum ada mapel.</small>'}
      </div>
    </div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">Data Siswa (${(d.siswa || []).length})</h3>
        <button class="btn btn-sm btn-primary" id="btnAddSiswa">+ Tambah Siswa</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>NIS</th><th>Nama</th><th>Kelas</th><th>Password Kartu</th><th>Aksi</th></tr></thead>
          <tbody>
            ${(d.siswa || []).map(s => `
              <tr>
                <td>${esc(s.nis)}</td>
                <td><b>${esc(s.nama)}</b></td>
                <td>${esc(kelasMap[s.kelas_id] || '-')}</td>
                <td><code>${esc(s.password_kartu || '(sudah diganti)')}</code></td>
                <td style="white-space:nowrap">
                  <button class="btn btn-sm" data-reset="${s.id}">Reset PW</button>
                  <button class="btn btn-sm btn-danger" data-del-sw="${s.id}">Hapus</button>
                </td>
              </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:var(--muted)">Belum ada siswa.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  container.querySelector('#btnAddKelas').onclick = () => openModal('Tambah Kelas', `
    <div class="field"><label>Nama Kelas</label><input id="kNama" placeholder="mis. X-1"></div>
    <div class="field"><label>Tingkat</label><input id="kTkt" placeholder="mis. 10"></div>
    <button class="btn btn-primary" id="kSave" style="width:100%">Simpan</button>
  `, (b, close) => {
    b.querySelector('#kSave').onclick = async () => {
      await api('saveKelas', state.token, { nama: b.querySelector('#kNama').value, tingkat: b.querySelector('#kTkt').value });
      toast('Kelas ditambahkan.', 'ok'); close(); await reload();
    };
  });

  container.querySelector('#btnAddMapel').onclick = () => openModal('Tambah Mata Pelajaran', `
    <div class="field"><label>Nama Mapel</label><input id="mNama" placeholder="mis. Kimia"></div>
    <div class="field"><label>Kode</label><input id="mKode" placeholder="mis. KIM"></div>
    <button class="btn btn-primary" id="mSave" style="width:100%">Simpan</button>
  `, (b, close) => {
    b.querySelector('#mSave').onclick = async () => {
      await api('saveMapel', state.token, { nama: b.querySelector('#mNama').value, kode: b.querySelector('#mKode').value });
      toast('Mapel ditambahkan.', 'ok'); close(); await reload();
    };
  });

  container.querySelector('#btnAddSiswa').onclick = () => {
    const opts = (d.kelas || []).map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('');
    openModal('Tambah Siswa', `
      <div class="field"><label>NIS</label><input id="sNis"></div>
      <div class="field"><label>Nama Lengkap</label><input id="sNama"></div>
      <div class="field"><label>Kelas</label><select id="sKelas">${opts}</select></div>
      <button class="btn btn-primary" id="sSave" style="width:100%">Simpan</button>
    `, (b, close) => {
      b.querySelector('#sSave').onclick = async () => {
        const res = await api('saveSiswa', state.token, { nis: b.querySelector('#sNis').value, nama: b.querySelector('#sNama').value, kelas_id: b.querySelector('#sKelas').value });
        toast('Siswa ditambahkan. Password: ' + res.password, 'ok'); close(); await reload();
      };
    });
  };

  container.querySelectorAll('[data-del-kls]').forEach(b => b.onclick = async () => { await api('deleteMaster', state.token, 'Kelas', b.dataset.delKls); await reload(); });
  container.querySelectorAll('[data-del-mpl]').forEach(b => b.onclick = async () => { await api('deleteMaster', state.token, 'Mapel', b.dataset.delMpl); await reload(); });
  container.querySelectorAll('[data-del-sw]').forEach(b => b.onclick = async () => { if (!confirm('Hapus siswa ini?')) return; await api('deleteSiswa', state.token, [b.dataset.delSw]); await reload(); });
  container.querySelectorAll('[data-reset]').forEach(b => b.onclick = async () => { await api('resetPasswordSiswa', state.token, [b.dataset.reset]); toast('Password direset.', 'ok'); await reload(); });
}
