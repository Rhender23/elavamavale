/* ---------- 4. Simulation (no DOM or GL in here) ---------- */
let W = null, G = null;
const HOOK = { fx() { }, snd() { }, say() { }, event() { }, over() { }, coins() { }, quest() { }, node() { }, land() { } };
const PF = { g: new Float32Array(NN), st: new Int32Array(NN), from: new Int32Array(NN), stamp: 0, heap: new Heap(NN * 2), budget: 0 };
const cellOf = (x, z) => (clamp(z | 0, 0, N - 1)) * N + clamp(x | 0, 0, N - 1);
const hour = () => (G.t / DAY * 24 + 8) % 24;
const dayNo = () => Math.floor((G.t / DAY * 24 + 8) / 24) + 1;
const isNight = () => { const h = hour(); return h >= 20 || h < 6; };
const darkness = () => { const h = hour(); return h > 12 ? sstep(18.2, 20.5, h) : 1 - sstep(5, 6.8, h); };
function hAt(x, z) { x = clamp(x, 0, N - .001); z = clamp(z, 0, N - .001); const i = x | 0, j = z | 0, f = x - i, g = z - j, H = W.H, k = j * V + i; const a = H[k], b = H[k + 1], c = H[k + V], d = H[k + V + 1]; return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g); }
const yAt = (x, z) => { const c = cellOf(x, z); return W.road[c] === 2 ? .35 : hAt(x, z); };
const lightAt = (x, z) => Math.max(W.light[cellOf(x, z)] / 255, 1 - darkness());

function initWorld(w) {
  setSize(w.size || 256); W = w; W.roads = new Set(); W.occ = new Int32Array(NN); W.road = new Uint8Array(NN); W.pass = new Uint8Array(NN); W.light = new Uint8Array(NN); W.ward = new Uint8Array(NN); W.nodeAt = new Int32Array(NN).fill(-1);
  W.nn = w.nodes.length / 5; W.amt = new Uint8Array(W.nn); W.res = new Int32Array(W.nn); W.grow = new Float32Array(W.nn).fill(1); W.flow = new Float32Array(NN); W.prey = new Float32Array(NN); W.hearth = new Float32Array(NN).fill(1e6); W.preyKey = '-'; W.mod = {}; W.chunk = Array.from({ length: CH * CH }, () => []);
  for (let i = 0; i < W.nn; i++) { const x = W.nodes[i * 5], z = W.nodes[i * 5 + 1], k = W.nodes[i * 5 + 2]; W.amt[i] = [5, 5, 3, 4, 26, 45][k]; W.nodeAt[cellOf(x, z)] = i; W.chunk[(z >> 4) * CH + (x >> 4)].push(i); }
  for (let c = 0; c < NN; c++) updPass(c);
}
const nk = i => W.nodes[i * 5 + 2], nx = i => W.nodes[i * 5], nz = i => W.nodes[i * 5 + 1];
function slopeAt(c) { const x = c % N, z = c / N | 0, H = W.H, k = z * V + x, a = H[k], b = H[k + 1], d = H[k + V], e = H[k + V + 1]; return Math.max(a, b, d, e) - Math.min(a, b, d, e); }
const hCell = c => { const k = (c / N | 0) * V + c % N, H = W.H; return (H[k] + H[k + 1] + H[k + V] + H[k + V + 1]) / 4; };
/* pass: 0 = blocked, otherwise 10x the walking cost */
function updPass(c) {
  let p = 10; const x = c % N, z = c / N | 0, h = hCell(c), n = W.nodeAt[c];
  if (W.road[c]) p = 6; else if (h < -.4) p = 0; else if (h < .15) p = 18; else if (slopeAt(c) > 1.6) p = 0;
  if (n >= 0 && W.amt[n] > 0) { const k = nk(n); if (k >= 4) p = 0; else if (p && k < 3 && p > 6) p = 15; }
  if (x < 2 || z < 2 || x > N - 3 || z > N - 3) p = 0;
  const o = W.occ[c]; if (o) { const b = G && G.bm.get(o); p = b && (b.k === 'farm' || b.k === 'gate' || (!b.done && BT[b.k].line)) ? 11 : 0; }
  W.pass[c] = p;
}
const DIR = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1];
/* A* over the grid. goal: {b: building id} ends beside it, {c: cell, near: r} ends within r cells */
function findPath(x0, z0, goal, max = 16000) {
  const P = PF, s = ++P.stamp, h = P.heap, start = cellOf(x0, z0), G0 = P.g, S = P.st, F = P.from; let gx, gz; h.n = 0;
  if (goal.b) { const b = G.bm.get(goal.b); if (!b) return null; gx = b.x + b.w / 2 - .5; gz = b.z + b.d / 2 - .5; } else { const c = goal.far && !goal.near && !W.pass[goal.c] ? openNear(goal.c % N, goal.c / N | 0) : goal.c; gx = c % N; gz = c / N | 0; }
  const far = goal.far ? 1.6 : 1; if (goal.far) max = 2.6e5; const near = goal.near || 0, H = c => { const dx = Math.abs(c % N - gx), dz = Math.abs((c / N | 0) - gz); return (Math.max(dx, dz) + .41 * Math.min(dx, dz)) * 8.5 * far; };
  G0[start] = 0; S[start] = s; F[start] = -1; h.push(0, start); let it = 0;
  while (h.n && it++ < max) {
    const c = h.pop(), x = c % N, z = c / N | 0; let end = false;
    if (goal.b) { if (W.occ[c] === goal.b) end = true; else for (let i = 0; i < 8; i += 2) if (W.occ[c + DIR[i] + DIR[i + 1] * N] === goal.b) end = true; } else end = Math.max(Math.abs(x - gx), Math.abs(z - gz)) <= near;
    if (end) { PF.budget -= it; const out = []; let k = c; while (k >= 0) { out.push(k); k = F[k]; } out.reverse(); return out; }
    for (let i = 0; i < 16; i += 2) {
      const dx = DIR[i], dz = DIR[i + 1], xx = x + dx, zz = z + dz; if (xx < 1 || zz < 1 || xx >= N - 1 || zz >= N - 1) continue;
      const n = zz * N + xx, p = W.pass[n]; if (!p) continue;
      if (i >= 8 && (!W.pass[z * N + xx] || !W.pass[zz * N + x])) continue;
      const g = G0[c] + (i >= 8 ? 1.414 : 1) * p; if (S[n] === s && G0[n] <= g) continue;
      S[n] = s; G0[n] = g; F[n] = c; h.push(g + H(n), n);
    }
  }
  PF.budget -= it; return null;
}
/* distance field that draws the Hollow toward buildings; walls cost extra so gaps are found first */
/* W.flow leads to the nearest building, W.hearth to the hall itself */
function buildFlow() { flowTo(W.flow, G.b); flowTo(W.hearth, G.b.filter(b => b.k === 'hall')); G.flowT = 4; G.flowDirty = false; }
function flowTo(f, l) {
  f.fill(1e6); const h = PF.heap; h.n = 0;
  for (const b of l) if (!BT[b.k].line && !['gate', 'lantern', 'farm'].includes(b.k)) for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) { f[z * N + x] = 0; h.push(0, z * N + x); }
  while (h.n) { const k = h.k[0], c = h.pop(); if (k > f[c] || k > 130) continue; for (let i = 0; i < 8; i += 2) { const n = c + DIR[i] + DIR[i + 1] * N; if (n < 0 || n >= NN) continue; const o = W.occ[n]; let p = o && G.bm.get(o)?.done ? 14 : W.pass[n] / 10; if (!p) continue; const d = f[c] + p; if (d < f[n]) { f[n] = d; h.push(d, n); } } }
}

/* what stands in the dark right now, and the way to it. Creatures take that before they try the town */
const unlit = b => b.done && b.k !== 'hall' && !BT[b.k].line && !BT[b.k].gate && W.ward[cellOf(b.x + b.w / 2, b.z + b.d / 2)] <= WARD;
const FAR = 110;
function buildPrey() {
  G.preyT = 3; const l = darkness() > .5 ? G.b.filter(unlit) : [], key = l.map(b => b.id).join() + G.b.length; if (key === W.preyKey) return; W.preyKey = key; const f = W.prey.fill(1e6), h = PF.heap; h.n = 0;
  for (const b of l) for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) { f[z * N + x] = 0; h.push(0, z * N + x); }
  while (h.n) { const k = h.k[0], c = h.pop(); if (k > f[c] || k > FAR) continue; for (let i = 0; i < 8; i += 2) { const n = c + DIR[i] + DIR[i + 1] * N; if (n < 0 || n >= NN) continue; const o = W.occ[n], p = o && G.bm.get(o)?.done ? 14 : W.pass[n] / 10; if (!p) continue; const d = f[c] + p + (W.ward[n] > WARD ? 4 : 0); if (d < f[n]) { f[n] = d; h.push(d, n); } } }
}

