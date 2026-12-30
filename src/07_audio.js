/* ---------- 7. Sound: everything is synthesised, and starts with the first tap ---------- */
const SND = {
  ac: null, on: false, last: {},
  toggle() { this.on = !this.on; try { if (this.on && !this.ac) this.init(); if (this.ac) { this.ac.resume(); this.master.gain.setTargetAtTime(this.on ? .8 : 0, this.ac.currentTime, .08); } } catch (e) { this.on = false; } try { localStorage.setItem('elavamavale.sound', this.on ? 1 : 0); } catch (e) { } return this.on; },
  /* browsers only allow sound after a tap, so the first one switches it on unless it was turned off before */
  wake() { if (this.woke) return; this.woke = 1; let q = null; try { q = localStorage.getItem('elavamavale.sound'); } catch (e) { } if (q !== '0' && !this.on) this.toggle(); },
  init() {
    const A = this.ac = new (window.AudioContext || window.webkitAudioContext)(), M = this.master = A.createGain(); M.gain.value = 0; const cp = A.createDynamicsCompressor(); M.connect(cp); cp.connect(A.destination);
    const nb = this.nb = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const bed = (type, f, q) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(M); s.start(); return { b, g }; };
    this.wind = bed('bandpass', 380, .7); this.brook = bed('bandpass', 1500, 1.4); this.rain = bed('highpass', 2600, .3);
    const mk = (t, f) => { const o = A.createOscillator(), g = A.createGain(); o.type = t; o.frequency.value = f; g.gain.value = 0; o.connect(g); g.connect(M); o.start(); return { o, g }; }; this.dr1 = mk('sine', 55); this.dr2 = mk('triangle', 58.3);
  },
  env(node, v, a, d, t = this.ac.currentTime) { const g = this.ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); node.connect(g); g.connect(this.master); return g; },
  tone(f, v, d, type = 'sine', f2 = f, dl = 0, a = .005) { const A = this.ac, t = A.currentTime + dl, o = A.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + d); this.env(o, v, a, d, t); o.start(t); o.stop(t + a + d + .05); },
  noise(f, v, d, q = 1, type = 'bandpass', dl = 0) { const A = this.ac, t = A.currentTime + dl, s = A.createBufferSource(), b = A.createBiquadFilter(); s.buffer = this.nb; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); this.env(b, v, .003, d, t); s.start(t, rnd(2)); s.stop(t + d + .1); },
  play(k, x, z) {
    if (!this.on || !this.ac) return; let v = 1; if (x !== undefined && CAM) { const d = hyp(x - CAM.x, z - CAM.z) / (CAM.dist * .5 + 14); v = clamp(1.15 - d * .55) * clamp(60 / (CAM.dist + 10), .25, 1); if (v < .03) return; }
    const n = this.ac.currentTime; if (n - (this.last[k] || 0) < (k === 'hit' ? .05 : .07)) return; this.last[k] = n; const r = rnd(.92, 1.08);
    switch (k) {
      case 'click': this.tone(620, .12, .05, 'square', 420); break; case 'bad': this.tone(190, .16, .14, 'square', 120); break;
      case 'chop': this.noise(900 * r, .5 * v, .07, 1.2); this.tone(170 * r, .3 * v, .08, 'triangle', 90); break; case 'pick': this.tone(1900 * r, .1 * v, .07, 'triangle', 1500); this.noise(3000, .25 * v, .04, 2); break;
      case 'hammer': this.tone(420 * r, .22 * v, .05, 'square', 260); this.noise(1500, .25 * v, .04); break; case 'saw': this.noise(2200 * r, .16 * v, .16, 4); this.noise(1700 * r, .13 * v, .14, 4, 'bandpass', .17); break;
      case 'anvil': this.tone(1250 * r, .15 * v, .5, 'triangle'); this.tone(2870 * r, .07 * v, .35); break; case 'tap': this.noise(700, .15 * v, .05, 2); break; case 'rustle': this.noise(3600, .1 * v, .15, .8); break; case 'drop': this.tone(130 * r, .22 * v, .09, 'triangle', 70); break;
      case 'place': this.noise(320, .5, .16, .8, 'lowpass'); this.tone(110, .4, .12, 'triangle', 60); break; case 'crash': for (let i = 0; i < 5; i++) this.noise(rnd(200, 900), .5 * v, .22, .8, 'bandpass', i * .06); break; case 'thud': this.tone(95 * r, .5 * v, .13, 'triangle', 48); this.noise(400, .3 * v, .08); break;
      case 'bell': case 'toll': { const f = k === 'toll' ? 196 : 523; [1, 2.01, 2.74, 4.1].forEach((m, i) => this.tone(f * m, .22 * v / (i + 1), 1.9 / (1 + i * .5), 'sine')); if (k === 'toll') this.tone(98, .25, 2.4); break; }
      case 'coin': this.tone(880, .12, .08, 'square'); this.tone(1318, .12, .2, 'square', 1318, .08); break; case 'train': [392, 523, 659].forEach((f, i) => this.tone(f, .13, .14, 'square', f, i * .09)); break; case 'order': this.tone(494, .09, .06, 'square'); this.tone(659, .09, .08, 'square', 659, .06); break;
      case 'arrow': this.noise(2600, .22 * v, .12, 3); break; case 'hit': this.noise(520 * r, .4 * v, .07, 1); this.tone(150 * r, .25 * v, .07, 'sawtooth', 80); break; case 'fade': this.tone(420, .14 * v, .6, 'sine', 70); this.noise(900, .18 * v, .5, .7); break;
      case 'whizz': this.tone(700 * r, .06 * v, .8, 'sine', 2100); this.noise(3800, .07 * v, .7, 2); break; case 'boom': this.noise(240, .8 * v, .7, .7, 'lowpass'); this.tone(90 * r, .4 * v, .3, 'triangle', 40); this.noise(4200, .12 * v, .7, .8, 'bandpass', .12); break; case 'crackle': for (let i = 0; i < 3; i++) this.noise(rnd(1800, 3600), .3 * v, .035, 1.4, 'bandpass', i * rnd(.04, .07)); break;
      case 'snuff': this.noise(2400, .3 * v, .35, .8); break; case 'wail': this.tone(520 * r, .1 * v, 1.7, 'sine', 300, 0, .5); this.tone(531 * r, .07 * v, 1.8, 'triangle', 296, .08, .5); break; case 'taken': this.tone(300, .22, 1.4, 'sawtooth', 45); this.noise(260, .3, 1.1, .8, 'lowpass'); break;
      case 'bubble': this.tone(300 * r, .1 * v, .12, 'sine', 620); this.tone(420 * r, .07 * v, .1, 'sine', 760, .1); break; case 'splash': this.noise(5200, .3, .12, 2); this.noise(900, .35, .5, .7, 'lowpass', .05); this.tone(520, .1, .5, 'sine', 1040, .06); break; case 'roar': this.tone(70, .5 * v, 1.6, 'sawtooth', 38, 0, .15); this.noise(180, .5 * v, 1.5, .8, 'lowpass'); break;
      /* three falling horn calls: night is coming */
      case 'horn': [0, .9, 1.8].forEach((t, i) => { const f = [220, 196, 147][i]; this.tone(f, .3, .75, 'sawtooth', f * .97, t, .12); this.tone(f / 2, .3, .9, 'triangle', f * .48, t, .1); this.tone(f * 1.5, .06, .6, 'sine', f * 1.46, t, .15); }); break;
      case 'howl': [0, .7].forEach((t, i) => { this.tone(310 + i * 60, .12, 1.3, 'sine', 230, t, .4); this.tone(314 + i * 60, .08, 1.4, 'triangle', 226, t + .05, .4); }); break;
      case 'dawn': [392, 494, 587, 784].forEach((f, i) => this.tone(f, .1, .9, 'triangle', f, i * .16, .03)); break; case 'win': [392, 494, 587, 784, 988].forEach((f, i) => this.tone(f, .16, 1.2, 'triangle', f, i * .18, .02)); break; case 'alarm': for (let i = 0; i < 4; i++) [1, 2.7].forEach(m => this.tone(440 * m, .2 / m, .5, 'sine', 440 * m, i * .28)); break;
    }
  },
  tick(dt) {
    if (!this.on || !this.ac || !G) return; const t = this.ac.currentTime, n = darkness(), S = (g, v) => g.gain.setTargetAtTime(v, t, .6); S(this.wind.g, .05 + G.weather.wind * .11 + n * .05); this.wind.b.frequency.setTargetAtTime(260 + 240 * G.weather.wind + 90 * Math.sin(t * .5), t, .5);
    let w = 0; for (let a = 0; a < 8; a++) if (hAt(CAM.x + Math.cos(a * .785) * 11, CAM.z + Math.sin(a * .785) * 11) < 0) w++; S(this.brook.g, w / 8 * .09 * clamp(70 / CAM.dist, 0, 1)); S(this.rain.g, G.weather.rain * .09); const e = Math.min(1, G.e.length / 8); S(this.dr1.g, n * (.05 + e * .1)); S(this.dr2.g, n * (.02 + e * .07)); this.dr2.o.frequency.setTargetAtTime(58 + e * 4 + Math.sin(t * .3) * 1.5, t, .5);
    if (n < .2 && G.weather.rain < .4 && Math.random() < dt * .5) { const f = rnd(2300, 3900), c = irnd(2, 5); for (let i = 0; i < c; i++) this.tone(f * rnd(.9, 1.1), .035, .07, 'sine', f * rnd(1.05, 1.3), i * rnd(.09, .13)); } if (n > .8 && Math.random() < dt * .12) { this.tone(390, .06, .28, 'sine', 350, 0, .05); this.tone(370, .06, .5, 'sine', 330, .42, .06); }
  }
};
HOOK.snd = (k, x, z) => SND.play(k, x, z);
