// Loads data/kl_places.json (made by tools/make_places.py) and exposes job sites with real OSM ids.
// A job site's door is the point on the building outline (or street edge) closest to the nearest road, facing the street.
export async function loadPlaces(url = './data/kl_places.json'){
  try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return (await r.json()).places; } catch (e) { console.warn('[places] none:', e.message); return []; }
}
export const byKind = (places, k) => places.filter(p => p.k === k);
export function nearestOf(places, k, x, z, pred = () => true){
  let b = null, bd = 1e18; for (const p of places) if (p.k === k && pred(p)){ const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd){ bd = d; b = p; } } return b;
}
// closest point on a polyline outline to (x,z) -> {x,z,nx,nz} with (nx,nz) the outward-ish direction from the outline toward (x,z)
export function closestOnOutline(outline, x, z){
  let best = null, bd = 1e18;
  for (let i = 0; i + 1 < outline.length; i++){
    const [ax, az] = outline[i], [bx, bz] = outline[i + 1], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)), px = ax + dx * t, pz = az + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bd){ bd = d; best = { x: px, z: pz, nx: x - px, nz: z - pz }; }
  }
  if (best){ const m = Math.hypot(best.nx, best.nz) || 1; best.nx /= m; best.nz /= m; }
  return best;
}
// Door position: street-facing edge of the outline toward the nearest drivable road node
export function doorFor(place, graph){
  const near = graph.nodes[graph.nearest(place.x, place.z, 300)] ?? { x: place.x, z: place.z };
  if (!place.o || place.o.length < 3) return { x: place.x, z: place.z, nx: 0, nz: 1, snap: false };
  const c = closestOnOutline(place.o, near.x, near.z);
  return { x: c.x + c.nx * 1.2, z: c.z + c.nz * 1.2, nx: c.nx, nz: c.nz, snap: true };
}
