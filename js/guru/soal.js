/**
 * guru/soal.js - Manajemen Bank Soal (tambah, ubah, hapus)
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { TIPE_LABELS } from '../config.js';
import { esc, toast, openModal, renderMath } from '../utils.js';

export function renderSoal(container, reload) {
  const d = state.data;
  const mapelMap = {}; (d.mapel || []).forEach(m => { mapelMap[m.id] = m.nama; });

  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
        <h3 style="margin:0">Bank Soal (${(d.soal || []).length})</h3>
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary btn-sm" id="btnTambahSoal">+ Tambah Soal</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>No</th><th>Tipe</th><th>Pertanyaan</th><th>Bab</th><th>Skor</th><th>Aksi</th></tr></thead>
          <tbody>
            ${(d.soal || []).map((q, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><span class="badge b-pri">${esc(TIPE_LABELS[q.tipe] || q.tipe)}</span></td>
                <td style="max-width:420px">${esc(q.pertanyaan).slice(0, 120)}${q.pertanyaan.length > 120 ? '...' : ''}</td>
                <td>${esc(q.bab || '-')}</td>
                <td>${q.skor_maks}</td>
                <td style="white-space:nowrap">
                  <button class="btn btn-sm" data-edit="${q.id}">Ubah</button>
                  <button class="btn btn-sm btn-danger" data-del="${q.id}">Hapus</button>
                </td>
              </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted)">Belum ada soal.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

  renderMath(container);

  const openForm = (existing) => {
    const q = existing || { tipe: 'pg', kesulitan: 'sedang', skor_maks: 1, pertanyaan: '', opsi: ['', '', '', ''], kunci: 0, bab: '', tingkat: '10', pembahasan: '' };
    const mapelOpts = (d.mapel || []).map(m => `<option value="${m.id}" ${q.mapel_id === m.id ? 'selected' : ''}>${esc(m.nama)}</option>`).join('');
    const tipeOpts = Object.keys(TIPE_LABELS).map(t => `<option value="${t}" ${q.tipe === t ? 'selected' : ''}>${esc(TIPE_LABELS[t])}</option>`).join('');

    openModal(q.id ? 'Ubah Soal' : 'Tambah Soal Baru', `
      <div class="grid g-2">
        <div class="field"><label>Mata Pelajaran</label><select id="qMapel">${mapelOpts}</select></div>
        <div class="field"><label>Tipe Soal</label><select id="qTipe">${tipeOpts}</select></div>
        <div class="field"><label>Tingkat/Kelas</label><input id="qTingkat" value="${esc(q.tingkat || '')}" placeholder="mis. 10"></div>
        <div class="field"><label>Bab / Materi</label><input id="qBab" value="${esc(q.bab || '')}" placeholder="mis. Stoikiometri"></div>
      </div>
      <div class="field"><label>Pertanyaan (dukung LaTeX $...$)</label><textarea id="qTanya">${esc(q.pertanyaan)}</textarea></div>
      <div class="field"><label>Opsi Jawaban (1 baris per opsi untuk PG/Kompleks)</label><textarea id="qOpsi">${esc(Array.isArray(q.opsi) ? q.opsi.join('\n') : '')}</textarea></div>
      <div class="grid g-2">
        <div class="field"><label>Kunci (PG: 0/1/2/3, BS: true/false, Isian/Essay: teks)</label><input id="qKunci" value="${esc(typeof q.kunci === 'object' ? JSON.stringify(q.kunci) : q.kunci)}"></div>
        <div class="field"><label>Skor Maks</label><input id="qSkor" type="number" step="0.5" value="${q.skor_maks || 1}"></div>
      </div>
      <div class="field"><label>Pembahasan</label><textarea id="qBahas">${esc(q.pembahasan || '')}</textarea></div>
      <button class="btn btn-primary" id="qSimpan" style="width:100%">Simpan Soal</button>
    `, (body, close) => {
      body.querySelector('#qSimpan').onclick = async () => {
        const tipe = body.querySelector('#qTipe').value;
        let kunciVal = body.querySelector('#qKunci').value.trim();
        if (tipe === 'pg') kunciVal = Number(kunciVal);
        else if (tipe === 'bs') kunciVal = kunciVal === 'true';
        const opsiArr = body.querySelector('#qOpsi').value.split('\n').map(s => s.trim()).filter(Boolean);
        await api('saveSoal', state.token, {
          id: q.id,
          mapel_id: body.querySelector('#qMapel').value,
          tipe,
          tingkat: body.querySelector('#qTingkat').value,
          bab: body.querySelector('#qBab').value,
          pertanyaan: body.querySelector('#qTanya').value,
          opsi: opsiArr,
          kunci: kunciVal,
          skor_maks: Number(body.querySelector('#qSkor').value) || 1,
          pembahasan: body.querySelector('#qBahas').value
        });
        toast('Soal tersimpan.', 'ok');
        close();
        await reload();
      };
    });
  };

  container.querySelector('#btnTambahSoal').onclick = () => openForm(null);
  container.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openForm(d.soal.find(x => x.id === b.dataset.edit)));
  container.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('Hapus soal ini?')) return;
    await api('deleteSoal', state.token, [b.dataset.del], true);
    toast('Soal dihapus.', 'ok');
    await reload();
  });
}