/* ----- game state ----- */
function newGame(starter = true) {
  G = { v: [], b: [], bm: new Map(), e: [], arrows: [], res: { wood: 90, stone: 45, food: 70, tools: 6, gold: 25, ore: 0, grain: 0, flour: 0, water: 40, light: 120, herb: 4, bone: 0, gem: 0 }, cap: {}, t: 0, id: 1, alarm: false, rooms: Array(12).fill(null), barrows: [], taken: [], goal: 0, log: [], morale: 70, grief: 0, won: false, over: null, ev: null, v2: 1, flags: {}, stat: { built: 0, slain: 0, born: 0, lost: 0 }, flowT: 0, wave: null, weather: { rain: 0, wind: .5, t: 60 }, spawn: [], sapT: 0, seed: W.seed, cross: null, v6: 1, items: [], brews: [], clouds: [], drops: [], mod: '' };
  for (const k of RES) G.res[k] = G.res[k] || 0;
  for (let i = 0; i < W.barrows.length; i += 2) G.barrows.push({ id: G.id++, x: W.barrows[i] + .5, z: W.barrows[i + 1] + .5, hp: 260, max: 260, t: 0 });
  const X = W.sx, Z = W.sz; for (let c = 0; c < NN; c++) updPass(c);
  addB('hall', X - 2, Z - 2, 0, true); G.hall = G.b[0]; rankBarrows();
  if (starter) {
    const near = (k, dx, dz, r) => { for (let R = 0; R < 9; R++) for (let a = 0; a < 12; a++) { const x = Math.round(X + dx + Math.cos(a / 12 * TAU) * R), z = Math.round(Z + dz + Math.sin(a / 12 * TAU) * R); if (canPlace(k, x, z, r).ok) return addB(k, x, z, r, true); } return null; };
    for (let i = 3; i < 9; i++) setRoad(X, Z + i); for (let i = -7; i <= 7; i++) if (i) setRoad(X + i, Z + 5);
    near('cottage', -6, 7, 2); near('cottage', 4, 7, 2); near('lodge', 8, -1, 3); near('forager', -9, -1, 1); near('well', -4, 0, 0); near('lantern', 2, 4, 0); near('lantern', -6, 3, 0); near('lantern', 7, 4, 0); for (const b of inDark()) near('lantern', b.x - X + b.w, b.z - Z + b.d, 0);
  }
  const spread = [['might', 7], ['might', 6], ['green', 7], ['green', 6], ['craft', 7], ['nerve', 7], ['wits', 7], ['nerve', 6]];
  spread.forEach(([k, n], i) => { const v = addV(X + 1.5 + (i % 4) * 1.1 - 2, Z + 4 + (i >> 2) * 1.2); v.s[k] = n; });
  recount(); if (starter) { const L = G.b.find(b => b.k === 'lodge'), F = G.b.find(b => b.k === 'forager'); if (L) { assign(G.v[0], L); assign(G.v[1], L); } if (F) { assign(G.v[2], F); assign(G.v[3], F); } const Q = G.b.find(b => b.k === 'well'); if (Q) assign(G.v[7], Q); }
  buildFlow();
}
function addV(x, z, o = {}) {
  const used = new Set(G.v.map(v => v.n)), fr = NAMES.filter(n => !used.has(n));
  const v = Object.assign({ id: G.id++, n: fr.length ? pick(fr) : pick(NAMES) + ' ' + G.id, x, z, px: x, pz: z, f: 0, s: { might: irnd(2, 5), craft: irnd(2, 5), green: irnd(2, 5), nerve: irnd(2, 5), wits: irnd(2, 5) }, xp: 0, lv: 1, hp: 50, hunger: rnd(10, 35), rest: rnd(80, 100), dread: 0, job: 0, home: 0, guard: false, order: null, post: null, carry: null, inside: 0, act: 'idle', cloth: pick(CLOTH), ph: rnd(6), say: '', cd: 0 }, o);
  v.ai = null; if (!v.born) v.born = Math.max(1, dayNo()); G.v.push(v); return v;
}
const vmax = v => v.bot ? v.max : 44 + v.lv * 5 + (v.guard ? 40 : 0) + (v.hero ? 60 : 0);
function setRoad(x, z) { const c = z * N + x; if (W.occ[c]) return false; const n = W.nodeAt[c]; if (n >= 0 && W.amt[n] && nk(n) < 4) killNode(n, true); if (n >= 0 && W.amt[n]) return false; W.road[c] = hCell(c) < .25 ? 2 : 1; W.roads.add(c); updPass(c); HOOK.land(c); return true; }
function killNode(i, gone) { W.amt[i] = 0; W.grow[i] = gone ? -1 : 0; W.res[i] = 0; const c = cellOf(nx(i), nz(i)); if (gone) W.nodeAt[c] = -1; updPass(c); HOOK.node(i); }
const times = (c, m) => { if (m === 1) return c; const o = {}; for (const k in c) o[k] = Math.ceil(c[k] * m); return o; };
/* the first few of a kind are cheap, and each one after that costs a fifth more. Light and lines never do */
const dearer = k => { const D = BT[k]; if (D.line || D.gate || ['lantern', 'turret', 'hall'].includes(k)) return 1; const n = G.b.filter(b => b.k === k && !(b.bare > 20)).length - (k === 'cottage' ? 3 : 1); return n > 0 ? Math.min(3, 1 + .2 * n) : 1; };
function costOf(k, x, z) { if (k === 'road' && x !== undefined && hCell(z * N + x) < .25) return { wood: 2 }; return k === 'lodge' && !G.b.some(b => b.k === 'lodge' && !(b.bare > 20)) ? {} : times(BT[k].cost, dearer(k)); } /* with no Woodcutter that still has trees, the next one is free, so a village can always recover */
const afford = c => Object.keys(c).every(k => G.res[k] >= c[k]);
const pay = (c, m = 1) => { for (const k in c) G.res[k] = Math.max(0, G.res[k] - c[k] * m); };
const why = c => 'Need ' + Object.keys(c).filter(k => G.res[k] < c[k]).map(k => Math.ceil(c[k] - G.res[k]) + ' more ' + k).join(', ');
function dims(k, r) { const D = BT[k]; return r & 1 ? [D.d, D.w] : [D.w, D.d]; }
/* placement rules: bounds, overlap, water, slope, haunted ground, and special needs */
function canPlace(k, x, z, r = 0) {
  const D = BT[k]; if (!D) return { ok: false, why: 'Unknown building' }; if ((k === 'alch' || k === 'workshop') && G.b.some(b => b.k === k)) return { ok: false, why: `One ${D.n} is enough` }; const [w, d] = dims(k, r);
  if (!(x >= 4 && z >= 4 && x + w <= N - 4 && z + d <= N - 4)) return { ok: false, why: 'Too close to the edge' };
  if (D.raze) { const c = z * N + x; return W.occ[c] && G.bm.get(W.occ[c]).k !== 'hall' || W.road[c] ? { ok: true } : { ok: false, why: 'Nothing here' }; }
  let mn = 1e9, mx = -1e9, near = 0;
  for (let j = z; j <= z + d; j++) for (let i = x; i <= x + w; i++) { const h = W.H[j * V + i]; mn = Math.min(mn, h); mx = Math.max(mx, h); }
  for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) {
    const c = j * N + i, o = W.occ[c], n = W.nodeAt[c];
    if (o) { if (k === 'gate' && G.bm.get(o).k === 'wall') continue; return { ok: false, why: 'Something is already here' }; }
    if (W.road[c] && k !== 'wall') return { ok: false, why: k === 'road' ? 'Already a road' : 'A road is in the way' };
    if (n >= 0 && W.amt[n] && nk(n) >= 4) return { ok: false, why: 'A boulder is in the way' };
  }
  if (D.road) { if (mn < .1 && mx > 2.5 || mx - mn > 1.8) return { ok: false, why: 'Too steep' }; return { ok: true }; }
  if (mn < .3) return { ok: false, why: 'Cannot build on water' };
  if (mx - mn > (D.line || D.gate ? 1.8 : 2.8)) return { ok: false, why: 'Too steep' };
  for (const b of G.barrows) if (hyp(x + w / 2 - b.x, z + d / 2 - b.z) < 11) return { ok: false, why: 'The ground here is wrong' };
  if (D.gather && D.gather.kind[0] >= 4) { const X = x + w / 2, Z = z + d / 2, q = D.gather.rad; for (let j = Math.max(0, Z - q >> 4); j <= Math.min(CH - 1, Z + q >> 4) && !near; j++) for (let i = Math.max(0, X - q >> 4); i <= Math.min(CH - 1, X + q >> 4) && !near; i++) for (const n of W.chunk[j * CH + i]) if (W.amt[n] && D.gather.kind.includes(nk(n)) && hyp(nx(n) - X, nz(n) - Z) < q) { near = 1; break; } if (!near) return { ok: false, why: k === 'mine' ? 'No ore within 7 tiles' : 'No boulders within 16 tiles' }; }
  return { ok: true };
}
function addB(k, x, z, r, done, o = {}) {
  const D = BT[k], [w, d] = dims(k, r);
  if (!D.line && !D.gate && k !== 'lantern' && !o.id) { let s = 0, n = 0; for (let j = z; j <= z + d; j++) for (let i = x; i <= x + w; i++) { s += W.H[j * V + i]; n++; } s /= n; for (let j = z; j <= z + d; j++) for (let i = x; i <= x + w; i++) { W.H[j * V + i] = s; W.mod[j * V + i] = +s.toFixed(2); } }
  const b = Object.assign({ id: G.id++, k, x, z, r, w, d, hp: done ? D.hp : D.hp * .2, max: D.hp, done: !!done, prog: done ? 1 : 0, in: {}, out: {}, st: '', grow: 0, rush: 0, cd: 0, snuff: 0, age: 0 }, o);
  G.b.push(b); G.bm.set(b.id, b);
  for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) { const c = j * N + i, n = W.nodeAt[c]; if (n >= 0 && nk(n) < 4) killNode(n, true); W.occ[c] = b.id; }
  for (let j = z - 1; j <= z + d; j++) for (let i = x - 1; i <= x + w; i++) updPass(j * N + i);
  G.flowDirty = true; HOOK.land(z * N + x, w, d); return b;
}
function place(k, x, z, r = 0) {
  const D = BT[k], ok = canPlace(k, x, z, r); if (!ok.ok) return ok;
  if (D.raze) { raze(x, z); return { ok: true }; }
  const c = costOf(k, x, z); if (!afford(c)) return { ok: false, why: why(c) };
  pay(c);
  if (D.road) { setRoad(x, z); HOOK.fx('dust', x + .5, yAt(x + .5, z + .5), z + .5, 3); return { ok: true }; }
  if (k === 'wall' && W.road[z * N + x]) { W.road[z * N + x] = 0; W.roads.delete(z * N + x); k = 'gate'; } else if (k === 'gate') { const o = G.bm.get(W.occ[z * N + x]); if (o) removeB(o); }
  const b = addB(k, x, z, r, false); HOOK.fx('dust', x + b.w / 2, hAt(x, z), z + b.d / 2, 6 + b.w * 2); HOOK.snd('place', x, z); return { ok: true, b };
}
function raze(x, z) {
  const c = z * N + x, b = G.bm.get(W.occ[c]);
  if (b && b.k !== 'hall') { if (b.k !== 'lodge' || count(G, 'lodge') > 1) for (const k in BT[b.k].cost) G.res[k] = Math.min(G.cap[k], G.res[k] + Math.floor(BT[b.k].cost[k] / 2)); destroyB(b, true); }
  else if (W.road[c]) { W.road[c] = 0; W.roads.delete(c); updPass(c); HOOK.land(c); HOOK.fx('dust', x + .5, yAt(x + .5, z + .5), z + .5, 4); }
}
function removeB(b) {
  G.b.splice(G.b.indexOf(b), 1); G.bm.delete(b.id);
  for (let j = b.z; j < b.z + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) W.occ[j * N + i] = 0;
  for (let j = b.z - 1; j <= b.z + b.d; j++) for (let i = b.x - 1; i <= b.x + b.w; i++) updPass(j * N + i);
  for (const v of G.v) { if (v.inside === b.id) { v.inside = 0; resetAI(v); } if (v.job === b.id) { v.job = 0; resetAI(v); } if (v.home === b.id) v.home = 0; }
  G.flowDirty = true; HOOK.land(b.z * N + b.x, b.w, b.d);
}
function destroyB(b, calm) {
  const inn = G.v.filter(v => v.inside === b.id); removeB(b); HOOK.fx('rubble', b.x + b.w / 2, hAt(b.x, b.z), b.z + b.d / 2, 14 + b.w * b.d * 2); HOOK.snd('crash', b.x, b.z);
  if (!calm) { for (const v of inn) { v.dread = Math.min(99, v.dread + 25); hurtV(v, 8); } if (isNight() && nightNo() > 2 && inn.length && G.e.some(e => !e.home && hyp(e.x - b.x - b.w / 2, e.z - b.z - b.d / 2) < 6)) { const v = inn.filter(v => !v.gone && !v.guard)[0]; if (v) takeV(v); } if (!BT[b.k].line) HOOK.say(`${BT[b.k].n} has fallen!`, 'bad', b.x, b.z); if (b.k === 'hall') gameOver('The Hearth went out. The dark keeps the vale now.'); }
  recount();
}
function recount() {
  let s = 0, beds = 0, shelter = 8; const n = k => G.rooms.filter(r => r && r.k === k && !r.dig).length;
  for (const b of G.b) if (b.done) { s += b.k === 'store' ? ROOMY[lvOf(b)] : BT[b.k].store || 0; beds += bedsOf(b); }
  s += n('vault') * 50; for (const k of RES) G.cap[k] = 60 + s; G.cap.food += n('larder') * 80; G.cap.gold += 200;
  beds += n('bunks') * 6; shelter += n('bunks') * 6;
  G.beds = beds; G.shelter = shelter; G.arm = n('armoury') ? 1.3 : 1; G.shrine = n('shrine'); G.infirm = n('infirm'); G.posts = G.b.reduce((a, b) => a + (b.k === 'watch' && b.done ? 3 + 2 * lvOf(b) : 0), 0); if (G.posts) G.posts += G.b.filter(b => b.k === 'tower' && b.done).length; G.hall = G.b.find(b => b.k === 'hall');
  muster();
  for (const v of G.v) if (v.home && !G.bm.get(v.home)) v.home = 0;
  const cnt = {}; for (const v of G.v) if (v.home) cnt[v.home] = (cnt[v.home] || 0) + 1;
  for (const v of G.v) if (!v.home) for (const b of G.b) { if (!b.done || !BT[b.k].beds) continue; const cap = b.k === 'hall' ? shelter : bedsOf(b); if ((cnt[b.id] || 0) < cap) { v.home = b.id; cnt[b.id] = (cnt[b.id] || 0) + 1; break; } }
}
const workersOf = b => G.v.filter(v => v.job === b.id);
function assign(v, b) { if (v.guard) return false; if (b && workersOf(b).length >= (BT[b.k].job || 0)) return false; v.job = b ? b.id : 0; resetAI(v); return true; }
function bestFor(b) { const st = BT[b.k].stat; return G.v.filter(v => !v.guard && !v.job).sort((a, c) => c.s[st] - a.s[st])[0]; }
/* the first two guards are cheap, each one after that costs a little more */
const guardCost = () => 10 + 4 * Math.max(0, G.v.filter(v => v.guard).length - 1);
function train(v, at) {
  if (G.v.filter(u => u.guard).length >= G.posts) return { ok: false, why: G.posts ? 'No room for more guards. Build another Watch house' : 'Build a Watch house first' };
  const c = { gold: guardCost() }; if (!afford(c)) return { ok: false, why: why(c), c };
  v = v || G.v.filter(u => !u.guard).sort((a, b) => (b.s.nerve + b.s.might - (b.job ? 4 : 0)) - (a.s.nerve + a.s.might - (a.job ? 4 : 0)))[0]; if (!v) return { ok: false, why: 'No one left to train' };
  pay(c); v.guard = true; v.job = 0; v.hp = vmax(v); resetAI(v); dressUp(v); const w = [at, ...watches().reverse()].find(b => b && b.done && rosterOf(b).length < placesIn(b)) || watches().pop(); v.wh = w.id; v.post = { x: w.x + w.w / 2 + rnd(-2, 2), z: w.z + w.d + 1.5 }; HOOK.snd('train', v.x, v.z); staffTowers(); return { ok: true, v };
}
function dig(i, k) { const R = ROOMS[k]; if (G.rooms[i]) return { ok: false, why: 'Already dug' }; if (i >= 3 && !(G.rooms[i - 3] && !G.rooms[i - 3].dig)) return { ok: false, why: 'Dig the room above first' }; if (!afford(R.cost)) return { ok: false, why: why(R.cost) }; pay(R.cost); G.rooms[i] = { k, dig: 25 }; return { ok: true }; }
const rushRisk = b => { const w = workersOf(b); if (!w.length) return 1; const s = w.reduce((a, v) => a + v.s[BT[b.k].stat], 0) / w.length; return clamp(.5 - s * .035 - G.morale * .0015 + b.rush * .006, .06, .9); };
function rush(b) {
  const D = BT[b.k], r = rushRisk(b), w = workersOf(b), res = D.gather ? D.gather.res : D.out || Object.keys(D.recipe?.o || {})[0]; if (!res || !w.length || !b.done) return null;
  b.rush = Math.min(100, b.rush + 60);
  if (Math.random() < r) { b.hp -= b.max * .25; for (const v of w) { v.dread = Math.min(99, v.dread + 15); hurtV(v, 10); } HOOK.fx('fire', b.x + b.w / 2, hAt(b.x, b.z) + 2, b.z + b.d / 2, 20); HOOK.snd('crash', b.x, b.z); HOOK.say(`Rushing the ${D.n} went wrong. A fire broke out.`, 'bad', b.x, b.z); if (b.hp <= 0) destroyB(b); return false; }
  const n = Math.min(res === 'tools' ? 3 : 10, G.cap[res] - G.res[res]); G.res[res] += Math.max(0, n); for (const v of w) gainXP(v, 6); HOOK.fx('spark', b.x + b.w / 2, hAt(b.x, b.z) + 3, b.z + b.d / 2, 16); HOOK.snd('bell', b.x, b.z); HOOK.say(`Rush worked: +${Math.floor(Math.max(0, n))} ${res}.`, 'good', b.x, b.z); return true;
}
function gainXP(v, n) { v.xp += n; if (v.xp >= v.lv * 40 && v.lv < 40) { v.xp = 0; v.lv++; const b = G.bm.get(v.job), k = v.guard ? pick(['might', 'nerve']) : b ? BT[b.k].stat : pick(Object.keys(STATS)); v.s[k] = Math.min(10, v.s[k] + 1); v.hp = Math.min(vmax(v), v.hp + 8); HOOK.fx('level', v.x, yAt(v.x, v.z) + 1.4, v.z, 6); if (HOOK.level) HOOK.level(v); } }
function hurtV(v, d, e) { if (v.gone) return; if (v.bot) { hurtBot(v, d); return; } if (v.stone > 0) d /= 2.2; if (v.guard) { d /= 1 + armor(v); if (e && pkd(v.a, 'thorn')) { e.hp -= d * .6; if (e.hp <= 0) killE(e); } } v.hp -= d; v.flash = .15; HOOK.fx('hit', v.x, yAt(v.x, v.z) + .8, v.z, 3); if (v.hp <= 0 && !notToday(v)) takeV(v); }
/* light horror: fallen folk are dragged to a barrow, and can be rescued */
function takeV(v) {
  if (v.gone) return; v.gone = true; releaseV(v); G.v.splice(G.v.indexOf(v), 1); G.stat.lost++; G.grief = Math.min(40, G.grief + 9);
  const l = barrowsUp(), at = l.sort((a, b) => hyp(a.x - v.x, a.z - v.z) - hyp(b.x - v.x, b.z - v.z))[0];
  if (at) G.taken.push(Object.assign(keepLife(v), { at: at.id, day: dayNo() })); else strip(v);
  HOOK.fx('taken', v.x, yAt(v.x, v.z) + .5, v.z, 18); HOOK.snd('taken', v.x, v.z); HOOK.say(at ? `${v.n} was taken into the dark. Break the barrow to free them.` : `${v.n} is gone.`, 'bad', v.x, v.z);
  for (const u of G.v) if (hyp(u.x - v.x, u.z - v.z) < 12) u.dread = Math.min(99, u.dread + 12);
  recount(); if (!G.v.length) gameOver('The last lantern has no one left to light it.');
}
function gameOver(t) { if (!G.over) { G.over = t; HOOK.over(t); } }

