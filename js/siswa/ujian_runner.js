/**
 * siswa/ujian_runner.js - Halaman pengerjaan ujian siswa + auto-sync
 */
import { api } from '../api.js';
import { state } from '../state.js';
import { esc, toast, fmtMs, renderMath, getDeviceId } from '../utils.js';

export function renderExamRunner(root, payload, onFinish) {
  let idx = 0;
  const soal = payload.soal || [];
  const stimulus = payload.stimulus || {};
  const jawaban = payload.jawaban || {};
  let sisaMs = payload.sesi.sisa_ms || 0;
  const syncSec = Math.max(30, Number((state.data.settings || {}).interval_sinkron || 60));

  const saveLocal = (qId, val) => { jawaban[qId] = { v: val }; };
  const syncServer = () => api('simpanJawaban', state.token, payload.sesi.id, jawaban, getDeviceId()).catch(() => {});

  const timerInt = setInterval(() => {
    sisaMs = Math.max(0, sisaMs - 1000);
    const el = root.querySelector('#exTimer');
    if (el) el.textContent = fmtMs(sisaMs);
    if (sisaMs <= 0) submitExam(true);
  }, 1000);

  const syncInt = setInterval(syncServer, syncSec * 1000);

  const cleanup = () => { clearInterval(timerInt); clearInterval(syncInt); };

  async function submitExam(force = false) {
    if (!force && !confirm('Kumpulkan seluruh jawaban sekarang?')) return;
    cleanup();
    try {
      const res = await api('selesaiUjian', state.token, payload.sesi.id, jawaban, getDeviceId());
      toast(res.tampil ? `Ujian selesai! Nilai Anda: ${res.nilai}` : 'Ujian berhasil dikumpulkan.', 'ok');
      onFinish();
    } catch (e) {
      toast(e.message, 'err');
    }
  }

  function draw() {
    const q = soal[idx];
    if (!q) return;
    const stim = q.stimulus_id ? stimulus[q.stimulus_id] : null;
    const curVal = jawaban[q.id] ? jawaban[q.id].v : null;

    let inputHtml = '';
    if (q.tipe === 'pg') {
      inputHtml = (q.opsi || []).map((o, i) => `
        <div class="opsi-item ${Number(curVal) === i ? 'sel' : ''}" data-pg="${i}">
          <b>${String.fromCharCode(65 + i)}.</b> <div>${esc(o)}</div>
        </div>`).join('');
    } else if (q.tipe === 'bs') {
      inputHtml = `
        <div class="opsi-item ${curVal === true ? 'sel' : ''}" data-bs="true"><b>Benar</b></div>
        <div class="opsi-item ${curVal === false ? 'sel' : ''}" data-bs="false"><b>Salah</b></div>`;
    } else if (q.tipe === 'isian') {
      inputHtml = `<div class="field"><label>Jawaban Singkat</label><input id="inFree" value="${esc(curVal || '')}" placeholder="Ketik jawaban Anda..."></div>`;
    } else {
      inputHtml = `<div class="field"><label>Jawaban</label><textarea id="inFree" placeholder="Tulis jawaban Anda...">${esc(curVal || '')}</textarea></div>`;
    }

    root.innerHTML = `
      <div class="exam-top">
        <div>
          <b>${esc(payload.sesi.judul)}</b>
          <div style="font-size:12px;color:var(--muted)">Soal ${idx + 1} dari ${soal.length} · ${esc(payload.sesi.mapel)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <div class="timer" id="exTimer">${fmtMs(sisaMs)}</div>
          <button class="btn btn-primary btn-sm" id="btnKumpul">Kumpulkan</button>
        </div>
      </div>
      <div class="main" style="max-width:960px">
        <div class="card">
          ${stim ? `<div style="background:var(--surface-2);padding:12px;border-radius:9px;margin-bottom:14px;border-left:4px solid var(--primary)"><b>${esc(stim.judul || 'Stimulus')}</b><div>${esc(stim.teks)}</div></div>` : ''}
          <div style="font-size:15.5px;line-height:1.6;margin-bottom:14px">${esc(q.pertanyaan)}</div>
          ${q.gambar_url ? `<img src="${esc(q.gambar_url)}" style="max-width:100%;border-radius:10px;margin-bottom:14px" alt="Gambar soal">` : ''}
          <div>${inputHtml}</div>
          <div style="display:flex;justify-content:space-between;margin-top:16px">
            <button class="btn" id="btnPrev" ${idx === 0 ? 'disabled' : ''}>← Sebelumnya</button>
            <button class="btn btn-primary" id="btnNext" ${idx === soal.length - 1 ? 'disabled' : ''}>Berikutnya →</button>
          </div>
        </div>
        <div class="card">
          <div style="font-size:12.5px;color:var(--muted);margin-bottom:8px">Navigasi Nomor</div>
          <div class="num-grid">
            ${soal.map((s, i) => `<button class="num-btn ${jawaban[s.id] && jawaban[s.id].v !== null && jawaban[s.id].v !== '' ? 'done' : ''} ${i === idx ? 'cur' : ''}" data-go="${i}">${i + 1}</button>`).join('')}
          </div>
        </div>
      </div>`;

    renderMath(root);

    root.querySelectorAll('[data-pg]').forEach(el => el.onclick = () => { saveLocal(q.id, Number(el.dataset.pg)); draw(); });
    root.querySelectorAll('[data-bs]').forEach(el => el.onclick = () => { saveLocal(q.id, el.dataset.bs === 'true'); draw(); });
    const inFree = root.querySelector('#inFree');
    if (inFree) inFree.oninput = () => saveLocal(q.id, inFree.value);
    root.querySelector('#btnPrev').onclick = () => { if (idx > 0) { idx--; draw(); } };
    root.querySelector('#btnNext').onclick = () => { if (idx < soal.length - 1) { idx++; draw(); } };
    root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { idx = Number(b.dataset.go); draw(); });
    root.querySelector('#btnKumpul').onclick = () => submitExam(false);
  }

  draw();
}
