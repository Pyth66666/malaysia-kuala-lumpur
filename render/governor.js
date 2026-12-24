// Keeps the frame rate up by itself. It watches real frame times and gives up quality one step at a time, cheapest loss
// first (sharpness, then shadows, then view distance), and takes sharpness back when there is time to spare.
import { LITE } from './util.js';

export class Governor {
  constructor({ renderer, sun, maxRatio }){
    this.r = renderer; this.sun = sun; this.max = maxRatio; this.min = LITE ? .7 : .6; this.ratio = maxRatio; this.reach = 1; this.shadows = true; this.n = 0; this.sum = 0; this.good = 0; this.frame = 0; this.at = [1e9, 1e9]; this.want = 36; this.hold = 1; this.trial = null;
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  }
  setBase(ratio){ this.max = ratio; this.apply(LITE ? Math.min(1, ratio) : ratio); }
  apply(ratio){ this.ratio = ratio; this.r.setPixelRatio(ratio); this.r.setSize(innerWidth, innerHeight); }
  // call once per frame, before drawing
  tick(ms, x, z){
    // shadows move slowly: redraw them every few frames instead of every frame
    this.frame++; if (this.shadows && (this.frame % (LITE ? 5 : 2) === 0 || Math.hypot(x - this.at[0], z - this.at[1]) > 12)){ this.r.shadowMap.needsUpdate = true; this.at = [x, z]; }
    if (ms > 250 || document.hidden){ this.n = this.sum = 0; return; }           // tab was in the background, or a one-off load
    this.sum += ms; if (++this.n < 45) return; const avg = this.sum / this.n; this.n = this.sum = 0; if (this.hold > 0){ this.hold--; return; }
    // Did the last step down help? If not, something else sets the pace (a 30 fps cap in a battery saver, a busy processor):
    // take the step back and leave the picture alone for a while.
    if (this.trial){ const t = this.trial; this.trial = null; if (avg > t.avg * .93){ if (t.ratio !== this.ratio) this.apply(t.ratio); this.reach = t.reach; this.hold = 25; return; } }
    if (avg > this.want){
      this.good = 0; this.trial = { avg, ratio: this.ratio, reach: this.reach };
      if (this.ratio > this.min + .01) this.apply(Math.max(this.min, this.ratio * (avg > this.want * 1.6 ? .75 : .87)));
      else if (this.shadows && LITE){ this.shadows = false; this.sun.castShadow = false; }
      else if (this.reach > .55) this.reach -= .15; else this.trial = null;
    } else if (avg < this.want * .55 && ++this.good >= 4){ this.good = 0; if (this.reach < 1) this.reach = Math.min(1, this.reach + .15); else if (this.ratio < this.max - .01) this.apply(Math.min(this.max, this.ratio * 1.12)); }
  }
}