/* ----- villager AI: each routine is a generator that yields once per sim step ----- */
function releaseV(v) { if (v.resv >= 0 && W.res[v.resv] === v.id) W.res[v.resv] = 0; v.resv = -1; }
function resetAI(v) { releaseV(v); v.ai = null; v.bed = v.mat = 0; v.act = 'idle'; if (v.inside && !G.bm.get(v.inside)) v.inside = 0; }
function* wait(v, t, act = 'idle') { v.act = act; for (t /= DT; t > 0; t--) yield; }
const speedOf = v => (v.guard ? 3 * (v.a && GEAR[v.a.k].sp || 1) : 2.7) * (v.rest < 15 ? .75 : 1) * (v.hunger > 95 ? .75 : 1);
function doorOut(v) { const b = G.bm.get(v.inside); v.inside = 0; if (!b) return; const p = doorCell(b); if (p) { v.x = v.px = p[0]; v.z = v.pz = p[1]; } }
function doorCell(b) {
  const cx = b.x + b.w / 2, cz = b.z + b.d / 2, r = b.r, front = [[cx, b.z + b.d + .5], [b.x + b.w + .5, cz], [cx, b.z - .5], [b.x - .5, cz]];
  for (let i = 0; i < 4; i++) { const p = front[(r + i) & 3]; if (W.pass[cellOf(p[0], p[1])]) return p; }
  for (let j = b.z - 1; j <= b.z + b.d; j++) for (let i = b.x - 1; i <= b.x + b.w; i++) if (W.pass[j * N + i]) return [i + .5, j + .5]; return null;
}
/* somebody shut in on all sides climbs out, and is at the hall */
function climbOut(v) { const H = G.hall; if (!H || v.bot || v.inside) return; const q = [cellOf(v.x, v.z)], S = new Set(q); while (q.length) { const c = q.pop(); for (const n of [c - 1, c + 1, c - N, c + N]) if (W.pass[n] && !S.has(n)) { if (S.size > 80) return; S.add(n); q.push(n); } } const p = doorCell(H); if (p) { v.x = v.px = p[0]; v.z = v.pz = p[1]; } }
function* go(v, goal, stop) {
  if (v.inside) { if (v.inside === goal.b) return true; doorOut(v); }
  for (let tries = 0; tries < 4; tries++) {
    while (PF.budget <= 0) yield;
    const p = findPath(v.x, v.z, goal); if (!p) { v.say = 'Cannot find a way'; yield* wait(v, 1.5); climbOut(v); return false; }
    let ok = true; const jx = ((v.id * 7) % 5 - 2) * .1, jz = ((v.id * 3) % 5 - 2) * .1;
    for (let i = p.length > 1 ? 1 : 0; i < p.length; i++) {
      const c = p[i], tx = c % N + .5 + jx, tz = (c / N | 0) + .5 + jz;
      if (!W.pass[c] && i) { ok = false; break; }
      for (let g = 0; g < 200; g++) {
        const dx = tx - v.x, dz = tz - v.z, d = hyp(dx, dz), here = W.pass[cellOf(v.x, v.z)] || 10, sp = speedOf(v) * DT * (here <= 6 ? 1.7 : here >= 15 ? .8 : 1);
        if (d <= sp) { v.x = tx; v.z = tz; break; }
        v.x += dx / d * sp; v.z += dz / d * sp; v.f = angLerp(v.f, Math.atan2(dx, dz), .3); v.act = 'walk'; v.ph += sp * 4.2;
        if (stop && stop()) { v.act = 'idle'; return true; } yield;
      }
    }
    if (ok) { v.act = 'idle'; return true; }
  } return false;
}
function* goIn(v, b) { if (v.inside === b.id) return true; if (!(yield* go(v, { b: b.id }))) return false; if (!G.bm.get(b.id) || !b.done) return false; v.inside = b.id; v.x = v.px = b.x + b.w / 2; v.z = v.pz = b.z + b.d / 2; v.act = 'in'; return true; }
const face = (v, x, z) => { v.f = Math.atan2(x - v.x, z - v.z); };
function nearestStore(v) { let q = 1e9, r = null; for (const b of G.b) if (b.done && BT[b.k].store) { const d = hyp(b.x + b.w / 2 - v.x, b.z + b.d / 2 - v.z); if (d < q) { q = d; r = b; } } return r; }
const total = o => { let s = 0; for (const k in o) s += o[k]; return s; };
/* the right person in the right place: skill 2 works at two thirds of the usual speed, skill 10 at twice that of skill 3 */
const jobLv = v => { const b = v.job && !v.lent && G.bm.get(v.job); return b && b.lv ? 1 + .25 * (b.lv - 1) : 1; };
const workRate = (v, st) => (.42 + v.s[st] * .12) * jobLv(v) * (.6 + G.morale / 170) * (G.res.tools >= 1 ? 1.15 : .95) * (G.res.water < 1 ? .8 : 1) * (v.rest < 15 ? .7 : 1);
function* haul(v, b) {
  let k = null; for (const r in b.out) if (b.out[r] > 0 && G.cap[r] - G.res[r] >= 1 && (!k || b.out[r] > b.out[k])) k = r; if (!k) return false;
  if (!(yield* go(v, { b: b.id }))) return false;
  const n = Math.min(6, Math.floor(b.out[k] || 0)); if (n <= 0) return true; b.out[k] -= n; v.carry = { k, n }; return yield* deliver(v);
}
function* deliver(v) {
  const s = nearestStore(v); if (!s || !v.carry) { v.carry = null; return false; }
  if (!(yield* go(v, { b: s.id }))) { v.carry = null; return false; }
  const { k, n } = v.carry, m = Math.min(n, Math.max(0, G.cap[k] - G.res[k])); G.res[k] += m; v.carry = null; G.stat[k] = (G.stat[k] || 0) + m; HOOK.snd('drop', v.x, v.z); yield* wait(v, .3); return true;
}
function findNode(b, D) { let q = 1e9, r = -1; const cx = b.x + b.w / 2, cz = b.z + b.d / 2, R = D.rad; for (let j = Math.max(0, cz - R >> 4); j <= Math.min(CH - 1, cz + R >> 4); j++) for (let i = Math.max(0, cx - R >> 4); i <= Math.min(CH - 1, cx + R >> 4); i++) for (const n of W.chunk[j * CH + i]) if (W.amt[n] > 0 && W.grow[n] >= 1 && !W.res[n] && D.kind.includes(nk(n)) && !(W.bad && W.bad[n] > G.t)) { const d = hyp(nx(n) - cx, nz(n) - cz); if (d < R && d < q) { q = d; r = n; } } return r; }
/* a village without tools works slowly, so the Smith makes some before anything else */
const toolsFirst = b => b.k === 'smithy' && G.res.tools < 1 && total(b.out) < 1 && ((b.in.ore || 0) >= 2 || G.res.ore >= 2) && ((b.in.wood || 0) >= 1 || G.res.wood >= 1);
const OUTCAP = 12, READY = 4;
/* tap-to-collect: goods wait over the building; anything left waiting is carried in by hand, only slower */
const ready = b => { if (!b.done) return null; let k = null; for (const r in b.out) if (b.out[r] >= 1 && (!k || b.out[r] > b.out[k])) k = r; return k && total(b.out) >= READY ? k : null; };
function collect(b) { const got = {}; for (const k in b.out) { const m = Math.min(Math.floor(b.out[k]), Math.floor(G.cap[k] - G.res[k])); if (m > 0) { b.out[k] -= m; G.res[k] += m; got[k] = m; G.stat.got = (G.stat.got || 0) + m; } } b.wait = 0; if (total(got)) for (const v of workersOf(b)) gainXP(v, 1); return got; }
function* work(v, b) {
  if (b.q && b.q.length && !toolsFirst(b)) { yield* craft(v, b); return; } if (b.k === 'workshop') { yield* tinker(v, b); return; } const D = BT[b.k], held = total(b.out);
  if (held >= OUTCAP * lvOf(b) || (held > 0 && b.st === 'none' && b.wait > 10)) { if (yield* haul(v, b)) return; if (held >= OUTCAP * lvOf(b)) { b.st = 'full'; yield* goIn(v, b); yield* wait(v, 2, 'in'); return; } }
  if (D.gather) {
    const n = findNode(b, D.gather); if (n < 0 && D.gather.kind[0] >= 4) { yield* digDeep(v, b, D); return; } if (n < 0) { b.st = 'none'; yield* goIn(v, b); yield* wait(v, 3, 'in'); return; }
    W.res[n] = v.id; v.resv = n; b.st = 'ok';
    const got = yield* go(v, { c: cellOf(nx(n), nz(n)), near: 1 }); if (!got || W.amt[n] <= 0) { (W.bad = W.bad || {})[n] = G.t + 60; releaseV(v); return; }
    face(v, nx(n), nz(n)); let p = 0, k = 0; v.act = 'work';
    while (p < D.gather.time) { p += DT * workRate(v, D.stat); v.act = 'work'; v.ph += DT * 9; if (++k % 14 === 0) { HOOK.fx(D.gather.res === 'wood' ? 'chip' : D.gather.res === 'food' ? 'leaf' : 'stone', nx(n), hAt(nx(n), nz(n)) + .7, nz(n), 3); HOOK.snd(D.gather.snd, v.x, v.z); } yield; }
    const y = Math.min(D.gather.y, W.amt[n]); W.amt[n] -= y; if (W.amt[n] <= 0) { killNode(n); HOOK.fx('leaf', nx(n), hAt(nx(n), nz(n)) + 1.5, nz(n), nk(n) < 3 ? 10 : 3); } releaseV(v);
    v.carry = { k: D.gather.res, n: y }; gainXP(v, 1); if (b.k === 'forager' && Math.random() < .3) b.out.herb = (b.out.herb || 0) + 1; if (!(yield* go(v, { b: b.id }))) { v.carry = null; return; }
    b.out[D.gather.res] = (b.out[D.gather.res] || 0) + y; v.carry = null; return;
  }
  if (D.farm) {
    b.st = 'ok'; const c = (b.z + irnd(0, b.d - 1)) * N + b.x + irnd(0, b.w - 1); if (!(yield* go(v, { c }))) return;
    if (b.grow >= 1) { let p = 0; while (p < 3) { p += DT * workRate(v, D.stat); v.act = 'work'; v.ph += DT * 8; yield; } if (b.grow >= 1) { b.left = (b.left ?? 5) - 1; const f = fertOf(b), q = Math.round((7 + 8 * f) * millBoost()); b.out.food = (b.out.food || 0) + q; HOOK.fx('leaf', v.x, yAt(v.x, v.z) + .4, v.z, 6); if (b.left <= 0) { b.grow = 0; b.left = 5; } gainXP(v, 2); } return; }
    let p = 0; while (p < 2.5) { p += DT; v.act = 'work'; v.ph += DT * 6; b.grow = Math.min(1, b.grow + DT * .0062 * workRate(v, D.stat) * (.5 + fertOf(b)) * (1 + G.weather.rain * .5)); yield; } if (Math.random() < .3) HOOK.snd('rustle', v.x, v.z); gainXP(v, .5); return;
  }
  if (D.recipe) {
    const R = D.recipe; let sell = null;
    if (b.k === 'smithy' && G.res.tools >= 14) { b.st = 'ok'; yield* goIn(v, b); yield* wait(v, 2, 'in'); return; }
    if (D.market) { sell = ['wood', 'stone', 'food', 'tools'].map(k => [k, G.res[k] / G.cap[k] * (k === 'food' ? .7 : 1)]).sort((a, c) => c[1] - a[1])[0]; if (sell[1] < .3 || G.res[sell[0]] < 24) { b.st = 'in:goods'; yield* goIn(v, b); yield* wait(v, 2, 'in'); return; } }
    for (const k in R.i) if ((b.in[k] || 0) < R.i[k]) {
      const have = Math.floor(G.res[k]); if (have < 1) { b.st = 'in:' + k; yield* goIn(v, b); yield* wait(v, 2, 'in'); return; }
      const s = nearestStore(v); if (!s || !(yield* go(v, { b: s.id }))) return; const n = Math.min(6, Math.floor(G.res[k])); if (n < 1) return; G.res[k] -= n; v.carry = { k, n }; yield* wait(v, .3); if (yield* go(v, { b: b.id })) b.in[k] = (b.in[k] || 0) + n; v.carry = null; return;
    }
    if (!(yield* goIn(v, b))) return; b.st = 'ok'; for (const k in R.i) b.in[k] -= R.i[k]; if (sell) G.res[sell[0]] -= sell[0] === 'tools' ? 3 : 8;
    const low = b.k === 'smithy' && G.res.tools < 2; let p = 0, k = 0; while (p < R.t) { if (b.q && b.q.length && !low && p < R.t * .7) { for (const k in R.i) b.in[k] += R.i[k]; return; } p += DT * workRate(v, D.stat); v.act = 'in'; b.busy = .3; if (++k % 40 === 0) { HOOK.snd(b.k === 'smithy' ? 'anvil' : 'tap', b.x, b.z); if (b.k === 'smithy') HOOK.fx('spark', b.x + b.w / 2, hAt(b.x, b.z) + 1.5, b.z + b.d / 2, 4); } yield; }
    for (const o in R.o) b.out[o] = (b.out[o] || 0) + R.o[o]; gainXP(v, 2); return;
  }
  b.st = b.k === 'alch' ? 'want' : 'ok'; if (yield* goIn(v, b)) { yield* wait(v, 3, 'in'); if (b.k !== 'alch') gainXP(v, .6); }
}
/* with nothing left on the surface, a Quarry or mine goes underground: slower, but it never runs dry */
function* digDeep(v, b, D) { b.st = 'ok'; if (!(yield* goIn(v, b))) return; let p = 0, k = 0; const y = D.gather.y; while (p < D.gather.time * 3.2) { p += DT * workRate(v, D.stat); v.act = 'in'; b.busy = .3; if (++k % 30 === 0) HOOK.snd(D.gather.snd, b.x, b.z); yield; } b.out[D.gather.res] = (b.out[D.gather.res] || 0) + y; gainXP(v, 1); }
const fertOf = b => { if (b.fert === undefined) { let s = 0; for (let j = 0; j < b.d; j++) for (let i = 0; i < b.w; i++) s += W.fert[(b.z + j) * N + b.x + i]; b.fert = s / (255 * b.w * b.d); } return b.fert; };
function* build(v, b) {
  if (!(yield* go(v, { b: b.id }))) { b.skip = G.t + 8; return; } let k = 0; v.act = 'work';
  while (G.bm.get(b.id) && !b.done) {
    face(v, b.x + b.w / 2, b.z + b.d / 2); v.act = 'work'; v.ph += DT * 10; const r = DT * workRate(v, 'craft') / BT[b.k].time; b.prog += r; b.hp = Math.min(b.max, b.hp + b.max * .8 * r);
    if (++k % 12 === 0) { HOOK.snd(k % 24 ? 'saw' : 'hammer', v.x, v.z); HOOK.fx('chip', v.x + Math.sin(v.f) * .6, yAt(v.x, v.z) + .8, v.z + Math.cos(v.f) * .6, 2); }
    if (b.prog >= 1) finishB(b); yield;
  } gainXP(v, 1.5);
}
function finishB(b) {
  b.done = true; b.prog = 1; b.hp = b.max; G.stat.built++; if (b.k === 'tower') staffTowers(); G.flowDirty = true; for (let j = b.z - 1; j <= b.z + b.d; j++) for (let i = b.x - 1; i <= b.x + b.w; i++) updPass(j * N + i);
  for (const v of G.v) if (!v.inside && W.occ[cellOf(v.x, v.z)] === b.id && !W.pass[cellOf(v.x, v.z)]) { const p = doorCell(b); if (p) { v.x = v.px = p[0]; v.z = v.pz = p[1]; } }
  HOOK.fx('dust', b.x + b.w / 2, hAt(b.x, b.z), b.z + b.d / 2, 8); if (!BT[b.k].line) { HOOK.snd('bell', b.x, b.z); HOOK.say(`${BT[b.k].n} finished.`, 'quiet', b.x, b.z); }
  recount(); autoPath(b); if (BT[b.k].job && G.auto !== false) { if (bestFor(b)) assign(bestFor(b), b); autoStaff(); }
}
/* finished buildings join themselves to the village with a free path from their door */
function autoPath(b) {
  if (BT[b.k].line || b.k === 'gate' || b.k === 'lantern' || !G.hall) return; const d = doorCell(b); if (!d) return; let q = 400, to = -1; for (const c of W.roads) { const e = (c % N + .5 - d[0]) ** 2 + ((c / N | 0) + .5 - d[1]) ** 2; if (e < q) { q = e; to = c; } } if (to < 0) return;
  const p = findPath(d[0], d[1], { c: to }, 6000); if (!p || p.length > 24) return; let last = p[0]; for (const c of p) { const lay = k => { if (!W.occ[k] && !W.road[k] && hCell(k) >= .25) setRoad(k % N, k / N | 0); }; lay(c); if (c % N !== last % N && (c / N | 0) !== (last / N | 0)) lay((last / N | 0) * N + c % N); last = c; }
}
/* spare hands fill empty jobs, except where the player has taken someone off */
function autoStaff() { if (G.auto === false || G.guide != null && G.b.filter(b => !b.done).length) return; let idle = G.v.filter(v => !v.guard && !v.job).length; const l = G.b.filter(b => b.done && BT[b.k].job && !b.hand && b.st !== 'none').sort((a, b) => workersOf(a).length - workersOf(b).length); for (let r = 0; r < 3; r++) for (const b of l) if (idle > 2 && workersOf(b).length < BT[b.k].job && workersOf(b).length <= r) { assign(bestFor(b), b); idle--; } }
function* repair(v, b) { if (!(yield* go(v, { b: b.id }))) return; for (let i = 0; i < 80 && G.bm.get(b.id) && b.hp < b.max; i++) { b.hp = Math.min(b.max, b.hp + DT * 9 * workRate(v, 'craft')); v.act = 'work'; v.ph += .5; if (i % 14 === 0) HOOK.snd('hammer', v.x, v.z); yield; } }
function* eat(v) { const s = nearestStore(v); if (!s || !(yield* go(v, { b: s.id }))) return; if (G.res.food < 1) return; v.inside = s.id; yield* wait(v, 1.6, 'in'); const n = Math.min(2, Math.floor(G.res.food)); G.res.food -= n; v.hunger = Math.max(0, v.hunger - 34 * n); }
function* sleep(v) {
  const h = G.bm.get(v.home) || G.hall; v.say = 'Going home'; if (!h || !(yield* goIn(v, h))) { yield* wait(v, 1); return; } v.say = 'Asleep';
  while (isNight() && !G.alarm) { v.act = 'in'; v.rest = Math.min(100, v.rest + DT * 1.3); v.hp = Math.min(vmax(v), v.hp + DT * .25); yield; }
}
function* shelter(v) {
  const n = G.v.filter(u => u !== v && u.inside === G.hall?.id).length; let b = G.hall && n < G.shelter ? G.hall : G.bm.get(v.home) || G.hall; v.say = 'Running for shelter';
  if (!b || !(yield* goIn(v, b))) { yield* wait(v, 1); return; } v.say = 'Sheltering'; while (G.alarm || v.panic > 0) { v.act = 'in'; yield; }
}
/* the closest walkable cell, for orders given on top of a building or water */
const RINGS = []; for (let j = -20; j <= 20; j++) for (let i = -20; i <= 20; i++) RINGS.push([i, j, hyp(i, j)]); RINGS.sort((a, b) => a[2] - b[2]);
const openNear = (x, z) => { for (const [i, j] of RINGS) { const X = Math.floor(x) + i, Z = Math.floor(z) + j; if (X > 0 && Z > 0 && X < N && Z < N && W.pass[Z * N + X]) return Z * N + X; } return cellOf(x, z); };
/* a patrol is a loop of places: around everything you have built, or back and forth between the hall and one spot */
let LAPS = null;
function patrolPts(p) {
  const H = G.hall, X = H ? H.x + 2.5 : N / 2, Z = H ? H.z + 2.5 : N / 2; if (p.x !== undefined) return [openNear(X, Z + 5), openNear(p.x, p.z)];
  const key = W.seed + ':' + N + ':' + G.b.length + ':' + G.id; if (LAPS && LAPS.key === key) return LAPS.pts; const pts = [];
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, dx = Math.cos(a), dz = Math.sin(a); let r = 8; for (const b of G.b) { if (BT[b.k].line) continue; const x = b.x + b.w / 2 - X, z = b.z + b.d / 2 - Z, along = x * dx + z * dz; if (along > 0 && Math.abs(x * dz - z * dx) < 5 + along * .2) r = Math.max(r, along + Math.max(b.w, b.d) / 2 + 2); } for (r = Math.min(r, 40); r > 5; r -= 2) { const c = openNear(X + dx * r, Z + dz * r); if (W.flow[c] < 1e5 && hyp(c % N + .5 - X - dx * r, (c / N | 0) + .5 - Z - dz * r) < 4) { if (!pts.includes(c)) pts.push(c); break; } } }
  if (!pts.length) pts.push(openNear(X, Z + 5)); LAPS = { key, pts }; return pts;
}
/* Watchtowers only work with a guard inside. An empty one takes a free guard when it is finished, when a guard is trained, and every morning */
const inTower = b => G.v.find(v => v.guard && v.tower === b.id), freeGuards = () => G.v.filter(v => v.guard && !v.tower);
function manTower(b, v) { if (!b || !b.done || !v || inTower(b)) return false; v.tower = b.id; v.order = v.patrol = null; b.hand = false; if (!v.inside) resetAI(v); return true; }
function staffTowers() { if (G.auto === false) return; for (const b of G.b) if (b.k === 'tower' && b.done && !b.hand && !inTower(b)) { const l = freeGuards(); if (l.length < 2) return; manTower(b, l.filter(v => !v.order).sort((a, c) => !!a.patrol - !!c.patrol || hyp(a.x - b.x, a.z - b.z) - hyp(c.x - b.x, c.z - b.z))[0]); } }
function* guard(v) {
  if (v.tower && !v.order) {
    const b = G.bm.get(v.tower); if (!b || !b.done) { v.tower = 0; v.post = { x: v.x, z: v.z }; return; }
    if (v.hunger > 70 && G.res.food >= 1 && !G.e.length) { yield* eat(v); return; } v.say = 'Going to the tower'; if (!(yield* goIn(v, b))) { yield* wait(v, 1); return; }
    v.say = 'In the Watchtower'; while (v.tower === b.id && !v.order && G.bm.get(b.id) && !(v.hunger > 70 && G.res.food >= 1 && !G.e.length)) { v.act = 'in'; v.rest = Math.min(100, v.rest + DT); v.hp = Math.min(vmax(v), v.hp + DT * .25); yield; } return;
  }
  if (!v.order && !v.tower && hurtBad(v) && !about() && bedFor(v)) { yield* mend(v); return; }
  if (!v.order && v.hp < vmax(v) * .4 && about()) { const b = G.bm.get(v.wh); if (b && b.done) { yield* fallBack(v, b); return; } }
  const o = v.order, W0 = v.post || { x: v.x, z: v.z }; let tgt = null, q = o && o.t === 'move' ? 2.5 : 9;
  if (o && o.t === 'attack') { tgt = G.e.find(e => e.id === o.id) || G.barrows.find(b => b.id === o.id && b.hp > 0); if (!tgt) { v.order = null; return; } const c = G.e.find(e => hyp(e.x - v.x, e.z - v.z) < 1.6); if (c) tgt = c; }
  else if (o && o.t === 'hunt') { q = 1e9; for (const e of G.e) { const d = hyp(e.x - v.x, e.z - v.z); if (!e.home && e.rise <= 0 && d < q) { q = d; tgt = e; } } if (!tgt) { v.order = null; return; } }
  else for (const e of G.e) { let d = hyp(e.x - v.x, e.z - v.z); if (d > 3 && litHarm(e) < 1) d += 6; if (d < q && hyp(e.x - W0.x, e.z - W0.z) < 16) { q = d; tgt = e; } }
  if (tgt) {
    const A = arms(v), barrow = !tgt.k, R = Math.max(barrow ? 3.3 : 1.35 + (sizeOf(tgt) - 1) * .3, A.reach); v.say = 'Fighting'; if (v.hero && tgt.k && heroMove(v, A)) { face(v, tgt.x, tgt.z); yield* wait(v, .5, 'work'); return; }
    if (hyp(tgt.x - v.x, tgt.z - v.z) > R) { const until = G.t + .8, c = cellOf(tgt.x, tgt.z), D = hyp(tgt.x - v.x, tgt.z - v.z), out = barrow && o && !o.met; if (barrow) v.say = 'Off to the ' + siteWord(tgt);
      /* a barrow is stormed together: whoever arrives first waits for the others just out of its reach */
      if (out && D < 31) { v.say = 'Waiting for the others'; o.w = (o.w || 0) + 1; if (o.w > 40 || G.v.every(u => !u.guard || !u.order || u.order.id !== o.id || u.order.met || hyp(u.x - tgt.x, u.z - tgt.z) < 34)) o.met = 1; else if (!G.e.some(e => hyp(e.x - v.x, e.z - v.z) < 6)) { yield* wait(v, 1); return; } }
      const ok = yield* go(v, { c, near: barrow ? 2 : 1, far: D > 40 }, barrow ? () => { const d = hyp(tgt.x - v.x, tgt.z - v.z); return v.order !== o || tgt.hp <= 0 || d < R * .92 || out && !o.met && d < 30 || d < 30 && G.t > until || (G.n + v.id) % 5 === 0 && G.e.some(e => hyp(e.x - v.x, e.z - v.z) < 1.6); } : () => G.t > until || hyp(tgt.x - v.x, tgt.z - v.z) < R * .92); if (!ok) { if (o && o.t !== 'move') v.order = null; yield* wait(v, .5); } if (hyp(tgt.x - v.x, tgt.z - v.z) > R && hyp(tgt.x - v.x, tgt.z - v.z) < R + 1.2) { const d = hyp(tgt.x - v.x, tgt.z - v.z); v.x += (tgt.x - v.x) / d * .1; v.z += (tgt.z - v.z) / d * .1; } yield; return; }
    face(v, tgt.x, tgt.z); v.act = 'work'; const h1 = Math.ceil(A.rate / 2), dp = TAU * .93 / A.rate; for (let i = 0; i < h1; i++) { v.ph += dp; yield; } blow(v, tgt, A); for (let i = h1; i < A.rate; i++) { v.ph += dp; yield; } gainXP(v, .7); return;
  }
  if (o && o.t === 'move') { v.say = 'On the move'; yield* go(v, { c: cellOf(o.x, o.z), near: 0, far: 1 }, () => v.order !== o); if (v.order === o) { v.post = { x: v.x, z: v.z }; v.order = null; } return; }
  if (v.hunger > 70 && G.res.food >= 1 && !G.e.length) { yield* eat(v); return; }
  if (v.patrol) {
    const l = patrolPts(v.patrol), i = (v.pi || 0) % l.length, near = () => v.order || G.e.some(e => hyp(e.x - v.x, e.z - v.z) < 9); v.say = 'On patrol'; const ok = yield* go(v, { c: l[i], near: 1, far: 1 }, near); v.post = { x: v.x, z: v.z };
    if (v.order || !v.patrol) return; if (ok && hyp(v.x - l[i] % N - .5, v.z - (l[i] / N | 0) - .5) < 3) { v.pi = i + 1; v.say = 'On patrol'; for (let k = 0; k < 4 && !near(); k++) yield* waitG(v); } else if (!ok) { v.pi = i + 1; yield* wait(v, .5); } else yield; return;
  }
  if (drillTime() && !about() && matFor(v)) { yield* drill(v); return; }
  if (hyp(v.x - W0.x, v.z - W0.z) > 1.6) { v.say = 'Returning to post'; yield* go(v, { c: cellOf(W0.x, W0.z), far: 1 }, () => v.order || G.e.some(e => hyp(e.x - v.x, e.z - v.z) < 7)); if (hyp(v.x - W0.x, v.z - W0.z) > 1.6 && !G.e.length && !v.order) v.post = { x: v.x, z: v.z }; return; }
  v.say = isNight() ? 'On watch' : 'Resting at post'; yield* waitG(v);
}
function blow(v, t, A) {
  const w = v.w; let d = A.dmg * (!t.k || ET[t.k].big ? A.big : 1) * (v.mt > 0 ? 1.6 : 1); if (pkd(w, 'keen') && Math.random() < .3) d *= 2; if (pkd(w, 'fire') && t.k) t.fire = 3; if (pkd(w, 'drain')) v.hp = Math.min(vmax(v), v.hp + 2);
  if (A.reach > 4) shoot(v.x, yAt(v.x, v.z) + 1.1, v.z, t, d), G.arrows[G.arrows.length - 1].by = v.id; else hitE(t, d, v);
}
function* waitG(v) { if (pkd(v.a, 'mend')) v.hp = Math.min(vmax(v), v.hp + .6); v.act = 'idle'; v.rest = Math.min(100, v.rest + 1.2); for (const u of G.v) if (u !== v && u.guard && !u.inside) { const dx = v.x - u.x, dz = v.z - u.z, d = hyp(dx, dz); if (d < .85) { const a = d > .02 ? Math.atan2(dz, dx) : v.id, x = v.x + Math.cos(a) * .12, z = v.z + Math.sin(a) * .12; if (W.pass[cellOf(x, z)]) { v.x = x; v.z = z; } } } for (let i = 0; i < 8; i++) { if (v.order) return; yield; } v.hp = Math.min(vmax(v), v.hp + .12); }
function toBuild(v) { let q = 1e9, s = null; for (const b of G.b) if (!b.done && !(b.skip > G.t)) { const d = hyp(b.x + b.w / 2 - v.x, b.z + b.d / 2 - v.z) + (b.k === 'wall' ? 12 : 0); if (d < q) { q = d; s = b; } } return s; }
function* routine(v) {
  for (;;) {
    v.lent = 0; if (v.guard) { yield* guard(v); yield; continue; }
    if (G.alarm || v.panic > 0) { yield* shelter(v); yield; continue; }
    if (v.carry) { yield* deliver(v); continue; }
    if (hurtBad(v) && v.hunger < 90 && bedFor(v)) { yield* mend(v); yield; continue; }
    const job = G.bm.get(v.job);
    if (v.hunger > 62 && G.res.food >= 1) { v.say = 'Getting a meal'; yield* eat(v); yield; continue; }
    if (isNight()) { yield* sleep(v); yield; continue; }
    /* with no free helpers, one worker leaves their job to build, so nothing waits for ever */
    if (job && !(job.q && job.q.length) && !G.v.some(u => !u.guard && (!u.job || u.lent))) { const s = toBuild(v); if (s) { v.lent = 1; v.say = 'Building the ' + BT[s.k].n; yield* build(v, s); yield; continue; } }
    if (job && job.done) { v.say = 'Working at the ' + BT[job.k].n; yield* work(v, job); yield; continue; }
    let s = toBuild(v);
    if (s) { v.say = 'Building the ' + BT[s.k].n; yield* build(v, s); yield; continue; }
    s = G.b.find(b => b.done && b.hp < b.max * .95 && !G.e.length); if (s) { v.say = 'Repairing the ' + BT[s.k].n; yield* repair(v, s); yield; continue; }
    s = G.b.filter(b => b.done && b.wait > 25).map(b => [b, Object.keys(b.out).reduce((a, k) => a + (G.cap[k] - G.res[k] >= 1 ? b.out[k] : 0), 0)]).sort((a, b) => b[1] - a[1])[0];
    if (s && s[1] >= 3) { v.say = 'Hauling goods'; yield* haul(v, s[0]); yield; continue; }
    s = nearDrop(v); if (s && !G.e.length) { v.say = 'Picking things up'; yield* fetch1(v, s); yield; continue; }
    if (drillTime() && !about() && matFor(v)) { yield* drill(v); yield; continue; }
    v.say = 'Idle'; const H = G.hall; if (H) { const a = rnd(TAU), c = cellOf(H.x + 2.5 + Math.cos(a) * rnd(4, 9), H.z + 2.5 + Math.sin(a) * rnd(4, 9)); if (W.pass[c]) yield* go(v, { c }); } yield* wait(v, rnd(1, 3));
  }
}
function stepV(v) {
  v.px = v.x; v.pz = v.z; if (v.flash > 0) v.flash -= DT; v.cd -= DT; if (v.mt > 0) v.mt -= DT; if (v.stone > 0) v.stone -= DT; const night = isNight();
  v.hunger = Math.min(100, v.hunger + DT * (night && v.inside ? .1 : .29)); if (!v.inside) v.rest = Math.max(0, v.rest - DT * .22);
  if (v.hunger >= 100) { v.hp -= DT * .2; if (v.hp <= 0) { v.gone = true; strip(v); releaseV(v); G.v.splice(G.v.indexOf(v), 1); G.stat.lost++; G.grief = Math.min(40, G.grief + 5); HOOK.say(`${v.n} left the vale to find food.`, 'bad', v.x, v.z); recount(); if (!G.v.length) gameOver('The last lantern has no one left to light it.'); return; } }
  const L = lightAt(v.x, v.z); let dr = 0;
  if (v.inside) dr = -1.2 - (v.inside === G.hall?.id && G.shrine ? 3 : 0); else if (L < .3) dr = v.guard ? .3 : 2.4 * (1.25 - v.s.nerve * .08); else dr = -1.1 * L;
  if (!v.inside) for (const e of G.e) { const d = hyp(e.x - v.x, e.z - v.z); if (d < (e.k === 'wailer' ? 10 : 6)) dr += (e.k === 'wailer' ? 5 : 2) * (v.guard ? .3 : 1.2 - v.s.nerve * .07); }
  if (G.chapelOn) dr -= .7; v.dread = clamp(v.dread + dr * DT, 0, 100);
  if (v.inside === G.hall?.id && G.infirm) v.hp = Math.min(vmax(v), v.hp + DT); if (!night && v.hunger < 70) v.hp = Math.min(vmax(v), v.hp + DT * .12);
  if (v.panic > 0) { v.panic -= DT; } else if (v.dread >= 100 && !v.guard) { v.panic = 14; v.dread = 80; resetAI(v); HOOK.say(`${v.n} lost their nerve and ran.`, 'warn', v.x, v.z); }
  if (!v.ai) v.ai = routine(v); v.ai.next();
}

