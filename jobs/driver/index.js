// Ride-hail driver ("Kereta" app). 3D job: real car physics (race/vehicle.js), real roads, A* route, fare + rating.
// Pickup point: real OSM taxi node at KL Sentral (n902314937). Trips use named streets near real landmarks.
import * as THREE from 'three';
import { Vehicle } from '../../race/vehicle.js';
import { buildCarModel } from '../../race/carmodel.js';
import { DriveWorld, autopilot, resample } from './world.js';
import { el, rm } from '../../game/ui.js';
import { CITY } from '../../game/cities.js';

export const meta = { id: 'driver', title: 'Kereta driver', icon: '🚕', kind: '3d', difficulty: 2, minLevel: 1, payRange: [8, 35],
  place: { name: 'KL Sentral taxi bay', x: -2829.7, z: 2517.0, osmId: 'n902314937' } };

// real destinations (metres from KLCC; OSM-placed landmarks already in the scene) - snapped to the side of a named street
const DEST = CITY.trips ?? [
  { name: 'KLCC (Petronas Towers)', x: -120, z: 120 }, { name: 'Merdeka 118', x: -1225, z: 1800 },
  { name: 'Masjid Jamek', x: -1735, z: 1035 }, { name: 'Bukit Bintang', x: -78, z: 1200 }, { name: 'Dataran Merdeka', x: -1850, z: 1250 },
];
const PEOPLE = ['Aina', 'Faiz', 'Mei Ling', 'Raj', 'Siti', 'Daniel', 'Priya', 'Hafiz'];
const OKH = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'primary_link', 'secondary_link']);

// nearest graph node that sits on a named street, with the kerb point (left of travel = left-hand traffic) offset from the centreline
function kerbNear(graph, x, z, maxR = 260, rnd = null){
  const out = [], cx = Math.floor(x / 100), cz = Math.floor(z / 100), R = Math.ceil(maxR / 100);
  for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) for (const i of graph.cell.get((cx + dx) + ',' + (cz + dz)) ?? []){
    const n = graph.nodes[i], d = Math.hypot(n.x - x, n.z - z); if (d > maxR || d < 0) continue;
    const e = graph.adj[i].find(e => e.w.n && OKH.has(e.w.h)); if (!e || graph.adj[i].length < 1) continue; out.push({ i, d, e });
  }
  if (!out.length) return null; out.sort((a, b) => a.d - b.d); const c = rnd ? out[Math.floor(rnd() * Math.min(out.length, 8))] : out[0];
  const n = graph.nodes[c.i], m = graph.nodes[c.e.to], dx = m.x - n.x, dz = m.z - n.z, L = Math.hypot(dx, dz) || 1, off = (c.e.w.w || 8) / 2 + 1.2;
  // left of travel direction (x east, z south): left = (dz, -dx)/L ... verified by test; kerb marker sits beside the lane
  return { node: c.i, x: n.x + dz / L * off, z: n.z - dx / L * off, y: n.y, street: c.e.w.n, w: c.e.w.w || 8 };
}

function marker(color){
  const g = new THREE.Group(), mat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(5, 6.2, 40), mat(color)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 30, 20, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); beam.position.y = 15;
  g.add(ring, beam); g.userData.noDrape = true; g.userData.ring = ring; return g;
}
function aim(cam, from, to){ const d = to.clone().sub(from); cam.position.copy(from); cam.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0, 'YXZ'); }

