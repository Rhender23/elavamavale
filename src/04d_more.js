/* ---------- 4d. Building upgrades, and named weapons and armor ---------- */
const lvOf = b => b.lv || 1, bedsOf = b => { const n = BT[b.k].beds || 0; return n && b.k !== 'hall' ? n + 2 * (lvOf(b) - 1) : n; };
const millBoost = () => { const l = G.b.filter(b => b.k === 'mill' && b.done); return l.length ? 1.3 + .2 * Math.max(...l.map(lvOf)) : 1; };
/* the best finished building of a kind: some upgrades serve the whole village */
const bestLv = k => { let l = 1; for (const b of G.b) if (b.k === k && b.done && lvOf(b) > l) l = lvOf(b); return l; }, everLit = () => bestLv('chandler') > 2;
/* the Hearth Hall was never bought, so its upgrades are priced from this */
const HEARTH = { wood: 120, stone: 90 };
/* palisades turn to stone, a whole joined line at a time */
const WALLUP = 3;
function lineOf(b) { const S = new Set([b]), q = [b]; while (q.length) { const w = q.pop(); for (let i = 0; i < 8; i++) { const u = G.bm.get(W.occ[(w.z + DIR[i * 2 + 1]) * N + w.x + DIR[i * 2]]); if (u && !S.has(u) && (u.k === 'wall' || u.k === 'gate')) { S.add(u); q.push(u); } } } return [...S].filter(w => w.k === 'wall' && w.done && lvOf(w) < 2); }
function toStone(b) {
  const l = b && b.k === 'wall' ? lineOf(b) : [], n = Math.min(l.length, Math.floor(G.res.stone / WALLUP)); if (!l.length) return { ok: false, why: 'Already stone' }; if (!n) return { ok: false, why: why({ stone: WALLUP }), c: { stone: WALLUP } }; pay({ stone: n * WALLUP });
  for (const w of l.sort((p, q) => hyp(p.x - b.x, p.z - b.z) - hyp(q.x - b.x, q.z - b.z)).slice(0, n)) { const f = w.hp / w.max; w.lv = 2; w.max = 280; w.hp = 280 * f; w.age = 0; HOOK.fx('dust', w.x + .5, hAt(w.x, w.z), w.z + .5, 5); } HOOK.snd('place', b.x, b.z); G.stat.ups = (G.stat.ups || 0) + 1; return { ok: true, n };
}
/* the next step for a building: its price, and what is still in the way */
function nextUp(b) {
  const top = UPS[b.k], l = lvOf(b); if (!top || !b.done || l >= top) return null; const H = b.k === 'hall', c = H ? HEARTH : BT[b.k].cost, m = Math.pow(l, H ? 1.4 : 1.7), o = { wood: Math.ceil((c.wood || 10) * .8 * m), stone: Math.ceil(((c.stone || 0) + 8) * .7 * m) }; if (l > 2) o.ore = 6 * (l - 2); if (l > 3) { o.tools = 2 * (l - 3); o.gold = (b.k === 'lantern' ? 5 : 20) * (l - 3); } if (H) o.gold = 15 * l; return { c: o, lv: l + 1, day: (b.k === 'store' ? BARNDAY : UPDAY)[l + 1] };
}
function upgradeB(b) {
  const n = nextUp(b); if (!n) return { ok: false, why: 'As good as it gets' }; if (dayNo() < n.day) return { ok: false, why: `From day ${n.day}` }; if (!afford(n.c)) return { ok: false, why: why(n.c), c: n.c }; pay(n.c); b.lv = n.lv; const f = b.hp / b.max; b.max = Math.round(BT[b.k].hp * (1 + .3 * (b.lv - 1))); b.hp = b.max * f; b.age = 0; G.stat.ups = (G.stat.ups || 0) + 1;
  HOOK.fx('dust', b.x + b.w / 2, hAt(b.x, b.z), b.z + b.d / 2, 16); HOOK.fx('spark', b.x + b.w / 2, hAt(b.x, b.z) + 2, b.z + b.d / 2, 14); HOOK.snd('place', b.x, b.z); recount(); return { ok: true };
}
/* what an upgrade gives, in a few words */
function upText(b) { const l = lvOf(b); return b.k === 'hall' ? 'The Hearth shines further' : b.k === 'cottage' ? `${bedsOf(b)} beds to ${bedsOf(b) + 2}` : b.k === 'store' ? `Room for ${ROOMY[l]} to ${ROOMY[l + 1]}` : b.k === 'watch' ? `${5 + 2 * l} guards, ${l > 1 ? 'brighter lanterns' : 'each with a lantern'}` : b.k === 'workshop' ? l === 1 ? 'More turrets, with fire' : l === 2 ? 'A clockwork robot with a buzz saw' : `${botMax(l + 1)} robots, more turrets` : b.k === 'chandler' ? l === 2 ? 'Creatures cannot put Lanterns out, and they burn slower' : 'Hotter candles hurt creatures more' : b.k === 'alch' ? l > 1 ? 'Deadlier glowing ground' : 'Bombs leave glowing ground. Keep off it' : b.k === 'lantern' ? 'Shines further, burns hotter' : b.k === 'mill' ? `Farms +${30 + 20 * l}% to +${50 + 20 * l}%` : 'Works faster, holds more'; }

