/* ---------- 4e. Heroes, and the Engineer's machines ---------- */
/* A guard earns fame by what falls to their hand. The best of them turn hero by themselves, each with one move of their own,
   used without being asked. need: how many creatures must be near before it is worth it. do: the move, given the hero, the creatures near and one blow's harm */
const near2 = (l, x, z, r) => l.filter(q => hyp(q.x - x, q.z - z) < r), crowd = l => l.map(e => [e, near2(l, e.x, e.z, 3).reduce((a, u) => a + ET[u.k].cost, 0)]).sort((a, b) => b[1] - a[1])[0][0];
const mates = (v, r) => G.v.filter(u => u.guard && !u.inside && hyp(u.x - v.x, u.z - v.z) < r), boom = (k, x, z, n) => HOOK.fx(k, x, yAt(x, z) + .8, z, n);
const MOVES = {
  whirl: { n: 'Whirlwind', tx: 'Spins, and cuts down everything within reach', r: 3, need: 2, do(v, l, d) { boom('spark', v.x, v.z, 24); for (const e of l) hitE(e, d * 2.4, v); } },
  leap: { n: 'The Long Jump', tx: 'Jumps into the middle of a crowd', r: 9, need: 2, do(v, l, d) { const t = crowd(l), a = Math.atan2(v.x - t.x, v.z - t.z), x = t.x + Math.sin(a) * .9, z = t.z + Math.cos(a) * .9; if (W.pass[cellOf(x, z)]) { v.x = x; v.z = z; } boom('dust', t.x, t.z, 26); HOOK.snd('crash', v.x, v.z); for (const e of near2(l, t.x, t.z, 3)) hitE(e, d * 2.4, v); } },
  shout: { n: 'Terrible Singing', tx: 'Stuns every creature that hears it', r: 8, need: 2, do(v, l) { boom('howl', v.x, v.z, 26); HOOK.snd('roar', v.x, v.z); for (const e of l) { e.dazed = 5; e.cd = Math.max(e.cd, 1.6); } } },
  mend: { n: 'Rude Bandaging', tx: 'Heals every guard nearby', r: 9, need: 1, ok: v => mates(v, 8).some(u => u.hp < vmax(u) * .65), do(v) { for (const u of mates(v, 8)) { u.hp = Math.min(vmax(u), u.hp + 45); boom('level', u.x, u.z, 8); } } },
  volley: { n: 'Too Many Arrows', tx: 'Fires ten at once', r: 14, need: 2, do(v, l, d) { for (let i = 0; i < 10; i++) { shoot(v.x + rnd(-.4, .4), yAt(v.x, v.z) + 1.2, v.z + rnd(-.4, .4), l[i % l.length], d * .9); G.arrows[G.arrows.length - 1].by = v.id; } } },
  dawn: { n: 'Small Dawn', tx: 'Lights up the ground like daylight, and burns what stands there', r: 7, need: 2, do(v, l, d) { boom('fire', v.x, v.z, 30); HOOK.snd('splash', v.x, v.z); G.clouds.push({ id: G.id++, k: 'bright', x2: '', p: 3, w: 5, x: v.x, z: v.z, r: 6, t: 8 }); relight(); for (const e of l) hitE(e, d, v); } },
  chain: { n: 'Borrowed Lightning', tx: 'Strikes one creature, then jumps to the next', r: 9, need: 2, do(v, l, d) { let x = v.x, z = v.z; HOOK.snd('crash', x, z); for (const e of [...l].sort((a, b) => hyp(a.x - v.x, a.z - v.z) - hyp(b.x - v.x, b.z - v.z)).slice(0, 7)) { for (let k = 0; k < 6; k++) boom('spark', lerp(x, e.x, k / 6), lerp(z, e.z, k / 6), 2); x = e.x; z = e.z; hitE(e, d * 1.8, v); } } },
  rally: { n: 'Stirring Speech', tx: 'Every guard nearby hits harder', r: 9, need: 2, do(v) { HOOK.snd('bell', v.x, v.z); for (const u of mates(v, 11)) { u.mt = 9; u.dread = 0; boom('level', u.x, u.z, 6); } } },
  reap: { n: 'The Last Word', tx: 'One huge blow for the biggest creature', r: 3.4, need: 1, do(v, l, d) { const t = [...l].sort((a, b) => b.hp - a.hp)[0]; boom('spark', t.x, t.z, 30); HOOK.snd('crash', t.x, t.z); hitE(t, t.hp < t.max * .35 ? t.hp * 3 + 99 : d * 6, v); } },
  dare: { n: 'Come On Then', tx: 'Creatures attack the hero, whose skin turns to stone', r: 10, need: 2, do(v, l) { v.stone = 8; boom('howl', v.x, v.z, 16); for (const e of l) { e.tgt = v; e.tt = 5; } } },
  quake: { n: 'Heavy Foot', tx: 'Shakes the ground, and slows everything on it', r: 6, need: 2, do(v, l, d) { boom('dust', v.x, v.z, 34); HOOK.snd('thud', v.x, v.z); for (const e of l) { e.chill = 5; hitE(e, d * 1.3, v); } } },
  undying: { n: 'Not Today', tx: 'Gets back up after dying, once a night', r: 0, need: 99, do() { } }
};
const heroes = () => G.v.filter(v => v.hero), HEROT = 13;
function heroMove(v, A) {
  const M = MOVES[v.hero]; if (!M || v.heroT > G.t) return false; const l = G.e.filter(e => e.rise <= 0 && hyp(e.x - v.x, e.z - v.z) < M.r + (sizeOf(e) - 1) * .4); if (!l.length || l.reduce((a, e) => a + (ET[e.k].big ? 2 : 1), 0) < M.need || M.ok && !M.ok(v)) return false;
  v.heroT = G.t + HEROT; G.stat.moves = (G.stat.moves || 0) + 1; M.do(v, l, A.dmg * (v.mt > 0 ? 1.6 : 1)); return true;
}
/* one fall is forgiven each night */
function notToday(v) { if (v.hero !== 'undying' || v.back === dayNo()) return false; v.back = dayNo(); v.hp = vmax(v) * .7; v.stone = 3; boom('level', v.x, v.z, 24); HOOK.snd('bell', v.x, v.z); return true; }
function fameTo(v, n) {
  if (!v || !v.guard || G.demo) return; v.fame = (v.fame || 0) + n; if (v.hero) return; const h = heroes(); if (v.lv < 4 || h.length >= Math.max(1, Math.floor(G.v.filter(u => u.guard).length / 3)) || v.fame < 22 + 10 * h.length) return;
  const free = Object.keys(MOVES).filter(k => !h.some(u => u.hero === k)); v.hero = pick(free.length ? free : Object.keys(MOVES)); v.heroT = 0; note(v, `Became a hero: ${MOVES[v.hero].n}`); v.hp = vmax(v); boom('level', v.x, v.z, 30); HOOK.snd('bell', v.x, v.z); if (HOOK.hero) HOOK.hero(v);
}

