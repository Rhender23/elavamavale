/* ---------- 9b. The guide: teaches one thing at a time, and points at what to tap ---------- */
/* how many trees, boulders, bushes or ore a gathering building could reach from here */
function inReach(k, x, z) { const D = BT[k].gather; let n = 0; if (!D) return 99; for (let j = Math.max(0, z - D.rad >> 4); j <= Math.min(CH - 1, z + D.rad >> 4); j++) for (let i = Math.max(0, x - D.rad >> 4); i <= Math.min(CH - 1, x + D.rad >> 4); i++) for (const m of W.chunk[j * CH + i]) if (D.kind.includes(nk(m)) && (W.amt[m] > 0 || nk(m) < 4 && W.grow[m] >= 0) && hyp(nx(m) - x, nz(m) - z) < D.rad) n++; return n; }
/* nearest sensible place for a building, so a blueprint never starts somewhere impossible */
function suggest(k) {
  const H = G.hall; if (!H) return null; const dark = k === 'lantern' ? inDark() : []; if (dark.length) { let best = null, q = 0; for (const b of dark) for (let j = b.z - 3; j < b.z + b.d + 3; j++) for (let i = b.x - 3; i < b.x + b.w + 3; i++) { if (!canPlace(k, i, j, 0).ok || W.road[j * N + i]) continue; const s = dark.filter(o => covered(o, [i + .5, j + .5])).length * 100 - hyp(i - H.x - 2, j - H.z - 2); if (s > q && joined(i, j, 1, 1)) { q = s; best = [i + .5, j + .5, 0]; } } if (best) return best; } const [w, d] = dims(k, UI.rot), cx = H.x + 2.5, cz = H.z + 2.5; let best = null, q = 1e9;
  const D = BT[k].gather; for (let R = 4; R < (D ? 100 : 46); R += R < 46 ? 1 : 3) { if (best && R > (k === 'farm' ? 22 : best[2] + 1)) break; for (let a = 0; a < 28; a++) {
    const x = Math.round(cx + Math.cos(a / 28 * TAU) * R - w / 2), z = Math.round(cz + Math.sin(a / 28 * TAU) * R - d / 2); if (!canPlace(k, x, z, UI.rot).ok) continue; const near = D ? inReach(k, x + w / 2, z + d / 2) : 0; if (D && near < 5) continue;
    let s = R - Math.min(near, 16) * .6, trees = 0; if (k !== 'lantern') for (let j = z - 1; j <= z + d; j++) for (let i = x - 1; i <= x + w; i++) { const c = j * N + i; if (W.occ[c]) s += 6; if (W.nodeAt[c] >= 0 && W.amt[W.nodeAt[c]]) trees++; } s += trees * .5;
    if (k === 'lantern') for (const b of G.b) if (b.k === 'lantern' && hyp(b.x - x, b.z - z) < 8) s += 14; if (k === 'farm') { let f = 0; for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) f += W.fert[(z + j) * N + x + i]; s -= f / (w * d) / 12; }
    if (s < q && findPath(x + w / 2, z + d + .5, { b: H.id }, D ? 60000 : 5000)) { q = s; best = [x + w / 2, z + d / 2, R]; } } }
  return best;
}
const site = k => G.b.find(b => b.k === k && !b.done), helpers = () => G.v.filter(v => !v.guard && !v.job).length;
/* bring a building to the middle, seen from the side the hall is not on */
const look = b => { if (!b) return; const H = G.hall; CAM.mode = 'iso'; CAM.tx = b.x + b.w / 2; CAM.tz = b.z + b.d / 2; CAM.tdist = Math.min(CAM.tdist, 46); if (H && H !== b) CAM.isoYaw = Math.atan2(CAM.tx - H.x - 2.5, CAM.tz - H.z - 2.5) + .35; };
const on = b => b && { w: [b.x + b.w / 2, hAt(b.x + b.w / 2, b.z + b.d / 2) + (BT[b.k].h || 1) * .45, b.z + b.d / 2], r: 30 };
/* a building lesson is four small steps: open Build, pick the card, place it, watch it go up */
const lesson = (k, title, whyText, after) => [
  { h: title, t: whyText + ' Tap Build.', at: () => '[data-a=build]', skip: () => has(G, k) && G.gk !== k || site(k), ok: () => UI.panel === 'build' || UI.build === k, in: () => { G.gk = k; const c = BT[k].cost; for (const r in c) G.res[r] = Math.max(G.res[r], c[r]); UI.selB = 0; UI.panel = null; }, bar: ['build'] },
  { h: title, t: `Now tap ${BT[k].n}.`, at: () => { const g = MENU.find(m => m[0] === k)[3]; return UI.tab === g ? `.card[data-i=${k}]` : `[data-a=tab][data-i=${g}]`; }, skip: () => site(k), ok: () => UI.build === k, back: () => !UI.panel && !UI.build, bar: ['build'] },
  { h: title, t: 'This is a good spot. Drag it if you like, then tap Place.', at: () => '[data-a=ok]', skip: () => site(k), ok: () => site(k) || (UI.build !== k && has(G, k)), back: () => !UI.build && !site(k), n: 2, bar: ['build'] },
  { h: title, t: after || 'Your people are walking over to build it.', at: () => on(site(k)), ok: () => !site(k), in: () => { look(site(k)); }, bar: [] }
];
const STEPS = [
  { h: 'Last 10 nights', t: 'Creatures come after dark. If they pull down this red hall, you lose.', at: () => on(G.hall), next: 'Next', bar: [], in: () => centre() },
  { h: 'Look around', t: () => UI.touch || 'ontouchstart' in window ? 'Slide to move. Pinch to zoom.' : 'Drag the ground to move. Scroll to zoom.', in: () => { UI.g0 = [CAM.tx, CAM.tz, CAM.tdist]; }, ok: () => UI.g0 && (hyp(CAM.tx - UI.g0[0], CAM.tz - UI.g0[1]) > 5 || Math.abs(CAM.tdist - UI.g0[2]) > 8) && !PT.size, bar: [] },
  { h: 'Collect', t: 'Goods are ready. Tap the bubble.', in: () => { const b = G.b.find(b => b.k === 'lodge'); G.res.wood = Math.min(G.res.wood, G.cap.wood - 20); UI.g2 = G.stat.got || 0; UI.panel = null; if (b) { b.out.wood = Math.max(b.out.wood || 0, 6); look(b); } }, at: () => { const b = G.b.find(b => b.k === 'lodge'); if (b && !ready(b)) b.out.wood = 6; return b && `pop${b.id}`; }, ok: () => (G.stat.got || 0) > UI.g2, skip: () => !has(G, 'lodge'), bar: [] },
  ...lesson('quarry', 'Get stone', 'Most buildings need stone.'),
  ...lesson('watch', 'Get protection', 'Guards need a Watch house.'),
  { h: 'Train a guard', t: 'Tap Guards.', at: () => '[data-a=guards]', ok: () => UI.panel === 'guards', skip: () => G.v.filter(v => v.guard).length >= 2, bar: ['guards'], in: () => { UI.panel = null; UI.selB = 0; } },
  { h: 'Train a guard', t: () => `Train two. You have ${G.v.filter(v => v.guard).length}.`, at: () => '[data-a=train]', in: () => { G.res.gold = Math.max(G.res.gold, 20); }, ok: () => G.v.filter(v => v.guard).length >= 2, back: () => UI.panel !== 'guards', n: 1, bar: ['guards'] },
  { h: 'Command your guards', t: 'They fight by themselves. To move them, tap Guards.', in: () => { UI.panel = null; }, at: () => '[data-a=guards]', ok: () => UI.send && guardsSel().length > 1, bar: ['guards'] },
  { h: 'Command your guards', t: 'Tap the ground to send them there.', g: 1, at: () => ({ w: [CAM.tx, hAt(CAM.tx, CAM.tz), CAM.tz], r: 24 }), in: () => { UI.panel = null; UI.selB = 0; const H = G.hall; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 7 + i * .3, x = H.x + 2.5 + Math.cos(a) * r, z = H.z + 2.5 + Math.sin(a) * r; let free = true; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const c = cellOf(x + k, z + j); if (W.occ[c] || !W.pass[c] || W.nodeAt[c] >= 0 && W.amt[W.nodeAt[c]]) free = false; } if (free) { look({ x, z, w: 0, d: 0 }); break; } } }, ok: () => G.v.some(v => v.guard && v.order), back: () => !guardsSel().length, bar: [] },
  { h: 'You are ready', t: 'The quest at the top is always your next step. Tap it to start.', next: 'Start playing', in: () => { deselect(); centre(); } }
];
const COACH = {
  on() { return !!G && !G.demo && G.guide != null; },
  begin() { G.guided = true; G.guide = 0; this.enter(); },
  enter() { const s = STEPS[G.guide]; if (!s) return; if (s.skip && s.skip()) { this.next(); return; } if (s.in) s.in(); refresh(true); },
  next() { if (G.guide == null) return; if (++G.guide >= STEPS.length) { this.skip(); HOOK.snd('coin'); return; } HOOK.snd('order'); this.enter(); },
  skip() { G.guide = null; G.gk = null; refresh(true); },
  resume() { if (G.guide != null) { this.enter(); return; } if (!G.guided) { G.guided = true; modal(`<h2>New: a guided start</h2><p>It shows you what everything is, one step at a time, in a fresh village. Your current village is kept, and you can return to it from Menu.</p><button class="on" data-a="guide">Show me how to play</button><button data-a="done">Carry on with this village</button>`); } },
  async restart() { if (UI.busy) return; save(); if (!raw.old()) raw.keep(); document.body.classList.remove('t'); await fresh(); this.begin(); },
  buttons() { const s = G.guide != null && STEPS[G.guide]; return s ? s.bar && [...s.bar, 'speed', 'menu'] : null; },
  trains() { const s = G.guide != null && STEPS[G.guide]; return !!(s && s.h === 'Train a guard'); },
  sends() { const s = G.guide != null && STEPS[G.guide]; return !!(s && s.g); },
  locked(k) { return G.guide != null && 'bgf'.includes(k); },
  say(key, t) { G.tips = G.tips || {}; if (G.tips[key] || G.guide != null || G.demo) return; G.tips[key] = 1;  /* one short line under the quest, never a card to dismiss */ say(t, 'tip'); },
  draw() { if (this.busy) return; this.busy = true; try { this.paint(); } finally { this.busy = false; } },
  paint() {
    const c = $('#coach'); if (!this.on() || UI.modal) { c.style.display = 'none'; return; } let s;
    if (G.guide != null) { for (let i = 0; i < 6 && G.guide != null; i++) { s = STEPS[G.guide]; if (s.ok && s.ok()) { this.next(); continue; } if (s.back && s.back()) { G.guide -= s.n || 1; this.enter(); continue; } break; } if (G.guide == null) { c.style.display = 'none'; return; } s = STEPS[G.guide]; }
    c.style.display = 'block'; const f = t => typeof t === 'function' ? t() : t;
    set(c, `<p class="h">${esc(f(s.h))}</p><p>${esc(f(s.t))}</p><div class="r"><button class="q" data-a="gskip">Skip guide</button>${s.next ? `<button class="on" data-a="gnext">${s.next}</button>` : `<span>${G.guide + 1} of ${STEPS.length}</span>`}</div>`);
  },
  /* the ring and arrow sit on the thing to tap, wherever it moves */
  point() {
    const r = $('#ring'), s = G && !G.demo && !UI.modal && G.guide != null && STEPS[G.guide]; let t = s && s.at && s.at(), b = null; if (t) { if (typeof t === 'string') { const e = t.startsWith('pop') ? document.getElementById(t) : document.querySelector('#hud ' + t); if (e && e.offsetParent) { if (e.closest('.in') && this.seen !== e) { this.seen = e; e.scrollIntoView({ block: 'nearest' }); } const q = e.getBoundingClientRect(); b = [q.left - 3, q.top - 3, q.width + 6, q.height + 6]; } } else { const p = CAM.project(...t.w); if (p) { const x = (p[0] * .5 + .5) * innerWidth, y = (.5 - p[1] * .5) * innerHeight; if (x > 0 && y > 0 && x < innerWidth && y < innerHeight) b = [x - t.r, y - t.r, t.r * 2, t.r * 2]; } } }
    r.style.display = b ? 'block' : 'none'; if (b) { Object.assign(r.style, { left: b[0] + 'px', top: b[1] + 'px', width: b[2] + 'px', height: b[3] + 'px' }); r.className = b[1] < 70 ? 'up' : ''; }
  }
};
/* first night and the mornings after are explained in plain words */
HOOK.dusk = () => { if (dayNo() === 1) COACH.say('night', 'Creatures come until morning. Your Lanterns hold them back.'); if (dayNo() === 5) COACH.say('king', 'The Barrow King walks tonight. Keep your guards near the hall.'); UI.n0 = { b: G.b.length, l: G.stat.lost, s: G.stat.slain }; };
/* what is won is shown flying into the counter it belongs to */
function fly(k, n, x, y, late = 0) { const e = document.createElement('div'); e.className = 'fly'; e.innerHTML = `${ico(k, 28)} +${n}`; e.style.transform = `translate(${x}px,${y}px)`; e.style.opacity = late ? 0 : 1; document.body.appendChild(e); setTimeout(() => { e.style.transition = 'none'; e.style.opacity = 1; const q = document.querySelector(`#top [data-r=${k}]`), t = q ? q.getBoundingClientRect() : { left: 20, top: 10 }; requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = ''; e.style.transform = RM.matches ? `translate(${x}px,${y - 20}px)` : `translate(${t.left}px,${t.top}px)`; e.style.opacity = .15; })); setTimeout(() => e.remove(), 800); if (k === 'gold') HOOK.snd('coin'); }, late); }
const COINS = [], QUEST = [];
HOOK.coins = (n, x, z) => { if (!G.demo && n > 0) COINS.push([n, x, z]); };
HOOK.quest = (g, at) => { if (G.demo) return; const nw = MENU.filter(m => m[2] === at && m[0] !== 'raze').map(m => m[0]); G.nb = [...new Set([...(G.nb || []), ...nw])]; QUEST.push([g, nw]); };
/* a finished quest: ticked off in the middle of the view for a moment, never in the way of a tap */
function rewards() {
  if (G.demo) { COINS.length = QUEST.length = 0; return; } if (UI.modal) return;
  if (COINS.length) COINS.splice(0).forEach(([n, x, z], i) => { const p = CAM.project(x, yAt(x, z) + 3, z), on = p && Math.abs(p[0]) < 1 && Math.abs(p[1]) < 1; fly('gold', n, on ? (p[0] * .5 + .5) * innerWidth - 30 : innerWidth / 2 - 30, on ? (.5 - p[1] * .5) * innerHeight - 30 : innerHeight * .5, i * 160); });
  if (!QUEST.length || UI.qT > LOOP.t) return; const [g, nw] = QUEST.shift(), q = $('#quest'); UI.qT = LOOP.t + 3.6;
  q.innerHTML = `<p>${ico('yes', 40)}<span><small>Quest complete</small>${esc(g.t)}</span></p>${g.gold ? `<p class="g">${ico('gold', 40)} +${g.gold}</p>` : ''}${nw.length ? `<div>${nw.map(k => `<span><img src="${blueprint(k)}" alt="">${BT[k].n}</span>`).join('')}</div>` : ''}`;
  q.className = 'fr'; void q.offsetWidth; q.className = 'fr go'; HOOK.snd('bell'); clearTimeout(UI.qH); UI.qH = setTimeout(() => { q.className = 'fr'; }, 3400);
  if (g.gold) setTimeout(() => { const r = q.querySelector('.g'); if (!r || G.demo) return; const b = r.getBoundingClientRect(); fly('gold', g.gold, b.left + b.width / 2 - 40, b.top); r.style.opacity = .25; }, 1500);
}
HOOK.dawn = (n, k, room) => {
  if (G.demo || G.won || dayNo() > 4) return; const z = UI.n0 || { b: G.b.length, l: G.stat.lost, s: G.stat.slain }, d = Math.max(0, z.b - G.b.length), l = G.stat.lost - z.l; UI.dawn = `<h2>You made it through night ${n}</h2><div class="nights" role="img" aria-label="${10 - n} nights to go">${Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? '' : 'off'}">${ico('moon', 24)}</i>`).join('')}</div>${[k ? ['folk', `+${k}`, `newcomer${k > 1 ? 's' : ''}`, 'good'] : room <= 0 ? ['bed', '0', 'free beds. Build a Cottage', 'bad'] : null, G.gift ? ['gold', `+${G.gift}`, 'from your people', 'good'] : null, d ? ['build', `-${d}`, `building${d > 1 ? 's' : ''} lost`, 'bad'] : null, l > 0 ? ['ghost', `-${l}`, 'taken or gone', 'bad'] : null].filter(Boolean).map(r => `<p class="rep">${ico(r[0], 30)}<b class="${r[3]}">${r[1]}</b><span>${r[2]}</span></p>`).join('')}<button class="on" data-a="done">Start day ${n + 1}</button>`; setTimeout(() => { if (!UI.modal && UI.dawn) modal(UI.dawn); UI.dawn = null; }, 0);
};
function watchTips() {
  if (!G || G.demo || G.guide != null || UI.modal || UI.panel || UI.build || UI.send || UI.tipT > LOOP.t) return; const n = Object.keys(G.tips || {}).length;
  if (G.e.some(e => e.k === 'wailer')) COACH.say('wailer', 'A Wailer! It puts out Lanterns.');
  else if (G.b.some(b => b.st === 'full')) COACH.say('full', 'Your stores are full. Spend some, or build a Barn.');
  else if (G.b.some(b => b.st === 'idle' && b.age > 12 && !isNight())) COACH.say('idle', 'Nobody works where you see "zz". Tap it to add someone.');
  else if (G.b.some(b => b.bare > 45)) COACH.say('none', 'Nothing is left to gather near the red cross. Build a new one somewhere fresh.');
  else if (G.res.food < G.v.length) COACH.say('food', unlocked('farm') ? 'Food is low. Build a Farm.' : 'Food is low. Build another Forager.');
  else if (G.res.water < G.v.length) COACH.say('water', 'Water is low. Build another Well.');
  else if (dayNo() > 1 && !isNight() && inDark().length) COACH.say('dark', `Your ${BT[inDark()[0].k].n} stands in the dark. Build a Lantern near it.`);
  else if (dayNo() > 1 && G.res.light < lightNeed()) COACH.say('light', `Light is low, so Lanterns may go out tonight.${has(G, 'chandler') ? '' : ' Build a Candle maker.'}`);
  if (Object.keys(G.tips || {}).length > n) UI.tipT = LOOP.t + 12;
}
setInterval(watchTips, 1000);
function legend() { modal(`<h2>What the icons mean</h2><div class="kv" style="gap:7px 12px">${[['wood', `Wood ${G.res.wood | 0}. For building.`], ['stone', `Stone ${G.res.stone | 0}. For building.`], ['food', `Food ${G.res.food | 0}. Everyone eats daily.`], ['water', `Water ${G.res.water | 0}. Everyone drinks daily. Comes from Wells.`], ['light', `Light ${G.res.light | 0}. Lanterns burn it at night. Comes from a Candle maker.`], ['gold', `Gold ${G.res.gold | 0}. Trains guards. Your people pay some every morning.`], ['folk', `${G.v.length} people, ${G.beds} beds.`], ['heart', `Mood ${Math.round(G.morale)}%. Happy people work faster.`], [isNight() ? 'moon' : 'sun', `Day ${dayNo()}, ${clock()}. Night starts at 20:00.`]].concat(G.goal >= 8 || G.b.some(b => b.k === 'smithy') ? [['tools', `Tools ${G.res.tools | 0}. Everyone works faster.`], ['ore', `Ore ${G.res.ore | 0}. The Smithy makes it into tools.`]] : []).map(([i, t]) => `<span>${ico(i, 30)}</span><span>${t}</span>`).join('')}</div><p class="dim">Each can hold ${G.cap.wood}. Orange numbers are full.</p><button class="on" data-a="done">Close</button>`); }
/* help pages opened from Menu, each about one thing */
const page = (h, body) => modal(`<h2>${h}</h2>${body}<button class="on" data-a="done">Close</button>`);
function helpNight() { page('Nights and light', `<p>At 20:00 people go home by themselves. Creatures climb out of the barrows and fade at dawn. You lose if they pull down the hall.</p><p><b>Light</b> slows and burns every creature. For the first three nights, none will step into it. Later, some risk it.</p><p><b>Lanterns</b> use up light every night, so keep a Candle maker working. Build Lanterns near anything that stands in the dark.</p><p><b>The Barrow King</b> comes on nights 5 and 10. It walks through light, but slower and burning.</p><p><b>Wailers</b> are rare and come from night 6. They put Lanterns out for a while.</p><p><b>The Bell</b> calls everyone except guards into the hall until morning, or until you tap it again.</p>`); }
function helpGuard() { page('Guards', `<p><b>Get some.</b> Build a Watch house, then tap Guards and Train. Each new guard costs a little more, and a Watch house has room for 5.</p><p><b>They fight by themselves.</b> They stay out all night, attack any creature that comes close, then walk back to their spot and heal.</p><p><b>Give orders.</b> Tap Guards and pick a command. Or just tap the map: the ground to send them, a creature or barrow to attack it. Tap a guard, or a name in the list, to command only that one.</p><p><b>Attack</b> hunts every creature nearby. <b>Patrol</b> walks around the village, or between the hall and a place you tap. <b>Home</b> calls them back.</p><p><b>Watchtowers</b> need a guard inside. A new tower takes a free guard by itself, or send one there by tapping it.</p><p><b>Barrows</b> show how many guards it takes to break them. Anyone who was dragged inside comes home.</p>`); }
function helpKeys() { const k = UI.touch || 'ontouchstart' in window ? [['Slide', 'Move around'], ['Pinch', 'Zoom'], ['Twist', 'Turn the view'], ['Tap', 'Open a building or person'], ['Small map', 'Tap to jump there']] : [['Drag', 'Move around'], ['Wheel', 'Zoom'], ['Q E', 'Turn the view'], ['V', 'Next camera'], ['B', 'Build'], ['R', 'Turn a building'], ['F', 'People'], ['G', 'Order all guards'], ['Shift drag', 'Order some guards'], ['Right click', 'Send guards, or cancel'], ['Space', 'Pause'], ['1 2 3', 'Speed'], ['M', 'Sound']]; page('Controls', `<div class="kv" style="margin-bottom:14px">${k.map(([a, b]) => `<span style="color:#ffd9a0">${a}</span><span>${b}</span>`).join('')}</div>`); }
function news() { page('What happened', UI.chron.length ? UI.chron.slice(0, 14).map(c => `<p style="margin:0 0 6px"><span class="dim">Day ${c[0]}</span> ${esc(c[1])}</p>`).join('') : '<p>Nothing yet.</p>'); }
/* name plates over buildings, thinned out so they never overlap */
const NP = [];
function names() {
  const box = $('#names'); if (!(UI.names || G.guide != null) || G.demo || CAM.mode !== 'iso' || CAM.dist > 95 || UI.panel && innerWidth < 900) { box.style.display = 'none'; return; } box.style.display = 'block'; let n = 0; const used = []; const put = (t, x, y, z, c) => { const p = CAM.project(x, y, z); if (!p || Math.abs(p[0]) > 1 || Math.abs(p[1]) > 1) return; const w = t.length * 10 + 12, X = Math.round((p[0] * .5 + .5) * innerWidth - w / 2), Y = Math.round((.5 - p[1] * .5) * innerHeight); if (used.some(u => Math.abs(u[0] + u[2] / 2 - X - w / 2) < (u[2] + w) / 2 && Math.abs(u[1] - Y) < 20)) return; used.push([X, Y, w]); const e = NP[n] || (NP[n] = box.appendChild(document.createElement('span'))); n++; if (e._t !== t) { e._t = t; e.textContent = t; e.className = c || ''; } e.style.cssText = `display:block;transform:translate(${X}px,${Y}px)`; };
  const l = G.b.filter(b => !BT[b.k].line && b.k !== 'lantern' && b.k !== 'gate').sort((a, b) => (b.k === 'hall') - (a.k === 'hall')); for (const b of l) put(BT[b.k].n + (b.done ? '' : ', building'), b.x + b.w / 2, hAt(b.x, b.z) + .3, b.z + b.d / 2 + b.d * .3); for (const b of G.barrows) put(b.hp > 0 ? 'Barrow' : 'Broken barrow', b.x, hAt(b.x, b.z), b.z, 'e'); for (; n < NP.length; n++) NP[n].style.display = 'none';
}
/* goods bubbles: one tap sends everything a building made straight to your stores */
const PP = new Map();
function pops() {
  const box = $('#pops'), vis = !G.demo && CAM.mode !== 'follow' && CAM.dist < 150 && !UI.build && !UI.send && !UI.modal; box.style.display = vis ? '' : 'none'; if (!vis) return; const live = new Set();
  for (const b of G.b) { const k = ready(b); if (!k) continue; const p = CAM.project(b.x + b.w / 2, hAt(b.x, b.z) + BT[b.k].h + .3, b.z + b.d / 2); if (!p || Math.abs(p[0]) > 1 || Math.abs(p[1]) > 1) continue; live.add(b.id); let e = PP.get(b.id); if (!e) { e = document.createElement('button'); e.id = 'pop' + b.id; e.dataset.a = 'collect'; e.dataset.i = b.id; box.appendChild(e); PP.set(b.id, e); } if (e._k !== k) { e._k = k; e.innerHTML = `<i>${ico(k, 32)}</i>`; e.setAttribute('aria-label', `Collect ${k} from ${BT[b.k].n}`); } e.className = G.cap[k] - G.res[k] < 1 ? 'fullp' : ''; e.style.cssText = `display:block;transform:translate(${Math.round((p[0] * .5 + .5) * innerWidth - 28)}px,${Math.round((.5 - p[1] * .5) * innerHeight - 52)}px)`; }
  for (const [id, e] of PP) if (!live.has(id)) { if (!G.bm.get(id)) { e.remove(); PP.delete(id); } else e.style.display = 'none'; }
}
function pickUp(id) {
  const b = G.bm.get(id); if (!b) return; const k0 = ready(b), got = collect(b), ks = Object.keys(got); if (!ks.length) { SND.play('bad'); if (k0) say(`No room for more ${k0}. Build something with it${unlocked('store') ? ', or build a Barn' : ''}.`, 'warn'); return; }
  if (!got.gold) HOOK.snd('coin'); FX.burst('spark', b.x + b.w / 2, hAt(b.x, b.z) + BT[b.k].h * .8, b.z + b.d / 2, 6); const p = CAM.project(b.x + b.w / 2, hAt(b.x, b.z) + BT[b.k].h, b.z + b.d / 2);
  ks.forEach((k, i) => fly(k, got[k], (p[0] * .5 + .5) * innerWidth - 30, (.5 - p[1] * .5) * innerHeight - 30 - i * 26));
}
