// The phone: Jobs, Map, Wallet, Profile. Works with touch, mouse and keyboard (P toggles, Esc closes, 1-4 switch apps).
import { el, rm } from './ui.js';
import { buildMap } from './mapview.js';
import { levelFromXp, ACHIEVEMENTS } from './state.js';

export class Phone {
  constructor(game){
    this.g = game; this.tab = 'jobs'; this.open = false; this.mapZoom = 1;
    this.ov = el('div', { class: 'g-ov g-ui', id: 'gPhoneOv' });
    this.screen = el('div', { class: 'screen' }); this.clock = el('span'); this.bat = el('span', {}, '▮▮▮▯ 5G');
    this.tabs = ['jobs', 'map', 'wallet', 'profile'].map((t, i) => el('button', { onclick: () => this.show(t), 'data-tab': t }, ['💼 Jobs', '🗺 Map', '💰 Wallet', '👤 Profile'][i]));
    const phone = el('div', { id: 'gPhone', role: 'dialog', 'aria-label': 'Phone' }, el('div', { class: 'bar' }, this.clock, this.bat), this.screen, el('div', { class: 'tabs' }, this.tabs));
    this.ov.append(phone); this.ov.addEventListener('pointerdown', e => { if (e.target === this.ov) this.close(); });
    document.body.append(this.ov);
    addEventListener('keydown', e => {
      if (!this.open) return;
      if (e.code === 'Escape' || e.code === 'KeyP'){ e.preventDefault(); this.close(); }
      const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (n >= 0) this.show(['jobs', 'map', 'wallet', 'profile'][n]);
    });
  }
  toggle(){ this.open ? this.close() : this.show(this.tab, true); }
  show(tab, opening){
    this.tab = tab; if (opening || !this.open){ this.open = true; this.ov.style.display = 'flex'; this.g.audio.open(); this.g.player.frozen = true; }
    this.tabs.forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    const d = new Date(); this.clock.textContent = d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
    this.screen.replaceChildren(this['render_' + tab]());
  }
  close(){ if (!this.open) return; this.open = false; this.ov.style.display = 'none'; this.g.audio.close(); this.g.player.frozen = false; }
  refresh(){ if (this.open) this.show(this.tab); }

