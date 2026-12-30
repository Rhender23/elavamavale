/* ---------- 4b. Crafting, alchemy, things found on the ground, and the plan for each night (no DOM or GL in here) ---------- */
Object.assign(HOOK, { learned() { }, made() { }, brew() { }, got() { }, night() { }, best() { } });

/* ----- gear ----- */
const gpow = it => QUAL[it.q][1] * (1 + .2 * (it.lv - 1));
/* how a guard fights: harm per blow, steps between blows, reach */
function arms(v) { const w = v.w, D = w ? GEAR[w.k] : null; return { dmg: (6 + v.s.might * .7 + v.lv * .5 + (D ? D.d : 0)) * (w ? gpow(w) : 1) * G.arm, rate: D ? D.rate : 15, reach: D ? D.reach : 1.35, big: D && D.big || 1 }; }
const armor = v => v.guard && v.a ? GEAR[v.a.k].a * gpow(v.a) : 0;
/* how many plain guards this one is worth, so barrows can count gear */
const worth = v => { const w = v.w, D = w && GEAR[w.k]; return Math.sqrt((D ? (10 + D.d) / 10 * 15 / D.rate * gpow(w) : 1) * (1 + armor(v))) * (v.hero ? 1.6 : 1); };
/* a hurt guard counts for less */
const strength = l => Math.floor(l.reduce((a, v) => a + Math.max(1, worth(v)) * Math.min(1, v.hp / vmax(v) / .75), 0) + .01);
const score = it => !it ? 0 : GEAR[it.k].t === 'w' ? (10 + GEAR[it.k].d) * 15 / GEAR[it.k].rate * gpow(it) + (GEAR[it.k].reach > 3 ? 4 : 0) : (GEAR[it.k].a + (GEAR[it.k].glow ? .3 : 0)) * gpow(it);
const upCost = it => { const c = {}, B = GEAR[it.k].cost; for (const k in B) c[k] = Math.ceil(B[k] * (.6 + .4 * it.lv)); if (it.lv > 1) c.gem = it.lv - 1; return c; };
const allGear = () => [...G.v.filter(v => v.guard).flatMap(v => [v.w && [v.w, v], v.a && [v.a, v]]).filter(Boolean), ...G.items.map(i => [i, null])];
/* a clever smith makes better things: chance of each quality for a Craft of c */
const qualOdds = c => { const o = (c - 3) * .05, p = t => clamp(1 - (t - o)); return [1 - p(.6), p(.6) - p(.98), p(.98) - p(1.22), p(1.22)]; };
function rollItem(k, c, min = 0) { const r = Math.random(), o = qualOdds(c); let q = 0, s = o[0]; while (q < 3 && r > s) s += o[++q]; q = Math.max(min, q); const it = { id: G.id++, k, q, lv: 1 }; if (q > 1) it.pk = pick(GEAR[k].t === 'w' ? ['fire', 'keen', 'drain'] : ['thorn', 'mend']); return it; }
const slot = it => GEAR[it.k].t;
/* new things go to the guard who gains the most; what they put down goes back on the rack */
function equip(v, it) { const s = slot(it), old = v[s], i = G.items.indexOf(it); if (i >= 0) G.items.splice(i, 1); v[s] = it; if (old) G.items.push(old); if (!v.inside && v.ai) resetAI(v); }
function handOut(it) { const s = slot(it), l = G.v.filter(v => v.guard).sort((a, b) => score(a[s]) - score(b[s]) || b.s.might - a.s.might); if (l[0] && score(l[0][s]) < score(it)) { equip(l[0], it); return l[0]; } if (!G.items.includes(it)) G.items.push(it); return null; }
function dressUp(v) { for (const s of ['w', 'a']) { const l = G.items.filter(i => slot(i) === s).sort((a, b) => score(b) - score(a))[0]; if (l && score(l) > score(v[s])) equip(v, l); } }
const strip = v => { for (const s of ['w', 'a']) if (v[s]) { G.items.push(v[s]); v[s] = null; } };

