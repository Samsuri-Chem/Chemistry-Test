/**
 * siswa/dashboard.js - Daftar Ujian Aktif & Riwayat Siswa
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { esc, toast, openModal, getDeviceId } from '../utils.js';

export function renderSiswaHome(container, onMulai) {
  const d = state.data;
  const ujian = d.ujian || [];
  const riwayat = d.riwayat || [];

  container.innerHTML = `
    <div class="card">
      <h3 style="margin-top:0">Ujian Tersedia</h3>
      <div class="grid g-2">
        ${ujian.map(u => `
          <div style="border:1px solid var(--line);border-radius:12px;padding:15px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <b>${esc(u.judul)}</b>
              <span class="badge b-pri">${esc(u.mapel)}</span>
            </div>
            <div style="font-size:13px;color:var(--muted);margin-bottom:12px">
              ${u.jml_soal} soal · ${u.durasi_menit} menit · Status: <b>${esc(u.status_sesi)}</b>
            </div>
            ${u.status_sesi === 'selesai'
              ? '<span class="badge b-ok">Sudah selesai</span>'
              : `<button class="btn btn-primary btn-sm" data-mulai="${u.id}" data-status="${u.status_sesi}">${u.status_sesi === 'mengerjakan' ? 'Lanjutkan Ujian' : 'Mulai Ujian'}</button>`}
          </div>`).join('') || '<p style="color:var(--muted)">Belum ada ujian aktif untuk kelas Anda.</p>'}
      </div>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Riwayat Ujian</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Ujian</th><th>Mapel</th><th>Nilai</th><th>Status</th></tr></thead>
          <tbody>
            ${riwayat.map(r => `
              <tr>
                <td><b>${esc(r.judul)}</b></td>
                <td>${esc(r.mapel)}</td>
                <td>${r.tampil ? `<b>${r.nilai}</b>` : '-'}</td>
                <td><span class="badge ${r.tuntas === 'Ya' ? 'b-ok' : 'b-warn'}">${esc(r.status_koreksi)}</span></td>
              </tr>`).join('') || '<tr><td colspan="4" style="text-align:center;color:var(--muted)">Belum ada riwayat ujian.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  container.querySelectorAll('[data-mulai]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.mulai;
      if (btn.dataset.status === 'mengerjakan') {
        startExam(id, '');
      } else {
        openModal('Masukkan Token Ujian', `
          <div class="field"><label>Token dari Guru</label><input id="inToken" placeholder="6 karakter" style="text-transform:uppercase;letter-spacing:3px;font-weight:700;text-align:center"></div>
          <button class="btn btn-primary" id="btnGoToken" style="width:100%">Mulai Sekarang</button>
        `, (b, close) => {
          b.querySelector('#btnGoToken').onclick = async () => {
            const tk = b.querySelector('#inToken').value.trim().toUpperCase();
            if (!tk) return toast('Token wajib diisi.', 'err');
            close();
            await startExam(id, tk);
          };
        });
      }
    };
  });

  async function startExam(ujianId, kodeToken) {
    try {
      const res = await api('mulaiUjian', state.token, ujianId, kodeToken, getDeviceId());
      onMulai(res);
    } catch (e) {
      toast(e.message, 'err');
    }
  }
}
