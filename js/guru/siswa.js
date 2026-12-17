/**
 * guru/siswa.js - Manajemen Data Siswa, Kelas & Mapel (dengan Tab, Filter, Paginasi, Impor CSV & Cetak Kartu)
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { esc, toast, openModal } from '../utils.js';

export function renderSiswa(container, reload) {
  const d = state.data;
  const allSiswa = d.siswa || [];
  const allKelas = d.kelas || [];
  const allMapel = d.mapel || [];
  const kelasMap = {}; allKelas.forEach(k => { kelasMap[k.id] = k.nama; });

  let tab = 'siswa';
  const filter = { q: '', kelas_id: '' };
  let page = 1;
  let perPage = 30;

  function getFilteredSiswa() {
    return allSiswa.filter(s => {
      if (filter.kelas_id && String(s.kelas_id) !== filter.kelas_id) return false;
      if (filter.q) {
        const hay = (s.nama + ' ' + s.nis + ' ' + (kelasMap[s.kelas_id] || '')).toLowerCase();
        if (!hay.includes(filter.q.toLowerCase())) return false;
      }
      return true;
    }).sort((a, b) => (kelasMap[a.kelas_id] || '').localeCompare(kelasMap[b.kelas_id] || '') || a.nama.localeCompare(b.nama));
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

  function parseCsvText(text) {
    const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    const delim = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
    const splitLine = (line) => {
      const out = [];
      let cur = '', inQ = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
          else inQ = !inQ;
        } else if (ch === delim && !inQ) {
          out.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      out.push(cur.trim());
      return out;
    };

    const first = splitLine(lines[0]).map(s => s.toLowerCase());
    let startIdx = 0;
    let iNis = 0, iNama = 1, iKelas = 2;
    if (first.some(h => h.includes('nis') || h.includes('nama'))) {
      startIdx = 1;
      const fn = first.findIndex(h => h.includes('nis'));
      const fm = first.findIndex(h => h.includes('nama'));
      const fk = first.findIndex(h => h.includes('kelas'));
      if (fn >= 0) iNis = fn;
      if (fm >= 0) iNama = fm;
      if (fk >= 0) iKelas = fk;
    }

    const items = [];
    for (let i = startIdx; i < lines.length; i++) {
      const cols = splitLine(lines[i]);
      const nis = (cols[iNis] || '').trim();
      const nama = (cols[iNama] || '').trim();
      const kelas = (cols[iKelas] || '').trim();
      if (nis && nama) items.push({ nis, nama, kelas });
    }
    return items;
  }

  function openImporCsvModal() {
    openModal('Impor Siswa dari CSV', `
      <p style="font-size:13px;color:var(--muted);margin-top:0">
        Upload file <b>.csv</b> dengan kolom <b>NIS, Nama, Kelas</b> (mendukung pemisah koma <code>,</code> maupun titik koma <code>;</code> dari Excel).
      </p>
      <div class="field">
        <label>Pilih File CSV</label>
        <input type="file" id="csvFile" accept=".csv,text/csv">
      </div>
      <div class="field">
        <label>Atau Tempel Isi CSV</label>
        <textarea id="csvText" style="min-height:110px;font-family:monospace;font-size:12px" placeholder="NIS,Nama,Kelas&#10;10001,Andi Pratama,X-A&#10;10002,Siti Aminah,X-A"></textarea>
      </div>
      <div id="csvPreview" style="font-size:13px;color:var(--muted);margin-bottom:12px"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" id="btnRunCsv" style="flex:1">Mulai Impor</button>
        <button class="btn" id="btnTplCsv" type="button">Unduh Template CSV</button>
      </div>
    `, (body, close) => {
      const previewEl = body.querySelector('#csvPreview');
      const textEl = body.querySelector('#csvText');
      const updatePreview = () => {
        const rows = parseCsvText(textEl.value);
        previewEl.innerHTML = rows.length
          ? `Terdeteksi <b>${rows.length}</b> siswa siap diimpor.`
          : 'Belum ada data siswa terdeteksi.';
      };

      body.querySelector('#btnTplCsv').onclick = () => {
        const tpl = '\uFEFFNIS,Nama,Kelas\n10001,Andi Pratama,X-A\n10002,Siti Aminah,X-A\n10003,Budi Santoso,X-B\n';
        downloadFile('template_siswa_chemistry_test.csv', tpl, 'text/csv;charset=utf-8');
      };

      body.querySelector('#csvFile').onchange = async (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        textEl.value = await f.text();
        updatePreview();
      };

      textEl.oninput = updatePreview;

      body.querySelector('#btnRunCsv').onclick = async () => {
        const list = parseCsvText(textEl.value);
        if (!list.length) return toast('Tidak ada data siswa yang valid di CSV.', 'err');

        const btn = body.querySelector('#btnRunCsv');
        btn.disabled = true;
        btn.textContent = 'Mengimpor...';
        try {
          const res = await api('importSiswa', state.token, list);
          const msg = `Impor selesai: ${res.masuk || 0} baru, ${res.diperbarui || 0} diperbarui${res.gagal && res.gagal.length ? `, ${res.gagal.length} gagal` : ''}.`;
          toast(msg, 'ok');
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

  function cetakKartu() {
    const list = getFilteredSiswa();
    if (!list.length) return toast('Tidak ada siswa untuk dicetak.', 'err');
    const win = window.open('', '_blank');
    if (!win) return toast('Popup diblokir browser. Izinkan popup untuk mencetak.', 'err');
    const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Kartu Login Siswa - Chemistry Test</title>
      <style>
        body { font-family: system-ui, sans-serif; margin: 16px; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
        .card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 14px; page-break-inside: avoid; }
        h4 { margin: 0 0 6px; color: #0f766e; font-size: 14px; }
        .row { font-size: 13px; margin: 3px 0; }
        @media print { button { display: none; } }
      </style></head><body>
      <button onclick="window.print()" style="margin-bottom:12px;padding:8px 14px;cursor:pointer">Cetak Kartu</button>
      <div class="grid">
        ${list.map(s => `
          <div class="card">
            <h4>Chemistry Test · Kartu Peserta</h4>
            <div class="row"><b>Nama:</b> ${esc(s.nama)}</div>
            <div class="row"><b>Kelas:</b> ${esc(kelasMap[s.kelas_id] || '-')}</div>
            <div class="row"><b>Username (NIS):</b> <code>${esc(s.nis)}</code></div>
            <div class="row"><b>Password:</b> <code>${esc(s.password_kartu || '(sudah diganti)')}</code></div>
          </div>`).join('')}
      </div></body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  function renderPagination(el, total, curPage, totalPages, onPage, onPerPage) {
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
          Menampilkan <b>${start}–${end}</b> dari <b>${total}</b> siswa
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <select id="swPerPage" style="width:auto;padding:5px 8px;font-size:12.5px">
            ${[15, 30, 50, 100].map(n => `<option value="${n}" ${perPage === n ? 'selected' : ''}>${n} / hal</option>`).join('')}
          </select>
          <button class="btn btn-sm" data-pg="${curPage - 1}" ${curPage <= 1 ? 'disabled' : ''}>← Sebelumnya</button>
          ${pStart > 1 ? `<button class="btn btn-sm" data-pg="1">1</button>${pStart > 2 ? '<span style="color:var(--muted);padding:0 2px">…</span>' : ''}` : ''}
          ${nums.map(n => `<button class="btn btn-sm ${n === curPage ? 'btn-primary' : ''}" data-pg="${n}">${n}</button>`).join('')}
          ${pEnd < totalPages ? `${pEnd < totalPages - 1 ? '<span style="color:var(--muted);padding:0 2px">…</span>' : ''}<button class="btn btn-sm" data-pg="${totalPages}">${totalPages}</button>` : ''}
          <button class="btn btn-sm" data-pg="${curPage + 1}" ${curPage >= totalPages ? 'disabled' : ''}>Berikutnya →</button>
        </div>
      </div>`;

    el.querySelector('#swPerPage').onchange = (e) => {
      onPerPage(Number(e.target.value) || 30);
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

  function renderView() {
    container.innerHTML = `
      <div class="card" style="padding:10px;display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px">
        <button class="btn btn-sm ${tab === 'siswa' ? 'btn-primary' : ''}" data-tab="siswa" style="flex:1">Siswa (${allSiswa.length})</button>
        <button class="btn btn-sm ${tab === 'kelas' ? 'btn-primary' : ''}" data-tab="kelas" style="flex:1">Kelas (${allKelas.length})</button>
        <button class="btn btn-sm ${tab === 'mapel' ? 'btn-primary' : ''}" data-tab="mapel" style="flex:1">Mapel (${allMapel.length})</button>
      </div>
      <div id="tabBody"></div>`;

    container.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
      tab = b.dataset.tab;
      renderView();
    });

    const body = container.querySelector('#tabBody');

    if (tab === 'siswa') {
      body.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-primary btn-sm" id="btnAddSiswa">+ Siswa</button>
              <button class="btn btn-sm" id="btnImporCsv">↑ Impor CSV</button>
              <button class="btn btn-sm" id="btnCetakKartu">Cetak Kartu</button>
            </div>
            <span style="font-size:13px;color:var(--muted)">Total <b id="swCount">${allSiswa.length}</b> siswa</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
            <input id="swCari" placeholder="Cari nama / NIS..." value="${esc(filter.q)}" style="flex:1;min-width:200px">
            <select id="swKelasFilter" style="width:auto;min-width:160px">
              <option value="">Semua kelas</option>
              ${allKelas.map(k => `<option value="${k.id}" ${filter.kelas_id === k.id ? 'selected' : ''}>${esc(k.nama)}</option>`).join('')}
            </select>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>No</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Password Kartu</th><th>Aksi</th></tr></thead>
              <tbody id="swTbody"></tbody>
            </table>
          </div>
          <div id="swPager"></div>
        </div>`;

      const renderRows = () => {
        const list = getFilteredSiswa();
        const total = list.length;
        const totalPages = Math.max(1, Math.ceil(total / perPage));
        if (page > totalPages) page = totalPages;
        if (page < 1) page = 1;

        const offset = (page - 1) * perPage;
        const pageItems = list.slice(offset, offset + perPage);

        body.querySelector('#swCount').textContent = total;
        const tbody = body.querySelector('#swTbody');
        tbody.innerHTML = pageItems.map((s, i) => `
          <tr>
            <td>${offset + i + 1}</td>
            <td>${esc(s.nis)}</td>
            <td><b>${esc(s.nama)}</b></td>
            <td>${esc(kelasMap[s.kelas_id] || '-')}</td>
            <td><code>${esc(s.password_kartu || '(sudah diganti)')}</code></td>
            <td style="white-space:nowrap">
              <button class="btn btn-sm" data-reset="${s.id}">Reset PW</button>
              <button class="btn btn-sm btn-danger" data-del-sw="${s.id}">Hapus</button>
            </td>
          </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted)">Belum ada data siswa.</td></tr>';

        tbody.querySelectorAll('[data-reset]').forEach(b => b.onclick = async () => {
          await api('resetPasswordSiswa', state.token, [b.dataset.reset]);
          toast('Password direset.', 'ok');
          await reload();
        });
        tbody.querySelectorAll('[data-del-sw]').forEach(b => b.onclick = async () => {
          if (!confirm('Hapus siswa ini?')) return;
          await api('deleteSiswa', state.token, [b.dataset.delSw]);
          toast('Siswa dihapus.', 'ok');
          await reload();
        });

        renderPagination(
          body.querySelector('#swPager'),
          total,
          page,
          totalPages,
          (next) => {
            page = next;
            renderRows();
            body.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
          (nextPer) => {
            perPage = nextPer;
            page = 1;
            renderRows();
          }
        );
      };

      body.querySelector('#swCari').oninput = (e) => {
        filter.q = e.target.value.trim();
        page = 1;
        renderRows();
      };
      body.querySelector('#swKelasFilter').onchange = (e) => {
        filter.kelas_id = e.target.value;
        page = 1;
        renderRows();
      };
      body.querySelector('#btnImporCsv').onclick = openImporCsvModal;
      body.querySelector('#btnCetakKartu').onclick = cetakKartu;
      body.querySelector('#btnAddSiswa').onclick = () => {
        const opts = allKelas.map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('');
        openModal('Tambah Siswa', `
          <div class="field"><label>NIS</label><input id="sNis"></div>
          <div class="field"><label>Nama Lengkap</label><input id="sNama"></div>
          <div class="field"><label>Kelas</label><select id="sKelas">${opts}</select></div>
          <button class="btn btn-primary" id="sSave" style="width:100%">Simpan</button>
        `, (b, close) => {
          b.querySelector('#sSave').onclick = async () => {
            const res = await api('saveSiswa', state.token, {
              nis: b.querySelector('#sNis').value,
              nama: b.querySelector('#sNama').value,
              kelas_id: b.querySelector('#sKelas').value
            });
            toast('Siswa ditambahkan. Password: ' + res.password, 'ok');
            close();
            await reload();
          };
        });
      };

      renderRows();
    } else if (tab === 'kelas') {
      body.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0">Daftar Kelas (${allKelas.length})</h3>
            <button class="btn btn-sm btn-primary" id="btnAddKelas">+ Kelas</button>
          </div>
          ${allKelas.map(k => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">
              <span><b>${esc(k.nama)}</b> ${k.tingkat ? `<small style="color:var(--muted)">(Tingkat ${esc(k.tingkat)})</small>` : ''}</span>
              <button class="btn btn-sm btn-danger" data-del-kls="${k.id}">Hapus</button>
            </div>`).join('') || '<small style="color:var(--muted)">Belum ada kelas.</small>'}
        </div>`;

      body.querySelector('#btnAddKelas').onclick = () => openModal('Tambah Kelas', `
        <div class="field"><label>Nama Kelas</label><input id="kNama" placeholder="mis. X-A"></div>
        <div class="field"><label>Tingkat</label><input id="kTkt" placeholder="mis. 10"></div>
        <button class="btn btn-primary" id="kSave" style="width:100%">Simpan</button>
      `, (b, close) => {
        b.querySelector('#kSave').onclick = async () => {
          await api('saveKelas', state.token, { nama: b.querySelector('#kNama').value, tingkat: b.querySelector('#kTkt').value });
          toast('Kelas ditambahkan.', 'ok');
          close();
          await reload();
        };
      });
      body.querySelectorAll('[data-del-kls]').forEach(b => b.onclick = async () => {
        if (!confirm('Hapus kelas ini?')) return;
        await api('deleteMaster', state.token, 'Kelas', b.dataset.delKls);
        await reload();
      });
    } else if (tab === 'mapel') {
      body.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <h3 style="margin:0">Mata Pelajaran (${allMapel.length})</h3>
            <button class="btn btn-sm btn-primary" id="btnAddMapel">+ Mapel</button>
          </div>
          ${allMapel.map(m => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)">
              <span><b>${esc(m.nama)}</b> (${esc(m.kode || '-')})</span>
              <button class="btn btn-sm btn-danger" data-del-mpl="${m.id}">Hapus</button>
            </div>`).join('') || '<small style="color:var(--muted)">Belum ada mapel.</small>'}
        </div>`;

      body.querySelector('#btnAddMapel').onclick = () => openModal('Tambah Mata Pelajaran', `
        <div class="field"><label>Nama Mapel</label><input id="mNama" placeholder="mis. Kimia"></div>
        <div class="field"><label>Kode</label><input id="mKode" placeholder="mis. KIM"></div>
        <button class="btn btn-primary" id="mSave" style="width:100%">Simpan</button>
      `, (b, close) => {
        b.querySelector('#mSave').onclick = async () => {
          await api('saveMapel', state.token, { nama: b.querySelector('#mNama').value, kode: b.querySelector('#mKode').value });
          toast('Mapel ditambahkan.', 'ok');
          close();
          await reload();
        };
      });
      body.querySelectorAll('[data-del-mpl]').forEach(b => b.onclick = async () => {
        if (!confirm('Hapus mata pelajaran ini?')) return;
        await api('deleteMaster', state.token, 'Mapel', b.dataset.delMpl);
        await reload();
      });
    }
  }

  renderView();
}
