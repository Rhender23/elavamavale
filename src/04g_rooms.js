/* ---------- 4g. Rooms that do something: healing and training ---------- */
/* a Watch house has space for two rooms. The Infirmary under the hall takes anyone who is hurt */
const WROOMS = { train: { n: 'Training room', cost: { wood: 30, stone: 15 }, d1: 'Guards train here by day and level up faster' }, sick: { n: 'Sickroom', cost: { wood: 25, stone: 20 }, d1: 'Hurt people heal here' } };
const hasRoom = (b, k) => !!(b.rm && b.rm[k]), bedsIn = b => b.k === 'hall' ? 4 * (G.infirm || 0) : hasRoom(b, 'sick') ? 2 + lvOf(b) : 0, matsIn = b => hasRoom(b, 'train') ? 3 + lvOf(b) : 0;
const about = () => G.e.some(e => !e.home), hurtBad = v => v.hp < vmax(v) * .6;
function addRoom(b, k) { const R = WROOMS[k]; if (!R || b.k !== 'watch' || !b.done || hasRoom(b, k)) return { ok: false, why: 'Already there' }; if (!afford(R.cost)) return { ok: false, why: why(R.cost), c: R.cost }; pay(R.cost); (b.rm = b.rm || {})[k] = 1; b.age = 0; HOOK.snd('place', b.x, b.z); HOOK.fx('dust', b.x + b.w / 2, hAt(b.x, b.z), b.z + b.d / 2, 12); return { ok: true }; }
const openSpot = (v, key, size) => G.b.filter(b => b.done && size(b) > G.v.filter(u => u !== v && u[key] === b.id).length).sort((a, b) => hyp(a.x - v.x, a.z - v.z) - hyp(b.x - v.x, b.z - v.z))[0];
const bedFor = v => openSpot(v, 'bed', bedsIn), matFor = v => openSpot(v, 'mat', matsIn);
const called = v => v.guard ? !!v.order || about() && v.hp > vmax(v) * .5 : G.alarm || v.panic > 0;
/* hurt people walk to a bed by themselves, and leave when they are well or when they are needed */
function* mend(v) {
  const b = bedFor(v); if (!b) return; v.bed = b.id; v.say = 'Going to heal'; if (!(yield* go(v, { b: b.id }, () => called(v))) || called(v) || !(yield* goIn(v, b))) { v.bed = 0; if (!called(v)) yield* wait(v, 2); return; } v.say = 'Healing';
  while (v.hp < vmax(v) - .5 && v.hunger < 95 && G.bm.get(b.id) === b && !called(v)) { v.act = 'in'; v.hp = Math.min(vmax(v), v.hp + DT * (2 + .5 * lvOf(b))); v.rest = Math.min(100, v.rest + DT * .5); yield; } v.bed = 0; if (v.inside) doorOut(v);
}
/* a badly hurt guard with no orders falls back to the Watch house for a while, then comes out again */
function* fallBack(v, b) {
  v.say = 'Falling back'; if (!(yield* goIn(v, b))) { yield* wait(v, .5); return; } v.say = 'Catching breath';
  while (!v.order && about() && v.hp < vmax(v) * .7 && G.bm.get(b.id) === b) { v.act = 'in'; v.hp = Math.min(vmax(v), v.hp + DT * 1.5); yield; } if (v.inside) doorOut(v);
}
/* training is a slow, steady way to level up when there is nothing to fight */
const drillTime = () => { const h = hour(); return h >= 7.5 && h < 18; };
function* drill(v) {
  const b = matFor(v); if (!b) return; v.mat = b.id; v.say = 'Off to train'; const off = () => about() || called(v); if (!(yield* go(v, { b: b.id }, off)) || off() || !(yield* goIn(v, b))) { v.mat = 0; if (!off()) yield* wait(v, 2); return; } v.say = 'Training'; let k = 0;
  while (drillTime() && !about() && !hurtBad(v) && !called(v) && !v.patrol && !v.tower && v.hunger < 70 && G.bm.get(b.id) === b && (v.guard || !v.job && (k % 40 || !toBuild(v)))) { v.act = 'in'; gainXP(v, DT * (.7 + .2 * lvOf(b))); if (++k % 90 === v.id % 90) HOOK.snd('tap', b.x, b.z); yield; } v.mat = 0; if (v.inside) doorOut(v);
}
/* any stretch of palisade can become a gate */
function toGate(b) { if (!b || b.k !== 'wall' || !b.done) return { ok: false, why: 'Not a palisade' }; return place('gate', b.x, b.z, 0); }
