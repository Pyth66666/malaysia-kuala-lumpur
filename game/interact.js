// Door markers (glowing, street-facing), the "Press E" prompt, and entering a job with a fade.
import * as THREE from 'three';

export class Interact {
  constructor(game){ this.g = game; this.doors = []; this.near = null; this.group = new THREE.Group(); this.group.userData.noDrape = true; game.kl.scene.add(this.group); }
  addDoor(job, door){
    const g = new THREE.Group(), y = this.g.kl.groundAt(door.x, door.z);
    const col = new THREE.Color('#ffc233');
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 40), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.y = 7;
    const icon = this.sprite(job.meta.icon); icon.position.y = 3.4;
    g.add(ring, beam, icon); g.position.set(door.x, y, door.z); g.visible = false; this.group.add(g);
    this.doors.push({ job, door, g, ring, icon });
  }
  sprite(text){ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '90px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 70); const t = new THREE.CanvasTexture(c); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(2.2, 2.2, 1); s.renderOrder = 10; return s; }
  // only the ACTIVE job's door glows; others show faintly when within 120 m
  update(dt, t){
    const p = this.g.player.pos; this.near = null; let bd = 1e9;
    for (const d of this.doors){
      const dist = Math.hypot(d.door.x - p.x, d.door.z - p.z), active = this.g.activeJob === d.job;
      d.g.visible = active || dist < 120; d.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.08); d.icon.position.y = 3.4 + Math.sin(t * 2) * 0.15;
      d.ring.material.opacity = active ? 0.95 : 0.45; d.g.children[1].visible = active;
      if (dist < 3.2 && dist < bd){ bd = dist; this.near = d; }
    }
    return this.near;
  }
  async enter(d){
    const g = this.g; if (g.busy) return; g.busy = true; g.audio.click();
    const job = d.job, lvl = g.state.level(job.meta.id);
    g.player.frozen = true; await g.hud.fadeOut();
    g.setMode('job', job.meta.kind === '3d'); g.job2d = job.meta.kind !== '3d'; let result;
    try { const root = document.createElement('div'); root.className = job.meta.kind === '3d' ? 'g-job3d' : 'g-job2d'; document.body.append(root); g.jobRoot = root;
      g.hud.fadeIn(450);                                   // reveal the 2D scene while the job runs
      result = await job.play({ root, level: lvl, profile: g.state.s, rng: g.rng, audio: g.audio, input: g.input, kl: g.kl, game: g });
      root.remove(); }
    catch (e) { console.error('[job] failed', e); g.jobRoot?.remove(); result = { pay: 0, tips: 0, xp: 0, stars: 0, notes: 'The shift was interrupted.' }; await g.hud.fadeIn(1); }
    g.job2d = false;
    const outcome = g.state.finishShift(job.meta.id, result, job.meta.title);
    g.setMode('walk'); g.hud.setTouchMode('walk'); await g.hud.showResult(job.meta.title, result, outcome); g.audio.coin();
    if (g.activeJob === job) g.finishJob();
    g.player.place(d.door.x + d.door.nx * 2.5, d.door.z + d.door.nz * 2.5, Math.atan2(d.door.nx, d.door.nz));     // step out facing the street
    await g.hud.fadeOut(1); await g.hud.fadeIn(500); g.player.frozen = false; g.busy = false; g.phone.refresh();
  }
}