/* ----- the Hollow ----- */
/* each barrow takes a set number of guards to break: the nearest to the hall is the weakest. Tuned by playing out the fights (test/barrows.js) */
const NEED = [2, 4, 7, 10], KT = { 2: [2, 7, 45], 4: [5, 3, 40], 7: [9, 2, 40], 10: [14, 2, 41] }, KEEP = { n: q => (KT[q] || KT[10])[0], t: q => (KT[q] || KT[10])[1], hp: q => KT[q] ? KT[q][2] : q < 10 ? 42 : 41 * Math.pow(q / 10, 1.3) }; /* keepers at once, seconds between them, their health */
function rankBarrows() { const H = G.hall; if (H) G.barrows.filter(b => !b.kind).sort((a, b) => hyp(a.x - H.x, a.z - H.z) - hyp(b.x - H.x, b.z - H.z)).forEach((b, i) => { if (b.need) return; const f = b.hp / b.max; b.need = NEED[Math.min(3, i)]; b.max = 130 * b.need; b.hp = Math.round(b.max * f); }); }
function spawnE(k, x, z, o = {}) { const T = ET[k], m = nightHp(nightNo()); const e = Object.assign({ id: G.id++, k, x, z, px: x, pz: z, f: rnd(TAU), hp: T.hp * m, max: T.hp * m, ph: rnd(6), cd: 0, tt: 0, tgt: null, rise: 1, slow: 0, dm: 1 }, o); G.e.push(e); HOOK.fx('rise', x, hAt(x, z), z, 10); return e; }
/* light decides the fight: a creature standing in it is soft and takes half as much again, one in the dark shrugs off a third */
const litHarm = e => e.home || darkness() < .5 ? 1 : W.ward[cellOf(e.x, e.z)] > WARD ? 1.6 + .2 * (bestLv('chandler') - 1) : .4;
function hitE(t, d, by) {
  if (!t.k) { if (t.hp <= 0) return; t.hp -= d * .7; t.flash = .15; deeper(t); HOOK.fx('stone', t.x, hAt(t.x, t.z) + 1.5, t.z, 4); HOOK.snd('pick', t.x, t.z); if (t.hp <= 0) breakBarrow(t); return; }
  if (by && by.guard) t.by = by.id; d *= litHarm(t); if (!by && ET[t.k].mail) d *= .5; t.hp -= d; t.flash = .12; HOOK.fx(litHarm(t) > 1 ? 'fire' : 'ash', t.x, yAt(t.x, t.z) + 1, t.z, 4); HOOK.snd('hit', t.x, t.z); if (t.hp <= 0) killE(t); else { if (t.k === 'brood') while ((t.shed || 0) < Math.floor((1 - t.hp / t.max) * 5)) { t.shed = (t.shed || 0) + 1; for (let i = 0; i < 3; i++) spawnE('skitter', t.x + rnd(-1.5, 1.5), t.z + rnd(-1.5, 1.5), { rise: .3, bold: 1 }); } if (!t.wild && t.hp < t.max * .4 && habit('frenzy', nightNo())) { t.wild = 1; t.rage = 12; } }
}
function killE(e) { const i = G.e.indexOf(e); if (i < 0) return; G.e.splice(i, 1); G.stat.slain++; if (e.by) { const v = G.v.find(v => v.id === e.by); if (v) v.kills = (v.kills || 0) + 1; fameTo(v, ET[e.k].cost); } HOOK.fx('ash', e.x, yAt(e.x, e.z) + .8, e.z, ET[e.k].big ? 50 : 16); const D = ET[e.k].drop; if (!G.demo && Math.random() < Math.min(D[2], e.home ? .2 : 1)) addDrop(D[0], (e.home ? 1 : D[1]) * (e.elder ? 4 : e.s > 4 ? 2 : 1), e.x, e.z); if (e.k === 'giant') { addDrop('bone', 6, e.x + 2, e.z); HOOK.snd('crash', e.x, e.z); } relic(e); HOOK.snd('fade', e.x, e.z); if (e.k === 'king') { G.res.gold = Math.min(G.cap.gold, G.res.gold + 25); HOOK.coins(25, e.x, e.z); HOOK.say('The Barrow King crumbles.', 'quiet', e.x, e.z); } }
function breakBarrow(b) {
  b.hp = 0; for (const v of G.v) if (v.guard && hyp(v.x - b.x, v.z - b.z) < 14) fameTo(v, 6); b.back = dayNo() + 4; G.stat.broken = (G.stat.broken || 0) + 1; G.flowDirty = true; HOOK.fx('rubble', b.x, hAt(b.x, b.z), b.z, 40); HOOK.fx('spark', b.x, hAt(b.x, b.z) + 2, b.z, 40); HOOK.snd('crash', b.x, b.z); HOOK.snd('bell', b.x, b.z); G.res.gold = Math.min(G.cap.gold, G.res.gold + 30); HOOK.coins(30, b.x, b.z);
  const f = G.taken.filter(t => t.at === b.id); G.taken = G.taken.filter(t => t.at !== b.id); for (const t of f) { comeBack(t, b.x + rnd(-2, 2), b.z + 3 + rnd(2), { dread: 40, hp: 30, post: { x: b.x, z: b.z + 5 } }); }
  let note = ''; b.fl = 0; if (b.kind) note = siteLoot(b); else { const q = Math.round((1 + b.need / 3) * (b.rich || 1)); addDrop('gem', q, b.x + 3, b.z + 4); addDrop('bone', 3 + b.need, b.x - 3, b.z + 4); if (Math.random() < (.35 + b.need * .03) * (b.rich || 1)) { const it = rollItem(pick(Object.keys(GEAR)), 3 + b.need / 2, 1); HOOK.made(it, handOut(it), b); } }
  for (const e of G.e) if (e.home === b.id) e.home = 0; recount(); HOOK.say(f.length ? `Barrow broken! ${f.map(t => t.n).join(', ')} freed.` : b.kind ? `${b.name} is ${b.kind === 'portal' ? 'shut' : 'cleared'}. ${note}`.trim() : 'Barrow broken!', f.length || note ? 'good' : 'quiet', b.x, b.z);
}
function spawnPoint() {
  const H = G.hall, n = nightNo(); if (!H) return null; let al = barrowsUp(); if (!habit('sides', n) && al.length) al = [al.sort((a, b) => a.need - b.need)[0]]; const b = al.length ? pick(al) : null, a0 = b ? Math.atan2(b.z - H.z, b.x - H.x) : rnd(TAU), fog = G.mod === 'fog';
  for (let i = 0; i < 90; i++) { const a = a0 + rnd(-.7, .7) * (1 + i / 30), r = fog ? rnd(20, 32) : rnd(26, 46), x = H.x + Math.cos(a) * r, z = H.z + Math.sin(a) * r, c = cellOf(x, z); if (W.pass[c] && !W.occ[c] && W.light[c] < 30 && W.flow[c] > (fog ? 9 : 14) && W.flow[c] < 160) return [x, z]; } return b ? [b.x, b.z + 3.5] : null;
}
function tryMove(e, dx, dz, sp) {
  const d = hyp(dx, dz) || 1; dx /= d; dz /= d; const c0 = cellOf(e.x, e.z), nxp = e.x + dx * sp, nzp = e.z + dz * sp, bl = (x, z) => { const c = cellOf(x, z); if (c === c0) return 0; const o = W.occ[c], b = o && G.bm.get(o); if (b && b.done && b.k !== 'farm') return b; return W.pass[c] ? 0 : 1; };
  e.f = angLerp(e.f, Math.atan2(dx, dz), .2); const r = bl(nxp, nzp); if (!r) { e.x = nxp; e.z = nzp; return 0; }
  if (!bl(nxp, e.z)) e.x = nxp; else if (!bl(e.x, nzp)) e.z = nzp; return r;
}
/* a night keeps its number after midnight */
const nightNo = () => dayNo() - (hour() < 12 ? 1 : 0);
/* the night going on now, or by day the one to come */
const nextNight = () => dayNo() - (hour() < 6 ? 1 : 0);
function stepE(e) {
  const T = ET[e.k]; e.px = e.x; e.pz = e.z; if (e.flash > 0) e.flash -= DT; if (e.rise > 0) { e.rise -= DT * 1.2; return; } e.cd -= DT; const day = !isNight(), c0 = cellOf(e.x, e.z), hot = W.ward[c0] > WARD, nn = nightNo(), S = sizeOf(e), shy = T.shy && !e.bold && !e.home && !(e.rage > 0) && !(e.k === 'wailer' && e.lamp); if (e.rage > 0) e.rage -= DT; if (e.dazed > 0) e.dazed -= DT; if (e.chill > 0) { e.chill -= DT; e.cd += DT * .5; } if (e.zz > 0) { e.zz -= DT; if (!T.big || G.n % 60 < 30) { e.act = ''; return; } } let sp = T.sp * DT * (hot && !shy ? e.bold ? .85 : .7 : 1) * (e.rage > 0 ? 1.4 : 1) * (e.dazed > 0 ? .4 : 1) * (e.chill > 0 ? .25 : 1) * (habit('haste', nn) && !e.home ? 1.2 : 1);
  if (e.fire > 0) { e.fire -= DT; e.burn = .3; e.hp -= DT * 6; if (e.hp <= 0) { killE(e); return; } } if (!hot && e.hp < e.max && !e.home && habit('mend', nn)) e.hp = Math.min(e.max, e.hp + e.max * .012 * DT); const hurt = T.dmg * e.dm * (e.home || day || hot ? 1 : nn < 4 ? 1.5 : 2.4) * (e.rage > 0 ? 1.5 : 1);
  /* light slows and burns every creature, the big ones less */
  if (hot) { e.hp -= DT * W.ward[c0] / 255 * T.lit * (e.bold ? .2 : 1) * (habit('shroud', nn) ? .6 : 1) * (1 + .25 * (bestLv('chandler') - 1)); e.burn = .3; if (Math.random() < .1) HOOK.fx('spark', e.x, yAt(e.x, e.z) + 1, e.z, 1); if (e.hp <= 0) { killE(e); return; } } else if (e.burn > 0) e.burn -= DT;
  if (day && !e.home) { e.hp -= DT * Math.max(9, e.max / 9); if (Math.random() < .12) HOOK.fx('ash', e.x, yAt(e.x, e.z) + 1, e.z, 1); if (e.hp <= 0) { killE(e); return; } }
  if ((e.tt -= DT) < 0) {
    e.tt = rnd(.35, .6); e.tgt = null; let q = e.k === 'stalker' ? 13 : T.reach ? 11 : T.big ? 9 : 7; for (const v of G.v) { if (v.inside) continue; let d = hyp(v.x - e.x, v.z - e.z) - (v.guard ? 1 : 0); if (!e.home && d > 3 && !day && W.ward[cellOf(v.x, v.z)] <= WARD) d = Math.max(3, d * .5); if (d < q && !(shy && W.ward[cellOf(v.x, v.z)] > WARD && d > 2)) { q = d; e.tgt = v; } } if (G.bots) for (const v of G.bots) { const d = hyp(v.x - e.x, v.z - e.z) - 1; if (d < q && !(shy && W.ward[cellOf(v.x, v.z)] > WARD && d > 2)) { q = d; e.tgt = v; } }
    if (e.k === 'wailer') { e.lamp = null; let q = 26; for (const b of G.b) if (b.k === 'lantern' && b.done && !(b.snuff > 0) && !everLit()) { const d = hyp(b.x - e.x, b.z - e.z); if (d < q) { q = d; e.lamp = b; } } if (Math.random() < .07) { HOOK.snd('wail', e.x, e.z); if (habit('howl', nn)) { HOOK.fx('howl', e.x, yAt(e.x, e.z) + 1.4, e.z, 10); for (const u of G.e) if (u !== e && !u.home && hyp(u.x - e.x, u.z - e.z) < 9) u.rage = Math.max(u.rage || 0, 6); } } }
    if (e.k === 'brute' && e.tgt && habit('charge', nn)) e.dash = 1.5;
  }
  if (e.home) { const b = G.barrows.find(b => b.id === e.home); if (b && (!e.tgt || hyp(e.x - b.x, e.z - b.z) > 13)) { e.tgt = null; if (hyp(e.x - b.x, e.z - b.z) > 5.5) { tryMove(e, b.x - e.x, b.z - e.z, sp); e.ph += sp * 4; } else { e.f += .004; } return; } }
  if (shy && hot) { let bx = 0, bz = 0, q = W.ward[c0]; for (let k = 0; k < 8; k++) { const X = e.x + Math.cos(k * .785) * 2, Z = e.z + Math.sin(k * .785) * 2, c = cellOf(X, Z); if (W.pass[c] && W.ward[c] < q) { q = W.ward[c]; bx = X - e.x; bz = Z - e.z; } } if (bx || bz) { tryMove(e, bx, bz, sp * 1.4); e.ph += sp * 5; e.act = 'walk'; e.tgt = null; return; } }
  if (e.dash > 0) { e.dash -= DT; sp *= 2; }
  /* spitters stand off in the dark and spit at people, then at buildings */
  if (T.reach && !e.home) { const R = habit('far', nn) ? 11 : T.reach; let g = e.tgt; if (!g || hyp(g.x - e.x, g.z - e.z) > R) { g = null; const free = day || !(W.prey[c0] < FAR); let q = R; for (const b of G.b) if (b.done && !BT[b.k].line && b.k !== 'farm') { const d = hyp(b.x + b.w / 2 - e.x, b.z + b.d / 2 - e.z); if (d < q && (free || unlit(b))) { q = d; g = b; } } }
    if (g) { const gx = g.w && g.d ? g.x + g.w / 2 : g.x, gz = g.w && g.d ? g.z + g.d / 2 : g.z; e.f = Math.atan2(gx - e.x, gz - e.z); if (e.cd <= .4) e.act = 'hit'; else e.act = ''; if (e.cd <= 0) { e.cd = T.rate; G.arrows.push({ x: e.x, y: yAt(e.x, e.z) + 1.1, z: e.z, t: g, dmg: hurt, a: 0, spit: 1 }); HOOK.snd('snuff', e.x, e.z); } return; } }
  const t = e.tgt;
  if (t && !t.gone && !t.inside) {
    const d = hyp(t.x - e.x, t.z - e.z); if (d < 1.25 + (S - 1) * .55) { e.f = Math.atan2(t.x - e.x, t.z - e.z); e.act = 'hit'; if (e.cd <= 0) { e.cd = T.rate; hurtV(t, hurt * (hot && !day && t.guard ? .6 : 1) * rnd(.8, 1.2), e); if (e.k === 'giant') stomp(e, hurt); HOOK.snd('hit', e.x, e.z); } return; }
    if (shy && d > 2 && W.ward[cellOf(e.x + (t.x - e.x) / d, e.z + (t.z - e.z) / d)] > WARD) { e.tgt = null; } else { e.act = 'walk'; e.ph += sp * 4; const r = tryMove(e, t.x - e.x, t.z - e.z, sp); if (r && r.id) { if (shy && W.ward[cellOf(r.x + r.w / 2, r.z + r.d / 2)] > WARD) e.tgt = null; else smash(e, r, hurt); } return; }
  }
  if (e.lamp && G.bm.get(e.lamp.id) && !(e.lamp.snuff > 0)) { const d = hyp(e.lamp.x + .5 - e.x, e.lamp.z + .5 - e.z); if (d < 2.4) { e.lamp.snuff = 45; HOOK.fx('smoke', e.lamp.x + .5, hAt(e.lamp.x, e.lamp.z) + 2, e.lamp.z + .5, 6); HOOK.snd('snuff', e.x, e.z); e.lamp = null; } else { const r = tryMove(e, e.lamp.x - e.x, e.lamp.z - e.z, sp); e.ph += sp * 4; if (r && r.id) smash(e, r, hurt); return; } }
  const c = cellOf(e.x, e.z), dark = !e.home && !day && W.prey[c] < FAR, F = dark && (e.id % 2 || nn < 4) ? W.prey : !e.home && !day && (dark || e.bold || T.big && nn > 6) && W.hearth[c] < 1e6 ? W.hearth : W.flow; let bn = c, bd = F[c]; const off = (e.id * 2) % 8; for (let k = 0; k < 8; k += 2) { const i = (k + off) % 8, n = c + DIR[i] + DIR[i + 1] * N; if (n >= 0 && n < NN && F[n] < bd) { bd = F[n]; bn = n; } }
  if (bn === c) { const u = F === W.prey && W.occ[c] && G.bm.get(W.occ[c]); if (u) smash(e, u, hurt); else if (W.flow[c] >= 1e6) { const H = G.hall; if (H) tryMove(e, H.x - e.x, H.z - e.z, sp); } return; }
  /* at the edge of the light: circle, looking for a dark way in. For the first three nights that is all they do. Later, some lose patience and walk in burning */
  if (shy && W.ward[bn] > WARD) { if ((e.k === 'husk' ? habit('nerve', nn) : e.k === 'stalker' ? habit('dart', nn) : e.k === 'skitter' || e.k === 'knight') && (e.nerve = (e.nerve === undefined ? Math.max(3, 27 - nightNo() * 3) + rnd(10) : e.nerve) - DT) <= 0) e.bold = 1; const a = Math.atan2((bn / N | 0) + .5 - e.z, bn % N + .5 - e.x) + (e.id & 1 ? 1.75 : -1.75); tryMove(e, Math.cos(a), Math.sin(a), sp * .7); e.ph += sp * 3; e.act = 'walk'; return; }
  const o = W.occ[bn], ob = o && G.bm.get(o); if (ob && ob.done && (ob.k !== 'farm' || F === W.prey && unlit(ob))) { e.f = Math.atan2(bn % N + .5 - e.x, (bn / N | 0) + .5 - e.z); smash(e, ob, hurt); return; }
  const tx = bn % N + .5, tz = (bn / N | 0) + .5;
  let sx = 0, sz = 0; for (const u of G.e) if (u !== e) { const dx = e.x - u.x, dz = e.z - u.z, d = dx * dx + dz * dz; if (d < .8 && d > 0) { sx += dx; sz += dz; } }
  e.act = 'walk'; e.ph += sp * 4; tryMove(e, tx - e.x + sx * .8, tz - e.z + sz * .8, sp);
}
/* giants do not hit one thing at a time */
function stomp(e, d) { if (!habit('quake', nightNo())) return; HOOK.fx('dust', e.x, yAt(e.x, e.z), e.z, 14); HOOK.snd('thud', e.x, e.z); for (const b of [...G.b]) if (hyp(b.x + b.w / 2 - e.x, b.z + b.d / 2 - e.z) < 5) { b.hp -= d * .35; b.flash = .12; if (b.hp <= 0) destroyB(b); } }
function smash(e, b, d) { const T = ET[e.k]; e.act = 'hit'; if (e.cd > 0) return; e.cd = T.rate; b.hp -= d * (T.big ? 1.4 : 1) * (e.bold ? 2 : 1); b.flash = .12; if (e.k === 'giant') stomp(e, d); HOOK.fx(b.k === 'wall' || b.k === 'gate' ? 'chip' : 'stone', e.x + Math.sin(e.f), yAt(e.x, e.z) + 1, e.z + Math.cos(e.f), 4); HOOK.snd('thud', e.x, e.z); if ((!b.warn || G.t - b.warn > 45) && !(G.t - G.warnT < 15)) { b.warn = G.warnT = G.t; if (!BT[b.k].line) HOOK.say(`${BT[b.k].n} is under attack!`, 'bad', b.x, b.z); } if (b.hp <= 0) destroyB(b); }
function shoot(x, y, z, t, dmg, S) { G.arrows.push({ x, y, z, t, dmg, a: 0, fire: S && S.fire, blast: S && S.blast }); HOOK.snd('arrow', x, z); }

