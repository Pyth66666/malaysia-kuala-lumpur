// KL Life orchestrator. Owns modes (roam | walk | drive | job), the camera while in game modes, jobs, route line.
import * as THREE from 'three';
import { GameState } from './state.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { Player, attachOrbit } from './player.js';
import { Phone } from './phone.js';
import { Hud } from './hud.js';
import { Interact } from './interact.js';
import { RoadGraph } from './route.js';
import { doorFor } from './places.js';
import { injectCss } from './ui.js';
import { Street } from './street.js';
import { GroundLayer } from './ground.js';
import { BuildingDetail } from './detail.js';
import { Lod } from './chunks.js';
import { People } from './people.js';
import { Weather } from './weather.js';
import { Sites } from './sites.js';
import { LITE } from '../render/util.js';
import { CITY, getSpawn, setSpawn } from './cities.js';

const SHOP = [
  { id: 'red', kind: 'clothes', icon: '👕', name: 'Red shirt', price: 30, look: { shirt: '#d63b3b' } },
  { id: 'teal', kind: 'clothes', icon: '👕', name: 'Teal shirt', price: 30, look: { shirt: '#1f9d9a' } },
  { id: 'scooter', kind: 'vehicles', icon: '🛵', name: 'Scooter', price: 900 },
  { id: 'apartment', kind: 'upgrades', icon: '🏠', name: 'Apartment (spawn point)', price: 2500 },
];

const PICK = LITE ? 'Tap 📱 to pick a job' : 'Press P to open your phone and pick a job';