export async function play(ctx){
  const { root, level, rng, audio, input, kl, game } = ctx, G = game.graph, T = kl.THREE ?? THREE;
  const world = game.driveWorld ??= new DriveWorld({ ways: game.roadsForMap }, kl.groundAt, kl.buildingHeightAt); world.traffic = kl.traffic;
  const cam = kl.camera, camera = kl.three, scene = kl.scene, night = () => !!kl.getState().night;
  // ---- car
  const veh = new Vehicle(world.surface), model = buildCarModel({ color: '#1f8a70', stripe: '#f4f4f4' }); model.group.userData.noDrape = true; scene.add(model.group);
  const start = kerbNear(G, meta.place.x, meta.place.z, 200) ?? { node: G.nearest(meta.place.x, meta.place.z) }, sn = G.nodes[start.node], se = G.adj[start.node][0], to = se ? G.nodes[se.to] : { x: sn.x, z: sn.z + 1 };
  const h0 = Math.atan2(to.x - sn.x, to.z - sn.z); world.refY = sn.y; veh.place(sn.x, world.height(sn.x, sn.z, sn.y), sn.z, h0);
  const S = { phase: 'request', trip: null, route: null, pts: [], routeAt: 0, boardT: 0, tripT: 0, par: 0, crashes: 0, hardBrakes: 0, hardTurns: 0, paused: false, hood: false, quit: false, fare: 0, km: 0, auto: false, declined: 0, speedKmh: 0, elapsed: 0, stopT: 0, upT: 0, cool: 0, pv: 0, aT: 0 };
  const markers = { pick: marker(0x4fd18b), drop: marker(0xff6b5e) }; for (const m of Object.values(markers)){ m.visible = false; scene.add(m); }
  const st = {}; let camPos = null; const f = new THREE.Vector3(), up = new THREE.Vector3();
  const ui = el('div', { class: 'g-ui', style: 'position:absolute;inset:0;pointer-events:none' }); root.append(ui);
  game.hud.setTouchMode('drive'); audio.engineOn();
  const say = t => game.hud.setObjective(t);
  const placeMarker = (m, p) => { const y = world.height(p.x, p.z, p.y ?? 0) ?? 0; m.position.set(p.x, y, p.z); m.visible = true; };
  const setRoute = (tx, tz) => {
    const r = G.route(veh.pos.x, veh.pos.z, tx, tz); S.route = r; S.pts = r ? resample(r.pts) : []; if (r) game.drawRoute(r.pts); S.routeAt = S.elapsed; return r;
  };

  // ---- trip request ("Kereta" app)
  function newRequest(){
    for (let tries = 0; tries < 60; tries++){
      const ang = rng() * 6.28, dist = 250 + rng() * 400, pick = kerbNear(G, veh.pos.x + Math.cos(ang) * dist, veh.pos.z + Math.sin(ang) * dist, 120, rng); if (!pick) continue;
      const d = DEST[Math.floor(rng() * DEST.length)], drop = kerbNear(G, d.x, d.z, 260); if (!drop || drop.street === pick.street) continue;
      const toPick = G.route(veh.pos.x, veh.pos.z, pick.x, pick.z), trip = G.route(pick.x, pick.z, drop.x, drop.z); if (!toPick || !trip) continue;
      const maxKm = 2.6 + Math.min(level, 6) * 0.45; if (trip.dist < 900 || trip.dist / 1000 > maxKm || toPick.dist > 1400) continue;
      const km = trip.dist / 1000, fare = Math.round((4 + km * 2.4 + level * 0.4) * 10) / 10;
      return { who: PEOPLE[Math.floor(rng() * PEOPLE.length)], pick, drop, dest: d.name, km, fare, par: trip.eta * (1.7 - 0.05 * Math.min(level, 8)), toPickKm: toPick.dist / 1000 };
    }
    return null;
  }
  function showRequest(){
    S.phase = 'request'; S.trip = newRequest(); const t = S.trip; ui.replaceChildren();
    if (!t){ ui.append(el('div', { class: 'g-card', style: 'pointer-events:auto;margin:20vh auto;width:min(380px,90vw)' }, el('h3', {}, 'No trips nearby'), el('button', { class: 'g-go', onclick: () => { S.quit = true; } }, 'End shift'))); return; }
    const card = el('div', { class: 'g-card', style: 'pointer-events:auto;margin:14vh auto 0;width:min(380px,92vw)' },
      el('small', {}, '📱 Kereta · new trip request'), el('h3', { style: 'font-size:20px' }, `${t.who} wants a ride`),
      el('div', {}, `📍 Pick up: ${t.pick.street} (${t.toPickKm.toFixed(1)} km away)`), el('div', {}, `🏁 Drop off: ${t.dest} (${t.drop.street})`),
      el('div', { class: 'g-row', style: 'margin:8px 0' }, el('b', { style: 'color:var(--g-ok);font-size:22px' }, rm(t.fare)), el('small', {}, `${t.km.toFixed(1)} km trip`)),
      el('div', { class: 'g-row' }, el('button', { class: 'g-go sec', id: 'gDecline', onclick: () => { S.declined++; audio.click(); showRequest(); } }, 'Decline'), el('button', { class: 'g-go', id: 'gAccept', onclick: acceptRequest }, 'Accept (Enter)')));
    ui.append(card); say('🚕 New trip request'); S.reqCard = card;
  }
  function acceptRequest(){
    if (S.phase !== 'request' || !S.trip) return; audio.good(); ui.replaceChildren(); S.phase = 'pickup'; const p = S.trip.pick;
    placeMarker(markers.pick, p); setRoute(p.x, p.z); say(`📍 Pick up ${S.trip.who} · ${p.street}`); game.toast(`Pick up ${S.trip.who} on ${p.street}`, 3000);
  }

  // ---- per-step simulation (120 Hz)
  function stepSim(dt){
    S.elapsed += dt; world.setCar(veh.pos);
    let c;
    if (S.auto && S.pts.length){ c = autopilot(veh, S.pts, st, 13); Object.assign(veh.input, c); }
    else { veh.input.throttle = input.axis.throttle; veh.input.brake = input.axis.brake; veh.input.steer = input.axis.steer; veh.input.handbrake = input.btn.handbrake ? 1 : 0; }
    if (S.phase === 'request' || S.paused){ veh.input.throttle = 0; veh.input.brake = 1; veh.input.handbrake = 1; }
    world.hitTraffic = null; veh.step(dt, world.walls);
    if (veh.wallHit > 2.5 && S.cool <= 0){ S.crashes++; S.cool = 1.2; audio.thud(); game.toast('Careful! Crash'); }
    S.cool -= dt; S.speedKmh = Math.abs(veh.speed) * 3.6;
    // comfort: hard braking / hard turning, sampled every 0.25 s
    S.aT += dt; if (S.aT >= 0.25){ const a = (veh.speed - S.pv) / S.aT; S.pv = veh.speed; S.aT = 0; if (S.phase === 'drop'){ if (a < -7.5 && S.cool <= 0){ S.hardBrakes++; S.cool = 1.0; } if (Math.abs(veh.w.y * veh.speed) > 8 && S.cool <= 0){ S.hardTurns++; S.cool = 1.0; } } }
    // flip recovery
    if (veh.upright() < 0.35){ S.upT += dt; if (S.upT > 2.5) recover(); } else S.upT = 0;
    // reroute when well off the planned route
    if ((S.phase === 'pickup' || S.phase === 'drop') && S.pts.length && S.elapsed - S.routeAt > 2){
      let bd = 1e9; for (let k = Math.max(0, (st.i ?? 0) - 10); k < Math.min(S.pts.length, (st.i ?? 0) + 40); k++) bd = Math.min(bd, Math.hypot(S.pts[k][0] - veh.pos.x, S.pts[k][1] - veh.pos.z));
      if (bd > 35){ const tgt = S.phase === 'pickup' ? S.trip.pick : S.trip.drop; setRoute(tgt.x, tgt.z); st.i = 0; }
    }
    // pickup / drop-off: stop inside the marker
    const tgt = S.phase === 'pickup' ? S.trip?.pick : S.phase === 'drop' ? S.trip?.drop : null;
    if (tgt){
      const d = Math.hypot(tgt.x - veh.pos.x, tgt.z - veh.pos.z);
      if (d < 12 && Math.abs(veh.speed) < 2.5){ S.stopT += dt; if (S.stopT > 1.1) arrive(); } else S.stopT = Math.max(0, S.stopT - dt);
    }
    if (S.phase === 'drop') S.tripT += dt;
  }
  function recover(){ S.upT = 0; const n = G.nearest(veh.pos.x, veh.pos.z), nd = G.nodes[n], e = G.adj[n][0], m = e ? G.nodes[e.to] : nd; veh.place(nd.x, world.height(nd.x, nd.z, nd.y), nd.z, Math.atan2(m.x - nd.x, m.z - nd.z)); game.toast('Car reset to the road'); }
  function arrive(){
    S.stopT = 0;
    if (S.phase === 'pickup'){
      audio.coin(); S.phase = 'drop'; markers.pick.visible = false; const d = S.trip.drop; placeMarker(markers.drop, d); const r = setRoute(d.x, d.z); st.i = 0;
      S.par = S.trip.par; game.toast(`${S.trip.who} is in. Drive to ${S.trip.dest}`, 3500); say(`🏁 ${S.trip.dest} · ${S.trip.drop.street}`); S.pv = veh.speed; S.tripT = 0;
    } else if (S.phase === 'drop'){ S.phase = 'done'; markers.drop.visible = false; audio.good(); finish(); }
  }
  let finishCb = null; const finished = new Promise(res => { finishCb = res; });
  function finish(){
    const t = S.trip, over = Math.max(0, S.tripT / S.par - 1), timeScore = Math.max(0, 100 - over * 100);
    const score = Math.max(0, Math.round(timeScore - S.crashes * 14 - S.hardBrakes * 4 - S.hardTurns * 3));
    const stars = S.quit ? 0 : score >= 80 ? 3 : score >= 50 ? 2 : 1, lateBonus = over < 0.05 ? 1.1 : 1;
    const fare = Math.round(t.fare * lateBonus * (stars === 1 ? 0.85 : 1) * 10) / 10, tips = stars === 3 ? Math.round(t.fare * 0.25 * 10) / 10 : stars === 2 ? Math.round(t.fare * 0.08 * 10) / 10 : 0;
    const worst = [[over * 100, 'Take a quicker route: the ride took ' + Math.round(S.tripT) + ' s against a par of ' + Math.round(S.par) + ' s.'], [S.crashes * 14, `Avoid bumping into things (${S.crashes} crash${S.crashes === 1 ? '' : 'es'}).`], [S.hardBrakes * 4, `Brake earlier and gently (${S.hardBrakes} hard stops).`], [S.hardTurns * 3, `Ease off in corners (${S.hardTurns} sharp turns).`]].sort((a, b) => b[0] - a[0])[0];
    finishCb({ pay: fare, tips, xp: Math.round(40 + stars * 20 + t.km * 10), stars, notes: worst[0] > 0 ? worst[1] : 'Smooth, safe and on time. Keep it up! (Traffic lights are not part of the score yet.)', detail: { score, trip: Math.round(S.tripT), par: Math.round(S.par), crashes: S.crashes, hardBrakes: S.hardBrakes, hardTurns: S.hardTurns, km: +t.km.toFixed(2) } });
  }

  // ---- pause + frame hook (runs from Game.update while in drive mode)
  const pauseCard = el('div', { class: 'g-card', style: 'display:none;pointer-events:auto;margin:20vh auto;width:min(340px,90vw);text-align:center' }, el('h3', {}, 'Paused'), el('div', { class: 'g-row' },
    el('button', { class: 'g-go', onclick: () => setPause(false) }, 'Resume'), el('button', { class: 'g-go sec', onclick: () => { S.quit = true; S.trip ? (S.phase = 'done', finish()) : finishCb({ pay: 0, tips: 0, xp: 0, stars: 0, notes: 'Shift ended early.' }); } }, 'Quit shift')));
  ui.parentNode.append(pauseCard); const setPause = v => { S.paused = v; pauseCard.style.display = v ? 'block' : 'none'; };
  let acc = 0;
  game.jobTick = (dt, t) => {
    if (input.pressed('back')) setPause(!S.paused);
    if (S.phase === 'request' && input.pressed('confirm')) acceptRequest();
    if (input.pressed('camera')) S.hood = !S.hood; if (input.pressed('reset')) recover();
    if (!game.phone.open && !S.paused){ acc += Math.min(dt, 0.1); let n = 0; while (acc >= 1 / 120 && n++ < 14){ stepSim(1 / 120); acc -= 1 / 120; } if (acc > 1 / 120) acc = 0; }
    // visuals
    model.sync(veh); model.setLights({ brake: veh.input.brake, night: night() }); veh.forward(f); up.set(0, 1, 0).applyQuaternion(veh.q);
    const sp = Math.abs(veh.speed); camera.fov = THREE.MathUtils.lerp(camera.fov, 66 + Math.min(20, sp * 0.45), 1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix();
    if (S.hood){ const eye = new THREE.Vector3(0, 0.62 - 0.42 + 0.42, 0.25).applyQuaternion(veh.q).add(veh.pos); eye.y += 0.38; aim(cam, eye, eye.clone().addScaledVector(f, 10)); camPos = null; }
    else {
      const want = veh.pos.clone().addScaledVector(f, -7.4); want.y += 2.7; want.y = Math.max(want.y, world.height(want.x, want.z, veh.pos.y - world.groundAt(veh.pos.x, veh.pos.z)) + 0.8);
      if (!camPos) camPos = want.clone(); else camPos.lerp(want, 1 - Math.exp(-dt * 6)); aim(cam, camPos, veh.pos.clone().addScaledVector(f, 4).add(new THREE.Vector3(0, 0.9, 0)));
    }
    for (const m of [markers.pick, markers.drop]) if (m.visible) m.userData.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
    audio.engine(veh.rpm, veh.input.throttle, Math.max(...veh.wheels.map(w => w.skid)));
    game.hud.speed.style.display = 'block'; game.hud.speed.textContent = `${Math.round(S.speedKmh)} km/h · G${veh.gear < 0 ? 'R' : veh.gear}`;
    if (S.phase === 'pickup' || S.phase === 'drop'){ const tg = S.phase === 'pickup' ? S.trip.pick : S.trip.drop, d = Math.hypot(tg.x - veh.pos.x, tg.z - veh.pos.z); say(`${S.phase === 'pickup' ? '📍 Pick up ' + S.trip.who : '🏁 ' + S.trip.dest} · ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}${d < 40 ? ' · stop in the circle' : ''}`); }
    if (S.quit && S.phase === 'request') finishCb({ pay: 0, tips: 0, xp: 0, stars: 0, notes: 'No trips taken.' });
  };
  // scripted-test hook: advance(sec) steps physics without rendering; auto = autopilot drives
  window.__job = { S, veh, world, accept: acceptRequest, advance(sec, auto = true){ S.auto = auto; const tr = world.traffic; world.traffic = null; /* traffic only moves when frames render, so it would be stale here */ for (let i = 0; i < sec * 120 && S.phase !== 'done'; i++) stepSim(1 / 120); world.traffic = tr; S.auto = false; }, state: () => ({ phase: S.phase, speed: S.speedKmh, y: veh.pos.y, upright: veh.upright(), crashes: S.crashes, trip: S.trip && { who: S.trip.who, dest: S.trip.dest, km: S.trip.km, fare: S.trip.fare, pickStreet: S.trip.pick.street, dropStreet: S.trip.drop.street }, tripT: S.tripT, par: S.par }) };
  showRequest(); game.hud.fadeIn(450);
  const result = await finished;
  // ---- cleanup
  game.jobTick = null; window.__job = null; audio.engineOff(); scene.remove(model.group); for (const m of Object.values(markers)) scene.remove(m); game.clearRoute(); pauseCard.remove(); ui.remove();
  game.hud.speed.style.display = 'none'; camera.fov = 70; camera.updateProjectionMatrix(); cam.rotation.set(0, 0, 0);
  return result;
}