  render_jobs(){
    const g = this.g, w = el('div'), act = g.activeJob;
    if (act){
      w.append(el('div', { class: 'g-card' }, el('h3', {}, '📍 Active: ' + act.meta.title), el('small', {}, `Go to ${act.meta.place.name}`),
        g.routeInfo ? el('div', {}, `${(g.routeInfo.dist / 1000).toFixed(2)} km · about ${Math.max(1, Math.round(g.routeInfo.eta / 60))} min by road`) : '',
        el('div', { class: 'g-row', style: 'margin-top:8px' }, el('button', { class: 'g-go sec', onclick: () => { g.cancelJob(); this.refresh(); } }, 'Cancel'), el('button', { class: 'g-go', onclick: () => { this.close(); } }, 'Go'))));
    }
    for (const j of g.jobs){
      const m = j.meta, lv = g.state.level(m.id), locked = lv < (m.minLevel ?? 1) && m.id !== 'test' ? false : false, dist = Math.hypot(m.place.x - g.player.pos.x, m.place.z - g.player.pos.z);
      const bar = levelFromXp(g.state.s.jobs[m.id]?.xp ?? 0);
      w.append(el('div', { class: 'g-card' },
        el('div', { class: 'g-row' }, el('h3', {}, `${m.icon} ${m.title}`), el('b', {}, `RM ${m.payRange[0]}–${m.payRange[1]}`)),
        el('small', {}, `${m.place.name}${m.place.osmId ? ' · OSM ' + m.place.osmId : ''} · ${(dist / 1000).toFixed(1)} km away`),
        el('div', { class: 'g-row', style: 'margin:6px 0' }, el('small', {}, `Level ${bar.level} · difficulty ${'●'.repeat(Math.min(3, m.difficulty ?? 1))}${'○'.repeat(3 - Math.min(3, m.difficulty ?? 1))}`), el('small', {}, `${bar.into}/${bar.need} XP`)),
        el('div', { class: 'g-bar' }, el('i', { style: `width:${Math.round(bar.into / bar.need * 100)}%` })),
        el('div', { style: 'margin-top:8px;text-align:right' }, el('button', { class: 'g-go', disabled: act?.meta.id === m.id, onclick: () => { g.acceptJob(j); this.refresh(); } }, act?.meta.id === m.id ? 'Accepted' : 'Accept & teleport'))));
    }
    return w;
  }
  render_map(){ return buildMap(this.g); }
  render_wallet(){
    const s = this.g.state.s, w = el('div');
    w.append(el('div', { class: 'g-card', style: 'text-align:center' }, el('small', {}, 'Balance'), el('h3', { style: 'font-size:34px;margin:4px 0;color:var(--g-acc)' }, rm(s.money)), el('small', {}, `Earned ${rm(s.stats.earned)} · spent ${rm(s.stats.spent)}`)));
    w.append(el('div', { class: 'g-card' }, el('h3', {}, 'Shop'), ...this.g.shop.map(it => el('div', { class: 'g-row', style: 'margin:6px 0' }, el('span', {}, `${it.icon} ${it.name}`),
      s.owned[it.kind].includes(it.id) ? el('small', {}, 'Owned') : el('button', { class: 'g-go', disabled: s.money < it.price, onclick: () => { this.g.buy(it); this.refresh(); } }, rm(it.price))))));
    w.append(el('div', { class: 'g-card' }, el('h3', {}, 'History'), ...(s.history.length ? s.history.slice(0, 12).map(h => el('div', { class: 'g-row' }, el('small', {}, h.why), el('b', { style: `color:${h.d >= 0 ? 'var(--g-ok)' : 'var(--g-bad)'}` }, (h.d >= 0 ? '+' : '') + rm(h.d)))) : [el('small', {}, 'No earnings yet. Accept a job!')])));
    return w;
  }
  render_profile(){
    const g = this.g, s = g.state.s, w = el('div');
    w.append(el('div', { class: 'g-card' }, el('h3', {}, '👤 ' + s.name), el('small', {}, `${s.stats.shifts} shifts · best ${s.stats.best3} perfect`)));
    for (const j of g.jobs){ const id = j.meta.id, b = levelFromXp(s.jobs[id]?.xp ?? 0), r = g.state.rating(id);
      w.append(el('div', { class: 'g-card' }, el('div', { class: 'g-row' }, el('b', {}, `${j.meta.icon} ${j.meta.title}`), el('small', {}, `Lv ${b.level}${r ? ' · ' + r.toFixed(1) + '★' : ''}`)), el('div', { class: 'g-bar', style: 'margin-top:6px' }, el('i', { style: `width:${Math.round(b.into / b.need * 100)}%` })))); }
    w.append(el('div', { class: 'g-card' }, el('h3', {}, 'Achievements'), ...ACHIEVEMENTS.map(a => el('div', {}, (s.achievements.includes(a.id) ? '🏅 ' : '🔒 ') + a.title))));
    w.append(el('div', { class: 'g-card' }, el('h3', {}, 'Settings'),
      el('div', { class: 'g-row', style: 'margin:6px 0' }, el('span', {}, 'Graphics'), el('div', {}, ...['low', 'medium', 'high'].map(q => el('button', { class: 'g-go' + (s.settings.quality === q ? '' : ' sec'), style: 'margin-left:4px;padding:6px 10px', onclick: () => { g.setQuality(q); this.refresh(); } }, q)))),
      el('div', { class: 'g-row', style: 'margin:6px 0' }, el('span', {}, 'Weather'), el('div', {}, ...[['clear', '☀'], ['rain', '🌧'], ['dusk', '🌇']].map(([m, i]) => el('button', { class: 'g-go' + (g.weather?.mode === m ? '' : ' sec'), style: 'margin-left:4px;padding:6px 10px', onclick: () => { g.weather.setMode(m); this.refresh(); } }, i)))),
      el('div', { class: 'g-row', style: 'margin:6px 0' }, el('span', {}, 'Time'), el('div', {}, ...[['Day', false], ['Night', true]].map(([l, n]) => el('button', { class: 'g-go sec', style: 'margin-left:4px;padding:6px 10px', onclick: () => { g.weather.mode === 'dusk' && g.weather.setMode('clear'); g.kl.setNight(n); this.refresh(); } }, l)))),
      el('div', { class: 'g-row', style: 'margin:6px 0' }, el('span', {}, 'Volume'), el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.settings.volume, oninput: e => { s.settings.volume = +e.target.value; g.audio.setVolume(s.settings.volume); }, onchange: () => g.state.save() }))));
    w.append(el('div', { class: 'g-card' }, el('h3', {}, 'Save data'), el('div', { class: 'g-row' },
      el('button', { class: 'g-go sec', onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([g.state.exportJSON()], { type: 'application/json' })), download: 'kl-life-save.json' }); a.click(); } }, 'Export'),
      el('button', { class: 'g-go sec', onclick: () => { const f = el('input', { type: 'file', accept: '.json' }); f.onchange = async () => { try { g.state.importJSON(await f.files[0].text()); g.toast('Save imported'); this.refresh(); } catch (e) { g.toast('Could not import: ' + e.message); } }; f.click(); } }, 'Import'),
      el('button', { class: 'g-go sec', onclick: () => { if (confirm('Erase all progress?')){ g.state.reset(); this.refresh(); } } }, 'Reset'))));
    return w;
  }
}
