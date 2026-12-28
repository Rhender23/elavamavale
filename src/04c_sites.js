/* ---------- 4c. Places to break into besides barrows (caves, dungeons, portals), and the pop-up scenarios ---------- */
Object.assign(HOOK, { site() { }, flasks() { } });
/* who guards it, how it is named */
const SITE = {
  cave: { n: 'Cave', keep: 'skitter', names: ['The Wet Larder', 'Old Throat', 'Grandmother\'s Pantry', 'The Second Cellar', 'Mind Your Head', 'The Long Yawn', 'Somebody\'s Den', 'The Dripping Room'] },
  dungeon: { n: 'Dungeon', keep: 'knight', names: ['Debtors\' Rest', 'The Polite Prison', 'The Forgotten Tenants', 'Saint Nobody\'s', 'The Lower Office', 'Warden\'s Regret', 'The Quiet Wing', 'Lost Property'] },
  portal: { n: 'Portal', keep: 'husk', names: ['A Portal'] }
};
/* where a portal leads: its name, color, who comes out of it, and one line on breaking through */
const DIM = {
  ember: { n: 'The World on Fire', c: 0xff6a2a, keep: 'brute', t: 'They came back warm, with fire in bottles.' },
  hive: { n: 'The World of Legs', c: 0xb8e04a, keep: 'skitter', t: 'Nobody will describe the floor.' },
  drowned: { n: 'The Drowned World', c: 0x3ac0e8, keep: 'wailer', t: 'They came back dripping. It has not rained.' },
  still: { n: 'The Still World', c: 0xd8d4f0, keep: 'stalker', t: 'Gone a minute. They remember years, and have learned a great deal.' },
  twin: { n: 'A World Much Like This One', c: 0xe06ad0, keep: 'husk', t: 'Everyone came back. One of them came back twice.' }
};
const siteName = b => b.name || (b.kind ? SITE[b.kind].n : null), siteWord = b => b.kind || 'barrow';
const keeperOf = b => b.kind === 'portal' ? DIM[b.dim].keep : b.kind ? SITE[b.kind].keep : 'husk';
const siteModel = b => !b.kind ? 'barrow' : b.kind === 'portal' ? 'portal_' + b.dim : b.kind;
const barrowsUp = () => G.barrows.filter(b => b.hp > 0 && !b.kind);
/* every keeper hits as hard as a husk would, so the number of guards shown stays true whoever is at home */
const keeperDm = k => .75 * (ET.husk.dmg / ET.husk.rate) / (ET[k].dmg / ET[k].rate);
function siteSpot() {
  const H = G.hall; for (let i = 0; i < 400; i++) {
    const a = rnd(TAU), r = rnd(46, 100), x = Math.round(H.x + Math.cos(a) * r), z = Math.round(H.z + Math.sin(a) * r); if (x < 14 || z < 14 || x > N - 15 || z > N - 15) continue; const c = z * N + x;
    if (!W.pass[c] || W.occ[c] || !(W.flow[c] < 320) || G.barrows.some(b => hyp(b.x - x, b.z - z) < 26) || G.b.some(b => hyp(b.x - x, b.z - z) < 20)) continue;
    let lo = 1e9, hi = -1e9; for (let j = -4; j <= 4; j += 2) for (let k = -4; k <= 4; k += 2) { const h = hAt(x + j, z + k); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (lo < .5 || hi - lo > 2.2) continue; return [x + .5, z + .5];
  } return null;
}
function siteNeed(kind) { const d = dayNo(), r = { cave: [2, 5 + d * .5], dungeon: [4, 7 + d * .75], portal: [3, 6 + d * .65] }[kind || 'barrow'] || [2, 6 + d * .7]; return irnd(r[0], Math.min(40, Math.round(r[1]))); }
function addSite(kind, at) {
  const p = at || siteSpot(); if (!p) return null; const need = siteNeed(kind), b = { id: G.id++, kind, x: p[0], z: p[1], need, max: 130 * need, hp: 130 * need, t: 0, rich: pick([1, 1, 1, 2, 2, 3]) };
  if (kind === 'portal') { b.dim = pick(Object.keys(DIM).filter(k => k !== G.lastDim)); G.lastDim = b.dim; b.name = DIM[b.dim].n; b.till = dayNo() + irnd(3, 5); } else { const l = SITE[kind].names.filter(n => !G.barrows.some(q => q.name === n)); b.name = pick(l); }
  /* the ground in front is clear of trees */
  for (let i = 0; i < W.nn; i++) if (W.nodeAt[cellOf(nx(i), nz(i))] === i && hyp(nx(i) - b.x, nz(i) - b.z) < 6.5) { W.nodeAt[cellOf(nx(i), nz(i))] = -1; W.amt[i] = 0; W.grow[i] = -1; updPass(cellOf(nx(i), nz(i))); HOOK.node(i); }
  G.barrows.push(b); HOOK.site(b); return b;
}
/* each dawn: caves from day 3, dungeons from day 6, and from day 9 a portal now and then, which closes by itself */
function findSites() {
  const d = dayNo(), n = k => G.barrows.filter(b => b.kind === k).length;
  for (const b of G.barrows.filter(b => b.kind === 'portal' && (b.hp <= 0 || d >= b.till))) { G.barrows.splice(G.barrows.indexOf(b), 1); for (const e of G.e) if (e.home === b.id) e.home = 0; if (b.hp > 0) HOOK.say(`${b.name} closed by itself.`, 'quiet'); }
  if (d >= 3 && n('cave') < (d >= 8 ? 2 : 1)) addSite('cave'); else if (d >= 6 && n('dungeon') < (d >= 20 ? 2 : 1)) addSite('dungeon'); else if (d >= 9 && !n('portal') && (!G.flags.portal || Math.random() < .3)) { if (addSite('portal')) G.flags.portal = 1; }
}
/* a dungeon has three floors: each one down pays a little, and wakes a few more */
function deeper(b) { if (b.kind !== 'dungeon' || b.hp <= 0) return; const f = Math.min(2, Math.floor((1 - b.hp / b.max) * 3)); while ((b.fl || 0) < f) { b.fl = (b.fl || 0) + 1; addDrop('gem', 1 + (b.need > 9), b.x + 3, b.z + 4); G.res.gold = Math.min(G.cap.gold, G.res.gold + 5 + b.need); HOOK.coins(5 + b.need, b.x, b.z); HOOK.fx('rubble', b.x, hAt(b.x, b.z), b.z, 20); HOOK.snd('crash', b.x, b.z); for (let i = 0; i < Math.ceil(b.need / 5); i++) keeper(b); } }
function keeper(b) { const k = keeperOf(b), a = rnd(TAU), hp = KEEP.hp(b.need); return spawnE(k, b.x + Math.cos(a) * 4.2, b.z + Math.sin(a) * 4.2, { home: b.id, hp, max: hp, dm: keeperDm(k), ...(ET[k].big ? { s: 1.5 } : {}) }); }
function siteLoot(b) {
  const m = b.rich || 1, q = b.need, put = (k, n, i = 0) => addDrop(k, Math.max(1, Math.round(n)), b.x + 3 - i * 3, b.z + 4), gear = (c, min) => { const it = rollItem(pick(Object.keys(GEAR)), c, min); HOOK.made(it, handOut(it), b); };
  for (let i = 0; i < 1 + (m > 1); i++) put(pick(ODDITIES), 1 + (q > 9), 4 + i);
  if (Math.random() < .05 * m) named(b.x, b.z + 5, Math.random() < .3);
  if (b.kind === 'cave') { put('ore', (4 + q) * m, 0); put('stone', (5 + q) * m, 1); put('herb', 2 + q / 2, 2); put('gem', q / 4 * m, 3); if (Math.random() < .12 * m) gear(3 + q / 3, 0); return ''; }
  if (b.kind === 'dungeon') { put('gem', (1 + q / 4) * m, 0); put('bone', 3 + q, 1); gear(3 + q / 2, m > 2 ? 2 : 1); const g = 10 + 2 * q * m; G.res.gold = Math.min(G.cap.gold, G.res.gold + g); HOOK.coins(g, b.x, b.z);
    if (Math.random() < .5) { const v = addV(b.x, b.z + 5, { dread: 30 }), t = pick(Object.keys(STATS)); v.s[t] = Math.min(9, v.s[t] + 3); recount(); return `${v.n} was in the last cell, and would like a job.`; } return ''; }
  const w = Math.min(10, 4 + m), p = clamp(1 + Math.floor(q / 6), 1, 5), flask = (k, n) => { for (let i = 0; i < n; i++) if (G.brews.length < 12) G.brews.push({ k, p, w }); HOOK.flasks(); };
  put('gem', (1 + q / 5) * m, 0); if (b.dim === 'ember') { flask('fire', 1 + m); put('bone', q, 1); } else if (b.dim === 'drowned') { flask('heal', 1 + m); put('herb', q, 1); } else if (b.dim === 'hive') { put('herb', q * m, 1); put('bone', q * m, 2); }
  else if (b.dim === 'still') { for (const v of [...G.v]) if (v.guard && hyp(v.x - b.x, v.z - b.z) < 16) for (let i = 0; i < m; i++) gainXP(v, v.lv * 40); }
  else { const o = pick(G.v), v = addV(b.x, b.z + 5, { n: o.n, s: Object.assign({}, o.s), cloth: o.cloth, fid: fid(o) }); recount(); return `${v.n} came back twice. Neither will discuss it.`; }
  return DIM[b.dim].t;
}

