/* ---------- 10. Boot, saves and the main loop ---------- */
const raw = { get() { try { return localStorage.getItem(SAVEKEY); } catch (e) { return UI.mem || null; } }, old() { try { return localStorage.getItem(SAVEKEY + '.old'); } catch (e) { return null; } }, keep() { try { const s = localStorage.getItem(SAVEKEY); if (s) localStorage.setItem(SAVEKEY + '.old', s); } catch (e) { } }, set(s) { try { localStorage.setItem(SAVEKEY, s); return true; } catch (e) { UI.mem = s; return false; } } };
function save() { if (!G || G.demo || (G.over && !G.won)) return false; return raw.set(serialize()); }
HOOK.save = save;
function centre(snap) { const H = G.hall; CAM.mode = 'iso'; CAM.tx = H.x + 2.5; CAM.tz = H.z + 4.5; CAM.tdist = innerWidth < innerHeight ? 46 : 52; if (snap) { CAM.x = CAM.tx; CAM.z = CAM.tz; CAM.y = hAt(CAM.x, CAM.z) + .6; } }
async function makeWorld(seed, demo) { const w = await genWorldAsync(seed); G = null; initWorld(w); newGame(true); G.demo = demo; relight(); worldTextures(); MB = null; FX.l.length = 0; }
function titleButtons() { $('#tag').textContent = 'Look after a small village. Build by day, keep it safe by night.'; set($('#tbtn'), UI.hasSave ? `<button class="on" data-a="continue">Continue</button><button class="s" data-a="guide">New village, with a guide</button>` : `<button class="on" data-a="start">Start</button>`); }
function enter() { document.body.classList.remove('t'); $('#toast').textContent = ''; UI.chron = []; UI.speed = UI.lastSpeed = 1; modal(null); deselect(); PT.clear(); ges = null; refresh(true); }
/* the title-screen village is a real running game, so starting simply hands it over */
async function begin() { if (UI.busy) return; UI.busy = true; if (hour() > 11 || dayNo() > 1) await makeWorld(W.seed, false); G.demo = false; centre(); enter(); UI.busy = false; UI.hasSave = false; COACH.begin(); }
async function fresh() { UI.busy = true; await makeWorld(Math.random() * 1e6 | 0, false); centre(true); enter(); G.guided = true; UI.busy = false; }
async function loadOld() { const s = raw.old(); if (!s) return; raw.set(s); try { localStorage.removeItem(SAVEKEY + '.old'); } catch (e) { } await loadSaved(); }
async function loadSaved() { if (UI.busy) return; UI.busy = true; try { const s = JSON.parse(raw.get()); const w = await genWorldAsync(s.seed, s.size || 256); deserialize(s, w); worldTextures(); MB = null; centre(true); enter(); say('Welcome back.', 'good'); COACH.resume(); } catch (e) { UI.hasSave = false; raw.set(''); G.demo = true; titleButtons(); } UI.busy = false; if (G.ev) HOOK.event(G.ev); }
addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);
const LOOP = { acc: 0, last: 0, ms: 16, slow: 0, fast: 0, uiT: 0, t: 0, ups: 0 };
function frame(ts) {
  requestAnimationFrame(frame); if (!G || UI.busy || LOOP.lost || LOOP.hold) { LOOP.last = ts; return; } const real = (ts - LOOP.last) / 1000 || 0; LOOP.last = ts; tick(Math.min(.1, real), real);
}
function tick(dt, real = dt) {
  LOOP.t += dt; const spd = UI.modal ? 0 : G.demo ? 1 : UI.speed; LOOP.acc += dt * spd; let n = 0; const t0 = performance.now(); while (LOOP.acc >= DT && n < 16) { step(); LOOP.acc -= DT; n++; if (performance.now() - t0 > 40) break; } if (LOOP.acc > DT * 2) LOOP.acc = 0;
  if (G.demo) { const H = G.hall; if (!H || dayNo() > 1 && hour() > 7 && hour() < 8) { UI.busy = true; makeWorld(W.seed, true).then(() => { UI.busy = false; }); return; } CAM.mode = 'iso'; CAM.isoYaw = .75 + (RM.matches ? 0 : LOOP.t * .035); CAM.tx = H.x + 2.5; CAM.tz = H.z + 3.5; CAM.tdist = innerWidth < innerHeight ? 44 : 40; } else keyMove(dt);
  const al = clamp(LOOP.acc / DT); FX.step(dt * Math.min(2, spd)); CAM.update(dt, al);
  if (!G.demo) { const v = CAM.mode === 'follow' && G.v.find(v => v.id === CAM.who), d = v ? v.dread / 100 : darkness() * .25 * clamp(G.e.length / 6); UI.dread = lerp(UI.dread, RM.matches ? d * .5 : d, dt * 2); }
  resize(Math.round(innerWidth * Math.min(3, devicePixelRatio || 1)), Math.round(innerHeight * Math.min(3, devicePixelRatio || 1))); render(al, LOOP.t, dt * spd, ghosts()); overlay(LOOP.t); names(); pops(); rewards(); COACH.point();
  if ((LOOP.uiT -= dt) < 0) { LOOP.uiT = .2; if (!G.demo) { refresh(); minimap(LOOP.t); } SND.tick(.2); }
  /* trade resolution for frame rate when the device struggles */
  if (real < .5) { LOOP.ms = lerp(LOOP.ms, real * 1000, .05); if (LOOP.ms > 30) { if ((LOOP.slow += real) > 2.5 && R.q > .56) { R.q = Math.max(.55, R.q * .82); LOOP.slow = 0; LOOP.ms = 18; } } else LOOP.slow = 0; if (LOOP.ms < 18.5 && R.q < 1 && LOOP.ups < 2) { if ((LOOP.fast += real) > 20) { R.q = Math.min(1, R.q * 1.22); LOOP.fast = 0; LOOP.ups++; } } else LOOP.fast = 0; }
}
(async function boot() {
  plotIcons(); plotFrames(); $('.x').innerHTML = ico('no'); OV = $('#ov').getContext('2d'); MM = $('#map canvas').getContext('2d');
  try { const f = new FontFace('ValePixel', buildTTF()); await f.load(); document.fonts.add(f); UI.font = true; } catch (e) { UI.font = false; }
  let ok = false; try { ok = initGL(cv); } catch (e) { UI.err = String(e); if (window.console) console.error(e); } if (!ok) { $('#tag').textContent = 'This game needs WebGL 2, which this browser does not offer. Try a current Safari, Chrome, Edge or Firefox.'; return; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); LOOP.lost = true; save(); }); cv.addEventListener('webglcontextrestored', () => { initGL(cv); worldTextures(); LOOP.lost = false; });
  const q = raw.get(); UI.hasSave = !!q; await makeWorld(Math.random() * 1e6 | 0, true); centre(true); CAM.dist = 90; titleButtons(); requestAnimationFrame(frame);
})();