/* ----- things with names. They turn up from night 10, and hardly ever ----- */
const pkd = (it, k) => !!it && (it.pk === k || it.p2 === k);
/* one of each: kind, perks, and what people say about it */
const LEGEND = {
  'Grandmother': ['hammer', 'keen', 'drain', 'Firm, but fair.'], 'The Last Word': ['sword', 'keen', 'fire', 'Ends most arguments.'], 'Second Opinion': ['hammer', 'fire', 'keen', 'The same as the first.'],
  'Point Taken': ['spear', 'keen', 'drain', 'Usually through the middle.'], 'Good Neighbor': ['spear', 'fire', 'drain', 'Keeps everyone at a polite distance.'], 'The Long Goodbye': ['bow', 'fire', 'keen', 'It waves as it goes.'],
  'Quiet, Please': ['bow', 'keen', 'drain', 'They never hear it. They never hear anything again.'], 'The Family Business': ['sword', 'drain', 'fire', 'Four owners. One grave so far, very wide.'],
  'Polite Refusal': ['mail', 'thorn', 'mend', 'No, thank you. No, thank you. No.'], 'Thick Skin': ['leather', 'mend', 'thorn', 'Do not ask whose.'], 'Somebody Else\'s Problem': ['cloak', 'mend', 'thorn', 'Nothing in it is ever hit first.'], 'Sunday Best': ['mail', 'mend', 'thorn', 'Buried in twice. Hardly worn.']
};
const SAYS = { fire: ['Warm', 'Cinder', 'Smoldering'], keen: ['Rude', 'Pointed', 'Unkind'], drain: ['Thirsty', 'Hungry', 'Greedy'], thorn: ['Bitter', 'Prickly', 'Spiteful'], mend: ['Patient', 'Stubborn', 'Forgiving'] }, OWNERS = ['Widow', 'Uncle', 'Tax Collector', 'Third Son', 'Gravedigger', 'Midwife', 'Hangman', 'Quiet Neighbor', 'Late Mayor', 'Landlord', 'Substitute Priest', 'Good Doctor'];
function named(x, z, legendary) {
  let it; const have = new Set([...allGear().map(q => q[0].nm), ...G.taken.flatMap(t => [t.w && t.w.nm, t.a && t.a.nm])]), l = Object.keys(LEGEND).filter(n => !have.has(n));
  if (legendary && l.length) { const nm = pick(l), D = LEGEND[nm]; it = { id: G.id++, k: D[0], q: 4, lv: 2 + Math.floor(dayNo() / 20), pk: D[1], p2: D[2], nm, tx: D[3] }; }
  else { const k = pick(Object.keys(GEAR)), pk = pick(GEAR[k].t === 'w' ? ['fire', 'keen', 'drain'] : ['thorn', 'mend']); it = { id: G.id++, k, q: 2, lv: 2 + Math.floor(dayNo() / 25), pk, nm: `The ${pick(OWNERS)}'s ${pick(SAYS[pk])} ${GEAR[k].n}` }; }
  HOOK.fx('spark', x, yAt(x, z) + 1, z, 30); HOOK.snd('bell', x, z); HOOK.made(it, handOut(it), { need: 0, relic: 1 }); return it;
}
/* what a creature had on it: an odd ingredient from the large ones, and once in a long while something with a name */
function relic(e) {
  if (G.demo) return; const big = ET[e.k].big; if (big && Math.random() < .6 && !(e.home && Math.random() < .8)) addDrop(e.k === 'king' ? 'tooth' : pick(ODDITIES), 1, e.x - 2, e.z); else if (!e.home && Math.random() < .015) addDrop(pick(ODDITIES), 1, e.x, e.z);
  if (nightNo() < 10 || e.home) return; const r = Math.random(); if (r < (big ? .008 : .0004)) named(e.x, e.z, true); else if (r < (big ? .04 : .002)) named(e.x, e.z, false);
}
