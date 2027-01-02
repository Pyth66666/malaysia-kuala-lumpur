// City life around the visitor: pavements, street furniture, people, weather, shop signs, distance culling, and the yellow
// "Show way" route of the place finder. The camera and controls belong to index.html.
import * as THREE from 'three';
import { RoadGraph } from './route.js';
import { doorFor } from './places.js';
import { Street } from './street.js';
import { GroundLayer } from './ground.js';
import { BuildingDetail } from './detail.js';
import { Lod } from './chunks.js';
import { People } from './people.js';
import { Weather } from './weather.js';
import { mountSkyBar } from './skybar.js';
import { mountGraphics } from './graphicspanel.js';
import { Sites } from './sites.js';
import { Transit } from './transit.js';
import { Kerbside } from './kerbside.js';
import { Animals } from './animals.js';
import { Grime } from './grime.js';
import { StreetLife } from './streetlife.js';
import { Tolls } from './tolls.js';
import { Poles } from './poles.js';
import { loadStreets } from '../render/streets.js';
import { LITE, sliced } from '../render/util.js';
import { CITY } from './cities.js';

export class City {
  constructor(kl){ this.kl = kl; this.quality = LITE ? 'low' : 'medium'; this.graph = null; this.places = []; this.doors = {}; this.roadsForMap = null; this.routeLine = null; this.waypoint = null; this.pin = null; }
  async init(){
    const [roads, places] = await Promise.all([this.kl.data.roads, this.kl.data.places.then(p => p.places)]);
    this.roadsForMap = roads.ways; this.graph = new RoadGraph(roads, 'drive'); this.places = places;
    this.ground = new GroundLayer(this); this.kl.gfx.mount(this);
    const next = () => new Promise(r => setTimeout(r, 0)); await next();      // let the page answer touches between the heavy steps
    this.lod = new Lod(this); this.lod.build(); this.update(0, 0); const kl = this.kl, game = kl.playing, t0 = performance.now(), log = [], at = t => log.push(t + ' ' + Math.round(performance.now() - t0));
    if (game) await kl.open();      // a game shows its own first scene
    // what stands around the visitor comes first and behind the loading screen: kerbs and pavements, people, weather. Far tiles, signs and distant landmarks follow while one walks
    const say = async (t, p) => { if (!game) await kl.progress(t, p); }, plan = CITY.streets ? loadStreets(CITY.id).catch(e => { console.warn('[streets]', e.message); return null; }) : null; if (game) await sliced(this.lod.restSteps());
    await say('Laying the pavements…', .6); this.streets = await plan; at('streets'); await sliced(this.ground.steps(), game ? 8 : 24); at('ground');
    await say('People are arriving…', .76); this.people = new People(this).build(); at('people'); await next();
    this.weather = new Weather(this).build(); mountSkyBar({ kl: this.kl, life: this }); mountGraphics(this.kl); at('weather');
    await say('Putting up lights and signs…', .84); this.street = new Street(this); this.street.build(); at('street');
    if (!game){ kl.governor.loading = true; await kl.open(); at('open'); await sliced(this.lod.restSteps()); at('far'); } console.info('[loading]', log.join(', '));
    this.kl.traffic.walkers = this.people.crossing;
    this.kl.traffic.signal = (x, z, dx, dz, bike) => this.street.mustStop(x, z, dx, dz, performance.now() / 1000, 45, bike); this.kl.traffic.setStops(places.filter(p => p.k === 'busstop'));
    for (const [id, f] of Object.entries(CITY.fronts)){                       // entrances that get a canopy, at their real OSM outline
      const pl = f.osmId && this.places.find(p => p.id === f.osmId); this.doors[id] = doorFor(pl ? { x: pl.x, z: pl.z, o: pl.o } : { x: f.x, z: f.z, o: f.outline }, this.graph);
    }
    if (this.kl.rails && this.kl.traffic.stops.length + this.kl.rails.stops.length && !this.kl.playing) this.transit = new Transit(this);      // ride the buses and trains
    if (!this.kl.playing && CITY.id === 'kl') try { const K = new Kerbside(this.kl, roads.ways); await next(); this.tolls = new Tolls(this, roads.ways); await next(); this.poles = new Poles(this, roads.ways); await next(); this.grime = new Grime(this, K); await next(); this.animals = new Animals(this, K); this.life = new StreetLife(this, K); const R = this.kl.renderer, L = [this.animals, this.grime, this.tolls, this.poles].map(q => q.group); await Promise.race([Promise.all(L.map(g => R.compileAsync(g, this.kl.three, this.kl.scene))), new Promise(r => setTimeout(r, 6000))]); } catch (e) { console.warn('[street life]', e); }
    this.sites = new Sites(this); try { this.sites.build(); } catch (e) { console.warn('[sites]', e); }
    { const t0 = performance.now(), done = () => { if (this.kl.landmarksLeft() && performance.now() - t0 < 30000) setTimeout(done, 1000); else this.kl.governor.loading = false; }; setTimeout(done, 4000); }
    new BuildingDetail(this).load().then(d => { this.detail = d; });      // signs, awnings and roof equipment arrive after the city is usable
  }
  get ready(){ return !!this.lod && this.kl.isOpen(); }
  // presets live in render/settings.js; this part is how full the streets are and how far the city reaches
  setQuality(q){ this.kl.gfx.set({ preset: q }); }
  setDetail(q, view, rebuild = true){
    this.quality = q; this.view = view; if (this.lod) this.lod.px = 1e9;
    if (!rebuild) return; const c = this.kl.camera.position; if (this.people) this.people.list = []; this.detail?.update(c.x, c.z, true); if (this.ground){ this.ground.dispose(); this.ground.build(); }
  }
  // ---- the way to a place: a yellow line along the streets and a tall pin over the goal
  // `from`: [x, z] to start somewhere else than here; `drive`: along the roads for cars
  setWaypoint(x, z, name = '', { from, drive } = {}){ this.waypoint = { x, z, name, from, drive }; const c = this.kl.camera.position, [sx, sz] = from ?? [c.x, c.z], net = drive ? this.graph : this.walkGraph ??= new RoadGraph({ ways: this.roadsForMap }, 'walk'), r = net.route(sx, sz, x, z); this.waypoint.trip = r && { dist: r.dist, eta: r.eta, streets: r.streets }; this.clearRoute(); this.routePts = r ? [...r.pts, ...(name ? [[x, z, 0]] : [])] : null; if (r) this.drawRoute(this.routePts); this.setPin(x, z); return r; }
  setPin(x, z){ this.clearPin(); const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffc233, transparent: true, opacity: .55, depthWrite: false, fog: false }), b = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 60, 12, 1, true), m), c = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.4, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffc233, fog: false })); b.position.y = 42; c.position.y = 13; g.add(b, c); g.position.set(x, this.kl.groundAt(x, z), z); g.userData.noDrape = true; this.kl.scene.add(g); this.pin = g; }
  // off the yellow line (a teleport or another street): draw it again from here
  keepWay(now, far = 70){ const w = this.waypoint, L = this.routePts; if (!w || now < (this.nextWay ?? 0)) return; this.nextWay = now + 4000; const c = this.kl.camera.position; let d = 1e9; if (L) for (let i = 1; i < L.length; i++){ const a = L[i - 1], b = L[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((c.x - a[0]) * dx + (c.z - a[1]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(a[0] + dx * t - c.x, a[1] + dz * t - c.z)); } if (w.from && d <= far) w.from = undefined; if (d > far && !w.from && Math.hypot(c.x - (this.wayFrom?.x ?? 1e9), c.z - (this.wayFrom?.z ?? 1e9)) > 40){ this.wayFrom = { x: c.x, z: c.z }; const i = w.item; this.setWaypoint(w.x, w.z, w.name, { drive: w.drive }); this.waypoint.item = i; } }
  clearPin(){ if (!this.pin) return; this.kl.scene.remove(this.pin); this.pin.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.pin = null; }
  endWay(){ this.waypoint = this.routePts = null; this.clearRoute(); this.clearPin(); }
  clearRoute(){ if (this.routeLine){ this.kl.scene.remove(this.routeLine); this.routeLine.geometry.dispose(); this.routeLine.material.dispose(); this.routeLine = null; } }
  // ribbon draped on the real road surface (height above ground + groundAt)
  drawRoute(pts){
    if (pts.length < 2) return;
    const pos = [], idx = [], W = 1.1, g = this.kl.groundAt;
    const P = pts.map(p => [p[0], p[1], g(p[0], p[1]) + (p[2] || 0) + 0.35]);
    for (let i = 0; i < P.length; i++){
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], m = Math.hypot(dx, dz) || 1, nx = -dz / m * W, nz = dx / m * W;
      pos.push(P[i][0] + nx, P[i][2], P[i][1] + nz, P[i][0] - nx, P[i][2], P[i][1] - nz); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc233, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.routeLine = new THREE.Mesh(geo, mat); this.routeLine.userData.noDrape = true; this.routeLine.renderOrder = 5; this.routeLine.frustumCulled = false; this.kl.scene.add(this.routeLine);
  }
  update(dt, t){
    const c = this.kl.camera.position, d = Math.min(dt, 0.1);
    this.sites?.update(d, !!this.kl.getState().night); this.weather?.update(d, c.x, c.y, c.z); this.people?.update(d, c.x, c.z); this.transit?.update(d);
    this.lod?.update(c.x, c.z, Math.max(0, c.y - this.kl.groundAt(c.x, c.z)));
    if (this.detail){ this.detail.update(c.x, c.z); this.detail.tick(); }
    this.street?.update(performance.now() / 1000, c.x, c.z);
    this.poles?.update(c.x, c.z, c.y - this.kl.groundAt(c.x, c.z));
    this.animals?.update(d, c.x, c.y, c.z); this.grime?.update(c.x, c.z, c.y - this.kl.groundAt(c.x, c.z)); this.life?.update(c.x, c.z, c.y - this.kl.groundAt(c.x, c.z), !!this.kl.getState().night); this.tolls?.update(!!this.kl.getState().night, c.x, c.z, d);
    if (this.pin){ this.pin.children[1].position.y = 13 + Math.sin(t * 3) * .7; const w = this.waypoint; if (Math.hypot(w.x - c.x, w.z - c.z) < 16){ if (w.name) this.kl.toast('You are at ' + w.name); this.endWay(); } else this.keepWay(performance.now()); }
  }
}