/* light field: read by dread, by stalkers, and by the renderer */
/* from its third level the Candle maker's candles cannot be put out, by a creature or by an empty store */
const isLit = b => b.done && BT[b.k].light && (!(b.snuff > 0) || everLit()) && (b.k === 'hall' || (G.res.light > 0 || b.k !== 'lantern') && (b.k === 'lantern' || b.k === 'watch' || b.k === 'chapel' || b.occ > 0));
function splat(L, x, z, r, p) { const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(N - 1, Math.ceil(x + r)), z0 = Math.max(0, Math.floor(z - r)), z1 = Math.min(N - 1, Math.ceil(z + r)); for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const d = hyp(i + .5 - x, j + .5 - z) / r; if (d < 1) { const k = j * N + i, q = L[k] + p * Math.pow(1 - d, 1.15) * 255; L[k] = q > 255 ? 255 : q; } } }
/* W.ward is the part of the light that comes from buildings: creatures will not step where it is over WARD */
/* with no light in store the Hearth itself burns low */
const hallR = (b, full) => (BT.hall.light + 2 * (lvOf(b) - 1)) * (full || G.res.light > 0 ? 1 : .6);
const lampR = b => BT.lantern.light * .95 * (b ? 1 + .15 * (lvOf(b) - 1) : 1), lampP = b => b ? .75 + .25 * lvOf(b) : 1;
const WARD = 76, wardR = (r, p = 1) => r * (1 - Math.pow(WARD / 255 / p, 1 / 1.15));
function relight() { const L = W.light.fill(0), clouds = l => { for (const c of G.clouds) if (l && c.k === 'glow') splat(L, c.x, c.z, c.r * 2.2, 1.1); else if (l && c.k === 'bright' || l && c.x2 === 'bright') splat(L, c.x, c.z, c.r * 1.7, 1.4); else if (!l && c.k === 'fire') splat(L, c.x, c.z, c.r * 1.5, .9); }, cloaks = l => { for (const v of G.v) if (v.guard && !v.inside) { const g = v.a && v.a.k === 'cloak'; const n = bestLv('watch') - 1; if ((!!g || n > 0) === l) splat(L, v.x, v.z, Math.max(g ? 7 : 4.5, n && 5 + n), Math.max(g ? .95 : .75, n && .8 + .15 * n)); } if (!l && G.bots) for (const b of G.bots) splat(L, b.x, b.z, 6, .9); }; if (darkness() <= .02) { W.ward.fill(0); return; } for (const b of G.b) if (isLit(b)) splat(L, b.x + b.w / 2, b.z + b.d / 2, b.k === 'lantern' ? lampR(b) : b.k === 'hall' ? hallR(b) : BT[b.k].light * .95, b.k === 'hall' ? 1.25 : b.k === 'lantern' ? lampP(b) : 1); clouds(1); cloaks(true); W.ward.set(L); clouds(0); cloaks(false); }

