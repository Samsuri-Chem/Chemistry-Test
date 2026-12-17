/**
 * guru/soal.js - Manajemen Bank Soal (Tambah, Ubah, Hapus, Filter, Paginasi, Impor & Ekspor)
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { TIPE_LABELS } from '../config.js';
import { esc, toast, openModal, renderMath } from '../utils.js';

export function renderSoal(container, reload) {
  const d = state.data;
  const allSoal = d.soal || [];
  const mapelMap = {}; (d.mapel || []).forEach(m => { mapelMap[m.id] = m.nama; });

  const kelasList = [...new Set(allSoal.map(q => String(q.tingkat || '').trim()).filter(Boolean))].sort();
  const babList = [...new Set(allSoal.map(q => String(q.bab || '').trim()).filter(Boolean))].sort();

  const filter = { q: '', mapel: '', tingkat: '', tipe: '', kesulitan: '', bab: '' };
  let page = 1;
  let perPage = 25;

  function getFiltered() {
    return allSoal.filter(q => {
      if (filter.mapel && String(q.mapel_id) !== filter.mapel) return false;
      if (filter.tingkat && String(q.tingkat || '') !== filter.tingkat) return false;
      if (filter.tipe && q.tipe !== filter.tipe) return false;
      if (filter.kesulitan && (q.kesulitan || '') !== filter.kesulitan) return false;
      if (filter.bab && String(q.bab || '') !== filter.bab) return false;
      if (filter.q) {
        const hay = (q.pertanyaan + ' ' + (q.bab || '') + ' ' + (q.pembahasan || '')).toLowerCase();
        if (!hay.includes(filter.q.toLowerCase())) return false;
      }
      return true;
    });
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function toCsvCell(v) {
    const s = String(v == null ? '' : v);
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function renderPagination(el, total, curPage, totalPages, onPage) {
    if (!el) return;
    if (total === 0) {
      el.innerHTML = '';
      return;
    }
    const start = (curPage - 1) * perPage + 1;
    const end = Math.min(total, curPage * perPage);

    const nums = [];
    const maxBtn = 5;
    let pStart = Math.max(1, curPage - Math.floor(maxBtn / 2));
    let pEnd = Math.min(totalPages, pStart + maxBtn - 1);
    if (pEnd - pStart + 1 < maxBtn) pStart = Math.max(1, pEnd - maxBtn + 1);
    for (let i = pStart; i <= pEnd; i++) nums.push(i);

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">
        <div style="font-size:13px;color:var(--muted)">
          Menampilkan <b>${start}–${end}</b> dari <b>${total}</b> soal
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <select id="soalPerPage" style="width:auto;padding:5px 8px;font-size:12.5px">
            ${[10, 25, 50, 100].map(n => `<option value="${n}" ${perPage === n ? 'selected' : ''}>${n} / hal</option>`).join('')}
          </select>
          <button class="btn btn-sm" data-pg="${curPage - 1}" ${curPage <= 1 ? 'disabled' : ''}>← Sebelumnya</button>
          ${pStart > 1 ? `<button class="btn btn-sm" data-pg="1">1</button>${pStart > 2 ? '<span style="color:var(--muted);padding:0 2px">…</span>' : ''}` : ''}
          ${nums.map(n => `<button class="btn btn-sm ${n === curPage ? 'btn-primary' : ''}" data-pg="${n}">${n}</button>`).join('')}
          ${pEnd < totalPages ? `${pEnd < totalPages - 1 ? '<span style="color:var(--muted);padding:0 2px">…</span>' : ''}<button class="btn btn-sm" data-pg="${totalPages}">${totalPages}</button>` : ''}
          <button class="btn btn-sm" data-pg="${curPage + 1}" ${curPage >= totalPages ? 'disabled' : ''}>Berikutnya →</button>
        </div>
      </div>`;

    el.querySelector('#soalPerPage').onchange = (e) => {
      perPage = Number(e.target.value) || 25;
      page = 1;
      renderList();
    };
    el.querySelectorAll('[data-pg]').forEach(btn => {
      btn.onclick = () => {
        const target = Number(btn.dataset.pg);
        if (target >= 1 && target <= totalPages && target !== curPage) {
          onPage(target);
        }
      };
    });
  }

  function renderList() {
    const list = getFiltered();
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;

    const offset = (page - 1) * perPage;
    const pageItems = list.slice(offset, offset + perPage);

    const tbody = container.querySelector('#soalTbody');
    const countEl = container.querySelector('#soalCount');
    const pagerEl = container.querySelector('#soalPager');
    if (countEl) countEl.textContent = total;
    if (!tbody) return;

    tbody.innerHTML = pageItems.map((q, i) => `
      <tr>
        <td>${offset + i + 1}</td>
        <td><span class="badge b-pri">${esc(TIPE_LABELS[q.tipe] || q.tipe)}</span></td>
        <td style="max-width:420px">
          <div>${esc(q.pertanyaan).slice(0, 140)}${q.pertanyaan.length > 140 ? '...' : ''}</div>
          <div style="font-size:12px;color:var(--muted);margin-top:3px">
            ${esc(mapelMap[q.mapel_id] || '-')}
            ${q.tingkat ? ' · Kls ' + esc(q.tingkat) : ''}
            ${q.kesulitan ? ' · ' + esc(q.kesulitan) : ''}
          </div>
        </td>
        <td>${esc(q.bab || '-')}</td>
        <td>${q.skor_maks}</td>
        <td style="white-space:nowrap">
          <button class="btn btn-sm" data-edit="${q.id}">Ubah</button>
          <button class="btn btn-sm btn-danger" data-del="${q.id}">Hapus</button>
        </td>
      </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted)">Tidak ada soal yang cocok.</td></tr>';

    renderMath(tbody);

    tbody.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openForm(allSoal.find(x => x.id === b.dataset.edit)));
    tbody.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Hapus soal ini?')) return;
      await api('deleteSoal', state.token, [b.dataset.del], true);
      toast('Soal dihapus.', 'ok');
      await reload();
    });

    renderPagination(pagerEl, total, page, totalPages, (next) => {
      page = next;
      renderList();
      container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  container.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" id="btnTambahSoal">+ Soal</button>
          <button class="btn btn-sm" id="btnImporSoal">↑ Impor</button>
          <button class="btn btn-sm" id="btnEksporSoal">↓ Ekspor</button>
          <span style="font-size:13px;color:var(--muted);margin-left:6px">Total <b id="soalCount">${allSoal.length}</b> soal</span>
        </div>
        <input id="fCari" placeholder="Cari soal..." style="max-width:260px">
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
        <select id="fMapel" style="width:auto;min-width:150px">
          <option value="">Semua mapel</option>
          ${(d.mapel || []).map(m => `<option value="${m.id}">${esc(m.nama)}</option>`).join('')}
        </select>
        <select id="fTingkat" style="width:auto;min-width:130px">
          <option value="">Semua kelas</option>
          ${kelasList.map(k => `<option value="${esc(k)}">Kelas ${esc(k)}</option>`).join('')}
        </select>
        <select id="fTipe" style="width:auto;min-width:140px">
          <option value="">Semua tipe</option>
          ${Object.keys(TIPE_LABELS).map(t => `<option value="${t}">${esc(TIPE_LABELS[t])}</option>`).join('')}
        </select>
        <select id="fKesulitan" style="width:auto;min-width:140px">
          <option value="">Semua kesulitan</option>
          <option value="mudah">Mudah</option>
          <option value="sedang">Sedang</option>
          <option value="sulit">Sulit</option>
        </select>
        <select id="fBab" style="width:auto;min-width:150px">
          <option value="">Semua bab</option>
          ${babList.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>No</th><th>Tipe</th><th>Pertanyaan</th><th>Bab</th><th>Skor</th><th>Aksi</th></tr></thead>
          <tbody id="soalTbody"></tbody>
        </table>
      </div>
      <div id="soalPager"></div>
    </div>`;

  const bindFilter = (id, key) => {
    const el = container.querySelector(id);
    if (!el) return;
    el.oninput = el.onchange = () => {
      filter[key] = el.value.trim();
      page = 1;
      renderList();
    };
  };
  bindFilter('#fCari', 'q');
  bindFilter('#fMapel', 'mapel');
  bindFilter('#fTingkat', 'tingkat');
  bindFilter('#fTipe', 'tipe');
  bindFilter('#fKesulitan', 'kesulitan');
  bindFilter('#fBab', 'bab');

  renderList();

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
        <div class="field"><label>Kesulitan</label>
          <select id="qSulit">
            <option value="mudah" ${q.kesulitan === 'mudah' ? 'selected' : ''}>Mudah</option>
            <option value="sedang" ${(q.kesulitan || 'sedang') === 'sedang' ? 'selected' : ''}>Sedang</option>
            <option value="sulit" ${q.kesulitan === 'sulit' ? 'selected' : ''}>Sulit</option>
          </select>
        </div>
        <div class="field"><label>Skor Maks</label><input id="qSkor" type="number" step="0.5" value="${q.skor_maks || 1}"></div>
      </div>
      <div class="field"><label>Pertanyaan (dukung LaTeX $...$)</label><textarea id="qTanya">${esc(q.pertanyaan)}</textarea></div>
      <div class="field"><label>Opsi Jawaban (1 baris per opsi untuk PG/Kompleks)</label><textarea id="qOpsi">${esc(Array.isArray(q.opsi) ? q.opsi.join('\n') : '')}</textarea></div>
      <div class="field"><label>Kunci (PG: 0/1/2/3, BS: true/false, Isian/Essay: teks)</label><input id="qKunci" value="${esc(typeof q.kunci === 'object' ? JSON.stringify(q.kunci) : q.kunci)}"></div>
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
          kesulitan: body.querySelector('#qSulit').value,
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

  function openImporModal() {
    const mapelOpts = (d.mapel || []).map(m => `<option value="${m.id}">${esc(m.nama)}</option>`).join('');
    openModal('Impor Bank Soal (JSON)', `
      <p style="font-size:13px;color:var(--muted);margin-top:0">
        Pilih file <b>.json</b> hasil ekspor dari Chemistry Test / CBT Guru, atau tempel JSON array soal di bawah.
      </p>
      <div class="grid g-2">
        <div class="field"><label>Mata Pelajaran Tujuan</label><select id="impMapel">${mapelOpts}</select></div>
        <div class="field"><label>Tingkat/Kelas Default</label><input id="impTingkat" placeholder="mis. 10"></div>
      </div>
      <div class="field"><label>Bab Default (opsional)</label><input id="impBab" placeholder="mis. Hukum Dasar Kimia"></div>
      <div class="field"><label>Pilih File JSON</label><input type="file" id="impFile" accept=".json,application/json"></div>
      <div class="field"><label>Atau Tempel JSON Array Soal</label><textarea id="impText" style="min-height:110px;font-family:monospace;font-size:12px" placeholder='[{"tipe":"pg","pertanyaan":"...","opsi":["A","B","C","D"],"kunci":0}]'></textarea></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" id="btnRunImpor" style="flex:1">Mulai Impor</button>
        <button class="btn" id="btnUnduhTpl" type="button">Unduh Template JSON</button>
      </div>
    `, (body, close) => {
      body.querySelector('#btnUnduhTpl').onclick = () => {
        const tpl = [
          {
            tipe: 'pg', tingkat: '10', bab: 'Struktur Atom', kesulitan: 'mudah', skor_maks: 1,
            pertanyaan: 'Partikel bermuatan negatif dalam atom adalah ...',
            opsi: ['Proton', 'Neutron', 'Elektron', 'Nukleon'], kunci: 2,
            pembahasan: 'Elektron bermuatan negatif (-1).'
          },
          {
            tipe: 'bs', tingkat: '10', bab: 'Struktur Atom', kesulitan: 'mudah', skor_maks: 1,
            pertanyaan: 'Nomor atom menunjukkan jumlah proton.', kunci: true,
            pembahasan: 'Benar, Z = jumlah proton.'
          },
          {
            tipe: 'isian', tingkat: '10', bab: 'Ikatan Kimia', kesulitan: 'sedang', skor_maks: 1,
            pertanyaan: 'Rumus kimia natrium klorida adalah ...', kunci: 'NaCl',
            pembahasan: 'Ion Na+ dan Cl-.'
          }
        ];
        downloadFile('template_soal_chemistry_test.json', JSON.stringify(tpl, null, 2), 'application/json');
      };

      body.querySelector('#impFile').onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        body.querySelector('#impText').value = await f.text();
      };

      body.querySelector('#btnRunImpor').onclick = async () => {
        let items = [];
        try {
          const parsed = JSON.parse(body.querySelector('#impText').value.trim());
          items = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.soal) ? parsed.soal : []);
        } catch {
          return toast('Format JSON tidak valid.', 'err');
        }
        if (!items.length) return toast('Tidak ada data soal di dalam JSON.', 'err');

        const btn = body.querySelector('#btnRunImpor');
        btn.disabled = true;
        btn.textContent = 'Mengimpor...';
        try {
          const res = await api('importSoal', state.token, items, {
            mapel_id: body.querySelector('#impMapel').value,
            tingkat: body.querySelector('#impTingkat').value.trim(),
            bab: body.querySelector('#impBab').value.trim(),
            sumber: 'impor'
          });
          toast(`Berhasil impor ${res.masuk} soal${res.gagal && res.gagal.length ? `, gagal ${res.gagal.length}` : ''}.`, 'ok');
          close();
          await reload();
        } catch (err) {
          toast(err.message, 'err');
          btn.disabled = false;
          btn.textContent = 'Mulai Impor';
        }
      };
    });
  }

  function openEksporModal() {
    const filtered = getFiltered();
    openModal('Ekspor Bank Soal', `
      <p style="font-size:13px;color:var(--muted);margin-top:0">
        Ekspor <b>${filtered.length}</b> soal (sesuai filter yang sedang aktif).
      </p>
      <div style="display:flex;flex-direction:column;gap:8px">
        <button class="btn btn-primary" id="btnExpJson">Ekspor sebagai JSON (bisa diimpor kembali)</button>
        <button class="btn" id="btnExpCsv">Ekspor sebagai CSV (bisa dibuka di Excel)</button>
      </div>
    `, (body, close) => {
      body.querySelector('#btnExpJson').onclick = () => {
        const out = filtered.map(q => ({
          tipe: q.tipe, tingkat: q.tingkat, bab: q.bab, kesulitan: q.kesulitan,
          skor_maks: q.skor_maks, pertanyaan: q.pertanyaan, opsi: q.opsi,
          kunci: q.kunci, pembahasan: q.pembahasan, gambar_url: q.gambar_url || ''
        }));
        downloadFile('bank_soal_chemistry_test.json', JSON.stringify(out, null, 2), 'application/json');
        toast('File JSON berhasil diunduh.', 'ok');
        close();
      };

      body.querySelector('#btnExpCsv').onclick = () => {
        const header = ['No', 'Tipe', 'Mapel', 'Kelas', 'Bab', 'Kesulitan', 'Skor Maks', 'Pertanyaan', 'Opsi', 'Kunci', 'Pembahasan'];
        const rows = filtered.map((q, i) => [
          i + 1, q.tipe, mapelMap[q.mapel_id] || '', q.tingkat || '', q.bab || '',
          q.kesulitan || '', q.skor_maks, q.pertanyaan,
          Array.isArray(q.opsi) ? q.opsi.join(' | ') : '',
          typeof q.kunci === 'object' ? JSON.stringify(q.kunci) : q.kunci,
          q.pembahasan || ''
        ].map(toCsvCell).join(','));
        const csv = '\uFEFF' + [header.map(toCsvCell).join(',')].concat(rows).join('\n');
        downloadFile('bank_soal_chemistry_test.csv', csv, 'text/csv;charset=utf-8');
        toast('File CSV berhasil diunduh.', 'ok');
        close();
      };
    });
  }

  container.querySelector('#btnTambahSoal').onclick = () => openForm(null);
  container.querySelector('#btnImporSoal').onclick = openImporModal;
  container.querySelector('#btnEksporSoal').onclick = openEksporModal;
}
