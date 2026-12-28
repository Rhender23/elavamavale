/* ---------- 9d. Watch houses on the main screen, and villagers who speak up ---------- */
const leadOf = l => l.slice().sort((a, b) => !!b.hero - !!a.hero || b.lv - a.lv || a.id - b.id)[0];
/* one face for each Watch house. Tap it, then tap where its guards should go */
function squads() {
  const e = $('#squads'), W1 = G.demo ? [] : watches().filter(b => rosterOf(b).length), show = W1.length && !UI.build && !UI.aim && !UI.modal && !UI.panel && !UI.ask && CAM.mode !== 'follow' && COACH.faces(); e.style.display = show ? 'flex' : 'none'; if (!show) return;
  set(e, W1.map(b => { const l = rosterOf(b), hp = l.reduce((a, v) => a + v.hp, 0) / l.reduce((a, v) => a + vmax(v), 0); return `<button data-a="house" data-i="${b.id}" class="${UI.send && UI.wh === b.id ? 'on' : l.some(v => v.say === 'Fighting') ? 'hit' : ''}" aria-label="Watch house ${whNo(b)}, ${l.length} guards">${mug(leadOf(l))}<b>${l.length}</b><i style="width:${clamp(hp * 100, 4, 100).toFixed(0)}%"></i></button>`; }).join(''));
  if (!about() && !isNight()) COACH.say('squads', 'Tap a face on the left, then tap where its guards should go.');
}
/* each warning is given once a day, or every third day if it can wait. Tapping it starts the building that helps */
function speakUp(now) {
  if (!G || G.demo || G.guide != null || !UI.speed || UI.modal || UI.build || UI.send || UI.aim || UI.panel) return; if (now !== 1 && ($('#toast').firstChild || QUEST.length || UI.qT > LOOP.t)) return;
  G.told = G.told || {}; const q = warnings().find(q => (G.told[q[0]] || -9) <= dayNo() - (/full|beds|bare/.test(q[0]) ? 3 : 1) && unlocked(q[1])); if (!q) return; G.told[q[0]] = dayNo(); const [, k, [v, job], t] = q;
  const d = document.createElement('div'); d.className = 'chat'; d.innerHTML = `${mug(v)}<span><b>${esc(v.n)}, ${job}</b>${esc(t)}</span>`; d.dataset.a = 'pick'; d.dataset.i = k; d.addEventListener('click', () => setTimeout(() => d.remove(), 0)); UI.chron.unshift([dayNo(), `${v.n}: ${t}`]); const T = $('#toast'); T.prepend(d); while (T.children.length > (innerWidth < 700 ? 1 : 2)) T.lastChild.remove(); HOOK.snd('tap'); setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 500); }, 12000);
}
HOOK.need = () => speakUp(1); setInterval(speakUp, 1000);