/* which buildings would stand in the dark tonight, worked out from where the hall and Lanterns are */
const glow = (x, z, extra) => { let s = 0; const add = (X, Z, r, p) => { const d = hyp(X - x, Z - z) / r; if (d < 1) s += p * Math.pow(1 - d, 1.15); }, r = lampR(); for (const b of G.b) if (b.k === 'hall') add(b.x + 2.5, b.z + 2.5, hallR(b, 1), 1.25); else if (b.k === 'lantern') add(b.x + .5, b.z + .5, lampR(b), lampP(b)); if (extra) add(extra[0], extra[1], r, 1); return s * 255 > WARD; };
const covered = (b, extra) => [[.5, .5], [b.w - .5, .5], [.5, b.d - .5], [b.w - .5, b.d - .5]].every(([i, j]) => glow(b.x + i, b.z + j, extra));
const inDark = () => G.b.filter(b => !BT[b.k].line && !['hall', 'lantern', 'gate'].includes(b.k) && !covered(b));

/* ----- one fixed step ----- */
function step() {
  if (G.over) return; let hold = 0; if (G.guide != null && dayNo() === 1 && hour() > 15.8) hold = 1; /* the sun waits for the guide */ const h0 = hour(); if (!hold) G.t += h0 >= 6 && h0 < 20 ? DT / SLOW : DT / SLOWN; const h1 = hour(); PF.budget = 9000; G.n = (G.n || 0) + 1;
  const at = h => h0 < h && h1 >= h || h === 0 && h1 < h0;
  if (at(18)) { HOOK.snd('horn'); HOOK.night(dayNo(), nightPlan(dayNo())); }
  if (at(20)) { planNight(); for (const v of G.v) if (!v.guard) resetAI(v); if (HOOK.dusk) HOOK.dusk(); }
  if (at(6)) dawn(); if (at(22) && dayNo() > 1 && Math.random() < .55) fireEvent('night'); if (at(11) && dayNo() > 1 && Math.random() < .6) fireEvent('day');
  if (G.n % 6 === 0) relight();
  if (G.n % 20 === 0) second();
  for (let i = G.v.length - 1; i >= 0; i--) if (G.v[i]) stepV(G.v[i]);
  while (G.spawn.length && G.spawn[0].at <= G.t) { const s = G.spawn.shift(), p = s.pack && G.packAt && G.t - G.packAt[2] < 1 ? [G.packAt[0] + rnd(-1.5, 1.5), G.packAt[1] + rnd(-1.5, 1.5)] : spawnPoint(); if (p) { if (s.pack) G.packAt = [p[0], p[1], G.t]; if (!W.pass[cellOf(p[0], p[1])]) { const c = openNear(p[0], p[1]); p[0] = c % N + .5; p[1] = (c / N | 0) + .5; } riseE(s, p); } } stepClouds(); stepTurrets(); stepBots();
  if ((G.flowT -= DT) < 0 && G.e.length && G.flowDirty) buildFlow(); if (!((G.preyT -= DT) > 0) && G.e.length) buildPrey();
  for (let i = G.e.length - 1; i >= 0; i--) if (G.e[i]) stepE(G.e[i]);
  for (const b of G.b) { if (ready(b)) b.wait = (b.wait || 0) + DT; else b.wait = total(b.out) ? b.wait || 0 : 0; if (b.flash > 0) b.flash -= DT; if (b.busy > 0) b.busy -= DT; b.age += DT; if (b.snuff > 0) b.snuff -= DT; if (b.rush > 0) b.rush -= DT * .6; if (b.k === 'tower' || b.k === 'hall') { if ((b.cd -= DT) < 0 && b.done && G.e.length && b.occ && (b.k === 'tower' || G.res.light > 0)) { const TS = b.k === 'tower' ? towerStat(b) : null, lord = TS && inTower(b); let q = TS ? TS.rng : 9, t = null; const cx = b.x + b.w / 2, cz = b.z + b.d / 2; for (const e of G.e) { const d = hyp(e.x - cx, e.z - cz) * (litHarm(e) < 1 ? 1.8 : 1); if (d < q && e.rise <= 0) { q = d; t = e; } } if (t) { b.cd = TS ? 1.3 / (.7 + .06 * (lord ? lord.s.nerve : 5)) : clamp(5 / b.occ, .8, 3); shoot(cx, hAt(cx, cz) + BT[b.k].h * .8, cz, t, (TS ? TS.dmg : 3) * G.arm, TS); if (lord) gainXP(lord, .25); } else b.cd = .3; } } }
  for (let i = G.arrows.length - 1; i >= 0; i--) { const a = G.arrows[i], t = a.t, bl = a.spit && t.k && BT[t.k], tx = bl ? t.x + t.w / 2 : t.x, tz = bl ? t.z + t.d / 2 : t.z, ty = yAt(tx, tz) + (t.k && ET[t.k] ? sizeOf(t) : 1), dx = tx - a.x, dy = ty - a.y, dz = tz - a.z, d = hyp(dx, dy, dz), s = (a.spit ? 11 : 20) * DT; a.a = Math.atan2(dx, dz); if (d < s || t.hp <= 0) { G.arrows.splice(i, 1); if (t.hp > 0) land(a, t, bl, tx, tz); } else { a.x += dx / d * s; a.y += dy / d * s; a.z += dz / d * s; } }
}
/* where a shot ends: spit hurts people and buildings, tower bolts may burn or burst */
function land(a, t, bl, x, z) {
  if (a.by && t.k) t.by = a.by;
  if (a.spit) { HOOK.fx('spit', x, yAt(x, z) + 1, z, 8); if (!bl) { if (!t.inside) hurtV(t, a.dmg); return; } t.hp -= a.dmg; t.flash = .12; if (habit('scorch', nightNo())) t.fire = 5; if (t.hp <= 0 && G.bm.get(t.id)) destroyB(t); return; }
  if (a.fire && t.k) t.fire = 2.5; if (a.blast) { HOOK.fx('fire', x, yAt(x, z) + .8, z, 8); for (const e of [...G.e]) if (e !== t && hyp(e.x - x, e.z - z) < 2.6) hitE(e, a.dmg * .5); } hitE(t, a.dmg);
}
/* the dark calls them. The more of the village lies unlit, the more climb out, on top of what the night had planned */
function callDark() {
  if (nightNo() < 2 || hour() > 4 && hour() < 12) return; const l = G.b.filter(b => b.done && !BT[b.k].line && !BT[b.k].gate && b.k !== 'hall'), s = l.length ? l.filter(unlit).length / l.length : 0; if (s < .25) return; if (G.darkN !== nightNo()) { G.darkN = nightNo(); if (HOOK.need) HOOK.need(); }
  let m = budget(nightNo()) * (nightNo() < 5 ? .3 * s : 4 * (s - .15) * Math.min(1.5, nightNo() / 4 - .25)); const K = ['husk', 'husk', ...(nightNo() > 2 ? ['stalker'] : []), ...(nightNo() > 8 ? ['brute'] : [])]; while (m > 0) { const k = pick(K); if (ET[k].cost > m && Math.random() > m / ET[k].cost) break; m -= ET[k].cost; const p = spawnPoint(); if (p) riseE({ k }, p); }
}
function second() {
  for (const b of [...G.b]) if (b.fire > 0) { b.fire--; b.hp -= 4; HOOK.fx('fire', b.x + rnd(b.w), hAt(b.x, b.z) + 1.4, b.z + rnd(b.d), 3); if (b.hp <= 0) destroyB(b); }
  const occ = {}; let dread = 0; for (const v of G.v) { if (v.inside) occ[v.inside] = (occ[v.inside] || 0) + 1; dread += v.dread; } G.chapelOn = false;
  const dk = darkness() > .5; let burn = 0; for (const b of G.b) { b.occ = occ[b.id] || 0; if (b.k === 'chapel' && b.occ) G.chapelOn = true; if (b.k === 'lantern' && b.done && dk) burn += lampBurn(b); if (b.done && BT[b.k].job) { const n = workersOf(b).length; if (!n) b.st = 'idle'; else if (b.st === 'idle') b.st = 'ok'; } }
  if (dk) burn = Math.max(burn, HEARTHBURN);
  G.res.light = Math.max(0, G.res.light - burn * (G.mod === 'storm' ? 2 : 1)); G.res.water = Math.max(0, G.res.water - G.v.length * .0105); G.res.tools = Math.max(0, G.res.tools - G.v.length * .0003);
  if (dk && burn && G.res.light <= 0 && !G.flags.nowood) { G.flags.nowood = 1; if (HOOK.need) HOOK.need(); } if (G.res.water < 1 && !G.flags.dry) { G.flags.dry = 1; if (HOOK.need) HOOK.need(); } if (G.res.water > 8) G.flags.dry = 0; if (G.res.light > 5) G.flags.nowood = 0;
  if (G.res.food < 1 && !G.flags.nofood) { G.flags.nofood = 1; if (HOOK.need) HOOK.need(); } if (G.res.food > 10) G.flags.nofood = 0;
  G.grief = Math.max(0, G.grief - .06); const n = G.v.length || 1; const m = clamp(58 + (G.res.food > n * 2 ? 14 : G.res.food > 0 ? 0 : -25) + (G.beds >= n ? 10 : -12) + (G.chapelOn ? 10 : 0) + Math.min(8, G.b.filter(b => b.k === 'lantern').length) - dread / n * .5 - G.grief - (G.res.water < 1 ? 22 : 0), 0, 100); G.morale += (m - G.morale) * .05;
  for (const r of G.rooms) if (r && r.dig > 0 && (r.dig -= 1) <= 0) { r.dig = 0; recount(); HOOK.snd('bell'); HOOK.say(`${ROOMS[r.k].n} dug out beneath the hall.`, 'good'); }
  const w = G.weather; if (--w.t < 0) { w.t = rnd(50, 120); w.want = Math.random() < .28 ? rnd(.5, 1) : 0; w.windw = rnd(.3, 1); } w.rain += ((w.want || 0) - w.rain) * .06; w.wind += ((w.windw || .5) - w.wind) * .05;
  /* regrowth */
  for (let k = 0; k < W.nn / 40; k++) { const i = G.sapT = (G.sapT + 1) % W.nn; if (W.amt[i] === 0 && W.grow[i] >= 0 && nk(i) < 4) { const c = cellOf(nx(i), nz(i)); if (W.occ[c] || W.road[c]) continue; W.grow[i] += nk(i) === 3 ? .26 : .055; if (W.grow[i] >= 1) { W.grow[i] = 1; W.amt[i] = nk(i) === 3 ? 4 : nk(i) === 2 ? 3 : 5; updPass(c); } HOOK.node(i); } }
  if (dk && G.n % 200 === 0) callDark();
  if (G.n % 200 === 0) autoStaff();
  for (const b of G.b) b.bare = b.st === 'none' ? (b.bare || 0) + 1 : 0;
  /* barrow keepers */
  for (const b of G.barrows) if (b.hp > 0) { const k = G.e.filter(e => e.home === b.id).length, near = G.v.some(v => hyp(v.x - b.x, v.z - b.z) < 28); if (near) { b.near = (b.near || 0) + 1; if (k < KEEP.n(b.need) && (b.t -= 1) <= 0) { b.t = b.near <= KEEP.n(b.need) + 1 ? 0 : KEEP.t(b.need); keeper(b); } } else { b.t = b.near = 0; b.hp = Math.min(b.max, b.hp + 1 + b.need); if (k) G.e = G.e.filter(e => e.home !== b.id); } }
  alchThrows();
  const g = goalAt(G.goal); if (g && g.ok(G)) { G.goal++; G.res.gold = Math.min(G.cap.gold, G.res.gold + g.gold); if (g.gem) G.res.gem = Math.min(G.cap.gem, G.res.gem + g.gem); HOOK.say(`Quest complete: ${g.t}.`, 'quiet'); HOOK.quest(g, G.goal); }
}
function dawn() {
  const n = G.v.length; G.spawn = []; G.big = false; G.mod = ''; const night = dayNo() - 1; HOOK.best(night); if (night >= WIN && !G.won && !G.demo) { G.won = true; if (HOOK.win) HOOK.win(night); } refill(); findSites(); findThings();
  staffTowers(); if (G.alarm) { G.alarm = false; HOOK.say('Dawn. The bell falls silent.', 'quiet'); }
  G.gift = Math.round(n * G.morale / 110); G.res.gold = Math.min(G.cap.gold, G.res.gold + G.gift); { const h = G.b.filter(b => b.done && BT[b.k].beds).slice(0, G.gift); h.forEach((b, i) => HOOK.coins(Math.floor(G.gift / h.length) + (i < G.gift % h.length), b.x + b.w / 2, b.z + b.d / 2)); }
  for (let i = G.taken.length - 1; i >= 0; i--) if (Math.random() < .18) { const t = G.taken.splice(i, 1)[0], H = G.hall; comeBack(t, H.x + 2, H.z + 6, { post: { x: H.x + 2, z: H.z + 7 }, dread: 50, hp: 25 }); HOOK.say(`${t.n} walked out of the fog, barefoot and alive.`, 'good'); }
  const room = G.beds - G.v.length; let k = room > 0 && G.morale >= 42 && G.res.food > 8 ? Math.min(room, 1 + (Math.random() < G.morale / 100) + (dayNo() < 5) + (G.morale > 75)) : 0; if (dayNo() > 3 && !k && G.v.length < 4) k = 2;
  if (k) { const p = edgePoint(); const c = []; for (let i = 0; i < k; i++) { const v = addV(p[0] + rnd(-1, 1), p[1] + rnd(-1, 1)), t = pick(Object.keys(STATS)); v.s[t] = Math.min(9, v.s[t] + irnd(2, 4)); c.push(v.n); G.stat.born++; } HOOK.say(`${c.length > 1 ? c.slice(0, -1).join(', ') + ' and ' + c[c.length - 1] : c[0]} arrived seeking a home.`, 'good', p[0], p[1]); HOOK.snd('coin'); }
  else HOOK.say(room <= 0 ? 'Dawn. No newcomers: every bed is full.' : 'Dawn breaks over the vale.', 'quiet'); recount(); if (HOOK.dawn) HOOK.dawn(night, k, room); HOOK.snd('dawn'); HOOK.save && HOOK.save();
}
function edgePoint() { const H = G.hall; for (let i = 0; i < 60; i++) { const a = rnd(TAU), r = rnd(16, 24), x = H.x + 2 + Math.cos(a) * r, z = H.z + 2 + Math.sin(a) * r; if (W.pass[cellOf(x, z)] && W.flow[cellOf(x, z)] < 60) return [x, z]; } return [H.x + 2, H.z + 6]; }

