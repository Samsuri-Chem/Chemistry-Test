/**
 * guru/ujian.js - Daftar Ujian, Form Buat/Ubah Ujian Lengkap, Pantau & Hasil/Koreksi
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { TIPE_LABELS } from '../config.js';
import { esc, toast, fmtMs, renderMath } from '../utils.js';

export function renderUjian(container, navigate, reload) {
  const d = state.data;
  const mapelMap = {}; (d.mapel || []).forEach(m => { mapelMap[m.id] = m.nama; });

  function renderList() {
    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <h3 style="margin:0">Daftar Ujian (${(d.ujian || []).length})</h3>
          <button class="btn btn-primary btn-sm" id="btnBaruUjian">+ Buat Ujian</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Judul</th><th>Mapel</th><th>Jadwal</th><th>Status</th><th>Durasi</th><th>Selesai</th><th>Aksi</th></tr></thead>
            <tbody>
              ${(d.ujian || []).map(u => `
                <tr>
                  <td><b>${esc(u.judul)}</b></td>
                  <td>${esc(mapelMap[u.mapel_id] || '-')}</td>
                  <td style="font-size:12.5px;color:var(--muted)">
                    ${u.mulai ? esc(String(u.mulai).replace('T', ' ')) : '-'}
                    ${u.selesai ? '<br>s.d. ' + esc(String(u.selesai).replace('T', ' ')) : ''}
                  </td>
                  <td><span class="badge ${u.status === 'aktif' ? 'b-ok' : 'b-warn'}">${esc(u.status)}</span></td>
                  <td>${u.durasi_menit} mnt</td>
                  <td>${u.jml_selesai || 0} / ${u.jml_sesi || 0}</td>
                  <td style="white-space:nowrap;display:flex;gap:4px;flex-wrap:wrap">
                    <button class="btn btn-sm btn-primary" data-pantau="${u.id}">Pantau</button>
                    <button class="btn btn-sm" data-hasil="${u.id}">Hasil</button>
                    <button class="btn btn-sm" data-edit="${u.id}">Ubah</button>
                    <button class="btn btn-sm" data-toggle="${u.id}" data-st="${u.status}">${u.status === 'aktif' ? 'Tutup' : 'Aktifkan'}</button>
                    <button class="btn btn-sm btn-danger" data-del="${u.id}">Hapus</button>
                  </td>
                </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:var(--muted)">Belum ada ujian.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;

    container.querySelector('#btnBaruUjian').onclick = () => renderFormUjian(null);
    container.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
      const u = (d.ujian || []).find(x => x.id === b.dataset.edit);
      if (u) renderFormUjian(u);
    });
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

  function renderFormUjian(existing) {
    const now = new Date();
    const defMulai = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const later = new Date(now.getTime() + 2 * 3600000 - now.getTimezoneOffset() * 60000);
    const defSelesai = later.toISOString().slice(0, 16);

    const allKelas = d.kelas || [];
    const allSiswa = (d.siswa || []).filter(s => s.status !== 'Nonaktif');
    const allSoal = d.soal || [];
    const allMapel = d.mapel || [];

    const kelasCounts = {};
    allSiswa.forEach(s => { kelasCounts[s.kelas_id] = (kelasCounts[s.kelas_id] || 0) + 1; });

    const u = existing ? {
      id: existing.id,
      judul: existing.judul || '',
      mapel_id: existing.mapel_id || (allMapel[0]?.id || ''),
      durasi_menit: existing.durasi_menit || 60,
      mulai: existing.mulai ? String(existing.mulai).slice(0, 16) : defMulai,
      selesai: existing.selesai ? String(existing.selesai).slice(0, 16) : defSelesai,
      kelas_ids: [...(existing.kelas_ids || [])],
      peserta_mode: (existing.peserta_ids && existing.peserta_ids.length) ? 'tertentu' : 'semua',
      peserta_ids: [...(existing.peserta_ids || [])],
      token_rotasi_menit: existing.token_rotasi_menit ?? 15,
      maks_pelanggaran: existing.maks_pelanggaran ?? 3,
      kkm: existing.kkm ?? 75,
      pembahasan_mode: existing.pembahasan_mode || 'tidak',
      tampilkan_nilai: existing.tampilkan_nilai !== false,
      batas_kkm: !!existing.batas_kkm,
      acak_soal: existing.acak_soal !== false,
      acak_opsi: existing.acak_opsi !== false,
      status: existing.status || 'aktif',
      soal_ids: (existing.soal || []).map(x => x.soal_id)
    } : {
      id: null,
      judul: '',
      mapel_id: allMapel[0]?.id || '',
      durasi_menit: 60,
      mulai: defMulai,
      selesai: defSelesai,
      kelas_ids: [],
      peserta_mode: 'semua',
      peserta_ids: [],
      token_rotasi_menit: 15,
      maks_pelanggaran: 3,
      kkm: 75,
      pembahasan_mode: 'tidak',
      tampilkan_nilai: false,
      batas_kkm: false,
      acak_soal: true,
      acak_opsi: true,
      status: 'aktif',
      soal_ids: []
    };

    const soalById = {};
    allSoal.forEach(q => { soalById[q.id] = q; });
    const kelasNameMap = {};
    allKelas.forEach(k => { kelasNameMap[k.id] = k.nama; });

    const sFilter = { q: '', tingkat: '', tipe: '', kesulitan: '', bab: '' };

    function getMapelSoal() {
      return u.mapel_id ? allSoal.filter(q => String(q.mapel_id) === String(u.mapel_id)) : allSoal;
    }

    function getFilteredSoal() {
      return getMapelSoal().filter(q => {
        if (sFilter.tingkat && String(q.tingkat || '') !== sFilter.tingkat) return false;
        if (sFilter.tipe && q.tipe !== sFilter.tipe) return false;
        if (sFilter.kesulitan && (q.kesulitan || '') !== sFilter.kesulitan) return false;
        if (sFilter.bab && String(q.bab || '') !== sFilter.bab) return false;
        if (sFilter.q) {
          const hay = (q.pertanyaan + ' ' + (q.bab || '')).toLowerCase();
          if (!hay.includes(sFilter.q.toLowerCase())) return false;
        }
        return true;
      });
    }

    container.innerHTML = `
      <div style="margin-bottom:12px">
        <button class="btn btn-sm" id="btnKembaliUjian">← Kembali</button>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Pengaturan Ujian</h3>
        <div class="field">
          <label>Judul ujian</label>
          <input id="fJudul" value="${esc(u.judul)}" placeholder="mis. Ulangan Harian Kimia Bab 1">
        </div>
        <div class="grid g-2">
          <div class="field">
            <label>Mata pelajaran</label>
            <select id="fMapel">
              ${allMapel.map(m => `<option value="${m.id}" ${u.mapel_id === m.id ? 'selected' : ''}>${esc(m.nama)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Durasi (menit)</label>
            <input id="fDurasi" type="number" min="1" value="${u.durasi_menit}">
          </div>
          <div class="field">
            <label>Dibuka mulai</label>
            <input id="fMulai" type="datetime-local" value="${esc(u.mulai)}">
          </div>
          <div class="field">
            <label>Ditutup pada</label>
            <input id="fSelesai" type="datetime-local" value="${esc(u.selesai)}">
            <small style="color:var(--muted)">Siswa yang mulai mendekati jam tutup mendapat sisa waktu sampai jam ini.</small>
          </div>
        </div>

        <div class="field">
          <label>Kelas peserta</label>
          <div id="kelasChips" style="display:flex;gap:8px;flex-wrap:wrap"></div>
        </div>

        <div class="field">
          <label>Peserta</label>
          <div style="display:inline-flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-sm ${u.peserta_mode === 'semua' ? 'btn-primary' : ''}" id="btnPesertaSemua">Semua siswa kelas terpilih</button>
            <button type="button" class="btn btn-sm ${u.peserta_mode === 'tertentu' ? 'btn-primary' : ''}" id="btnPesertaTertentu">Hanya siswa tertentu</button>
          </div>
          <small style="color:var(--muted)">Untuk remedial atau ujian susulan, pilih "Hanya siswa tertentu".</small>
          <div id="pesertaTertentuBox" class="${u.peserta_mode === 'tertentu' ? '' : 'hidden'}" style="margin-top:8px;border:1px solid var(--line);border-radius:10px;padding:12px;max-height:220px;overflow-y:auto"></div>
        </div>

        <div class="grid g-2">
          <div class="field">
            <label>Token berganti setiap</label>
            <select id="fRotasi">
              ${[0, 5, 10, 15, 30, 60].map(m => `<option value="${m}" ${Number(u.token_rotasi_menit) === m ? 'selected' : ''}>${m === 0 ? 'Tidak berganti' : m + ' menit'}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Kunci ujian setelah keluar halaman</label>
            <select id="fPelanggaran">
              ${[0, 1, 2, 3, 5, 10].map(n => `<option value="${n}" ${Number(u.maks_pelanggaran) === n ? 'selected' : ''}>${n === 0 ? 'Nonaktif (tidak dikunci)' : n + ' kali'}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>KKM</label>
            <input id="fKkm" type="number" min="0" max="100" value="${u.kkm}">
          </div>
          <div class="field">
            <label>Tampilkan pembahasan ke siswa</label>
            <select id="fPembahasan">
              <option value="tidak" ${u.pembahasan_mode === 'tidak' ? 'selected' : ''}>Tidak</option>
              <option value="ditutup" ${u.pembahasan_mode === 'ditutup' ? 'selected' : ''}>Setelah ujian ditutup</option>
              <option value="langsung" ${u.pembahasan_mode === 'langsung' ? 'selected' : ''}>Langsung setelah siswa selesai</option>
            </select>
            <small style="color:var(--muted)">Siswa melihat jawabannya, kunci, dan pembahasan di menu Riwayat.</small>
          </div>
        </div>

        <div style="border-top:1px solid var(--line);padding-top:12px;margin-top:4px;display:flex;flex-direction:column;gap:10px">
          <label style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;gap:12px">
            <span><b>Tampilkan nilai ke siswa</b><br><small style="color:var(--muted)">Nilai muncul setelah siswa selesai dan di menu Riwayat.</small></span>
            <input type="checkbox" id="fTampilNilai" ${u.tampilkan_nilai ? 'checked' : ''} style="width:18px;height:18px">
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;gap:12px">
            <span><b>Nilai maksimal = KKM</b><br><small style="color:var(--muted)">Aturan remedial: nilai siswa dibatasi setinggi KKM walau jawabannya lebih baik.</small></span>
            <input type="checkbox" id="fBatasKkm" ${u.batas_kkm ? 'checked' : ''} style="width:18px;height:18px">
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;gap:12px">
            <span><b>Acak urutan soal</b><br><small style="color:var(--muted)">Setiap siswa mendapat urutan soal yang berbeda.</small></span>
            <input type="checkbox" id="fAcakSoal" ${u.acak_soal ? 'checked' : ''} style="width:18px;height:18px">
          </label>
          <label style="display:flex;justify-content:space-between;align-items:center;cursor:pointer;gap:12px">
            <span><b>Acak urutan opsi</b><br><small style="color:var(--muted)">Mengacak pilihan jawaban pada soal pilihan ganda.</small></span>
            <input type="checkbox" id="fAcakOpsi" ${u.acak_opsi ? 'checked' : ''} style="width:18px;height:18px">
          </label>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
          <h3 style="margin:0">Soal Terpilih (<span id="terpilihCount">0</span>)</h3>
          <button type="button" class="btn btn-sm btn-danger" id="btnKosongkanSoal">Kosongkan</button>
        </div>
        <div id="terpilihList"></div>
      </div>

      <div class="card">
        <h3 style="margin-top:0">Ambil Acak per Kesulitan</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
          <div class="field" style="margin:0;flex:1;min-width:110px">
            <label>mudah (<span id="cntMudah">0</span> tersedia)</label>
            <input id="randMudah" type="number" min="0" value="0">
          </div>
          <div class="field" style="margin:0;flex:1;min-width:110px">
            <label>sedang (<span id="cntSedang">0</span> tersedia)</label>
            <input id="randSedang" type="number" min="0" value="0">
          </div>
          <div class="field" style="margin:0;flex:1;min-width:110px">
            <label>sulit (<span id="cntSulit">0</span> tersedia)</label>
            <input id="randSulit" type="number" min="0" value="0">
          </div>
          <button type="button" class="btn btn-primary" id="btnAmbilAcak">Ambil</button>
        </div>
        <small style="color:var(--muted);display:block;margin-top:8px">Mengikuti filter kelas/tipe/bab di bawah. Soal yang sudah terpilih tidak diambil lagi.</small>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
          <h3 style="margin:0">Bank Soal <span id="bankMapelLabel"></span> (<span id="bankTotalCount">0</span>)</h3>
          <button type="button" class="btn btn-sm" id="btnPilihTampil">Pilih semua yang tampil</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px" id="bankFilterBar">
          <input id="sfCari" placeholder="Cari soal..." style="flex:1;min-width:180px">
          <select id="sfTingkat" style="width:auto;min-width:125px"></select>
          <select id="sfTipe" style="width:auto;min-width:135px">
            <option value="">Semua tipe</option>
            ${Object.keys(TIPE_LABELS).map(t => `<option value="${t}">${esc(TIPE_LABELS[t])}</option>`).join('')}
          </select>
          <select id="sfKesulitan" style="width:auto;min-width:135px">
            <option value="">Semua kesulitan</option>
            <option value="mudah">Mudah</option>
            <option value="sedang">Sedang</option>
            <option value="sulit">Sulit</option>
          </select>
          <select id="sfBab" style="width:auto;min-width:140px"></select>
        </div>
        <div id="bankList" style="max-height:420px;overflow-y:auto;border:1px solid var(--line);border-radius:10px;padding:8px"></div>
      </div>

      <div class="card" style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
        <button type="button" class="btn" id="btnBatalUjian">Batal</button>
        <button type="button" class="btn btn-primary" id="btnSimpanUjian">${u.id ? 'Simpan Perubahan' : 'Simpan & Aktifkan'}</button>
      </div>
    `;

    function drawKelasChips() {
      const box = container.querySelector('#kelasChips');
      if (!allKelas.length) { box.innerHTML = '<small style="color:var(--muted)">Belum ada kelas.</small>'; return; }
      box.innerHTML = allKelas.map(k => {
        const aktif = u.kelas_ids.includes(k.id);
        return `<button type="button" class="btn btn-sm ${aktif ? 'btn-primary' : ''}" data-kchip="${k.id}">${esc(k.nama)} (${kelasCounts[k.id] || 0})</button>`;
      }).join('');
      box.querySelectorAll('[data-kchip]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.kchip;
          const idx = u.kelas_ids.indexOf(id);
          if (idx >= 0) u.kelas_ids.splice(idx, 1);
          else u.kelas_ids.push(id);
          drawKelasChips();
          drawPesertaTertentu();
        };
      });
    }

    function drawPesertaTertentu() {
      const box = container.querySelector('#pesertaTertentuBox');
      box.classList.toggle('hidden', u.peserta_mode !== 'tertentu');
      if (u.peserta_mode !== 'tertentu') return;
      if (!u.kelas_ids.length) {
        box.innerHTML = '<small style="color:var(--muted)">Pilih minimal satu kelas peserta di atas terlebih dahulu.</small>';
        return;
      }
      const list = allSiswa.filter(s => u.kelas_ids.includes(s.kelas_id))
        .sort((a, b) => (kelasNameMap[a.kelas_id] || '').localeCompare(kelasNameMap[b.kelas_id] || '') || a.nama.localeCompare(b.nama));
      if (!list.length) {
        box.innerHTML = '<small style="color:var(--muted)">Tidak ada siswa aktif di kelas terpilih.</small>';
        return;
      }
      box.innerHTML = list.map(s => {
        const chk = u.peserta_ids.includes(s.id);
        return `<label style="display:flex;align-items:center;gap:8px;padding:5px 2px;border-bottom:1px solid var(--line);cursor:pointer">
          <input type="checkbox" data-ps="${s.id}" ${chk ? 'checked' : ''} style="width:auto">
          <span><b>${esc(s.nama)}</b> <small style="color:var(--muted)">(${esc(s.nis)} · ${esc(kelasNameMap[s.kelas_id] || '-')})</small></span>
        </label>`;
      }).join('');
      box.querySelectorAll('[data-ps]').forEach(el => {
        el.onchange = () => {
          const id = el.dataset.ps;
          const idx = u.peserta_ids.indexOf(id);
          if (el.checked && idx < 0) u.peserta_ids.push(id);
          if (!el.checked && idx >= 0) u.peserta_ids.splice(idx, 1);
        };
      });
    }

    function syncFilterOptions() {
      const ms = getMapelSoal();
      const tktList = [...new Set(ms.map(q => String(q.tingkat || '').trim()).filter(Boolean))].sort();
      const babList = [...new Set(ms.map(q => String(q.bab || '').trim()).filter(Boolean))].sort();
      const elTkt = container.querySelector('#sfTingkat');
      const elBab = container.querySelector('#sfBab');
      elTkt.innerHTML = '<option value="">Semua kelas</option>' + tktList.map(k => `<option value="${esc(k)}" ${sFilter.tingkat === k ? 'selected' : ''}>Kelas ${esc(k)}</option>`).join('');
      elBab.innerHTML = '<option value="">Semua bab</option>' + babList.map(b => `<option value="${esc(b)}" ${sFilter.bab === b ? 'selected' : ''}>${esc(b)}</option>`).join('');
      container.querySelector('#bankMapelLabel').textContent = mapelMap[u.mapel_id] ? mapelMap[u.mapel_id] : '';
    }

    function drawTerpilih() {
      container.querySelector('#terpilihCount').textContent = u.soal_ids.length;
      const box = container.querySelector('#terpilihList');
      if (!u.soal_ids.length) {
        box.innerHTML = '<div style="text-align:center;color:var(--muted);padding:16px">Belum ada soal. Pilih dari bank soal di bawah, atau ambil acak.</div>';
        return;
      }
      box.innerHTML = u.soal_ids.map((id, i) => {
        const q = soalById[id];
        if (!q) return '';
        return `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)">
          <div>
            <b>#${i + 1}</b> ${esc(q.pertanyaan).slice(0, 120)}${q.pertanyaan.length > 120 ? '...' : ''}
            <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap">
              <span class="badge b-pri">${esc(TIPE_LABELS[q.tipe] || q.tipe)}</span>
              <span class="badge ${q.kesulitan === 'mudah' ? 'b-ok' : q.kesulitan === 'sulit' ? 'b-err' : 'b-warn'}">${esc(q.kesulitan || 'sedang')}</span>
              ${q.bab ? `<span class="badge" style="background:var(--surface-2)">${esc(q.bab)}</span>` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-danger" data-rm="${id}">✕</button>
        </div>`;
      }).join('');
      renderMath(box);
      box.querySelectorAll('[data-rm]').forEach(btn => {
        btn.onclick = () => {
          u.soal_ids = u.soal_ids.filter(x => x !== btn.dataset.rm);
          drawTerpilih();
          drawBank();
        };
      });
    }

    function drawBank() {
      const list = getFilteredSoal();
      container.querySelector('#bankTotalCount').textContent = list.length;

      const avail = list.filter(q => !u.soal_ids.includes(q.id));
      container.querySelector('#cntMudah').textContent = avail.filter(q => (q.kesulitan || 'sedang') === 'mudah').length;
      container.querySelector('#cntSedang').textContent = avail.filter(q => (q.kesulitan || 'sedang') === 'sedang').length;
      container.querySelector('#cntSulit').textContent = avail.filter(q => (q.kesulitan || 'sedang') === 'sulit').length;

      const box = container.querySelector('#bankList');
      if (!list.length) {
        box.innerHTML = '<div style="text-align:center;color:var(--muted);padding:18px">Tidak ada soal yang sesuai filter.</div>';
        return;
      }
      box.innerHTML = list.map(q => {
        const checked = u.soal_ids.includes(q.id);
        return `<label style="display:flex;align-items:flex-start;gap:10px;padding:10px;border-bottom:1px solid var(--line);cursor:pointer">
          <input type="checkbox" data-sq="${q.id}" ${checked ? 'checked' : ''} style="width:auto;margin-top:4px">
          <div style="flex:1">
            <div>${esc(q.pertanyaan).slice(0, 180)}${q.pertanyaan.length > 180 ? '...' : ''}</div>
            <div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap">
              <span class="badge b-pri">${esc(TIPE_LABELS[q.tipe] || q.tipe)}</span>
              <span class="badge ${q.kesulitan === 'mudah' ? 'b-ok' : q.kesulitan === 'sulit' ? 'b-err' : 'b-warn'}">${esc(q.kesulitan || 'sedang')}</span>
              ${q.tingkat ? `<span class="badge" style="background:var(--surface-2)">Kls ${esc(q.tingkat)}</span>` : ''}
              ${q.bab ? `<span class="badge" style="background:var(--surface-2)">${esc(q.bab)}</span>` : ''}
            </div>
          </div>
        </label>`;
      }).join('');
      renderMath(box);

      box.querySelectorAll('[data-sq]').forEach(el => {
        el.onchange = () => {
          const id = el.dataset.sq;
          if (el.checked && !u.soal_ids.includes(id)) u.soal_ids.push(id);
          if (!el.checked) u.soal_ids = u.soal_ids.filter(x => x !== id);
          drawTerpilih();
          const av = getFilteredSoal().filter(q => !u.soal_ids.includes(q.id));
          container.querySelector('#cntMudah').textContent = av.filter(q => (q.kesulitan || 'sedang') === 'mudah').length;
          container.querySelector('#cntSedang').textContent = av.filter(q => (q.kesulitan || 'sedang') === 'sedang').length;
          container.querySelector('#cntSulit').textContent = av.filter(q => (q.kesulitan || 'sedang') === 'sulit').length;
        };
      });
    }

    container.querySelector('#btnKembaliUjian').onclick = renderList;
    container.querySelector('#btnBatalUjian').onclick = renderList;

    container.querySelector('#fMapel').onchange = (e) => {
      u.mapel_id = e.target.value;
      sFilter.tingkat = ''; sFilter.bab = '';
      syncFilterOptions();
      drawBank();
    };

    container.querySelector('#btnPesertaSemua').onclick = () => {
      u.peserta_mode = 'semua';
      container.querySelector('#btnPesertaSemua').classList.add('btn-primary');
      container.querySelector('#btnPesertaTertentu').classList.remove('btn-primary');
      drawPesertaTertentu();
    };
    container.querySelector('#btnPesertaTertentu').onclick = () => {
      u.peserta_mode = 'tertentu';
      container.querySelector('#btnPesertaTertentu').classList.add('btn-primary');
      container.querySelector('#btnPesertaSemua').classList.remove('btn-primary');
      drawPesertaTertentu();
    };

    container.querySelector('#btnKosongkanSoal').onclick = () => {
      if (!u.soal_ids.length) return;
      if (!confirm('Kosongkan semua soal terpilih?')) return;
      u.soal_ids = [];
      drawTerpilih();
      drawBank();
    };

    container.querySelector('#btnPilihTampil').onclick = () => {
      let tambah = 0;
      getFilteredSoal().forEach(q => {
        if (!u.soal_ids.includes(q.id)) { u.soal_ids.push(q.id); tambah++; }
      });
      drawTerpilih();
      drawBank();
      toast(tambah ? `${tambah} soal ditambahkan.` : 'Semua soal yang tampil sudah terpilih.', 'ok');
    };

    container.querySelector('#btnAmbilAcak').onclick = () => {
      const avail = getFilteredSoal().filter(q => !u.soal_ids.includes(q.id));
      const pick = (arr, n) => {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy.slice(0, Math.max(0, n));
      };
      const nM = Number(container.querySelector('#randMudah').value) || 0;
      const nS = Number(container.querySelector('#randSedang').value) || 0;
      const nL = Number(container.querySelector('#randSulit').value) || 0;
      const picked = [
        ...pick(avail.filter(q => (q.kesulitan || 'sedang') === 'mudah'), nM),
        ...pick(avail.filter(q => (q.kesulitan || 'sedang') === 'sedang'), nS),
        ...pick(avail.filter(q => (q.kesulitan || 'sedang') === 'sulit'), nL)
      ];
      if (!picked.length) return toast('Tidak ada soal baru yang bisa diambil.', 'err');
      picked.forEach(q => u.soal_ids.push(q.id));
      drawTerpilih();
      drawBank();
      toast(`${picked.length} soal acak ditambahkan.`, 'ok');
    };

    const bindSF = (id, key) => {
      const el = container.querySelector(id);
      el.oninput = el.onchange = () => { sFilter[key] = el.value.trim(); drawBank(); };
    };
    bindSF('#sfCari', 'q');
    bindSF('#sfTingkat', 'tingkat');
    bindSF('#sfTipe', 'tipe');
    bindSF('#sfKesulitan', 'kesulitan');
    bindSF('#sfBab', 'bab');

    container.querySelector('#btnSimpanUjian').onclick = async () => {
      const judul = container.querySelector('#fJudul').value.trim();
      if (!judul) return toast('Judul ujian wajib diisi.', 'err');
      if (!u.kelas_ids.length) return toast('Pilih minimal satu kelas peserta.', 'err');
      if (u.peserta_mode === 'tertentu' && !u.peserta_ids.length) return toast('Pilih minimal satu siswa tertentu.', 'err');
      if (!u.soal_ids.length) return toast('Pilih minimal satu soal.', 'err');

      const soalList = u.soal_ids.map(id => {
        const q = soalById[id];
        return { soal_id: id, bobot: Number(q?.skor_maks || 1) };
      });

      const btn = container.querySelector('#btnSimpanUjian');
      btn.disabled = true;
      try {
        await api('saveUjian', state.token, {
          id: u.id || undefined,
          judul,
          mapel_id: container.querySelector('#fMapel').value,
          kelas_ids: u.kelas_ids,
          peserta_ids: u.peserta_mode === 'tertentu' ? u.peserta_ids : [],
          mulai: container.querySelector('#fMulai').value,
          selesai: container.querySelector('#fSelesai').value,
          durasi_menit: Number(container.querySelector('#fDurasi').value) || 60,
          token_rotasi_menit: Number(container.querySelector('#fRotasi').value) || 0,
          maks_pelanggaran: Number(container.querySelector('#fPelanggaran').value) || 0,
          kkm: Number(container.querySelector('#fKkm').value) || 75,
          pembahasan_mode: container.querySelector('#fPembahasan').value,
          tampilkan_nilai: container.querySelector('#fTampilNilai').checked,
          batas_kkm: container.querySelector('#fBatasKkm').checked,
          acak_soal: container.querySelector('#fAcakSoal').checked,
          acak_opsi: container.querySelector('#fAcakOpsi').checked,
          status: u.status || 'aktif'
        }, soalList);
        toast(u.id ? 'Perubahan ujian tersimpan.' : 'Ujian berhasil dibuat & diaktifkan.', 'ok');
        await reload();
      } catch (err) {
        toast(err.message, 'err');
        btn.disabled = false;
      }
    };

    drawKelasChips();
    drawPesertaTertentu();
    syncFilterOptions();
    drawTerpilih();
    drawBank();
  }

  renderList();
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
