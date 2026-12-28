/* ---------- 9c. Screens for the Smithy, the Alchemist, gear, brews and what each night brings ---------- */
/* a skill, coloured by how well it suits: green is a good match, orange a poor one */
const fitC = n => n >= 6 ? 'good' : n <= 3 ? 'bad' : '', skill = (v, k) => `<span class="${fitC(v.s[k])}">${STATS[k]} ${v.s[k]}</span>`;
const topStat = v => Object.keys(STATS).reduce((a, k) => v.s[k] > v.s[a] ? k : a);
const jobStat = v => { const j = G.bm.get(v.job); return v.guard ? v.tower ? 'nerve' : 'might' : j ? BT[j.k].stat : null; };
/* in the People list: the skill in use, and beside it the one going to waste */
const fitRow = v => { const j = jobStat(v), t = topStat(v); return !j || j === t || v.s[t] - v.s[j] < 3 ? `<span class="${j ? fitC(v.s[j]) : 'dim'}">${STATS[j || t]} ${v.s[j || t]}</span>` : `<span class="bad">${STATS[j]} ${v.s[j]}</span><small class="good">${STATS[t]} ${v.s[t]}</small>`; };
const stars = (n, of = 0, s = 16) => n > 6 ? `${ico('star', s)}×${n}` : Array.from({ length: Math.max(n, of) }, (_, i) => `<i class="${i < n ? '' : 'off'}">${ico('star', s)}</i>`).join('');
const itName = it => it.nm ? `<span style="color:${QUAL[it.q][2]}">${esc(it.nm)}</span>` : `<span style="color:${QUAL[it.q][2]}">${it.q ? QUAL[it.q][0] + ' ' : ''}${it.q ? GEAR[it.k].n.toLowerCase() : GEAR[it.k].n}</span>`;
const oddsBar = l => `<div class="odds" role="img" aria-label="${l.map(q => `${q[3]} ${Math.round(q[1] * 100)}%`).join(', ')}">${l.map(q => q[1] >= .005 ? `<i style="flex:${q[1].toFixed(3)};background:${q[0]}"></i>` : '').join('')}</div><div class="ol">${l.map(q => q[1] >= .005 ? `<span>${q[2]} ${Math.round(q[1] * 100)}%</span>` : '').join('')}</div>`;
const queueH = b => { const q = b.q || []; return q.length ? `<div class="mq">${Array.from({ length: MAXQ }, (_, i) => q[i] ? `<span>${b.k === 'alch' ? q[i].mix && !q[i].mix.every(knows) ? '?' : flask(q[i].k, 30) : ico(q[i].k, 30)}${i ? '' : `<u style="width:${clamp((q[i].p || 0) * 100, 0, 100).toFixed(0)}%"></u>`}</span>` : '<span></span>').join('')}</div>` : ''; };
function crewHTML(b) {
  const D = BT[b.k], w = workersOf(b), c = w.length < D.job && bestFor(b), better = w.length >= D.job && G.v.filter(v => !v.guard && v.s[D.stat] > Math.max(...w.map(u => u.s[D.stat])) + 1).sort((a, c) => c.s[D.stat] - a.s[D.stat])[0];
  return w.map(v => vrow(v, 'fire', `${skill(v, D.stat)} ${ico('no', 16)}`)).join('') + (w.length < D.job ? `<button data-a="hire" class="w${w.length ? '' : ' on'}" ${c ? '' : 'disabled'}>${c ? `Add ${esc(c.n)}, ${skill(c, D.stat)}` : 'No helpers free'}</button>` : better ? `<button data-a="swapin" data-i="${better.id}" class="w">Swap in ${esc(better.n)}, ${skill(better, D.stat)}</button>` : '');
}
const mats = c => costH(c);
function smithHTML(b) {
  const t = UI.ft || 'w', w = workersOf(b), c = w.length ? Math.max(...w.map(v => v.s.craft)) : 0, o = qualOdds(c), own = allGear().filter(q => slot(q[0]) === t).sort((a, b) => score(b[0]) - score(a[0]));
  return `${crewHTML(b)}${w.length ? oddsBar(QUAL.slice(0, 4).map((q, i) => [q[2], o[i], q[0], q[0]])) : ''}${queueH(b)}<div class="tabs">${[['w', 'sword', 'Weapons'], ['a', 'mail', 'Armor']].map(q => `<button data-a="ft" data-i="${q[0]}" class="${t === q[0] ? 'on' : ''}">${ico(q[1])} ${q[2]}</button>`).join('')}</div>${Object.keys(GEAR).filter(k => GEAR[k].t === t).map(k => `<button class="card ${afford(GEAR[k].cost) ? '' : 'no'}" data-a="forge" data-i="${k}"><span class="gi1">${ico(k, 40)}</span><span>${GEAR[k].n}<small>${GEAR[k].d1}</small></span>${mats(GEAR[k].cost)}</button>`).join('')}${own.length ? `<h3>Make better<span>${own.length}</span></h3>${own.map(([it, v]) => { const busy = (b.q || []).some(q => q.up === it.id); return `<button class="card ${afford(upCost(it)) && !busy ? '' : 'no'}" data-a="upg" data-i="${it.id}"><span class="gi1" style="box-shadow:inset 0 0 0 3px ${QUAL[it.q][2]}">${ico(it.k, 32)}</span><span>${itName(it)}<small>${stars(it.lv)} ${v ? esc(v.n) : 'On the rack'}</small></span>${busy ? ico('hammer', 24) : mats(upCost(it))}</button>`; }).join('')}` : ''}`;
}
/* the pot: tap what goes in, tap it again to take it out. A question mark means nobody knows yet */
function alchHTML(b) {
  UI.pot = (UI.pot || []).filter(k => ING[k]); for (let i = UI.pot.length - 1; i >= 0; i--) if (potUse(UI.pot[i]) > G.res[UI.pot[i]]) UI.pot.splice(i, 1);
  const w = workersOf(b)[0], m = UI.pot, o = m.length ? potion(m) : null, d = o && brewOdds(o.p, w ? w.s.wits : 2), have = Object.keys(ING).filter(k => KNOWN[k] || G.res[k] >= 1 || m.includes(k));
  return `${crewHTML(b)}<div class="mq pot">${Array.from({ length: POT }, (_, i) => m[i] ? `<button data-a="unpot" data-i="${i}" aria-label="Take out ${RNAME[m[i]]}">${ico(m[i], 34)}</button>` : '<span></span>').join('')}</div><div class="ings">${have.map(k => { const n = Math.floor((G.res[k] - potUse(k)) / ING[k]); return `<button data-a="put" data-i="${k}" class="${n > 0 && m.length < POT ? '' : 'no'}" aria-label="Add ${RNAME[k]}, enough for ${n}">${ico(k, 34)}<b>${n}</b><i>${knows(k) ? flask(traits(k)[0], 20) : '?'}</i></button>`; }).join('')}</div>${o ? `<div class="mixed">${o.sure ? `${flask(o.k, 40)}${o.x ? flask(o.x, 40) : ''}<span>${BREW[o.k].n}${o.x ? ' and ' + BREW[o.x].n.toLowerCase() : ''}<br>${stars(o.p)}</span>` : `<b>?</b><span>Nobody has tried this</span>`}</div>${oddsBar([['#f0c050', d.good, ico('star'), 'Better than planned'], ['#7f9a4c', d.ok, ico('yes'), 'Works'], ['#a5a2ac', d.fizz, ico('puff'), 'Nothing happens'], ['#c9543c', d.bad, ico('skull'), 'Helps the creatures']])}` : ''}<button data-a="brew" class="${o && w ? 'on ' : ''}w" style="text-align:center" ${o && w ? '' : 'disabled'}>Brew</button>${queueH(b)}`;
}
/* one card on every building that can grow */
function upHTML(b) { const n = nextUp(b); if (!UPS[b.k]) return ''; const ok = n && dayNo() >= n.day; return `<div class="row" style="margin:0 0 4px">${stars(lvOf(b), UPS[b.k], 20)}</div>${n ? `<button data-a="upb" class="card ${ok && afford(n.c) ? '' : 'no'}" ${ok ? '' : 'disabled'}><span class="gi1">${ico('up', 32)}</span><span>Upgrade<small>${upText(b)}</small></span>${ok ? costH(n.c) : `<span class="cost"><span>Day ${n.day}</span></span>`}</button>` : ''}`; }
function towerHTML(b) {
  const l = b.lv || 1, a = towerStat(b), n = towerStat(b, l + 1), c = towerCost(b); return `<div class="row" style="margin:0 0 6px">${stars(l, 0, 24)}</div><button data-a="uptower" class="card ${afford(c) ? '' : 'no'}"><span class="gi1">${ico('up', 32)}</span><span>Upgrade<small>Harm ${Math.round(a.dmg)} to ${Math.round(n.dmg)}${n.fire && !a.fire ? ', fire arrows' : n.blast && !a.blast ? ', great bolts' : n.rng > a.rng ? ', sees further' : ''}</small></span>${costH(c)}</button>`;
}
/* two slots under a guard's name: tap one to swap what they carry */
const gearRow = v => `<div class="row" style="margin:0 0 4px">${[['w', 'spear'], ['a', 'leather']].map(([s, d]) => { const it = v[s]; return `<button data-a="gear" data-i="${s}" class="sm gs">${it ? `${ico(it.k, 28)}<span>${itName(it)}<br>${stars(it.lv)}</span>` : `<i class="off">${ico(d, 28)}</i><span class="dim">${s === 'w' ? 'Plain spear' : 'No armor'}</span>`}</button>`; }).join('')}</div>`;
function gearPick(v, s) {
  const l = G.items.filter(i => slot(i) === s).sort((a, b) => score(b) - score(a)); UI.gv = v.id;
  modal(`<h2>${esc(v.n)}</h2>${v[s] ? `<p style="display:flex;gap:10px;align-items:center">${ico(v[s].k, 40)}<span>${itName(v[s])} ${stars(v[s].lv)}${v[s].pk ? `<br><span class="dim">${v[s].tx ? v[s].tx + '<br>' : ''}It ${[v[s].pk, v[s].p2].filter(Boolean).map(k => PERK[k]).join(', and ')}.</span>` : ''}</span></p>` : ''}${l.map(it => `<button data-a="wear" data-i="${it.id}" style="display:flex;gap:10px;align-items:center">${ico(it.k, 32)}<span style="flex:1">${itName(it)} ${stars(it.lv)}${it.pk ? `<br><span class="dim">${PERK[it.pk]}</span>` : ''}</span>${score(it) > score(v[s]) ? ico('up', 24) : ''}</button>`).join('') || '<p>Nothing else on the rack.</p>'}${has(G, 'smithy') ? '<button class="on" data-a="tosmith">Open the Smithy</button>' : ''}<button data-a="done">Close</button>`);
}
/* flasks ready to throw sit at the edge of the view: tap one, then tap the ground */
function shelf() {
  const e = $('#shelf'), show = !G.demo && G.brews.length && !UI.build && !UI.send && !UI.modal && !(UI.panel && innerWidth < 900) && !COACH.on(); e.style.display = show ? 'flex' : 'none'; if (!show) return; const m = {}; for (const q of G.brews) { const k = q.k + ':' + q.p + ':' + (q.x || ''); m[k] = (m[k] || 0) + 1; }
  set(e, Object.keys(m).sort((a, b) => b.split(':')[1] - a.split(':')[1]).slice(0, 5).map(k => { const [a, p, y] = k.split(':'); return `<button data-a="aim" data-i="${k}" class="${UI.aim === k ? 'on' : ''}" aria-label="${BREW[a].n}${y ? ' and ' + BREW[y].n : ''}, strength ${p}, ${m[k]} left">${flask(a, y ? 28 : 34)}${y ? flask(y, 22) : ''}<b>${m[k] > 1 ? '×' + m[k] : ''}</b><i>${Array(+p).fill(ico('star', 10)).join('')}</i></button>`; }).join(''));
}
function throwAt(x, z) { const [k, p, y] = (UI.aim || '').split(':'), l = G.brews.filter(q => q.k === k && q.p === +p && (q.x || '') === (y || '')).sort((a, b) => b.w - a.w); if (!l.length) { UI.aim = null; return; } throwBrew(l[0], x, z); if (l.length < 2) UI.aim = null; UI.mark = { x, z, t: .6 }; }
/* what happened to a brew is seen in the cloud itself; only a backfire gets words */
const flask = (k, s) => ico(k === 'stone' ? 'stone_s' : k, s), potUse = k => UI.pot.filter(q => q === k).length * ING[k];
HOOK.hero = v => { UI.chron.unshift([dayNo(), `${v.n} became a hero: ${MOVES[v.hero].n}.`]); MEET.push(['hero', v.id]); };
/* meeting people. A card waits for a quiet moment, and the view goes to whoever it is about */
const MEET = [], cap1 = t => t[0].toUpperCase() + t.slice(1), portrait = mug;
const bio = v => `<p class="dim">${esc(cap1(tradeOf(v)))} once. ${quirkOf(v)}</p>`;
/* a friend can be tapped, to go and see them */
const palH = v => { const p = palOf(v), h = heldPal(v); return p ? `<button class="v" data-a="who" data-i="${p.id}">${mug(p)}<span>${esc(p.n)}<small>Friend</small></span><span>${ico('heart', 20)}</span></button>` : h ? `<div class="v">${mug(Object.assign({ hp: 1, hunger: 0, dread: 99, id: fid(h) }, h))}<span>${esc(h.n)}<small class="bad">Friend, taken into a barrow</small></span></div>` : ''; };
const logH = v => v.log && v.log.length ? `<h3>So far</h3>${v.log.slice().reverse().map(([d, t]) => `<div class="lg"><span>Day ${d}</span>${esc(t)}</div>`).join('')}` : '';
const MEETS = {
  folk: v => { const j = G.bm.get(v.job), p = palOf(v); return [`Level ${v.lv}${j ? `, ${BT[j.k].n}` : ''}`, `${bio(v)}${p ? `<p>Friends with ${esc(p.n)}.</p>` : ''}<p>${skill(v, topStat(v))}</p>`]; },
  guard: v => [`Level ${v.lv} guard`, `${bio(v)}<p>${v.kills ? `${v.kills} creature${v.kills > 1 ? 's' : ''} turned to ash. ` : ''}${skill(v, 'might')}, ${skill(v, 'nerve')}</p>`],
  hero: v => ['Has become a hero', `${bio(v)}<p>${ico('star', 24)} <b>${MOVES[v.hero].n}</b><br>${MOVES[v.hero].tx}.</p>`],
  alch: v => ['Your Alchemist', `${bio(v)}<p>Mixes what you find into clouds of fire, light and healing, and throws them at night.</p><p>${skill(v, 'wits')}. ${v.s.wits >= 6 ? 'Clever enough to be trusted with it.' : v.s.wits <= 3 ? 'Expect some accidents.' : 'It goes wrong now and then.'}</p>`],
  workshop: v => ['Your Engineer', `${bio(v)}<p>Builds turrets without being asked. With a better Workshop, something larger.</p><p>${skill(v, 'craft')}</p>`]
};
function meetSoon() {
  if (!G || G.demo || G.guide != null) return; G.met = G.met || {};
  for (const b of G.b) if ((b.k === 'alch' || b.k === 'workshop') && b.done) { const w = workersOf(b)[0]; if (w && !G.met[b.k + w.id]) { G.met[b.k + w.id] = 1; MEET.push([b.k, w.id]); } }
  if (!MEET.length || UI.modal || UI.panel || UI.build || UI.send || UI.aim || QUEST.length || UI.qT > LOOP.t || PT.size || G.ev || about()) return;
  const [k, id] = MEET.shift(), v = G.v.find(v => v.id === id); if (!v || k === 'hero' && !v.hero) return; const [t, h] = MEETS[k](v), at = v.inside && G.bm.get(v.inside); if (CAM.mode === 'follow') CAM.mode = 'iso'; lookAt(at ? at.x + at.w / 2 : v.x, at ? at.z + at.d / 2 : v.z);
  modal(`<div class="meet">${portrait(v)}<div><h2>${esc(v.n)}</h2><p>${t}</p></div></div>${h}<button class="on" data-a="done">Good to know you</button>`); HOOK.snd('bell');
}
setInterval(meetSoon, 1000);
/* guards who level up are shown for a moment. The first time one gets to level 3 you are introduced properly */
HOOK.level = v => { if (G.demo || v.bot) return; G.met = G.met || {}; if (!v.guard) { if (v.lv >= 3 && !v.met && G.met.day !== dayNo()) { v.met = 1; G.met.day = dayNo(); MEET.push(['folk', v.id]); } return; } if (v.lv === 3 && !v.hero) { MEET.push(['guard', v.id]); return; } if (v.lv > 3 && (v.lv < 7 || v.lv % 5 === 0) && !about()) QUEST.push({ h: `<p>${portrait(v, 48)}<span><small>Level ${v.lv}</small>${esc(v.n)}<br><span style="font-size:16px">${skill(v, 'might')}, ${skill(v, 'nerve')}</span></span></p>`, s: 2.2 }); };
/* ten nights is the goal. After it the village goes on for as long as it can */
HOOK.win = n => { UI.dawn = null; UI.win = `<h2>You survived ${n} nights</h2><p>${ico('star', 24)} The vale is yours. ${esc(G.hall ? G.v.length + ' people' : 'Your people')} saw the sun come up.</p>${[['folk', G.stat.lost, 'lost on the way', G.stat.lost ? 'bad' : 'good'], ['ghost', G.stat.slain, 'creatures turned to ash', 'good'], ['build', G.stat.built, 'things built', 'good']].map(r => `<p class="rep">${ico(r[0], 30)}<b class="${r[3]}">${r[1]}</b><span>${r[2]}</span></p>`).join('')}<p>The nights go on, and get worse. See how long you can last.</p><button class="on" data-a="done">Keep playing</button><button data-a="slots">Start another village</button>`; setTimeout(() => { if (UI.win) modal(UI.win); UI.win = null; UI.dawn = null; HOOK.snd('bell'); }, 0); };
HOOK.robot = () => QUEST.push({ h: `<p>${ico('gear', 48)}<span><small>The Engineer built</small>Something large</span></p>`, s: 3 });
HOOK.learned = (k, e) => { if (!G.demo) QUEST.push({ h: `<p>${ico(k, 48)}<span><small>The Alchemist learned</small>${RNAME[k]}</span>${flask(e, 48)}</p>`, s: 2.4 }); };
HOOK.brew = (k, at, out, what) => {
  if (G.demo) return; if (out === 'made') { const p = CAM.project(at.x + 1.5, hAt(at.x, at.z) + 4, at.z + 1.5), on = p && Math.abs(p[0]) < 1 && Math.abs(p[1]) < 1; shelf(); fly(k === 'stone' ? 'stone_s' : k, 1, on ? (p[0] * .5 + .5) * innerWidth - 20 : innerWidth / 2, on ? (.5 - p[1] * .5) * innerHeight - 20 : innerHeight / 2, 0, '#shelf'); HOOK.snd('bubble'); COACH.say('flask', 'A flask is ready. Tap it, then tap where to throw it.'); return; }
  if (out === 'bad') say({ rage: 'It backfired! The creatures grow wild.', dark: 'It backfired! The dark swallows your Lanterns.', wild: 'It backfired! The fire burns your own.', foes: 'It backfired! It heals the creatures.' }[what], 'bad'); else if (out === 'fizz') say('It fizzled.', 'quiet'); const w = { good: 'star', ok: 'yes', fizz: 'puff', bad: 'skull' }[out]; POPS.push({ i: w, x: at.x, z: at.z, t: LOOP.t + 1.6 });
};
const POPS = [];
HOOK.got = (k, n, x, z) => { if (G.demo) return; const p = CAM.project(x, yAt(x, z) + 1, z); if (p && Math.abs(p[0]) < 1 && Math.abs(p[1]) < 1) fly(k, n, (p[0] * .5 + .5) * innerWidth - 20, (.5 - p[1] * .5) * innerHeight - 20); };
HOOK.made = (it, v, b, up) => { if (G.demo) return; if (v && !up) note(v, `Got ${it.nm || (/^[aeiou]/i.test(GEAR[it.k].n) ? 'an ' : 'a ') + GEAR[it.k].n.toLowerCase()}`); UI.chron.unshift([dayNo(), `${QUAL[it.q][0]} ${GEAR[it.k].n.toLowerCase()} ${up ? 'raised to level ' + it.lv : 'made'}${v ? ', for ' + v.n : ''}.`]); QUEST.push({ h: `<p>${ico(it.k, 48)}<span><small>${it.nm ? `${QUAL[it.q][0]}, found on the ground` : up ? 'Made better' : b.need ? `Found in the ${siteWord(b)}` : 'New'}</small>${itName(it)}<br><span style="font-size:16px">${stars(it.lv)} ${v ? esc(v.n) : ''}</span>${it.tx && !up ? `<br><small>${it.tx}</small>` : ''}</span></p>`, s: it.nm && !up ? 4.5 : up || !it.q ? 1.8 : 2.6 }); };
/* each night opens with its number and the face of what is new */
const nightPic = (P, s = 64) => ET[P[1]] ? `<img src="${blueprint(P[1], 1)}" width="${s}" height="${s}" alt="" style="width:${s}px;height:${s}px;margin:0">` : ico(P[1], s);
HOOK.night = (n, P) => { if (!G.demo) { QUEST.push({ h: `<p>${nightPic(P, 72)}<span><small>Night ${n} is coming</small>${P[0]}${lightLine()}</span></p>`, s: 3.4 }); if (Object.keys(P[2].add || {}).some(k => !ET[k] || ET[k].big)) setTimeout(() => HOOK.snd('roar'), 3000); } };
const tonight = () => { const n = nightNo() < dayNo() ? nightNo() : dayNo(), P = nightPlan(n); return `<p class="rep">${nightPic(P, 56)}<span><span class="dim">Night ${n}</span><br>${P[0]}</span></p>`; };
/* whether there is enough light in store to last until morning */
const lightLine = () => { const a = Math.floor(G.res.light), n = Math.ceil(nightBurn()); return n ? `<br><span class="${a >= n ? 'good' : 'bad'}" style="font-size:16px">${ico('light', 16)} ${a} of ${n} light for tonight</span>` : ''; };
const RECORD = { get() { try { return +localStorage.getItem('elavamavale.best') || 0; } catch (e) { return UI.best || 0; } }, set(n) { UI.best = Math.max(UI.best || 0, n); try { if (n > this.get()) localStorage.setItem('elavamavale.best', n); } catch (e) { } } };
HOOK.best = n => { if (!G.demo && n > 0) { G.best = n; RECORD.set(n); } };
HOOK.dir = b => dirOf(b);
HOOK.flasks = () => { if (!G.demo) shelf(); };
/* a new place to break into: its face and name, once */
HOOK.site = b => { if (G.demo) return; HOOK.snd(b.kind === 'portal' ? 'howl' : 'toll'); QUEST.push({ h: `<p><img src="${blueprint(siteModel(b), 1)}" width="72" height="72" alt="" style="width:72px;height:72px;margin:0"><span><small>${b.kind === 'portal' ? 'A portal has opened' : `A ${b.kind} was found`}</small>${b.name}</span></p>`, s: 3 }); };
/* things lying on the ground: a small picture over each, one tap picks it up */
const DP = new Map();
function dropPops() {
  const box = $('#pops'), live = new Set(); if (box.style.display === 'none') return;
  for (const d of G.drops) { if (CAM.dist > 95) break; const p = CAM.project(d.x, yAt(d.x, d.z) + 1, d.z); if (!p || Math.abs(p[0]) > .96 || Math.abs(p[1]) > .9 || under((p[0] * .5 + .5) * innerWidth, (.5 - p[1] * .5) * innerHeight - 20) || crowded((p[0] * .5 + .5) * innerWidth, (.5 - p[1] * .5) * innerHeight - 20, 44)) continue; live.add(d.id); let e = DP.get(d.id); if (!e) { e = document.createElement('button'); e.className = 'dr'; e.dataset.a = 'drop'; e.dataset.i = d.id; e.innerHTML = ico(d.k, 30); e.setAttribute('aria-label', 'Pick up ' + d.k); box.appendChild(e); DP.set(d.id, e); } e.style.cssText = `display:block;transform:translate(${Math.round((p[0] * .5 + .5) * innerWidth - 22)}px,${Math.round((.5 - p[1] * .5) * innerHeight - 40)}px)`; }
  for (const [id, e] of DP) if (!live.has(id)) { e.remove(); DP.delete(id); }
}
function act2(a, i) {
  const b = G.bm.get(UI.selB);
  switch (a) {
    case 'ft': UI.ft = i; break; case 'put': if (UI.pot.length < POT && G.res[i] >= potUse(i) + ING[i]) UI.pot.push(i); else SND.play('bad'); break; case 'unpot': UI.pot.splice(+i, 1); break;
    case 'upb': { const r = upgradeB(b); if (!r.ok) cant(r); break; }
    case 'forge': { const r = forge(b, i); if (!r.ok) cant(r); else HOOK.snd('order'); break; }
    case 'upg': { const q = allGear().find(q => q[0].id === +i); if (!q) break; const r = upgrade(b, q[0]); if (!r.ok) cant(r); else HOOK.snd('order'); break; }
    case 'brew': { if (!UI.pot.length) break; const r = brewMix(b, UI.pot); if (!r.ok) cant(r); else HOOK.snd('order'); break; }
    case 'uptower': { const r = upTower(b); if (!r.ok) cant(r); break; }
    case 'swapin': { const D = BT[b.k], w = workersOf(b).sort((a, c) => a.s[D.stat] - c.s[D.stat])[0], u = G.v.find(v => v.id === +i); if (!u) break; const old = G.bm.get(u.job); if (w) assign(w, null); assign(u, b); if (w && old) assign(w, old); break; }
    case 'gear': { const v = G.v.find(v => UI.sel.has(v.id)); if (v) gearPick(v, i); break; }
    case 'wear': { const v = G.v.find(v => v.id === UI.gv), it = G.items.find(q => q.id === +i); if (v && it) { equip(v, it); HOOK.snd('train'); } modal(null); break; }
    case 'tosmith': { modal(null); const s = G.b.find(b => b.k === 'smithy' && b.done); deselect(); if (s) { select([], s.id); UI.panel = 'bld'; } break; }
    case 'aim': UI.aim = UI.aim === i ? null : i; if (UI.aim) { UI.panel = null; UI.selB = 0; UI.sel.clear(); if (CAM.mode === 'follow') CAM.mode = 'iso'; } break;
    case 'drop': { const d = G.drops.find(d => d.id === +i); if (d && !pickDrop(d)) { SND.play('bad'); say(`No room for more ${RNAME[d.k].toLowerCase()}.`, 'warn'); } else SND.play('coin'); break; }
  }
}
function helpCraft() { page('Crafting', `<p><b>Find</b> herbs, bones and gems. They grow around the vale, fall from creatures and lie in broken barrows. Tap them, or let your helpers fetch them.</p><p><b>The Smithy</b> makes weapons and armor. A smith good at Craft makes finer things. Each guard puts on the best there is; tap a guard to swap.</p><p><b>The Alchemist</b> mixes up to five ingredients. The same effect twice makes a stronger cloud, two effects make a cloud that does both. What the odd ones do is different in every village, so try them. Strong clouds may fizzle or help the creatures, less often with high Intelligence. At night the Alchemist throws flasks at whatever comes near the house. You can throw them too.</p><p><b>Watchtowers</b> can be upgraded again and again. Tap one. Most other buildings can be upgraded too, as the days go by.</p>`); }