/* ----- orders for the Smithy and the Alchemist: paid at once, made one after the other ----- */
const MAXQ = 4;
function orderMake(b, o) { const c = o.c; b.q = b.q || []; if (b.q.length >= MAXQ) return { ok: false, why: 'Enough to do for now' }; if (!afford(c)) return { ok: false, why: why(c), c }; pay(c); b.q.push(o); for (const v of workersOf(b)) if (v.act !== 'walk') resetAI(v); return { ok: true }; }
const forge = (b, k) => orderMake(b, { k, c: GEAR[k].cost, t: 16 });
const upgrade = (b, it) => (b.q || []).some(o => o.up === it.id) ? { ok: false, why: 'Already being made' } : orderMake(b, { up: it.id, k: it.k, c: upCost(it), t: 12 + it.lv * 2 });
function* craft(v, b) {
  if (!(yield* goIn(v, b))) return; const o = b.q && b.q[0], st = BT[b.k].stat; if (!o) return; b.st = 'ok'; let k = 0;
  while (b.q[0] === o && (o.p || 0) < 1) { o.p = (o.p || 0) + DT * workRate(v, st) / o.t; v.act = 'in'; b.busy = .3; if (++k % 40 === 0) { HOOK.snd(b.k === 'smithy' ? 'anvil' : 'bubble', b.x, b.z); HOOK.fx(b.k === 'smithy' ? 'spark' : 'bubble', b.x + b.w / 2, hAt(b.x, b.z) + 1.5, b.z + b.d / 2, 4); } yield; }
  if (b.q[0] !== o) return; b.q.shift(); gainXP(v, 6);
  if (b.k === 'alch') { G.brews.push({ k: o.k, p: o.s, x: o.x || '', w: v.s.wits }); learnMix(o.mix || []); G.stat.brewed = (G.stat.brewed || 0) + 1; HOOK.brew(o.k, b, 'made'); }
  else if (o.up) { const it = allGear().map(q => q[0]).find(i => i.id === o.up) || G.taken.flatMap(t => [t.w, t.a]).find(i => i && i.id === o.up); if (it) { it.lv++; G.stat.made = (G.stat.made || 0) + 1; HOOK.made(it, G.v.find(u => u.w === it || u.a === it), b, true); } }
  else { const it = rollItem(o.k, v.s.craft); G.stat.made = (G.stat.made || 0) + 1; HOOK.made(it, handOut(it), b); }
}

/* ----- Watchtowers ----- */
const towerCost = b => { const l = b.lv || 1, c = { stone: 14 + 10 * l, ore: 2 + 3 * l, bone: 1 + 2 * l }; if (l > 2) c.gem = l - 2; return c; };
const towerStat = (b, l = b.lv || 1) => ({ dmg: 9 * (1 + .35 * (l - 1)), rng: Math.min(18, 12.5 + .5 * l) - (G.mod === 'fog' ? 3 : 0), fire: l > 2, blast: l > 4 });
function upTower(b) { const c = towerCost(b); if (!afford(c)) return { ok: false, why: why(c), c }; pay(c); b.lv = (b.lv || 1) + 1; const f = b.hp / b.max; b.max = Math.round(BT.tower.hp * (1 + .3 * (b.lv - 1))); b.hp = b.max * f; b.age = 0; HOOK.fx('dust', b.x + 1, hAt(b.x, b.z), b.z + 1, 10); HOOK.snd('place', b.x, b.z); return { ok: true }; }