/* ----- events: small spooky choices ----- */
const bump = (k, n) => { G.res[k] = clamp(G.res[k] + n, 0, G.cap[k]); };
/* the scenarios are in 04f_events.js */
function stranger(p) { if (Math.random() < p) { const H = G.hall, v = addV(H.x + 2, H.z + 6); for (const k in v.s) v.s[k] = Math.min(9, v.s[k] + 2); recount(); return `${v.n} thanks you, and turns out to be skilled.`; } const H = G.hall; spawnE('stalker', H.x + 2.5, H.z + 6.5, { rise: 0 }); for (const v of G.v) v.dread = Math.min(95, v.dread + 18); return 'It folds itself out of its coat, laughing. Guards!'; }
function fireEvent(w) { if (G.ev || G.demo || !G.hall) return; const l = Object.keys(EVENTS).filter(k => EVENTS[k].when === w), old = G.oldEv = (G.oldEv || []).filter(k => EVENTS[k]), f = l.filter(k => !old.includes(k)); if (!G.v.length) return; const k = f.length ? pick(f) : old.find(k => l.includes(k)); if (old.includes(k)) old.splice(old.indexOf(k), 1); old.push(k); const a = pick(G.v), b = pick(G.v.filter(v => v !== a)) || a; G.evV = [a.id, b.id]; G.ev = k; HOOK.event(G.ev); }
function answer(i) { const o = EVENTS[G.ev].opts[i]; if (o[2] && !o[2]()) return null; const r = o[1](...evWho()); G.ev = null; return r; }
function evWho() { const g = i => G.v.find(v => v.id === (G.evV || [])[i]) || pick(G.v); return [g(0), g(1)]; }
const evText = t => { const [a, b] = evWho(); return t.replace(/\{a\}/g, a.n).replace(/\{b\}/g, b.n); };

