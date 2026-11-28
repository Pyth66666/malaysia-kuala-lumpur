// One action map for keyboard, gamepad and touch. Games read actions, never raw keys.
// Axes (-1..1): moveX, moveY (+Y = forward), lookX, lookY, steer, throttle, brake. Buttons (held): handbrake, run.
// Edge events (true for one frame after press): confirm, back, phone, interact, camera, reset.
const KEYS = {
  KeyW: ['moveY', 1], ArrowUp: ['moveY', 1], KeyS: ['moveY', -1], ArrowDown: ['moveY', -1],
  KeyD: ['moveX', 1], ArrowRight: ['moveX', 1], KeyA: ['moveX', -1], ArrowLeft: ['moveX', -1],
};
const PRESS = { Enter: 'confirm', Escape: 'back', KeyP: 'phone', KeyE: 'interact', KeyC: 'camera', KeyR: 'reset' };
export class Input {
  constructor(){
    this.held = new Set(); this.axis = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, steer: 0, throttle: 0, brake: 0 };
    this.btn = { handbrake: false, run: false }; this.edge = {}; this.touch = { moveX: 0, moveY: 0, steer: 0, throttle: 0, brake: 0, handbrake: false };
    this.enabled = true; this.pad = null; this.padPrev = [];
    addEventListener('keydown', e => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (!this.enabled) return;
      if (!e.repeat){ this.held.add(e.code); const a = PRESS[e.code]; if (a) this.edge[a] = true; }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.captureKeys) e.preventDefault();
    });
    addEventListener('keyup', e => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
  }
  // call once per frame BEFORE reading
  poll(){
    const a = this.axis, h = this.held, t = this.touch;
    let mx = 0, my = 0, kx = 0, ky = 0;
    for (const k of h){
      if (this.arrowsLook && k.startsWith('Arrow')) continue;                 // on foot the arrow keys turn the camera
      const m = KEYS[k]; if (m){ if (m[0] === 'moveX') mx += m[1]; else my += m[1]; }
    }
    if (this.arrowsLook){ kx = (h.has('ArrowRight') ? 1 : 0) - (h.has('ArrowLeft') ? 1 : 0); ky = (h.has('ArrowDown') ? 1 : 0) - (h.has('ArrowUp') ? 1 : 0); }
    const gp = (navigator.getGamepads?.() ?? [])[0]; let gx = 0, gy = 0, lx = 0, ly = 0, rt = 0, lt = 0, gHand = false, gRun = false;
    if (gp){
      const dz = v => Math.abs(v) < 0.18 ? 0 : v;
      gx = dz(gp.axes[0] || 0); gy = -dz(gp.axes[1] || 0); lx = dz(gp.axes[2] || 0); ly = dz(gp.axes[3] || 0);
      rt = gp.buttons[7]?.value || 0; lt = gp.buttons[6]?.value || 0; gHand = !!gp.buttons[0]?.pressed; gRun = !!gp.buttons[1]?.pressed;
      const edge = (i, name) => { const p = !!gp.buttons[i]?.pressed; if (p && !this.padPrev[i]) this.edge[name] = true; this.padPrev[i] = p; };
      edge(0, 'confirm'); edge(1, 'back'); edge(9, 'phone'); edge(2, 'interact'); edge(3, 'reset'); edge(4, 'camera');
    }
    const clamp = v => Math.max(-1, Math.min(1, v));
    a.moveX = clamp(mx + gx + t.moveX); a.moveY = clamp(my + gy + t.moveY); a.lookX = clamp(lx + kx); a.lookY = clamp(ly + ky);
    // driving: W/S = throttle/brake, A/D = steer; gamepad triggers; touch pedals
    a.steer = clamp(mx + gx + t.steer);
    a.throttle = clamp(Math.max(h.has('KeyW') || h.has('ArrowUp') ? 1 : 0, rt, t.throttle));
    a.brake = clamp(Math.max(h.has('KeyS') || h.has('ArrowDown') ? 1 : 0, lt, t.brake));
    this.btn.handbrake = h.has('Space') || gHand || t.handbrake;
    this.btn.run = h.has('ShiftLeft') || h.has('ShiftRight') || gRun || !!t.run;
    return this;
  }
  // consume an edge action once
  pressed(name){ const v = !!this.edge[name]; this.edge[name] = false; return v; }
  clearEdges(){ this.edge = {}; }
  fire(name){ this.edge[name] = true; }          // used by on-screen buttons
}