/* ----- alchemy: strength is chosen, and so is the risk. A clever Alchemist lowers it ----- */
const MAXP = 5, POT = 5;
/* each oddity has a main and a lesser effect, dealt out afresh for every village */
function traits(k) {
  if (KNOWN[k]) return KNOWN[k]; if (!G.tr) { let s = (G.seed | 0) * 7 + 11; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, a = mix(Object.keys(BREW)), b = [...a.slice(3), ...a.slice(0, 3)]; G.tr = {}; ODDITIES.forEach((k, i) => { G.tr[k] = [a[i], b[i]]; }); } return G.tr[k];
}
const knows = k => !!KNOWN[k] || !!(G.known && G.known[k]);
/* the pot: main effects count two, lesser ones one. The strongest wins, and a strong second comes along */
function potion(mix) {
  const t = {}, m = new Set(); for (const k of mix) { const [a, b] = traits(k); t[a] = (t[a] || 0) + 2; t[b] = (t[b] || 0) + 1; m.add(a); } const l = Object.keys(t).sort((a, b) => t[b] - t[a]), k = l[0], x = l.slice(1).find(q => m.has(q) && t[q] >= t[k] * .5) || '';
  const c = {}; for (const q of mix) c[q] = (c[q] || 0) + ING[q]; return { k, x, p: clamp(Math.round(t[k] / 2), 1, MAXP), c, sure: mix.every(knows) };
}
const brewMix = (b, mix) => { const o = potion(mix); return orderMake(b, { k: o.k, x: o.x, s: o.p, mix: [...mix], c: o.c, t: 6 + 2 * mix.length }); };
function learnMix(mix) { const n = [...new Set(mix)].filter(k => !knows(k)); G.known = G.known || {}; for (const k of n) { G.known[k] = 1; HOOK.learned(k, traits(k)[0]); } }
/* the Alchemist throws flasks too, at whatever comes near the house */
const HELPS = { heal: 1, might: 1, stone: 1 };
function alchThrows() {
  if (!G.brews.length || !G.e.length || G.cdA > G.t) return; const b = G.b.find(b => b.k === 'alch' && b.done); if (!b || !workersOf(b).length) return; const cx = b.x + 1.5, cz = b.z + 1.5, foes = G.e.filter(e => !e.home && e.rise <= 0 && hyp(e.x - cx, e.z - cz) < 15); if (!foes.length) return;
  let q = 1.9, t = null; for (const e of foes) { const s = foes.filter(u => hyp(u.x - e.x, u.z - e.z) < 4).reduce((a, u) => a + ET[u.k].cost, 0); if (s > q) { q = s; t = e; } } if (!t) return; const own = G.v.filter(v => v.guard && !v.inside && hyp(v.x - t.x, v.z - t.z) < 5), l = G.brews.filter(f => HELPS[f.k] ? own.length && (f.k !== 'heal' || own.some(v => v.hp < vmax(v) * .6)) : f.k !== 'fire' || true).sort((a, c) => !!HELPS[a.k] - !!HELPS[c.k] || a.p - c.p); if (!l.length) return;
  const f = l[0], a = HELPS[f.k] ? own[0] : t; G.cdA = G.t + 5; throwBrew(f, a.x, a.z);
}
function brewOdds(p, w) { const risk = clamp(.06 + .16 * p - .018 * w * (1 + p / 3), .02, .75), good = (1 - risk) * clamp(.02 * p + .018 * w, 0, .4); return { good, ok: 1 - risk - good, fizz: risk * .45, bad: risk * .55 }; }
function throwBrew(q, x, z) {
  const i = G.brews.indexOf(q); if (i < 0) return null; G.brews.splice(i, 1); const o = brewOdds(q.p, q.w), r = Math.random(); let out = r < o.good ? 'good' : r < o.good + o.ok ? 'ok' : r < 1 - o.bad ? 'fizz' : 'bad'; G.stat.thrown = (G.stat.thrown || 0) + 1;
  const c = { id: G.id++, k: q.k, x2: q.x || '', p: q.p, w: q.w, x, z, r: 3.2 + .7 * q.p, t: 9 + 2 * q.p }; let what = '';
  if (out === 'good') { what = pick(['wide', 'long', 'double']); if (what === 'wide') c.r *= 1.6; else if (what === 'long') c.t *= 2; else if (!c.x2) c.x2 = q.k === 'heal' ? 'bright' : 'heal'; else c.p++; }
  if (out === 'bad') { c.x2 = ''; what = pick(q.k === 'bright' ? ['dark', 'rage'] : q.k === 'fire' ? ['wild', 'rage'] : ['foes', 'rage']); c.k = what === 'wild' ? 'fire' : what; c.wild = what === 'wild'; }
  const y = hAt(x, z); HOOK.snd(out === 'fizz' ? 'snuff' : out === 'bad' ? 'wail' : 'splash', x, z); if (out === 'fizz') HOOK.fx('smoke', x, y + .4, z, 14); else { HOOK.fx('flask', x, y + .5, z, 18); G.clouds.push(c); const a = bestLv('alch') - 1; if (a > 0 && !HELPS[c.k] && !['foes', 'rage', 'dark'].includes(c.k)) G.clouds.push({ id: G.id++, k: 'glow', x2: '', p: a, w: 0, x, z, r: c.r * .85, t: 25 + 15 * a }); }
  HOOK.brew(q.k, { x, z }, out, what); return out;
}
function stepClouds() {
  for (let i = G.clouds.length - 1; i >= 0; i--) {
    const c = G.clouds[i]; if ((c.t -= DT) <= 0) { G.clouds.splice(i, 1); continue; } if (G.n % 5) continue; const s = DT * 5, foes = G.e.filter(e => e.rise <= 0 && hyp(e.x - c.x, e.z - c.z) < c.r + (ET[e.k].scale - 1) * .4), own = G.v.filter(v => !v.inside && hyp(v.x - c.x, v.z - c.z) < c.r), ks = c.x2 ? [c.k, c.x2] : [c.k];
    for (const k of ks) {
      if (k === 'fire') { for (const e of [...foes]) { e.burn = .4; e.hp -= 8 * c.p * (1 + c.w * .06) * s; if (e.hp <= 0) killE(e); } if (c.wild) { for (const v of own) hurtV(v, 3 * c.p * s); for (const b of [...G.b]) if (hyp(b.x + b.w / 2 - c.x, b.z + b.d / 2 - c.z) < c.r) { b.hp -= 4 * c.p * s; if (b.hp <= 0) destroyB(b); } } }
      if (k === 'bright') { for (const e of [...foes]) { e.dazed = .6; e.hp -= 2 * c.p * ET[e.k].lit / 4 * s; if (e.hp <= 0) killE(e); } for (const v of own) v.dread = Math.max(0, v.dread - 8 * s); }
      if (k === 'glow') { for (const e of [...foes]) { e.burn = .3; e.hp -= (2 + 3 * c.p) * s; if (e.hp <= 0) killE(e); } for (const v of own) hurtV(v, (.8 + .5 * c.p) * s); }
      if (k === 'heal') for (const v of own) { v.hp = Math.min(vmax(v), v.hp + 5 * c.p * (1 + c.w * .06) * s); v.dread = Math.max(0, v.dread - 4 * s); }
      if (k === 'frost') for (const e of [...foes]) { e.chill = .6; e.hp -= 2.5 * c.p * s; if (e.hp <= 0) killE(e); }
      if (k === 'acid') for (const e of [...foes]) { e.burn = .2; e.hp -= 4.5 * c.p * (ET[e.k].big || ET[e.k].mail ? 2.6 : 1) * (1 + c.w * .06) * s; if (e.hp <= 0) killE(e); }
      if (k === 'sleep') for (const e of foes) if (!e.woke || G.n - e.woke > 400) { e.zz = .6; if (!e.nap) e.nap = G.n; if (G.n - e.nap > (60 + 30 * c.p)) { e.nap = 0; e.woke = G.n; } }
      if (k === 'might') for (const v of own) v.mt = 4 + c.p; if (k === 'stone') for (const v of own) v.stone = 4 + c.p;
      if (k === 'foes') for (const e of foes) e.hp = Math.min(e.max, e.hp + e.max * .06 * c.p * s);
      if (k === 'rage') for (const e of foes) e.rage = 14 + 4 * c.p;
      if (k === 'dark') { for (const b of G.b) if (b.k === 'lantern' && hyp(b.x - c.x, b.z - c.z) < c.r) b.snuff = Math.max(b.snuff, 12); for (const v of own) v.dread = Math.min(99, v.dread + 6 * s); }
    }
  }
}