/* ----- save and load ----- */
/* the old spelling stays here, or saved villages would be lost */
const SAVEKEY = 'elevamavale.save.v1';
function serialize() {
  const V0 = G.v.map(v => { const o = Object.assign({}, v); delete o.ai; if (o.inside) { const b = G.bm.get(o.inside), p = b && doorCell(b); if (p) { o.x = p[0]; o.z = p[1]; } } o.inside = 0; o.resv = -1; for (const k of ['x', 'z', 'px', 'pz', 'f', 'hunger', 'rest', 'dread', 'hp', 'ph']) o[k] = +o[k].toFixed(2); return o; });
  const g = Object.assign({}, G, { v: V0, bots: (G.bots || []).map(b => Object.assign({}, b, { ai: undefined, resv: -1 })), bm: undefined, hall: undefined, arrows: [], packAt: undefined, demo: undefined, e: G.e.map(e => Object.assign({}, e, { tgt: null, lamp: null })) }), nodes = [], roads = [];
  for (let i = 0; i < W.nn; i++) { const full = [5, 5, 3, 4, 26, 45][nk(i)]; if (W.amt[i] !== full || W.grow[i] !== 1) nodes.push([i, W.amt[i], +W.grow[i].toFixed(2)]); }
  roads.push(...W.roads); return JSON.stringify({ v: 1, size: N, seed: W.seed, g, nodes, roads, mod: W.mod });
}
function deserialize(txt, w) {
  const s = typeof txt === 'string' ? JSON.parse(txt) : txt; if (s.v !== 1) throw Error('version'); G = null; initWorld(w); for (const k in s.mod) W.H[k] = s.mod[k]; W.mod = s.mod;
  for (const [i, a, g] of s.nodes) { W.amt[i] = a; W.grow[i] = g; if (g < 0) W.nodeAt[cellOf(nx(i), nz(i))] = -1; } for (const c of s.roads) { W.road[c] = hCell(c) < .25 ? 2 : 1; W.roads.add(c); }
  G = s.g; G.bm = new Map(G.b.map(b => [b.id, b])); for (const b of G.b) for (let j = b.z; j < b.z + b.d; j++) for (let i = b.x; i < b.x + b.w; i++) W.occ[j * N + i] = b.id;
  if (G.ev && !EVENTS[G.ev]) G.ev = null; for (const k of RES) G.res[k] = G.res[k] || 0; for (const k of ['items', 'brews', 'clouds', 'drops']) G[k] = G[k] || []; G.mod = G.mod || '';
  for (const v of [...G.v, ...G.taken]) if (!v.s.wits) v.s.wits = irnd(2, 6);
  if (!G.v6) { G.v6 = 1; G.won = false; G.over = null; G.all = G.goal >= 6; G.stat.broken = G.barrows.filter(b => b.hp <= 0).length; G.goal = Math.min(G.goal, 6); G.res.herb = 6; G.spawn = G.spawn.filter(s => ET[s.k]); }
  for (const v of G.v) { v.ai = null; v.resv = -1; v.bed = v.mat = 0; } for (let c = 0; c < NN; c++) updPass(c); if (!G.v2) { G.v2 = 1; G.res.water = G.res.light = 60; if (G.goal >= 3) G.goal++; } recount();
  /* older saves: bread-making was folded into the Farm, so give its goods and costs back */
  for (const b of [...G.b]) { if (b.k === 'mill') for (const v of G.v) if (v.job === b.id) v.job = 0; if (b.k === 'farm' && b.out.grain) { b.out.food = b.out.grain; delete b.out.grain; } if (b.k === 'bakery') { for (const k in BT.bakery.cost) G.res[k] = Math.min(G.cap[k], G.res[k] + BT.bakery.cost[k]); removeB(b); } }
  G.res.food = Math.max(G.res.food, Math.min(G.cap.food, G.res.food + G.res.grain + G.res.flour)); G.res.grain = G.res.flour = 0; for (const v of G.v) if (v.carry && (v.carry.k === 'grain' || v.carry.k === 'flour')) v.carry.k = 'food'; for (const b of G.b) for (const k of ['grain', 'flour']) { delete b.in[k]; delete b.out[k]; }
  /* older saves had a villager as the lookout */
  for (const v of G.v) if (v.job && G.bm.get(v.job)?.k === 'tower') v.job = 0; staffTowers(); rankBarrows(); while (G.goal < GOALS.length && G.goal < 8 && GOALS[G.goal].ok(G)) G.goal++;
  buildFlow(); relight(); return true;
}
