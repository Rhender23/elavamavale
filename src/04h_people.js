/* ---------- 4h. Which Watch house a guard belongs to, and who people are ---------- */
const watches = () => G.b.filter(b => b.k === 'watch' && b.done), rosterOf = b => G.v.filter(v => v.guard && v.wh === b.id);
/* each Watch house keeps its own guards. A Watchtower adds one place to the Watch house nearest to it */
const placesIn = b => { const l = watches(); return 3 + 2 * lvOf(b) + G.b.filter(t => t.k === 'tower' && t.done && nearestB(l, t) === b).length; };
const nearestB = (l, q) => l.reduce((a, b) => !a || hyp(b.x - q.x, b.z - q.z) < hyp(a.x - q.x, a.z - q.z) ? b : a, null);
function muster() {
  const l = watches(), n = {}, cap = {}; if (!l.length) return; for (const b of l) { n[b.id] = 0; cap[b.id] = placesIn(b); } const lost = [];
  for (const v of G.v) if (v.guard) { if (n[v.wh] === undefined) lost.push(v); else n[v.wh]++; } else if (v.wh) v.wh = 0;
  for (const v of lost) { const free = l.filter(b => n[b.id] < cap[b.id]), b = nearestB(free.length ? free : l, v.post || v); v.wh = b.id; n[b.id]++; }
}
const whNo = b => watches().indexOf(b) + 1;
/* who somebody was before, and one thing worth knowing. It follows from their id, so it never changes */
const TRADES = { might: ['blacksmith\'s helper', 'ferryman', 'gravedigger', 'miller', 'bricklayer'], craft: ['clockmaker', 'cobbler', 'coffin maker', 'tailor', 'locksmith'], green: ['shepherd', 'beekeeper', 'gardener', 'goose farmer', 'cheesemaker'], nerve: ['night watchman', 'circus tumbler', 'tax collector', 'bell ringer', 'debt collector'], wits: ['schoolteacher', 'card player', 'letter writer', 'apothecary', 'lawyer'] };
const QUIRKS = ['Afraid of geese, and of nothing else.', 'Has never lost a card game, and has moved house often.', 'Keeps a list of everyone who owes a favor.', 'Sleeps with boots on, just in case.', 'Hums when nervous. Hums a lot.', 'Names every creature before hitting it.', 'Still sends letters home. Home burned down.', 'Says the woods are quieter than the last landlord.', 'Carries a lucky coin that has not worked yet.', 'Has been declared dead twice, once by a doctor.', 'Tells the same joke every night. It is getting better.', 'Will not talk about the well.', 'Came here for the fresh air.', 'Collects teeth. Will not say whose.', 'Promised a sister they would stay out of trouble.', 'Eats standing up, facing the door.', 'Left the last village an hour before it was gone.', 'Snores so loudly that Husks keep away.', 'Has already picked out a nice grave, with a view.', 'Is very good with children, and with an axe.', 'Counts the Lanterns before bed, then counts them again.', 'Owns one good shirt, and is saving it for the funeral.', 'Talks to the crows. Stops when they answer.'];
const tradeOf = v => { if (!v.was) { const k = Object.keys(STATS).reduce((a, s) => v.s[s] > v.s[a] ? s : a), l = TRADES[k]; v.was = l[fid(v) % l.length]; } return v.was; }, quirkOf = v => QUIRKS[fid(v) * 7 % QUIRKS.length];
/* light is the wall around the village. What the Lanterns will burn before morning */
const lampBurn = b => .095 * (1 + .15 * (lvOf(b) - 1)) * (everLit() ? .6 : 1), DARKSEC = 92;
const nightBurn = () => { let s = 0; for (const b of G.b) if (b.k === 'lantern' && b.done) s += lampBurn(b); return s * DARKSEC * ((nightPlan(nightNo() < dayNo() ? nightNo() : dayNo())[2] || {}).mod === 'storm' ? 2 : 1); };
const WIN = 10;
