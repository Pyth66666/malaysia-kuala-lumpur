// Keeps the frame rate up by itself. It watches real frame times and gives up quality one step at a time, cheapest loss
// first (sharpness, then light effects, then shadows, then view distance), and takes sharpness back when there is time to spare.
import { LITE } from './util.js';

export class Governor {
  constructor({ renderer, sun, maxRatio, look = null }){
    this.look = look; this.slow = 0;      // look: render/look.js, its extra passes can be left out
    this.r = renderer; this.sun = sun; this.max = maxRatio; this.min = LITE ? .7 : .6; this.ratio = maxRatio; this.reach = 1; this.shadows = true; this.n = 0; this.sum = 0; this.good = 0; this.frame = 0; this.at = [1e9, 1e9]; this.want = 29; this.hold = 1; this.trial = null; this.patience = 4; this.rose = false; this.loading = false;      // loading: the far city is still being built, slow frames say little about the machine
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  }
  lit(){ return !!this.look && this.look.full && !this.look.rest; }
  setBase(ratio){ if (this.look) this.look.rest = false; this.slow = 0; this.max = ratio; this.apply(LITE ? Math.min(1, ratio) : ratio); }
  apply(ratio){ this.ratio = ratio; this.r.setPixelRatio(ratio); this.r.setSize(innerWidth, innerHeight); }
  // call once per frame, before drawing
  tick(ms, x, z){
    // shadows move slowly: redraw them every few frames instead of every frame
    this.frame++; if (this.shadows && (this.frame % (LITE ? 5 : this.busy ? 4 : 2) === 0 || Math.hypot(x - this.at[0], z - this.at[1]) > 12)){ this.r.shadowMap.needsUpdate = true; this.at = [x, z]; }
    // frame after frame this slow is no loading hitch: there is no real graphics card, so leave out the light effects at once
    if (this.auto !== false && !document.hidden && ms > 160 && ms < 5000){ if (++this.slow === 14 && this.look && !this.look.rest){ this.look.rest = true; this.apply(this.min); this.n = this.sum = 0; } } else this.slow = Math.max(0, this.slow - 3);
    if (ms > 250 || document.hidden){ this.n = this.sum = 0; return; }           // tab was in the background, or a one-off load
    if (this.auto === false) return; this.sum += ms; if (++this.n < 45) return; const avg = this.sum / this.n; this.n = this.sum = 0; this.busy = avg > 24; if (this.hold > 0){ this.hold--; return; } if (this.loading && avg < 90) return;
    // Did the last step down help? If not, something else sets the pace (a 30 fps cap in a battery saver, a busy processor):
    // take the step back and leave the picture alone for a while.
    if (this.trial){ const t = this.trial; this.trial = null; if (avg > t.avg * .93){ if (t.ratio !== this.ratio) this.apply(t.ratio); this.reach = t.reach; if (this.look) this.look.rest = t.rest; this.skip = !this.skip && this.lit();      // sharpness was not it: try the light effects next
      this.hold = this.skip ? 1 : 25; return; } }
    if (avg > this.want){
      if (this.rose){ this.rose = false; this.patience = Math.min(64, this.patience * 2); }      // the last step up was too much: wait longer before the next, so the picture does not swing
      this.good = 0; this.trial = { avg, ratio: this.ratio, reach: this.reach, rest: this.look?.rest };
      if (this.skip && this.lit()) this.look.rest = true;
      else if (this.lit() && this.ratio < .76) this.look.rest = true;      // a soft picture is worse than one without the light effects
      else if (this.ratio > this.min + .01) this.apply(Math.max(this.min, this.ratio * (avg > this.want * 1.6 ? .75 : .87)));
      else if (this.lit()) this.look.rest = true;
      else if (this.shadows && LITE){ this.shadows = false; this.sun.castShadow = false; }
      else if (this.reach > .55) this.reach -= .15; else this.trial = null;
    } else if (avg < this.want * .62 && ++this.good >= this.patience){ this.good = 0; this.rose = true; if (this.reach < 1) this.reach = Math.min(1, this.reach + .15); else if (this.ratio < this.max - .01) this.apply(Math.min(this.max, this.ratio * 1.12)); }
  }
}
