// Doctor (2D): emergency-room triage at Hospital Tung Shin (OSM way w24581947, emergency=yes).
// Friendly game, not medical advice. Patients wait in a queue; red ones must go first.
import { el } from '../../game/ui.js';
import { TOOLS, GIVE, DISPO, URG, shiftPlan, pickCases, stitchScore, needleScore, cprScore, giveScore, patientScore, shiftResult } from './logic.js';

export const meta = { id: 'doctor', title: 'ER Doctor', icon: '🩺', kind: '2d', difficulty: 2, minLevel: 1, payRange: [10, 60],
  place: { name: 'Hospital Tung Shin (emergency)', x: -854.9, z: 1286.5, osmId: 'w24581947' } };

const COL = { red: '#ff6b5e', yellow: '#ffc233', green: '#4fd18b' }, LAB = { red: 'URGENT', yellow: 'SOON', green: 'CAN WAIT' };

export async function play(ctx){
  const { root, level, rng, audio } = ctx;
  const cases = await fetch('./jobs/doctor/cases.json').then(r => r.json());
  const plan = shiftPlan(level), list = pickCases(cases, plan.patients, rng);
  const S = { t: 0, arrived: 0, queue: [], scores: [], orderFaults: 0, deteriorated: 0, cur: null, paused: false, over: false, mg: null };
  root.style.cssText += ';font-family:system-ui,sans-serif;color:#f4f1e8;overflow:auto'; root.replaceChildren();
  const wrap = el('div', { style: 'max-width:900px;margin:0 auto;padding:12px;min-height:100%;box-sizing:border-box' }); root.append(wrap);
  const bar = el('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-weight:800' });
  const timeEl = el('span'), seenEl = el('span'), pauseBtn = el('button', { class: 'g-go sec', onclick: () => setPause(true) }, '⏸ Pause (Esc)');
  bar.append(el('span', {}, '🏥 ' + meta.place.name.replace(' (emergency)', '') + ' ER'), seenEl, timeEl, pauseBtn); wrap.append(bar);
  const body = el('div'); wrap.append(body);
  const pauseCard = el('div', { class: 'g-ov g-ui', style: 'z-index:60' }, el('div', { class: 'g-card', style: 'width:min(320px,90vw);text-align:center' }, el('h3', {}, 'Paused'),
    el('div', { class: 'g-row' }, el('button', { class: 'g-go', onclick: () => setPause(false) }, 'Resume'), el('button', { class: 'g-go sec', onclick: () => endShift(true) }, 'End shift')))); root.append(pauseCard);
  const setPause = v => { S.paused = v; pauseCard.style.display = v ? 'flex' : 'none'; };
  const kd = e => { if (e.code === 'Escape') setPause(!S.paused); }; addEventListener('keydown', kd);
  let resolve; const done = new Promise(r => { resolve = r; });

  // ---------- title card
  body.append(el('div', { class: 'g-card', style: 'text-align:center;margin-top:8vh' }, el('h3', { style: 'font-size:26px' }, '🩺 ER Doctor'),
    el('p', {}, `Level ${level}. ${plan.patients} patients will arrive. See URGENT (red) patients first. Examine, diagnose, treat, then decide where they go.`),
    el('small', {}, 'This is a game, not medical advice.'), el('div', { style: 'margin-top:14px' }, el('button', { class: 'g-go', id: 'dStart', onclick: begin }, 'Start shift'))));

  function begin(){ S.started = true; audio.click(); showQueue(); tick(); }
  const pat = (c, i) => ({ c, id: i, arrive: S.t, wait: 0, status: 'waiting' });
  function arrivals(){ while (S.arrived < list.length && S.t >= (S.arrived < 2 ? 0 : (S.arrived - 1) * plan.arriveEvery)){ S.queue.push(pat(list[S.arrived], S.arrived)); S.arrived++; if (S.t > 0) audio.tone(660, 0.12, 'triangle', 0.15); } }

  // ---------- waiting room
  function showQueue(force = true){
    const wait = S.queue.filter(p => p.status === 'waiting'), sig = wait.map(p => p.c.id).join();
    if (!force && S.sig === sig && !S.cur){ for (const p of wait){ const i = body.querySelector(`.dpat[data-id="${p.c.id}"] .g-bar i`); if (i){ const l = Math.max(0, 1 - p.wait / plan.redPatience); i.style.width = l * 100 + '%'; i.style.background = l < 0.3 ? 'var(--g-bad)' : 'var(--g-acc)'; } } return; }
    S.sig = sig; S.cur = null; S.mg = null; body.replaceChildren();
    const head = el('h3', { style: 'margin:4px 0' }, `Waiting room (${wait.length})`); body.append(head);
    if (!wait.length) body.append(el('div', { class: 'g-card' }, S.arrived < list.length ? 'No one waiting. The next patient arrives soon...' : 'All patients seen.'));
    for (const p of wait.sort((a, b) => URG[a.c.urgency] - URG[b.c.urgency] || a.arrive - b.arrive)){
      const left = Math.max(0, 1 - p.wait / plan.redPatience), card = el('div', { class: 'g-card dpat', 'data-id': p.c.id, style: `border-color:${COL[p.c.urgency]};cursor:pointer`, onclick: () => choose(p) },
        el('div', { class: 'g-row' }, el('b', {}, `${p.c.name}, ${p.c.age}`), el('b', { style: `color:${COL[p.c.urgency]}` }, LAB[p.c.urgency])), el('div', {}, p.c.complaint),
        el('small', {}, `❤ ${p.c.vitals.hr}  🩸 ${p.c.vitals.bp}  🌡 ${p.c.vitals.temp}°C  O₂ ${p.c.vitals.spo2}%`));
      if (p.c.urgency === 'red') card.append(el('div', { class: 'g-bar', style: 'margin-top:6px' }, el('i', { style: `width:${left * 100}%;background:${left < 0.3 ? 'var(--g-bad)' : 'var(--g-acc)'}` })));
      body.append(card);
    }
  }
  function choose(p){
    if (S.paused || S.cur) return; const worse = S.queue.some(q => q !== p && q.status === 'waiting' && URG[q.c.urgency] < URG[p.c.urgency]);
    if (worse){ S.orderFaults++; audio.bad(); ctx.game.toast('A more urgent patient is still waiting!', 2200); }
    p.status = 'active'; p.t0 = S.t; p.clues = {}; p.diag = null; S.cur = p; audio.click(); showExam(p);
  }

  // ---------- exam: tools -> diagnosis
  function showExam(p){
    body.replaceChildren(); const c = p.c;
    body.append(el('div', { class: 'g-card', style: `border-color:${COL[c.urgency]}` }, el('div', { class: 'g-row' }, el('b', { style: 'font-size:20px' }, `${c.name}, ${c.age}`), el('b', { style: `color:${COL[c.urgency]}` }, LAB[c.urgency])), el('p', {}, c.complaint),
      el('div', { class: 'g-row', style: 'font-size:18px;font-weight:800' }, el('span', {}, `❤ ${c.vitals.hr} bpm`), el('span', {}, `🩸 ${c.vitals.bp}`), el('span', {}, `🌡 ${c.vitals.temp}°C`), el('span', {}, `O₂ ${c.vitals.spo2}%`))));
    const tools = el('div', { class: 'g-card' }, el('h3', {}, 'Examine (each test takes time)')); const row = el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' });
    for (const t of TOOLS){ const b = el('button', { class: 'g-go sec dtool', 'data-tool': t.id, onclick: () => useTool(p, t, b) }, `${t.icon} ${t.label} (${Math.round(t.secs * 0.5)}s)`); if (p.clues[t.id]) b.disabled = true; row.append(b); }
    tools.append(row, el('div', { id: 'dClues', style: 'margin-top:8px' }, ...Object.entries(p.clues).map(([k, v]) => el('div', {}, `${TOOLS.find(t => t.id === k).icon} ${v}`)))); body.append(tools);
    const dg = el('div', { class: 'g-card' }, el('h3', {}, 'Diagnosis')); c.options.forEach((o, i) => dg.append(el('button', { class: 'g-go sec ddiag', style: 'display:block;width:100%;margin:6px 0;text-align:left', 'data-i': i, onclick: () => diagnose(p, i) }, o))); body.append(dg);
  }
  function useTool(p, t, btn){
    if (S.paused || p.busy) return; p.busy = true; btn.disabled = true; audio.click(); const secs = t.secs * 0.5, t0 = S.t; btn.textContent = `${t.icon} working...`;
    const iv = setInterval(() => { if (S.paused) return; if (S.t - t0 >= secs || S.over){ clearInterval(iv); p.busy = false; p.clues[t.id] = p.c.clues[t.id]; if (S.cur === p) showExam(p); audio.tone(880, 0.08, 'triangle', 0.15); } }, 100);
  }
  function diagnose(p, i){
    if (S.paused || p.busy) return; p.diag = i; if (i === p.c.answer) audio.good(); else audio.bad();
    const ok = i === p.c.answer; ctx.game.toast(ok ? 'Correct diagnosis!' : 'Hmm, that was not it. Treat anyway.', 1800); startTreat(p);
  }

  // ---------- treatment mini-games (canvas)
  function startTreat(p){
    const tr = p.c.treat; body.replaceChildren();
    const cv = el('canvas', { style: 'width:100%;height:min(60vh,420px);background:#0f1b29;border-radius:14px;touch-action:none;display:block' }), info = el('div', { class: 'g-card', style: 'text-align:center' }); body.append(info, cv);
    const W = Math.min(root.clientWidth - 24, 876) || 700, H = Math.min(innerHeight * 0.6, 420); cv.width = W; cv.height = H; const x = cv.getContext('2d');
    const finish = score => { p.treat = score; S.mg = null; cv.remove(); showDispo(p); };
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    if (tr.type === 'medicine'){
      info.replaceChildren(el('h3', {}, 'Choose the right treatment'), el('small', {}, p.c.tip.length ? 'Think about the diagnosis.' : ''));
      cv.remove(); for (const [id, label] of Object.entries(GIVE)) info.append(el('button', { class: 'g-go sec dgive', 'data-give': id, style: 'margin:6px', onclick: () => { const s = giveScore(p.c, id); (s >= 100 ? audio.good : audio.bad).call(audio); finish(s); } }, label)); return;
    }
    if (tr.type === 'stitches'){
      info.replaceChildren(el('h3', {}, '🪡 Stitches'), el('small', {}, 'Drag along the dotted line from left to right.'));
      const n = 60, amp = H * 0.18, path = Array.from({ length: n }, (_, i) => [W * 0.1 + (W * 0.8) * i / (n - 1) * tr.len / tr.len, H * 0.5 + Math.sin(i / 7 * tr.len) * amp]); let trace = [], drag = false;
      S.mg = { type: 'stitches', path, canvas: cv, W, H };
      const draw = () => { if (S.mg?.type !== 'stitches') return; x.clearRect(0, 0, W, H); x.fillStyle = '#e8b69a'; x.fillRect(0, H * 0.25, W, H * 0.5); x.strokeStyle = '#7a1e1e'; x.lineWidth = 10; x.beginPath(); path.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke();
        x.setLineDash([6, 8]); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); x.setLineDash([]); x.strokeStyle = '#1b3a8a'; x.lineWidth = 4; x.beginPath(); trace.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); requestAnimationFrame(draw); }; draw();
      cv.onpointerdown = e => { drag = true; trace = [pos(e)]; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (drag) trace.push(pos(e)); };
      cv.onpointerup = () => { if (!drag) return; drag = false; const s = stitchScore(path, trace, Math.max(18, H * 0.05)); audio[s >= 70 ? 'good' : 'bad'](); finish(s); }; return;
    }
    if (tr.type === 'injection'){
      info.replaceChildren(el('h3', {}, '💉 Injection'), el('small', {}, 'Tap, click or press Space when the needle is in the green zone.'));
      const c0 = 0.25 + rng() * 0.5, hw = Math.max(0.05, 0.11 - level * 0.007), speed = 0.9 + level * 0.12; let ph = 0, stopped = false;
      const cur = () => 0.5 + 0.5 * Math.sin(ph); S.mg = { type: 'injection', c: c0, hw, pos: cur, stop: () => stop() };
      const stop = () => { if (stopped || S.paused) return; stopped = true; const s = needleScore(cur(), c0, hw); audio[s >= 70 ? 'good' : 'bad'](); removeEventListener('keydown', key); setTimeout(() => finish(s), 500); };
      const key = e => { if (e.code === 'Space'){ e.preventDefault(); stop(); } }; addEventListener('keydown', key); cv.onpointerdown = stop;
      let last = performance.now(); const draw = now => { if (S.mg?.type !== 'injection') return; if (!stopped && !S.paused) ph += (now - last) / 1000 * speed * 4; last = now; x.clearRect(0, 0, W, H); const bx = W * 0.1, bw = W * 0.8, by = H * 0.45;
        x.fillStyle = '#26384d'; x.fillRect(bx, by, bw, 36); x.fillStyle = '#4fd18b'; x.fillRect(bx + (c0 - hw) * bw, by, hw * 2 * bw, 36); const nx = bx + cur() * bw; x.fillStyle = '#fff'; x.fillRect(nx - 3, by - 24, 6, 84); x.fillStyle = '#ffc233'; x.beginPath(); x.moveTo(nx - 12, by - 24); x.lineTo(nx + 12, by - 24); x.lineTo(nx, by - 2); x.fill(); requestAnimationFrame(draw); }; requestAnimationFrame(draw); return;
    }
    if (tr.type === 'cpr'){
      info.replaceChildren(el('h3', {}, '❤ CPR'), el('small', {}, 'Tap with the beat: about 110 per minute. 10 compressions.'));
      const taps = []; let beat = 0, flash = 0; const need = 10; S.mg = { type: 'cpr', taps, tap: () => tap() };
      const tap = () => { if (S.paused || taps.length >= need) return; taps.push(performance.now() / 1000); flash = 1; audio.thud(); if (taps.length >= need){ const s = cprScore(taps, need); audio[s >= 70 ? 'good' : 'bad'](); setTimeout(() => { removeEventListener('keydown', key); finish(s); }, 600); } };
      const key = e => { if (e.code === 'Space'){ e.preventDefault(); tap(); } }; addEventListener('keydown', key); cv.onpointerdown = tap;
      let last = performance.now(); const draw = now => { if (S.mg?.type !== 'cpr') return; const dt = (now - last) / 1000; last = now; if (!S.paused) beat += dt * (110 / 60) * 2 * Math.PI; flash = Math.max(0, flash - dt * 6); x.clearRect(0, 0, W, H);
        const r = 60 + 26 * (0.5 + 0.5 * Math.sin(beat)); x.strokeStyle = '#ffc233'; x.lineWidth = 6; x.beginPath(); x.arc(W / 2, H / 2, r, 0, 7); x.stroke(); x.fillStyle = flash > 0 ? '#ff6b5e' : '#c0392b'; x.beginPath(); x.arc(W / 2, H / 2, 54 - flash * 10, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.font = 'bold 28px system-ui'; x.textAlign = 'center'; x.fillText(`${taps.length}/${need}`, W / 2, H / 2 + 10); requestAnimationFrame(draw); }; requestAnimationFrame(draw);
    }
  }

  // ---------- disposition
  function showDispo(p){
    S.mg = null; body.replaceChildren(); body.append(el('div', { class: 'g-card' }, el('h3', {}, `Where should ${p.c.name} go?`), ...DISPO.map(d => el('button', { class: 'g-go ddispo', 'data-d': d.id, style: 'margin:6px', onclick: () => discharge(p, d.id) }, d.label))));
  }
  function discharge(p, d){
    p.dispo = d; p.status = 'done'; const secs = S.t - p.t0, score = patientScore(p.c, { diag: p.diag, treat: p.treat, dispo: d, secs, par: 60 }); S.scores.push(score); audio.coin();
    body.replaceChildren(el('div', { class: 'g-card', style: 'text-align:center' }, el('h3', {}, `${p.c.name}: ${score}/100`), el('div', {}, p.diag === p.c.answer ? '✅ Diagnosis correct' : `❌ It was: ${p.c.options[p.c.answer]}`), el('div', {}, d === p.c.dispo ? '✅ Right place' : `❌ Better: ${DISPO.find(x => x.id === p.c.dispo).label}`),
      el('p', { style: 'color:var(--g-dim)' }, '💡 ' + p.c.tip), el('button', { class: 'g-go', id: 'dNext', onclick: () => { S.cur = null; checkEnd() || showQueue(); } }, 'Next patient')));
  }

  // ---------- clock
  function checkEnd(){ if (S.arrived >= list.length && !S.queue.some(p => p.status === 'waiting' || p.status === 'active')){ endShift(false); return true; } return false; }
  let last = performance.now(), qTick = 0;
  function tick(){
    if (S.over) return; const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
    if (!S.paused){
      S.t += dt; arrivals();
      for (const p of S.queue) if (p.status === 'waiting'){ p.wait += dt; if (p.c.urgency === 'red' && p.wait > plan.redPatience){ p.status = 'lost'; S.deteriorated++; S.scores.push(0); audio.bad(); ctx.game.toast(`${p.c.name} got worse while waiting!`, 2500); if (!S.cur && !body.querySelector('#dNext')) showQueue(); } }
      qTick += dt; if (qTick > 0.5 && !S.cur && S.started && body.querySelector('.dpat, .g-card')){ qTick = 0; if (!body.querySelector('#dNext, .ddispo, .dgive, canvas')) showQueue(false); }
      if (S.t >= plan.limit) { endShift(false); return; }
      if (S.started && !S.cur) checkEnd();
    }
    const left = Math.max(0, plan.limit - S.t); timeEl.textContent = `⏱ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; seenEl.textContent = `Seen ${S.queue.filter(p => p.status === 'done').length}/${list.length}`;
    if (!S.over) requestAnimationFrame(tick);
  }
  function endShift(early){
    if (S.over) return; S.over = true; S.mg = null; const r = shiftResult({ scores: S.scores.filter((_, i) => true), planned: list.length, orderFaults: S.orderFaults, deteriorated: S.deteriorated, level });
    const seen = S.queue.filter(p => p.status === 'done').length; r.stars = seen ? r.stars : 0; resolve({ pay: r.pay, tips: r.tips, xp: r.xp, stars: r.stars, notes: early ? 'Shift ended early. ' + r.notes : r.notes });
  }

  window.__job = { S, list, plan, state: () => ({ queue: S.queue.map(p => ({ id: p.c.id, st: p.status, u: p.c.urgency })), cur: S.cur && { id: S.cur.c.id, answer: S.cur.c.answer, treat: S.cur.c.treat, dispo: S.cur.c.dispo, clues: Object.keys(S.cur.clues) }, mg: S.mg && S.mg.type, t: S.t, over: S.over, scores: S.scores, faults: S.orderFaults, lost: S.deteriorated }) };
  const result = await done;
  removeEventListener('keydown', kd); window.__job = null; return result;
}