export class Game {
  constructor(kl, jobModules){
    injectCss(); this.kl = kl; this.state = new GameState(); { const q = this.state.s.settings; if (!q.chosen) q.quality = LITE ? 'low' : 'medium'; } this.input = new Input(); this.audio = new GameAudio(); this.audio.setVolume(this.state.s.settings.volume);
    this.rng = mulberry(Date.now() & 0xffff); this.mode = 'roam'; this.jobs = jobModules; this.activeJob = null; this.routeInfo = null; this.busy = false;
    this.shop = SHOP; this.player = new Player(kl, this.input, this.state.s.look); this.player.setVisible(false); this.player.active = false;
    this.phone = new Phone(this); this.hud = new Hud(this); this.interact = new Interact(this);
    this.hud.root.style.display = 'none'; this.hud.setMoney(this.state.money); this.state.on(s => this.hud.setMoney(s.money));
    attachOrbit(kl.renderer.domElement, this.player);
    this.routeLine = null; this.graph = null; this.places = []; this.t = 0; this.roadsForMap = null;
  }
  async init(){
    const [roads, places] = await Promise.all([this.kl.data.roads, this.kl.data.places.then(p => p.places)]);
    this.roadsForMap = roads.ways; this.graph = new RoadGraph(roads, 'drive'); this.places = places;
    for (const j of this.jobs){                       // snap each job site to its real OSM place (position + building outline)
      if (CITY.jobs[j.meta.id]) Object.assign(j.meta.place, CITY.jobs[j.meta.id]);
      const pl = this.places.find(p => p.id === j.meta.place.osmId); if (pl){ j.meta.place.x = pl.x; j.meta.place.z = pl.z; j.meta.place.outline = pl.o; }
    }
    this.ground = new GroundLayer(this); this.ground.build(); this.setQuality(this.state.s.settings.quality, false);
    const next = () => new Promise(r => setTimeout(r, 0)); await next();      // let the page answer touches between the heavy steps
    this.lod = new Lod(this); this.lod.build(); await next();
    this.people = new People(this).build(); await next();
    this.weather = new Weather(this).build();
    this.street = new Street(this); this.street.build();
    this.kl.signalStop = (x, z, dx, dz) => this.street.mustStop(x, z, dx, dz, performance.now() / 1000);
    for (const j of this.jobs){ const door = doorFor({ x: j.meta.place.x, z: j.meta.place.z, o: j.meta.place.outline }, this.graph); this.interact.addDoor(j, door); }
    this.sites = new Sites(this); try { this.sites.build(); } catch (e) { console.warn('[sites]', e); }
    new BuildingDetail(this).load().then(d => { this.detail = d; });      // signs, awnings and roof equipment arrive after the city is usable
  }
  get ready(){ return !!this.graph; }
  // quality tiers: low / medium / high change pixel ratio, shadows, detail radius, street trees, lane dashes
  setQuality(q, rebuild = true){
    const S = this.state.s.settings, r = this.kl.renderer, had = r.shadowMap.enabled, dpr = devicePixelRatio || 1; S.quality = q; if (rebuild) S.chosen = true; this.state.save();
    this.kl.governor.setBase(LITE ? { low: Math.min(dpr, S.chosen ? 1 : 1.25), medium: Math.min(dpr, 1.5), high: Math.min(dpr, 2) }[q] : { low: 0.75, medium: Math.min(dpr, 1), high: Math.min(dpr, 2) }[q]);
    r.shadowMap.enabled = q !== 'low' || (LITE && !S.chosen); if (had !== r.shadowMap.enabled) this.kl.scene.traverse(o => { if (o.material) for (const m of [o.material].flat()) m.needsUpdate = true; });
    if (rebuild){ if (this.people) this.people.list = []; if (this.detail) this.detail.update(this.player.pos.x, this.player.pos.z, true); if (this.ground){ this.ground.dispose(); this.ground.build(); } }
    if (rebuild) this.toast('Graphics: ' + q);
  }
  toast(t, ms){ this.hud.toast(t, ms); }
  setMode(m, keepHud = false){
    const prev = this.mode; this.mode = m; const on = m !== 'roam';
    document.body.classList.toggle('game', on); this.hud.root.style.display = on ? '' : 'none';
    this.player.active = m === 'walk'; this.input.arrowsLook = m === 'walk'; this.player.setVisible(m === 'walk'); this.input.captureKeys = on;
    this.hud.showTouch(on && (m !== 'job' || keepHud) && matchMedia('(pointer:coarse)').matches); this.hud.setTouchMode(m === 'drive' || (m === 'job' && keepHud) ? 'drive' : 'walk');
    if (m === 'job' && !keepHud){ this.hud.root.style.display = 'none'; }
    this.hud.setPrompt('');
    this.kl.setPlayerMode?.(m);
  }
  start(){        // from free-roam into the game: stand on the street at the player's spawn (or current explorer position)
    this.audio.start(); this.audio.ambienceOn(); this.audio.ambienceLevel(0.05);
    const { x, z } = getSpawn(this.state.s);
    this.setMode('walk'); this.player.place(x, z, Math.PI * 0.9); this.hud.setObjective(PICK); this.toast(LITE ? 'Welcome to KL Life! Joystick to walk, drag to look, tap 📱 for jobs' : 'Welcome to KL Life! WASD to walk, drag to look, P for phone', 4000);
    if (!this.state.s.tutorial){ this.state.s.tutorial = true; this.state.save(); }
  }
  stop(){ this.cancelJob(); this.setMode('roam'); this.audio.engineOff(); }
  // ---- jobs & routing
  // Accepting a job teleports the player to its door (fade out, move, fade in). Press E to start.
  acceptJob(j){
    this.activeJob = j; this.routeInfo = null; this.clearRoute(); this.waypoint = null; this.phone.close(); this.audio.good();
    const p = j.meta.place, d = this.interact.doors.find(x => x.job === j)?.door;
    this.hud.setObjective(`${j.meta.icon} ${p.name}`);
    if (!d || this.busy) return;
    this.busy = true; this.player.frozen = true;
    this.hud.fadeOut(250).then(() => {
      this.player.place(d.x + d.nx * 2.2, d.z + d.nz * 2.2, Math.atan2(-d.nx, -d.nz));          // 2.2 m from the door, facing it
      this.player.frozen = false; this.busy = false; this.toast(`Teleported to ${p.name}. ${LITE ? 'Tap' : 'Press'} E to start`, 3500);
      return this.hud.fadeIn(350);
    });
  }
  setWaypoint(x, z, name = ''){ this.waypoint = { x, z, name }; const pp = this.mode === 'roam' ? this.kl.camera.position : this.player.pos, walk = this.walkGraph ??= new RoadGraph({ ways: this.roadsForMap }, 'walk'); const r = walk.route(pp.x, pp.z, x, z); if (r){ this.routeInfo = r; this.drawRoute([...r.pts, ...(name ? [[x, z, 0]] : [])]); this.hud.setObjective(name ? 'Follow the yellow line to ' + name : 'Following waypoint'); } this.setPin(x, z); return r; }
  // the tall yellow pin over the place you are looking for
  setPin(x, z){ this.clearPin(); const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffc233, transparent: true, opacity: .55, depthWrite: false, fog: false }), b = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 60, 12, 1, true), m), c = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.4, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xffc233, fog: false })); b.position.y = 42; c.position.y = 13; g.add(b, c); g.position.set(x, this.kl.groundAt(x, z), z); g.userData.noDrape = true; this.kl.scene.add(g); this.pin = g; }
  clearPin(){ if (!this.pin) return; this.kl.scene.remove(this.pin); this.pin.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.pin = null; }
  endWay(){ this.waypoint = null; this.routeInfo = null; this.clearRoute(); this.clearPin(); }
  cancelJob(){ this.activeJob = null; this.waypoint = null; this.routeInfo = null; this.clearRoute(); this.hud.setObjective(PICK); }
  finishJob(){ this.activeJob = null; this.routeInfo = null; this.clearRoute(); this.hud.setObjective(LITE ? 'Shift done! Tap 📱 for more jobs' : 'Shift done! Press P for more jobs'); }
  clearRoute(){ if (this.routeLine){ this.kl.scene.remove(this.routeLine); this.routeLine.geometry.dispose(); this.routeLine = null; } }
  // ribbon draped on the real road surface (height above ground + groundAt)
  drawRoute(pts){
    this.clearRoute(); if (pts.length < 2) return;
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
  buy(it){
    if (!this.state.spend(it.price, 'Bought ' + it.name)) return; this.state.s.owned[it.kind].push(it.id);
    if (it.look){ Object.assign(this.state.s.look, it.look); this.player.avatar.userData.setLook(this.state.s.look); }
    if (it.id === 'apartment'){ setSpawn(this.state.s, { x: this.player.pos.x, z: this.player.pos.z }); }
    this.state.save(); this.audio.coin(); this.toast('Bought ' + it.name);
  }
  // ---- per-frame. Returns true if the game owns the camera + input this frame.
  update(dt, t){
    if (this.sites) this.sites.update(Math.min(dt, 0.1), !!this.kl.getState().night);
    if (this.weather){ const c = this.mode === 'roam' ? this.kl.camera.position : this.kl.camera.position; this.weather.update(Math.min(dt, 0.1), c.x, c.y, c.z); }
    if (this.people){ this.people.update(Math.min(dt, 0.1), this.mode === 'roam' ? this.kl.camera.position.x : this.player.pos.x, this.mode === 'roam' ? this.kl.camera.position.z : this.player.pos.z); }
    if (this.lod){ const c = this.kl.camera.position, far = Math.hypot(c.x - this.player.pos.x, c.z - this.player.pos.z) > 60, p = this.mode === 'roam' || far ? c : this.player.pos; this.lod.update(p.x, p.z, this.mode === 'roam' ? Math.max(0, c.y - this.kl.groundAt(c.x, c.z)) : 0); }
    if (this.detail){ const cx = this.mode === 'roam' ? this.kl.camera.position.x : this.player.pos.x, cz = this.mode === 'roam' ? this.kl.camera.position.z : this.player.pos.z; this.detail.update(cx, cz); this.detail.tick(); }
    this.t = t; if (this.street){ this.street.update(performance.now() / 1000, this.mode === 'roam' ? this.kl.camera.position.x : this.player.pos.x, this.mode === 'roam' ? this.kl.camera.position.z : this.player.pos.z); }
    if (this.pin){ this.pin.children[1].position.y = 13 + Math.sin(t * 3) * .7; const w = this.waypoint, c = this.mode === 'roam' ? this.kl.camera.position : this.player.pos;
      if (w && Math.hypot(w.x - c.x, w.z - c.z) < 16){ if (w.name) this.kl.toast('You are at ' + w.name); this.endWay(); if (this.mode !== 'roam' && !this.activeJob) this.hud.setObjective(PICK); } else if (!w) this.clearPin(); }
    if (this.mode === 'roam') return false;
    this.input.poll();
    if (this.mode === 'job'){ if (this.jobTick) this.jobTick(dt, t); this.input.clearEdges(); return true; }
    if (this.input.pressed('phone')) this.phone.toggle();
    if (this.phone.open){ this.input.clearEdges(); }
    if (this.mode === 'walk'){
      this.player.update(dt); this.player.updateCamera(dt, this.kl.camera, this.kl.cameraObj);
      const near = this.interact.update(dt, t); this.hud.setPrompt(near && !this.busy ? `${LITE ? 'Tap' : 'Press'} E · Enter ${near.job.meta.place.name}` : '');
      if (near && !this.busy && this.input.pressed('interact')) this.interact.enter(near);
      this.hud.setCompass(this.player.camYaw);
      if (this.waypoint?.name && !this.activeJob){ const w = this.waypoint, d = Math.hypot(w.x - this.player.pos.x, w.z - this.player.pos.z); this.hud.setObjective(`📍 ${w.name} · ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`); }
      if (this.routeInfo && this.activeJob){ const p = this.activeJob.meta.place, d = Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z); this.hud.setObjective(`${this.activeJob.meta.icon} ${this.activeJob.meta.place.name} · ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`); }
    }
    this.input.clearEdges();
    return true;
  }
}
function mulberry(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
