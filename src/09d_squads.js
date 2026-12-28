/* ---------- 9d. Watch houses as squads: one button each, tapped or dragged to where they should go ---------- */
/* a house remembers where it was sent, so guards trained later join the others there */
function houseAt(l, at) { for (const b of watches()) { const r = rosterOf(b).filter(v => !v.tower); if (r.length && r.every(v => l.includes(v))) b.sta = at; } }
const leadOf = l => l.slice().sort((a, b) => !!b.hero - !!a.hero || b.lv - a.lv || a.id - b.id)[0];
function squads() {
  const e = $('#squads'), W1 = G.demo ? [] : watches().filter(b => rosterOf(b).length), show = W1.length && !UI.build && !UI.send && !UI.aim && !UI.modal && !(UI.panel && innerWidth < 900) && !(UI.panel) && CAM.mode !== 'follow' && !COACH.on(); e.style.display = show ? 'flex' : 'none'; if (!show) return;
  set(e, W1.map(b => { const l = rosterOf(b), hp = l.reduce((a, v) => a + v.hp, 0) / l.reduce((a, v) => a + vmax(v), 0), hit = l.some(v => v.say === 'Fighting'); return `<button data-a="house" data-i="${b.id}" class="${hit ? 'hit' : ''}" aria-label="Watch house ${whNo(b)}, ${l.length} guards">${mug(leadOf(l))}${W1.length > 1 ? `<u>${whNo(b)}</u>` : ''}<b>${l.length}</b><i style="width:${clamp(hp * 100, 4, 100).toFixed(0)}%"></i></button>`; }).join('')); if (!about() && !isNight()) COACH.say('squads', 'Tap the face on the left, then tap where its guards should go. Or drag it there.');
}
/* dragging one onto the map sends the whole house there, or at whatever is under the finger */
{ let d = null; const g = $('#drag');
  $('#squads').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) d = { id: +b.dataset.i, p: e.pointerId, x: e.clientX, y: e.clientY, on: false, h: b.innerHTML }; });
  $('#squads').addEventListener('dragstart', e => e.preventDefault());
  addEventListener('pointermove', e => { if (!d || e.pointerId !== d.p) return; if (!d.on && hyp(e.clientX - d.x, e.clientY - d.y) > 12) { d.on = true; g.innerHTML = d.h; g.style.display = 'block'; } if (!d.on) return; g.style.transform = `translate(${e.clientX - 24}px,${e.clientY - 74}px)`; const h = ground(e.clientX, e.clientY); UI.drop = h ? { x: h.x, z: h.z } : null; });
  const end = e => { if (!d || e.pointerId !== d.p) return; const q = d; d = null; g.style.display = 'none'; UI.drop = null; if (!q.on) return; UI.dragT = performance.now(); const o = document.elementFromPoint(e.clientX, e.clientY); if (e.type === 'pointercancel' || o !== cv || !G.bm.get(q.id)) return; orders(null, q.id); tap(e.clientX, e.clientY, 0, false); if (UI.send) deselect(); refresh(true); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
/* now and then somebody has something to say. It never talks over news, and a tap takes you to them */
let chatT = 50;
function chatter() {
  if (!G || G.demo || G.guide != null || !UI.speed || UI.modal || UI.build || UI.send || UI.aim || UI.panel || isNight() || about() || $('#toast').firstChild || QUEST.length || UI.qT > LOOP.t) return;
  const l = G.v.filter(v => v.say !== 'Asleep' && !v.gone && v.id !== UI.said); if (!l.length) return; const v = pick(l), P = plea(), ask = P && ((G.plea = G.plea || {})[P[0]] || 0) < dayNo() ? P : null; if (!ask && LOOP.t < chatT) return; const t = ask ? ask[1] : saying(v); if (ask) G.plea[ask[0]] = dayNo(); else if (!t || (UI.lines = UI.lines || []).includes(t)) return; (UI.lines = UI.lines || []).push(t); if (UI.lines.length > 12) UI.lines.shift(); UI.said = v.id; chatT = LOOP.t + 45 + Math.random() * 30;
  const d = document.createElement('div'); d.className = 'chat'; d.innerHTML = `${mug(v)}<span><b>${esc(v.n)}</b>${esc(t)}</span>${ask ? `<img src="${blueprint(ask[0])}" width="48" height="48" alt="">` : ''}`; d.dataset.a = ask ? 'pick' : 'who'; d.dataset.i = ask ? ask[0] : v.id; $('#toast').prepend(d); setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 500); }, ask ? 12000 : 7500);
}
setInterval(chatter, 1000);
