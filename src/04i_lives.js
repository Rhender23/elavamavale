/* ---------- 4i. What people look like, and what they warn you about ---------- */
/* skin, hair, and how it is worn: 0 short, 1 long, 2 bun, 3 bald, 4 curly, 5 fringe. The figure in the village and the portrait share it */
const LOOKS = [[0xe0ad84, 0x5a3528, 1], [0xc98a62, 0x2b1a26, 0], [0xf0c8a0, 0xc9743c, 2], [0x8f5c42, 0x2b1a26, 4], [0xe8b890, 0xd8b060, 5], [0xb0744c, 0x3b2620, 3], [0xf0c8a0, 0x9a9298, 1], [0x74462f, 0x3a2430, 2], [0xe0ad84, 0x8a4a30, 4], [0xc98a62, 0x6e6470, 3]];
/* somebody who comes back from a barrow is still the same person, so the face goes by this number */
const fid = v => v.fid || v.id, roll = (v, k, n) => { let h = Math.imul(fid(v) + 11, 2654435761) ^ Math.imul(k + 3, 1597334677); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 13) >>> 0) % n; }, lookOf = v => roll(v, 1, LOOKS.length);
const keepLife = v => ({ n: v.n, s: v.s, lv: v.lv, cloth: v.cloth, w: v.w, a: v.a, hero: v.hero, fame: v.fame, fid: fid(v), kills: v.kills, born: v.born });
const comeBack = (t, x, z, o) => addV(x, z, Object.assign(keepLife(t), { guard: !!(t.w || t.a || t.hero) }, o));
/* a warning always comes from somebody whose work it is. If nobody does that work yet, a builder offers to start it */
const TRADE = { chandler: 'Candle maker', farm: 'Farmer', forager: 'Forager', well: 'Well keeper', lodge: 'Woodcutter', quarry: 'Stonecutter', mine: 'Miner', smithy: 'Smith' };
const worker = (...ks) => { for (const k of ks) { const v = G.v.find(v => { const b = G.bm.get(v.job); return !v.guard && b && b.k === k && b.done; }); if (v) return [v, TRADE[k]]; } return null; };
const builder = () => { const v = G.v.find(v => !v.guard && !v.job); return v ? [v, 'Builder'] : null; }, sentry = () => { const v = G.v.find(v => v.guard); return v ? [v, 'Guard'] : null; };
/* [what it is about, what to build, who says it, what they say] */
function warnings() {
  const l = [], h = hour(), day = !isNight(), n = G.v.length, R = G.res, coming = k => G.b.some(b => b.k === k && !b.done), add = (id, k, who, t, t2) => { if (coming(k)) return; if (who) l.push([id, k, who, t]); else { const b = builder(); if (b && t2) l.push([id, k, b, t2]); } };
  if (R.light < 1 && !day) add('nolight', 'chandler', worker('chandler'), 'That was the last candle. The Lanterns are out!', 'The Lanterns are out! I can build a Candle maker.');
  else if (dayNo() > 1 && day && h > 12.5 && R.light < nightBurn() * .65) add('light', 'chandler', worker('chandler'), 'Too few candles for tonight. We need another Candle maker.', 'We have no candles for tonight. I can build a Candle maker.');
  if (R.food < n * .6) { const k = G.goal >= 5 ? 'farm' : 'forager'; add('food', k, worker('farm', 'forager'), `I cannot feed everyone. We need another ${BT[k].n}.`, `There is no food coming in. I can build a ${BT[k].n}.`); }
  if (R.water < n * .4) add('water', 'well', worker('well'), 'The Well cannot keep up. We need another one.', 'There is no water left. I can build a Well.');
  if (!day) { if (G.darkN === nightNo()) add('darkn', 'lantern', sentry(), 'Too much of the village is dark. More of them are coming.', 'It is too dark out there. I can put up a Lantern.'); return l; }
  const out = inDark(); if (dayNo() > 1 && out.length) add('dark', 'lantern', sentry(), `The ${BT[out[0].k].n} stands in the dark. It needs a Lantern.`, `The ${BT[out[0].k].n} stands in the dark. I can put up a Lantern.`);
  if (dayNo() > 1 && G.beds <= n) add('beds', 'cottage', builder(), 'Every bed is taken. I can build another Cottage.');
  for (const k of ['lodge', 'quarry', 'mine', 'forager']) { const b = G.b.find(b => b.k === k && b.bare > 45); if (b) add('bare' + k, k, worker(k), k === 'lodge' ? 'No trees left near me. We need a new Woodcutter.' : `Nothing left for me here. We need a new ${BT[k].n}.`); }
  for (const k of ['lodge', 'quarry', 'mine', 'farm']) if (G.b.some(b => b.k === k && b.st === 'full')) { (G.tips = G.tips || {}).full = 1; add('full', 'store', worker(k), 'I have nowhere to put any more. A Barn would help.'); break; }
  return l;
}
