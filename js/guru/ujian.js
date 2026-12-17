/**
 * guru/ujian.js - Daftar Ujian, Buat Ujian, Pantau & Hasil/Koreksi
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { esc, toast, openModal, fmtMs } from '../utils.js';

export function renderUjian(container, navigate, reload) {
  const d = state.data;
  const mapelMap = {}; (d.mapel || []).forEach(m => { mapelMap[m.id] = m.nama; });

  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
        <h3 style="margin:0">Daftar Ujian (${(d.ujian || []).length})</h3>
        <button class="btn btn-primary btn-sm" id="btnBaruUjian">+ Buat Ujian</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Judul</th><th>Mapel</th><th>Status</th><th>Durasi</th><th>Selesai</th><th>Aksi</th></tr></thead>
          <tbody>
            ${(d.ujian || []).map(u => `
              <tr>
                <td><b>${esc(u.judul)}</b></td>
                <td>${esc(mapelMap[u.mapel_id] || '-')}</td>
                <td><span class="badge ${u.status === 'aktif' ? 'b-ok' : 'b-warn'}">${esc(u.status)}</span></td>
                <td>${u.durasi_menit} mnt</td>
                <td>${u.jml_selesai || 0} / ${u.jml_sesi || 0}</td>
                <td style="white-space:nowrap;display:flex;gap:4px">
                  <button class="btn btn-sm btn-primary" data-pantau="${u.id}">Pantau</button>
                  <button class="btn btn-sm" data-hasil="${u.id}">Hasil</button>
                  <button class="btn btn-sm" data-toggle="${u.id}" data-st="${u.status}">${u.status === 'aktif' ? 'Tutup' : 'Aktifkan'}</button>
                  <button class="btn btn-sm btn-danger" data-del="${u.id}">Hapus</button>
                </td>
              </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted)">Belum ada ujian.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  container.querySelector('#btnBaruUjian').onclick = () => {
    const mapelOpts = (d.mapel || []).map(m => `<option value="${m.id}">${esc(m.nama)}</option>`).join('');
    const kelasChk = (d.kelas || []).map(k => `<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px"><input type="checkbox" name="kls" value="${k.id}" style="width:auto"> ${esc(k.nama)}</label>`).join('');
    const soalChk = (d.soal || []).map((q, i) => `<label style="display:flex;align-items:flex-start;gap:6px;margin-bottom:6px"><input type="checkbox" name="sl" value="${q.id}" data-bobot="${q.skor_maks || 1}" style="width:auto;margin-top:3px"> <span><b>#${i + 1}</b> ${esc(q.pertanyaan).slice(0, 75)}</span></label>`).join('');

    openModal('Buat Ujian Baru', `
      <div class="field"><label>Judul Ujian</label><input id="uJudul" placeholder="mis. UH 1 Stoikiometri X"></div>
      <div class="grid g-2">
        <div class="field"><label>Mata Pelajaran</label><select id="uMapel">${mapelOpts}</select></div>
        <div class="field"><label>Durasi (menit)</label><input id="uDurasi" type="number" value="60"></div>
        <div class="field"><label>KKM</label><input id="uKkm" type="number" value="75"></div>
        <div class="field"><label>Rotasi Token (menit)</label><input id="uRotasi" type="number" value="15"></div>
      </div>
      <div class="field"><label>Kelas Peserta</label><div>${kelasChk || 'Belum ada kelas'}</div></div>
      <div class="field"><label>Pilih Soal</label><div style="max-height:180px;overflow-y:auto;border:1px solid var(--line);border-radius:8px;padding:10px">${soalChk || 'Belum ada soal'}</div></div>
      <button class="btn btn-primary" id="uSimpan" style="width:100%">Simpan & Aktifkan</button>
    `, (body, close) => {
      body.querySelector('#uSimpan').onclick = async () => {
        const kelas_ids = Array.from(body.querySelectorAll('input[name=kls]:checked')).map(x => x.value);
        const soalList = Array.from(body.querySelectorAll('input[name=sl]:checked')).map(x => ({ soal_id: x.value, bobot: Number(x.dataset.bobot) || 1 }));
        await api('saveUjian', state.token, {
          judul: body.querySelector('#uJudul').value,
          mapel_id: body.querySelector('#uMapel').value,
          kelas_ids,
          durasi_menit: Number(body.querySelector('#uDurasi').value) || 60,
          kkm: Number(body.querySelector('#uKkm').value) || 75,
          token_rotasi_menit: Number(body.querySelector('#uRotasi').value) || 15,
          acak_soal: true, acak_opsi: true, maks_pelanggaran: 3, tampilkan_nilai: true, status: 'aktif'
        }, soalList);
        toast('Ujian berhasil dibuat.', 'ok');
        close();
        await reload();
      };
    });
  };

  container.querySelectorAll('[data-pantau]').forEach(b => b.onclick = () => navigate('pantau', b.dataset.pantau));
  container.querySelectorAll('[data-hasil]').forEach(b => b.onclick = () => navigate('hasil', b.dataset.hasil));
  container.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
    const next = b.dataset.st === 'aktif' ? 'ditutup' : 'aktif';
    await api('setStatusUjian', state.token, b.dataset.toggle, next);
    toast('Status ujian diubah ke ' + next, 'ok');
    await reload();
  });
  container.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('Hapus ujian beserta seluruh hasil?')) return;
    await api('deleteUjian', state.token, b.dataset.del);
    toast('Ujian dihapus.', 'ok');
    await reload();
  });
}

export async function renderPantau(container, ujianId) {
  const res = await api('pantauUjian', state.token, ujianId);
  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div>
          <h3 style="margin:0">${esc(res.ujian.judul)}</h3>
          <div style="color:var(--muted);font-size:13px">Status: <b>${esc(res.ujian.status)}</b></div>
        </div>
        <div style="text-align:right">
          <div style="font-size:12px;color:var(--muted)">TOKEN UJIAN</div>
          <div style="font-size:28px;font-weight:900;letter-spacing:4px;color:var(--primary)">${esc(res.token.token)}</div>
          <div style="font-size:12px;color:var(--muted)">Ganti dalam ${fmtMs(res.token.sisa_detik * 1000)}</div>
        </div>
      </div>
    </div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <h3 style="margin:0">Daftar Peserta</h3>
        <button class="btn btn-sm" id="btnRefPantau">Refresh</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>NIS</th><th>Nama</th><th>Kelas</th><th>Status</th><th>Progres</th><th>Pelanggaran</th><th>Aksi</th></tr></thead>
          <tbody>
            ${res.peserta.map(p => `
              <tr>
                <td>${esc(p.nis)}</td>
                <td><b>${esc(p.nama)}</b></td>
                <td>${esc(p.kelas)}</td>
                <td><span class="badge ${p.status === 'selesai' ? 'b-ok' : p.status === 'terkunci' ? 'b-err' : 'b-warn'}">${esc(p.status)}</span></td>
                <td>${p.terjawab} / ${p.jml_soal}</td>
                <td>${p.pelanggaran}</td>
                <td>
                  ${p.sesi_id && p.status === 'terkunci' ? `<button class="btn btn-sm btn-primary" data-aksi="buka" data-sesi="${p.sesi_id}">Buka Kunci</button>` : ''}
                  ${p.sesi_id && p.status !== 'selesai' ? `<button class="btn btn-sm" data-aksi="reset_perangkat" data-sesi="${p.sesi_id}">Reset HP</button>` : ''}
                  ${p.sesi_id ? `<button class="btn btn-sm btn-danger" data-aksi="selesaikan" data-sesi="${p.sesi_id}">Selesaikan</button>` : '-'}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  container.querySelector('#btnRefPantau').onclick = () => renderPantau(container, ujianId);
  container.querySelectorAll('[data-aksi]').forEach(b => b.onclick = async () => {
    await api('aksiSesi', state.token, b.dataset.sesi, b.dataset.aksi);
    toast('Aksi berhasil dijalankan.', 'ok');
    renderPantau(container, ujianId);
  });
}

export async function renderHasil(container, ujianId) {
  const h = await api('getHasil', state.token, ujianId);
  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px">
        <div>
          <h3 style="margin:0">Hasil: ${esc(h.ujian.judul)}</h3>
          <small style="color:var(--muted)">KKM: ${h.ujian.kkm} | Selesai: ${h.peserta.length} | Belum: ${h.belum.length}</small>
        </div>
        <button class="btn btn-sm btn-primary" id="btnRekapSheet">Buat Sheet Rekap</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>NIS</th><th>Nama</th><th>Kelas</th><th>Skor</th><th>Nilai</th><th>Tuntas</th><th>Koreksi</th></tr></thead>
          <tbody>
            ${h.peserta.map(p => `
              <tr>
                <td>${esc(p.nis)}</td>
                <td><b>${esc(p.nama)}</b></td>
                <td>${esc(p.kelas)}</td>
                <td>${(p.skor_otomatis + p.skor_uraian).toFixed(1)} / ${p.skor_maks}</td>
                <td><b>${p.nilai}</b></td>
                <td><span class="badge ${p.tuntas === 'Ya' ? 'b-ok' : 'b-err'}">${esc(p.tuntas)}</span></td>
                <td>${esc(p.status_koreksi)}</td>
              </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--muted)">Belum ada nilai masuk.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  container.querySelector('#btnRekapSheet').onclick = async () => {
    const res = await api('buatSheetRekap', state.token, ujianId);
    toast('Sheet rekap dibuat: ' + res.sheet, 'ok');
  };
}