/* ----- things to pick up: left by creatures, or found around the vale each morning ----- */
function addDrop(k, n, x, z) { const c = openNear(x, z); x = c % N + .5; z = (c / N | 0) + .5; const o = G.drops.find(d => d.k === k && hyp(d.x - x, d.z - z) < 5); if (o) { o.n += n; o.t = G.t + 2 * DAY; return o; } const d = { id: G.id++, k, n, x, z, t: G.t + 2 * DAY }; G.drops.push(d); return d; }
function pickDrop(d) { const i = G.drops.indexOf(d); if (i < 0) return 0; const m = Math.min(d.n, Math.floor(G.cap[d.k] - G.res[d.k])); if (m <= 0) return 0; G.res[d.k] += m; d.n -= m; if (d.n <= 0) G.drops.splice(i, 1); HOOK.got(d.k, m, d.x, d.z); return m; }
function findThings() { G.drops = G.drops.filter(d => d.t > G.t); const H = G.hall; if (!H) return; for (let i = 0, n = irnd(2, 3); i < n; i++) for (let j = 0; j < 30; j++) { const a = rnd(TAU), r = rnd(12, 34), x = H.x + 2.5 + Math.cos(a) * r, z = H.z + 2.5 + Math.sin(a) * r, c = cellOf(x, z); if (!W.pass[c] || W.occ[c] || W.road[c] || W.flow[c] > 110) continue; const k = Math.random(); if (k < .72) addDrop('herb', irnd(2, 4), x, z); else if (k < .92) addDrop('bone', irnd(2, 3), x, z); else if (k < .95) addDrop('gem', 1, x, z); else addDrop(pick(ODDITIES), 1, x, z); break; } }
function* fetch1(v, d) { d.by = v.id; const ok = yield* go(v, { c: cellOf(d.x, d.z), near: 1 }, () => !G.drops.includes(d)); if (ok && G.drops.includes(d)) { yield* wait(v, .6, 'work'); pickDrop(d); } else d.no = G.t + 60; d.by = 0; }
const nearDrop = v => { let q = 60, r = null; const H = G.hall; if (H) for (const d of G.drops) { if (d.no > G.t || G.cap[d.k] - G.res[d.k] < 1 || d.by && d.by !== v.id && G.v.some(u => u.id === d.by && u.say === 'Picking things up') || hyp(d.x - H.x, d.z - H.z) > 48) continue; const e = hyp(d.x - v.x, d.z - v.z); if (e < q) { q = e; r = d; } } return r; };

