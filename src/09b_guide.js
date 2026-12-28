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
  { h: 'Hold the hall', t: 'Creatures come after dark, more every night. If they pull down this red hall, it is over. Survive 10 nights.', at: () => on(G.hall), next: 'Next', bar: [], in: () => centre() },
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
  resume() { if (G.guide != null) { this.enter(); return; } if (!G.guided) { G.guided = true; modal(`<h2>New: a guided start</h2><p>It shows you what everything is, one step at a time, in a fresh village. Your current village is kept. Find it under Menu, All villages.</p><button class="on" data-a="guide">Show me how to play</button><button data-a="done">Carry on with this village</button>`); } },
  async restart() { if (UI.busy) return; save(); const n = raw.free(); if (!n) { slots('All four places are taken. Remove a village to make room.'); return; } raw.use(n); document.body.classList.remove('t'); await fresh(); this.begin(); },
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
HOOK.dusk = () => { if (dayNo() === 1) COACH.say('night', 'Creatures come until morning. Your Lanterns hold them back.'); UI.n0 = { b: G.b.length, l: G.stat.lost, s: G.stat.slain }; };
/* what is won is shown flying into the counter it belongs to */
function fly(k, n, x, y, late = 0, to = '') { const e = document.createElement('div'); e.className = 'fly'; e.innerHTML = `${ico(k, 28)} +${n}`; e.style.transform = `translate(${x}px,${y}px)`; e.style.opacity = late ? 0 : 1; document.body.appendChild(e); setTimeout(() => { e.style.transition = 'none'; e.style.opacity = 1; const q = document.querySelector(to || `#top [data-r=${k}]`), t = q ? q.getBoundingClientRect() : { left: 20, top: 10 }; requestAnimationFrame(() => requestAnimationFrame(() => { e.style.transition = ''; e.style.transform = RM.matches ? `translate(${x}px,${y - 20}px)` : `translate(${t.left}px,${t.top}px)`; e.style.opacity = .15; })); setTimeout(() => e.remove(), 800); if (k === 'gold') HOOK.snd('coin'); }, late); }
const COINS = [], QUEST = [];
HOOK.coins = (n, x, z) => { if (!G.demo && n > 0) COINS.push([n, x, z]); };
HOOK.quest = (g, at) => { if (G.demo) return; const nw = MENU.filter(m => m[2] === at && m[0] !== 'raze').map(m => m[0]); G.nb = [...new Set([...(G.nb || []), ...nw])]; QUEST.push([g, nw]); };
/* a finished quest: ticked off in the middle of the view for a moment, never in the way of a tap */
function rewards() {
  if (G.demo) { COINS.length = QUEST.length = 0; return; } if (UI.modal) return;
  if (COINS.length) COINS.splice(0).forEach(([n, x, z], i) => { const p = CAM.project(x, yAt(x, z) + 3, z), on = p && Math.abs(p[0]) < 1 && Math.abs(p[1]) < 1; fly('gold', n, on ? (p[0] * .5 + .5) * innerWidth - 30 : innerWidth / 2 - 30, on ? (.5 - p[1] * .5) * innerHeight - 30 : innerHeight * .5, i * 160); });
  if (!QUEST.length || UI.qT > LOOP.t || UI.panel && innerWidth < 900 || G.guide != null && !Array.isArray(QUEST[0])) { if (G.guide != null && QUEST.length && !Array.isArray(QUEST[0])) QUEST.shift(); return; } const Q = QUEST.shift(), q = $('#quest'); if (Q.h) { UI.qT = LOOP.t + Q.s; q.innerHTML = Q.h; q.className = 'fr'; void q.offsetWidth; q.style.animationDuration = Q.s + 's'; q.className = 'fr go'; clearTimeout(UI.qH); UI.qH = setTimeout(() => { q.className = 'fr'; }, Q.s * 950); return; } q.style.animationDuration = ''; const [g, nw] = Q; UI.qT = LOOP.t + 3.6;
  q.innerHTML = `<p>${ico('yes', 40)}<span><small>Quest complete</small>${esc(g.t)}</span></p>${g.gold ? `<p class="g">${ico('gold', 40)} +${g.gold}${g.gem ? ` ${ico('gem', 40)} +${g.gem}` : ''}</p>` : ''}${nw.length ? `<div>${nw.map(k => `<span><img src="${blueprint(k)}" alt="">${BT[k].n}</span>`).join('')}</div>` : ''}`;
  q.className = 'fr'; void q.offsetWidth; q.className = 'fr go'; HOOK.snd('bell'); clearTimeout(UI.qH); UI.qH = setTimeout(() => { q.className = 'fr'; }, 3400);
  if (g.gold) setTimeout(() => { const r = q.querySelector('.g'); if (!r || G.demo) return; const b = r.getBoundingClientRect(); fly('gold', g.gold, b.left + b.width / 2 - 40, b.top); r.style.opacity = .25; }, 1500);
}
HOOK.dawn = (n, k, room) => {
  const nw = G.v.filter(v => v.born === dayNo()); if (!G.demo && nw.length && dayNo() > 4) QUEST.push({ h: `<p>${nw.slice(0, 4).map(v => mug(v)).join('')}<span><small>New here</small>${nw.map(v => esc(v.n)).join(', ')}</span></p>`, s: 3.2 });
  if (G.demo || dayNo() > 4 || UI.win) return; const z = UI.n0 || { b: G.b.length, l: G.stat.lost, s: G.stat.slain }, d = Math.max(0, z.b - G.b.length), l = G.stat.lost - z.l; UI.dawn = `<h2>You made it through night ${n}</h2>${[k ? ['folk', `+${k}`, `newcomer${k > 1 ? 's' : ''}`, 'good'] : room <= 0 ? ['bed', '0', 'free beds. Build a Cottage', 'bad'] : null, G.gift ? ['gold', `+${G.gift}`, 'from your people', 'good'] : null, d ? ['build', `-${d}`, `building${d > 1 ? 's' : ''} lost`, 'bad'] : null, l > 0 ? ['ghost', `-${l}`, 'taken or gone', 'bad'] : null].filter(Boolean).map(r => `<p class="rep">${ico(r[0], 30)}<b class="${r[3]}">${r[1]}</b><span>${r[2]}</span></p>${r[0] === 'folk' ? `<div class="nw">${nw.map(v => `<span>${mug(v)}${esc(v.n)}<small>${esc(cap1(tradeOf(v)))}</small></span>`).join('')}</div>` : ''}`).join('')}<h3>Tonight</h3>${tonight()}<button class="on" data-a="done">Start day ${n + 1}</button>`; setTimeout(() => { if (!UI.modal && UI.dawn) modal(UI.dawn); UI.dawn = null; }, 0);
};
function watchTips() {
  if (!G || G.demo || G.guide != null || UI.modal || UI.panel || UI.build || UI.send || UI.tipT > LOOP.t) return; const n = Object.keys(G.tips || {}).length;
  if (G.e.some(e => e.k === 'wailer')) COACH.say('wailer', 'A Wailer! It puts out Lanterns.');
  else if (G.drops.length > 1 && !isNight()) COACH.say('drops', 'Herbs, bones and gems lie about. Tap them. They make armor and brews.');
  else if (G.b.some(b => b.st === 'full')) COACH.say('full', 'Your stores are full. Spend some, or build a Barn.');
  else if (G.b.some(b => b.st === 'idle' && b.age > 12 && !isNight())) COACH.say('idle', 'Nobody works where you see "zz". Tap it to add someone.');
  else if (G.b.some(b => b.bare > 45)) COACH.say('none', 'Nothing is left to gather near the red cross. Build a new one somewhere fresh.');
  else if (G.res.food < G.v.length) COACH.say('food', unlocked('farm') ? 'Food is low. Build a Farm.' : 'Food is low. Build another Forager.');
  else if (G.res.water < G.v.length) COACH.say('water', 'Water is low. Build another Well.');
  else if (dayNo() > 1 && !isNight() && inDark().length) COACH.say('dark', `Your ${BT[inDark()[0].k].n} stands in the dark. Build a Lantern near it.`);
  else if (dayNo() > 1 && G.res.light < lightNeed()) COACH.say('light', `Not enough light for tonight. Lanterns will go out before morning.${has(G, 'chandler') ? '' : ' Build a Candle maker.'}`);
  if (Object.keys(G.tips || {}).length > n) UI.tipT = LOOP.t + 12;
}
setInterval(watchTips, 1000);
function legend() { modal(`${tonight()}<h2>In store</h2>${stores()}<p class="dim" style="margin-top:8px">Room for ${G.cap.wood} of each. A Barn adds more.</p>${G.morale < 40 ? `<p>${ico('heart')} Your people are unhappy, and work slowly.</p>` : ''}<button class="on" data-a="done">Close</button>`); }
/* help pages opened from Menu, each about one thing */
const page = (h, body) => modal(`<h2>${h}</h2>${body}<button class="on" data-a="done">Close</button>`);
function helpNight() { page('Nights and light', `<p>At 20:00 people go home by themselves. Creatures climb out of the barrows and fade at dawn. It is over if they pull down the hall. Survive 10 nights and the vale is yours. After that you can play on for as long as you last.</p><p><b>Fight them in the light.</b> A creature in Lantern light takes four times the harm it takes in the dark.</p><p><b>Light</b> slows and burns every creature. For the first three nights, none will step into it. Later, some risk it.</p><p><b>Lanterns</b> burn light all night. If it runs out they go dark, the Hearth sinks low, and everything comes in. Keep your Candle makers working. Build Lanterns near anything that stands in the dark.</p><p><b>Large creatures</b> walk through light, but slower and burning. <b>Wailers</b> put Lanterns out for a while. Tap any creature to see what it does.</p><p><b>The Bell</b> calls everyone except guards into the hall until morning, or until you tap it again.</p>`); }
function helpGuard() { page('Guards', `<p><b>Get some.</b> Build a Watch house, then tap Guards and Train. Each new guard costs a little more, and a Watch house has room for 5. Each Watch house keeps its own guards.</p><p><b>They fight by themselves.</b> They stay out all night, attack any creature that comes close, then walk back to their spot and heal.</p><p><b>Give orders.</b> Each Watch house has a face on the left of the screen. Tap it, then tap the ground, a creature or a barrow. Or drag the face there. A flag marks the spot, and new guards join the others at it. The Guards button picks everyone.</p><p><b>Attack</b> hunts every creature nearby. <b>Patrol</b> walks around the village, or between the hall and a place you tap. <b>Home</b> calls them back to their Watch house.</p><p><b>Watchtowers</b> need a guard inside. A new tower takes a free guard by itself, or send one there by tapping it.</p><p><b>Barrows</b> show how many guards it takes to break them. Good weapons and armor make one guard count for more. Anyone who was dragged inside comes home. After some days a broken barrow fills again, deeper.</p>`); }
function helpKeys() { const k = UI.touch || 'ontouchstart' in window ? [['Slide', 'Move around'], ['Pinch', 'Zoom'], ['Twist', 'Turn the view'], ['Tap', 'Open a building or person'], ['Small map', 'Tap to jump there']] : [['Drag', 'Move around'], ['Wheel', 'Zoom'], ['Q E', 'Turn the view'], ['V', 'Next camera'], ['B', 'Build'], ['R', 'Turn a building'], ['F', 'People'], ['G', 'Order all guards'], ['Shift drag', 'Order some guards'], ['Right click', 'Send guards, or cancel'], ['Space', 'Pause'], ['1 2 3', 'Speed'], ['M', 'Sound']]; page('Controls', `<div class="kv" style="margin-bottom:14px">${k.map(([a, b]) => `<span style="color:#ffd9a0">${a}</span><span>${b}</span>`).join('')}</div>`); }
function news() { page('What happened', UI.chron.length ? UI.chron.slice(0, 14).map(c => `<p style="margin:0 0 6px"><span class="dim">Day ${c[0]}</span> ${esc(c[1])}</p>`).join('') : '<p>Nothing yet.</p>'); }
/* name plates over buildings, thinned out so they never overlap */
const NP = [];
function names() {
  const box = $('#names'); if (!(UI.names || G.guide != null) || G.demo || CAM.mode !== 'iso' || CAM.dist > 95 || UI.panel && innerWidth < 900) { box.style.display = 'none'; return; } box.style.display = 'block'; let n = 0; const used = []; const put = (t, x, y, z, c) => { const p = CAM.project(x, y, z); if (!p || Math.abs(p[0]) > 1 || Math.abs(p[1]) > 1) return; const w = t.length * 10 + 12, X = Math.round((p[0] * .5 + .5) * innerWidth - w / 2), Y = Math.round((.5 - p[1] * .5) * innerHeight); if (used.some(u => Math.abs(u[0] + u[2] / 2 - X - w / 2) < (u[2] + w) / 2 && Math.abs(u[1] - Y) < 20)) return; used.push([X, Y, w]); const e = NP[n] || (NP[n] = box.appendChild(document.createElement('span'))); n++; if (e._t !== t) { e._t = t; e.textContent = t; e.className = c || ''; } e.style.cssText = `display:block;transform:translate(${X}px,${Y}px)`; };
  const l = G.b.filter(b => !BT[b.k].line && b.k !== 'lantern' && b.k !== 'gate').sort((a, b) => (b.k === 'hall') - (a.k === 'hall')); for (const b of l) put(BT[b.k].n + (b.done ? '' : ', building'), b.x + b.w / 2, hAt(b.x, b.z) + .3, b.z + b.d / 2 + b.d * .3); for (const b of G.barrows) put(b.hp > 0 ? siteName(b) || 'Barrow' : 'Broken', b.x, hAt(b.x, b.z), b.z, 'e'); for (; n < NP.length; n++) NP[n].style.display = 'none';
}
/* goods bubbles: one tap sends everything a building made straight to your stores */
const PP = new Map();
/* bubbles over the village never sit under the bars, the quest, the map, a message or an open panel */
let HID = [], hidT = 0;
function under(x, y) { if (LOOP.t > hidT || LOOP.t < hidT - 1) { hidT = LOOP.t + .3; HID = ['#top', '#goal', '#map', '#toast', '#panel', '#bar', '#shelf', '#squads', '#coach'].map(q => $(q)).filter(e => e && e.style.display !== 'none').flatMap(e => e.id === 'toast' ? [...e.children] : [e]).map(e => e.getBoundingClientRect()).filter(r => r.width && r.height); } return HID.some(r => x > r.left - 20 && x < r.right + 20 && y > r.top - 20 && y < r.bottom + 20); }
/* everything that floats over a building is a button, and the button deals with it: [icon, what a tap does] */
/* with the stores nearly full, one building that you could improve says so */
let RIPE = 0; function ripen() { RIPE = 0; if (dayNo() < 2 || isNight() || !['wood', 'stone'].every(k => G.res[k] > G.cap[k] * .7)) return; let q = 1e9; for (const b of G.b) { const n = nextUp(b); if (!n || dayNo() < n.day || !afford(n.c)) continue; const s = (b.k === 'store' ? 0 : b.k === 'hall' ? 1 : lvOf(b) * 10 + (b.k === 'lantern' ? 5 : 2)) + b.id * 1e-4; if (s < q) { q = s; RIPE = b.id; } } }
function wants(b) { return needs(b) || (b.id === RIPE && b.done ? ['up', 'open', 'Upgrade the'] : null); }
function needs(b) {
  if (!b.done || b.age < 4 || G.guide != null) return null; if (b.k === 'tower') return !inTower(b) && (freeGuards().length || G.v.filter(v => v.guard).length < G.posts && G.res.gold >= guardCost()) ? ['guard', 'intower', 'Put a guard in the'] : null;
  if (b.k === 'lantern') return b.snuff > 0 && !everLit() ? ['light', 'relight', 'Light the'] : null; if (!BT[b.k].job) return null; if (b.st === 'idle') return !isNight() && bestFor(b) ? ['folk', 'hire', 'Send someone to work at the'] : null;
  if (b.st === 'want') return G.brews.length < 3 && !(b.q && b.q.length) && ['herb', 'bone', 'gem'].some(k => G.res[k] >= ING[k]) ? ['fire', 'open', 'Open the'] : null; if (b.bare > 45) return ['no', 'open', 'Open the']; if (b.st.startsWith('in:')) return [ICONS[b.st.slice(3)] ? b.st.slice(3) : 'box', 'open', 'Open the']; return null;
}
function fixIt(id) {
  const b = G.bm.get(id), w = b && wants(b); if (!w) return; if (w[1] === 'relight') { b.snuff = 0; relight(); HOOK.fx('fire', b.x + .5, hAt(b.x, b.z) + 2, b.z + .5, 8); HOOK.snd('place', b.x, b.z); }
  else if (w[1] === 'hire') { b.hand = false; assign(bestFor(b), b); HOOK.snd('order'); } else if (w[1] === 'intower') { select([], id); act('intower'); deselect(); HOOK.snd('order'); } else { select([], id); UI.panel = 'bld'; }
}
/* a button is never drawn over another: goods first, then problems, then things on the ground */
const TAKEN = [], crowded = (x, y, r) => TAKEN.some(q => Math.abs(q[0] - x) < r && Math.abs(q[1] - y) < r);
function pops() {
  const box = $('#pops'), vis = !G.demo && CAM.mode !== 'follow' && CAM.dist < 150 && !UI.build && !UI.send && !UI.aim && !UI.modal; box.style.display = vis ? '' : 'none'; if (!vis) return; const live = new Set();
  if (LOOP.t - (pops.t || -9) > 1) { pops.t = LOOP.t; ripen(); } TAKEN.length = 0; for (const b of [...G.b.filter(ready), ...G.b.filter(b => !ready(b))]) { const r = ready(b), w = r ? null : wants(b), k = r || w && w[0]; if (!k) continue; const p = CAM.project(b.x + b.w / 2, hAt(b.x, b.z) + BT[b.k].h + .3, b.z + b.d / 2); if (!p || Math.abs(p[0]) > 1 || Math.abs(p[1]) > 1 || under((p[0] * .5 + .5) * innerWidth, (.5 - p[1] * .5) * innerHeight - 26)) continue; { const X = (p[0] * .5 + .5) * innerWidth, Y = (.5 - p[1] * .5) * innerHeight - 24; if (w && crowded(X, Y, 50)) continue; TAKEN.push([X, Y]); } live.add(b.id); let e = PP.get(b.id); if (!e) { e = document.createElement('button'); e.id = 'pop' + b.id; e.dataset.i = b.id; box.appendChild(e); PP.set(b.id, e); } const key = k + (w ? w[1] : ''); if (e._k !== key) { e._k = key; e.dataset.a = w ? 'fix' : 'collect'; e.innerHTML = `<i>${ico(k, 32)}</i>`; e.setAttribute('aria-label', w ? `${w[2]} ${BT[b.k].n}` : `Collect ${k} from ${BT[b.k].n}`); } e.className = w ? 'fx' : G.cap[k] - G.res[k] < 1 ? 'fullp' : ''; e.style.cssText = `display:block;transform:translate(${Math.round((p[0] * .5 + .5) * innerWidth - 28)}px,${Math.round((.5 - p[1] * .5) * innerHeight - 52)}px)`; }
  dropPops(); for (const [id, e] of PP) if (!live.has(id)) { if (!G.bm.get(id)) { e.remove(); PP.delete(id); } else e.style.display = 'none'; }
}
function pickUp(id) {
  const b = G.bm.get(id); if (!b) return; const k0 = ready(b), got = collect(b), ks = Object.keys(got); if (!ks.length) { SND.play('bad'); if (k0) say(`No room for more ${k0}. Build something with it${unlocked('store') ? ', or build a Barn' : ''}.`, 'warn'); return; }
  if (!got.gold) HOOK.snd('coin'); FX.burst('spark', b.x + b.w / 2, hAt(b.x, b.z) + BT[b.k].h * .8, b.z + b.d / 2, 6); const p = CAM.project(b.x + b.w / 2, hAt(b.x, b.z) + BT[b.k].h, b.z + b.d / 2);
  ks.forEach((k, i) => fly(k, got[k], (p[0] * .5 + .5) * innerWidth - 30, (.5 - p[1] * .5) * innerHeight - 30 - i * 26));
}