/* ----- the Workshop: one Engineer, who sees what is missing and builds it ----- */
const shop = () => G.b.find(b => b.k === 'workshop' && b.done), turrets = () => G.b.filter(b => b.k === 'turret'), turretMax = l => 1 + 2 * l, botMax = l => [0, 0, 0, 1, 3, 4, 5][l] || 0, TURRET = { wood: 8, ore: 4 }, BOT = { wood: 30, ore: 30, tools: 3 }, BOTHP = 520;
/* a turret stands in the light, by the Lantern that has the fewest near it */
const openRound = (x, z) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (!W.pass[(z + j) * N + x + i]) return false; return true; }; /* so a turret never shuts a door or a path */
function turretSpot() {
  const T = turrets(), l = G.b.filter(b => b.done && (b.k === 'lantern' || b.k === 'hall')).map(b => [b, T.filter(t => hyp(t.x - b.x, t.z - b.z) < 9).length * 40 - (G.hall ? hyp(b.x - G.hall.x, b.z - G.hall.z) : 0)]).sort((a, b) => a[1] - b[1]);
  for (const [b] of l.slice(0, 8)) for (let i = 0; i < 24; i++) { const a = rnd(TAU), r = b.w / 2 + rnd(1.6, 3.4), x = Math.floor(b.x + b.w / 2 + Math.cos(a) * r), z = Math.floor(b.z + b.d / 2 + Math.sin(a) * r); if (!W.road[z * N + x] && canPlace('turret', x, z, 0).ok && openRound(x, z)) return [x, z]; } return null;
}
function* tinker(v, b) {
  b.st = 'ok'; if (!(yield* goIn(v, b))) return; const l = lvOf(b); G.bots = G.bots || []; const bot = G.bots.length < botMax(l) && afford(BOT), tur = !bot && turrets().length < turretMax(l) && afford(TURRET);
  if (!bot && !tur) { if (G.bots.length < botMax(l) || turrets().length < turretMax(l)) b.st = 'in:ore'; yield* wait(v, 3, 'in'); return; }
  for (let i = 0; i < 60; i++) { b.busy = .3; b.wk = (b.wk || 0) + DT * workRate(v, 'craft'); if (i % 30 === 0) { HOOK.snd(i ? 'hammer' : 'saw', b.x, b.z); HOOK.fx('spark', b.x + b.w / 2, hAt(b.x, b.z) + 1.5, b.z + b.d / 2, 4); } v.act = 'in'; yield; } gainXP(v, .8);
  if (b.wk < (bot ? 70 : 26)) return; b.wk = 0;
  if (bot) { if (!afford(BOT)) return; const p = doorCell(b); if (!p) return; pay(BOT); addBot(p[0], p[1]); return; }
  const s = afford(TURRET) && turretSpot(); if (s) { pay(TURRET); addB('turret', s[0], s[1], 0, true); HOOK.fx('spark', s[0] + .5, hAt(s[0], s[1]) + 1, s[1] + .5, 14); HOOK.snd('place', s[0], s[1]); }
}
function stepTurrets() {
  if (!G.e.length) return; let l = 0; for (const b of G.b) if (b.k === 'turret' && b.done && (b.cd -= DT) < 0) {
    if (!l) { const w = shop(); l = w ? lvOf(w) : 1; } let q = 9 + l * .5, t = null; const x = b.x + .5, z = b.z + .5; for (const e of G.e) { const d = hyp(e.x - x, e.z - z); if (d < q && e.rise <= 0) { q = d; t = e; } }
    if (t) { b.cd = 1.1; b.f = Math.atan2(t.x - x, t.z - z); shoot(x, hAt(x, z) + 1.2, z, t, 6 * (1 + .3 * (l - 1)) * G.arm, { fire: l > 1 }); } else b.cd = .3;
  }
}
/* ----- clockwork: fells trees by day, and creatures whenever there are any ----- */
function addBot(x, z) { const b = { id: G.id++, bot: 1, n: 'Clockwork', x, z, px: x, pz: z, f: 0, hp: BOTHP, max: BOTHP, ph: 0, act: 'idle', cd: 0, resv: -1, inside: 0, rest: 100, hunger: 0, guard: true, a: null, dread: 0, spin: 0, run: 0 }; G.bots = G.bots || []; const first = !G.stat.bots; G.stat.bots = (G.stat.bots || 0) + 1; G.bots.push(b); boom('spark', x, z, 40); HOOK.snd('bell', x, z); if (first && HOOK.robot) HOOK.robot(b); return b; }
function hurtBot(b, d) { b.hp -= d; b.flash = .15; HOOK.fx('spark', b.x, yAt(b.x, b.z) + 1.5, b.z, 3); if (b.hp <= 0 && !b.gone) { b.gone = true; releaseV(b); G.bots.splice(G.bots.indexOf(b), 1); boom('rubble', b.x, b.z, 30); boom('smoke', b.x, b.z, 14); HOOK.snd('crash', b.x, b.z); addDrop('ore', 8, b.x, b.z); } }
function saw(b) { if ((b.cd -= DT) > 0) return; b.cd = .3; HOOK.snd('saw', b.x, b.z); for (const e of [...G.e]) if (e.rise <= 0 && hyp(e.x - b.x, e.z - b.z) < 2.5 + (sizeOf(e) - 1) * .5) hitE(e, 9 * G.arm, b); }
function* botAI(b) {
  for (;;) {
    const H = G.hall; if (!H) { yield; continue; } let t = null, q = 26; for (const e of G.e) if (!e.home && e.rise <= 0 && hyp(e.x - H.x - 2.5, e.z - H.z - 2.5) < 34) { const d = hyp(e.x - b.x, e.z - b.z) + (litHarm(e) < 1 ? 5 : 0); if (d < q) { q = d; t = e; } }
    if (t) { releaseV(b); b.run = 1; const R = 2 + (sizeOf(t) - 1) * .4; if (hyp(t.x - b.x, t.z - b.z) > R) { const until = G.t + .8; if (!(yield* go(b, { c: cellOf(t.x, t.z), near: 1 }, () => { saw(b); return G.t > until || t.hp <= 0 || hyp(t.x - b.x, t.z - b.z) < R; }))) yield* wait(b, .5); yield; continue; } face(b, t.x, t.z); b.act = 'work'; saw(b); yield; continue; }
    const w = shop(); if (b.hp < b.max * .7 && w) { b.run = 0; if (yield* go(b, { b: w.id }, () => G.e.some(e => !e.home && hyp(e.x - b.x, e.z - b.z) < 14))) for (let i = 0; i < 40 && b.hp < b.max; i++) { b.hp = Math.min(b.max, b.hp + 12 * DT); if (i === 0) HOOK.fx('spark', b.x, yAt(b.x, b.z) + 1.5, b.z, 4); yield; } yield; continue; }
    if (!isNight() && G.res.wood < G.cap.wood * .95 && w) {
      const n = findNode(w, { rad: 26, kind: BT.lodge.gather.kind }); if (n >= 0) {
        W.res[n] = b.id; b.resv = n; b.run = 0; const foe = () => G.e.some(e => !e.home && hyp(e.x - b.x, e.z - b.z) < 16); if (!(yield* go(b, { c: cellOf(nx(n), nz(n)), near: 1 }, foe)) || W.amt[n] <= 0) { (W.bad = W.bad || {})[n] = G.t + 60; releaseV(b); yield; continue; } if (foe()) { releaseV(b); continue; }
        face(b, nx(n), nz(n)); b.run = 1; for (let i = 0; i < 70; i++) { b.act = 'work'; if (i % 8 === 0) { HOOK.fx('chip', nx(n), hAt(nx(n), nz(n)) + .8, nz(n), 5); HOOK.snd('saw', b.x, b.z); } yield; }
        const y = W.amt[n]; W.amt[n] = 0; killNode(n); HOOK.fx('leaf', nx(n), hAt(nx(n), nz(n)) + 1.5, nz(n), 14); releaseV(b); b.run = 0; G.res.wood = Math.min(G.cap.wood, G.res.wood + y); if (HOOK.got) HOOK.got('wood', y, b.x, b.z); yield* wait(b, 2); continue;
      }
    }
    b.run = 0; if (w && hyp(b.x - w.x - w.w / 2, b.z - w.z - w.d / 2) > 6) yield* go(b, { b: w.id }, () => G.e.some(e => !e.home && hyp(e.x - b.x, e.z - b.z) < 20)); b.act = 'idle'; yield* wait(b, 1);
  }
}
function stepBots() { for (const b of [...(G.bots || [])]) { b.px = b.x; b.pz = b.z; if (b.flash > 0) b.flash -= DT; b.spin += DT * (b.run ? 22 : 1.5); if (!b.ai) b.ai = botAI(b); b.ai.next(); } }