/* ----- the plan for a night ----- */
const nightHp = n => (1 + .055 * Math.max(0, Math.min(n, 50) - 4)) * (habit('thick', n) ? 1.2 : 1) * past(n), nightDmg = n => (1 + .045 * Math.max(0, Math.min(n, 50) - 5)) * past(n);
/* how much comes: rises fast at first, then steadily, and never stops */
/* nights are long, so each one brings a little less at a time */
const budget = n => .87 * (n <= 5 ? 1.2 + 2.1 * n : n <= 15 ? 11.7 + 3.4 * (n - 5) : n <= 50 ? 45.7 + 1.1 * (n - 15) : 84 + .3 * (n - 50));
function planNight() {
  const n = dayNo(), al = barrowsUp().length, P = nightPlan(n), X = P[2], S = [], h = k => habit(k, n), pop = clamp(G.v.length / 18, .55, 1.35), f = (al + 2) / 6 * pop, big = Object.keys(X.add || {}).some(k => ET[k]?.big && k !== 'brute' || k === 'tall' || k === 'elder');
  G.mod = X.mod || ''; const mix = [['husk', Math.max(.8, 3 - n * .06)]]; if (h('stalker')) mix.push(['stalker', h('pack') ? 2 : 1.1]); if (h('wailer')) mix.push(['wailer', .35]); if (h('skitter')) mix.push(['skitter', h('swarm') ? 2.4 : 1.1]); if (h('brute')) mix.push(['brute', .25 + n * .008]); if (h('spitter')) mix.push(['spitter', .5]); if (h('knight')) mix.push(['knight', .3 + n * .03]);
  if (n > 24) mix.push(['king', .05]); if (n > 30) mix.push(['brood', .04], ['giant', .03]);
  const end = h('early') ? 34 : 48, waves = [[h('early') ? 0 : 5, end, 1]]; if (h('wave2')) waves.push([54, 68, .25]); if (h('wave3')) waves.push([74, 84, .2]);
  const T = mix.reduce((a, q) => a + q[1], 0), one = (k, a, b, o) => S.push(Object.assign({ k, at: G.t + rnd(a, b) }, o));
  for (const [a, b, w] of waves) { let m = budget(n) * f * w * (big && w === 1 ? .8 : 1); if (n === 1) m = Math.max(1.6, m); while (m > 0) { let r = Math.random() * T, i = 0; while ((r -= mix[i][1]) > 0) i++; const k = mix[i][0], c = ET[k].cost; if (c > m + 1) { m -= .5; continue; } const at = rnd(a, b); if (k === 'skitter') { const g = Math.min(8, Math.ceil(m / c)); for (let j = 0; j < Math.min(g, 5); j++) S.push({ k, at: G.t + at + j * .3, pack: 1 }); m -= Math.min(g, 5) * c; } else { S.push({ k, at: G.t + at }); m -= c; } } }
  for (const k in X.add || {}) for (let i = 0; i < X.add[k]; i++) { const w = Math.max(1, Math.round(ET[k]?.big || k === 'tall' || k === 'elder' ? 1 : 1)); if (w) one(k === 'tall' ? 'king' : k === 'elder' ? 'giant' : k, 8, 34, k === 'tall' ? { s: 4.2, hpx: 4 } : k === 'elder' ? { s: 7, hpx: 4, elder: 1 } : null); }
  /* an open portal sends its own along */
  { const o = G.barrows.find(b => b.kind === 'portal' && b.hp > 0); if (o) for (let k = DIM[o.dim].keep, i = Math.max(1, Math.round(budget(n) * .1 / ET[k].cost)); i > 0; i--) one(k, 6, 40); }
  G.spawn = S.sort((a, b) => a.at - b.at).slice(0, 140); G.big = big || G.mod === 'red'; if (G.mod === 'storm') { G.weather.want = G.weather.rain = 1; G.weather.t = 110; } HOOK.snd('howl');
}
/* what has woken from the plan, spawned with this night's strength */
function riseE(s, p) {
  const n = nightNo(), T = ET[s.k], hp = T.hp * nightHp(n) * (s.hpx || 1), o = { hp, max: hp, dm: nightDmg(n) }; if (s.s) o.s = s.s; if (s.elder) o.elder = 1; if (s.k === 'brute' && habit('huge', n) && Math.random() < .34) { o.s = 2.9; o.hp = o.max = hp * 2.2; } if (G.mod === 'red') o.bold = 1; return spawnE(s.k, p[0], p[1], o);
}
const sizeOf = e => e.s || ET[e.k].scale;
/* a broken barrow does not stay broken for ever. How strong it comes back, and how rich, is up to luck */
function refill() { for (const b of G.barrows) if (b.hp <= 0 && b.kind !== 'portal') { if (!b.back) b.back = dayNo() + irnd(3, 6); if (dayNo() >= b.back) { b.back = 0; b.deep = (b.deep || 0) + 1; b.need = siteNeed(b.kind); b.rich = pick([1, 1, 1, 2, 2, 3]); b.max = b.hp = 130 * b.need; b.t = b.near = 0; HOOK.say(b.kind ? `${b.name} has filled again.` : `The ${HOOK.dir ? HOOK.dir(b).toLowerCase() + ' ' : ''}barrow has filled again.`, 'quiet', b.x, b.z); } } }
