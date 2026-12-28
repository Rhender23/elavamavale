/* ---------- 4i. Lives: what people look like, who their friends are, and what has happened to them ---------- */
/* skin, hair, and how it is worn: 0 short, 1 long, 2 bun, 3 bald, 4 curly, 5 fringe. The figure in the village and the portrait share it */
const LOOKS = [[0xe0ad84, 0x5a3528, 1], [0xc98a62, 0x2b1a26, 0], [0xf0c8a0, 0xc9743c, 2], [0x8f5c42, 0x2b1a26, 4], [0xe8b890, 0xd8b060, 5], [0xb0744c, 0x3b2620, 3], [0xf0c8a0, 0x9a9298, 1], [0x74462f, 0x3a2430, 2], [0xe0ad84, 0x8a4a30, 4], [0xc98a62, 0x6e6470, 3]];
/* somebody who comes back from a barrow is still the same person, so faces and friends go by this number */
const fid = v => v.fid || v.id, roll = (v, k, n) => { let h = Math.imul(fid(v) + 11, 2654435761) ^ Math.imul(k + 3, 1597334677); h = Math.imul(h ^ h >>> 15, 2246822519); return ((h ^ h >>> 13) >>> 0) % n; }, lookOf = v => roll(v, 1, LOOKS.length);
const byFid = f => f ? G.v.find(v => fid(v) === f) : null, palOf = v => byFid(v.pal), heldPal = v => v.pal ? G.taken.find(t => fid(t) === v.pal) : null;
/* the few things worth remembering about a person */
function note(v, t) { if (!v || v.bot || G.demo) return; v.log = v.log || []; const l = v.log; if (l.length && l[l.length - 1][1] === t) return; l.push([dayNo(), t]); if (l.length > 9) l.splice(1, 1); }
const keepLife = v => ({ n: v.n, s: v.s, lv: v.lv, cloth: v.cloth, w: v.w, a: v.a, hero: v.hero, fame: v.fame, fid: fid(v), was: v.was, kills: v.kills, log: v.log, pal: v.pal, born: v.born, met: v.met });
function comeBack(t, x, z, o) { const v = addV(x, z, Object.assign(keepLife(t), { guard: !!(t.w || t.a || t.hero) }, o)); note(v, 'Came back from the dark'); const p = palOf(v); if (p) { p.dread = Math.max(0, p.dread - 30); note(p, `Got ${v.n} back`); } return v; }
function mourn(v, t) { note(v, t); const p = palOf(v); if (p && p !== v) { p.dread = Math.min(95, p.dread + 15); note(p, `Lost ${v.n}`); } }
/* people who share a roof or a trade become friends, one pair a day */
function befriend() {
  const free = G.v.filter(v => !palOf(v) && !heldPal(v)), near = (a, b) => (a.home && a.home === b.home) + (a.job && a.job === b.job) + (a.guard && b.guard && a.wh === b.wh); let best = null, q = 0;
  for (const a of free) for (const b of free) if (fid(a) < fid(b)) { const n = near(a, b) + Math.random() * .5; if (n >= 1 && n > q) { q = n; best = [a, b]; } }
  if (best) { const [a, b] = best; a.pal = fid(b); b.pal = fid(a); note(a, `Made friends with ${b.n}`); note(b, `Made friends with ${a.n}`); } return best;
}
/* what somebody has to say, going by how they are. The first few matter most */
const AT_WORK = {
  lodge: ['The trees creak even when there is no wind. I creak back.', 'I apologize to every tree. It seems polite, considering.'], well: ['I dropped a coin in the well. Something threw it back.', 'The water is fine. Do not ask what the bucket brought up.'], chandler: ['Candles are easy. You melt things until they are useful.', 'One more candle is one less thing at the window.'],
  forager: ['I know which mushrooms are safe. I know it because of the others.', 'The berries are good this week. The bush was not happy.'], farm: ['The scarecrow moved again. I have decided it is helping.', 'Turnips never scream. That is why I like turnips.'], quarry: ['Rocks do not ask questions. I like that about them.', 'I found a face in the stone. We nodded at each other.'],
  mine: ['Something knocks back down there. It has good rhythm.', 'If you hear digging at night, that is not us.'], smithy: ['I make them sharp at one end. The rest is up to the guards.', 'My eyebrows will grow back. They did last time.'], alch: ['It was supposed to do that. Mostly.', 'Never drink the blue one. Never sit near the green one.'], workshop: ['It has teeth now. Do not wave at it.', 'I gave the machine a name. It wrote it down.']
};
/* what the village is short of, and what to build about it: said once a day, by somebody who has noticed */
const plea = () => {
  const has1 = k => !G.b.some(b => b.k === k && !b.done), F = 'food', d = dayNo(), n = G.v.length, h = hour(); if (d < 2) return null;
  if (h > 12.5 && G.res.light < nightBurn() * .65 && has1('chandler')) return ['chandler', G.res.light < nightBurn() * .3 ? 'There is hardly any light for tonight. We need a Candle maker, quickly.' : 'The Lanterns will go out before morning. Another Candle maker would help.'];
  if (G.res[F] < n * .6 && has1('farm') && has1('forager')) return [G.goal >= 5 ? 'farm' : 'forager', 'The pot is nearly empty. We need somewhere to get more food.']; if (G.res.water < n * .4 && has1('well')) return ['well', 'The buckets come up empty. Could we have another Well?'];
  if (G.beds <= n && has1('cottage')) return ['cottage', 'There are no beds left. Nobody new will come until there are.']; return null;
};
const saying = v => {
  const p = palOf(v), h = heldPal(v), j = G.bm.get(v.job), home = G.bm.get(v.home), l = [];
  if (h) return `${h.n} is still out there. I am keeping their supper warm.`; if (v.hp < vmax(v) * .4) return 'It only hurts when I breathe. So I am breathing less.'; if (v.hunger > 75) return 'I have started looking at the candles as food.'; if (v.dread > 65) return 'I counted the shadows at bedtime. There was one too many.';
  if (!v.guard && !v.home) return 'I slept under a cart. I would like a bed, please.'; if (home && home.done && !isLit(home) && home.k !== 'hall') return 'It is dark by my door at night. Something out there knows it.';
  if (v.guard) l.push('Quiet out there. I do not trust quiet.', v.kills ? `That is ${v.kills} of them now. I keep count so I can sleep.` : 'I have not hit one yet. I have shouted at several.', v.w ? `I sleep next to my ${GEAR[v.w.k].n.toLowerCase()}. It is a good listener.` : 'It is a nice spear. I would not say no to a nicer one.');
  else if (j) { const s = BT[j.k].stat, t = Object.keys(STATS).reduce((a, k) => v.s[k] > v.s[a] ? k : a); if (v.s[t] - v.s[s] > 3) l.push(`They have me at the ${BT[j.k].n}, but I was a ${tradeOf(v)}. Just saying.`); else l.push(...AT_WORK[j.k] || []); }
  else l.push('Carry this, fix that. My mother said I would go far.', `I was a ${tradeOf(v)} once. Now I carry logs.`); if (p) l.push(`${p.n} snores. I would miss it if it stopped.`, `If anything happens to ${p.n}, I am having their boots. And I would cry.`); if (G.v.length > 20) l.push('I do not know everyone here anymore. That one by the well has no shadow.');
  return pick(l);
};
