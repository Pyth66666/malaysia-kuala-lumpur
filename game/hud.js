// HUD: money, objective, compass, prompt, toast, speed, touch controls, results card.
import { el, rm, stars } from './ui.js';

export class Hud {
  constructor(game){
    this.g = game; const input = game.input;
    this.money = el('div', { id: 'gMoney', class: 'g-pill' }, rm(0)); this.obj = el('div', { id: 'gObj', class: 'g-pill' }, 'Free roam. Press P for your phone.');
    this.compass = el('div', { id: 'gCompass' }); this.prompt = el('div', { id: 'gPrompt', class: 'g-pill', role: 'button', onclick: () => input.fire('interact') });
    this.toastEl = el('div', { id: 'gToast', class: 'g-pill' }); this.speed = el('div', { id: 'gSpeed', class: 'g-pill' });
    this.phoneBtn = el('div', { id: 'gPhoneBtn', class: 'g-pill', role: 'button', 'aria-label': 'Phone', onclick: () => game.phone.toggle() }, '📱');
    this.touch = this.buildTouch();
    this.root = el('div', { id: 'gHud', class: 'g-ui' }, this.money, this.obj, this.compass, this.phoneBtn, this.prompt, this.toastEl, this.speed, this.touch);
    document.body.append(this.root);
    this.fade = el('div', { id: 'gFade' }); document.body.append(this.fade);
    this.result = el('div', { class: 'g-ov g-ui', id: 'gResult' }); document.body.append(this.result);
    this._tt = 0;
  }
  buildTouch(){
    const t = this.g.input.touch, w = el('div', { id: 'gTouch' });
    const joy = el('div', { id: 'gJoy', class: 'g-btn' }, el('i')), knob = joy.firstChild; let pid = null;
    const setJ = e => { const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const m = Math.hypot(dx, dy); if (m > 1){ dx /= m; dy /= m; } t.moveX = dx; t.moveY = -dy; t.steer = dx; knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; };
    knob.style.cssText = 'left:38px;top:38px'; joy.addEventListener('pointerdown', e => { pid = e.pointerId; joy.setPointerCapture(pid); setJ(e); });
    joy.addEventListener('pointermove', e => { if (e.pointerId === pid) setJ(e); }); const rel = e => { if (e.pointerId !== pid) return; pid = null; t.moveX = t.moveY = t.steer = 0; knob.style.transform = ''; }; joy.addEventListener('pointerup', rel); joy.addEventListener('pointercancel', rel);
    const hold = (id, label, key, cls = '', val = 1) => { const b = el('div', { id, class: 'g-btn ' + cls }, label); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); t[key] = val; b.classList.add('on'); }); const up = () => { t[key] = key === 'handbrake' || key === 'run' ? false : 0; b.classList.remove('on'); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); return b; };
    this.walkBtns = [joy, el('div', { id: 'gE', class: 'g-btn', onpointerdown: () => this.g.input.fire('interact') }, 'E'), hold('gRun', 'RUN', 'run', '', true)];
    this.driveBtns = [hold('gGas', 'GAS', 'throttle'), hold('gBrk', 'BRAKE', 'brake'), hold('gHB', 'HB', 'handbrake', '', true), el('div', { id: 'gL', class: 'g-btn', style: 'display:none' })];
    w.append(...this.walkBtns, ...this.driveBtns); this.setTouchMode('walk'); return w;
  }
  setTouchMode(m){ for (const b of this.walkBtns) b.style.display = m === 'walk' || b.id === 'gJoy' ? '' : 'none'; for (const b of this.driveBtns) b.style.display = m === 'drive' && b.id !== 'gL' ? '' : 'none'; this.touchMode = m; }
  showTouch(on){ this.touch.style.display = on ? 'block' : 'none'; }
  setMoney(v){ this.money.textContent = rm(v); }
  setObjective(t){ this.obj.textContent = t; }
  setPrompt(t){ this.prompt.style.display = t ? 'block' : 'none'; if (t) this.prompt.textContent = t; }
  toast(t, ms = 2200){ this.toastEl.textContent = t; this.toastEl.style.display = 'block'; clearTimeout(this._tt); this._tt = setTimeout(() => this.toastEl.style.display = 'none', ms); }
  setCompass(yaw){ const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], a = ((-yaw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); this.compass.textContent = dirs[Math.round(a / (Math.PI / 4)) % 8]; }
  async fadeOut(ms = 450){ this.fade.style.transition = `opacity ${ms}ms`; this.fade.style.opacity = 1; this.fade.style.pointerEvents = 'auto'; await new Promise(r => setTimeout(r, ms + 30)); }
  async fadeIn(ms = 450){ this.fade.style.transition = `opacity ${ms}ms`; this.fade.style.opacity = 0; await new Promise(r => setTimeout(r, ms + 30)); this.fade.style.pointerEvents = 'none'; }
  // shared results card. Returns a promise resolved when the player taps Continue.
  showResult(title, r, outcome, ach){
    return new Promise(res => {
      const card = el('div', { class: 'g-card' }, el('h3', { style: 'font-size:22px' }, title), stars(r.stars || 0),
        el('div', { class: 'g-row', style: 'margin:8px 0' }, el('span', {}, 'Pay'), el('b', {}, rm(r.pay || 0))),
        el('div', { class: 'g-row', style: 'margin:8px 0' }, el('span', {}, 'Tips'), el('b', {}, rm(r.tips || 0))),
        el('div', { class: 'g-row', style: 'margin:8px 0' }, el('span', {}, 'XP'), el('b', {}, '+' + Math.round(r.xp || 0))),
        outcome.levelUp ? el('div', { style: 'color:var(--g-acc);font-weight:900;margin:6px 0' }, '⬆ Level ' + outcome.levelUp + '!') : '',
        ...(outcome.newAch || []).map(a => el('div', { style: 'color:var(--g-ok)' }, '🏅 ' + a)),
        r.notes ? el('div', { style: 'margin:10px 0;padding:8px;background:#0b121b;border-radius:10px;color:var(--g-dim)' }, '💡 ' + r.notes) : '',
        el('button', { class: 'g-go', onclick: () => { this.result.style.display = 'none'; res(); } }, 'Continue'));
      this.result.replaceChildren(card); this.result.style.display = 'flex'; this.g.audio.fanfare(r.stars || 0);
    });
  }
}
