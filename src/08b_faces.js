/* ---------- 8b. Portraits: 24 by 24 pixels, put together from a person's number, mood, job and helmet ---------- */
const FACES = {}, hexOf = n => '#' + n.toString(16).padStart(6, '0'), shadeOf = (n, k) => hexOf([16, 8, 0].reduce((a, s) => a | Math.min(255, (n >> s & 255) * k) << s, 0));
const moodOf = v => v.dread > 60 || v.hp < vmax(v) * .4 || v.hunger > 80 ? 2 : v.dread > 25 || v.hunger > 60 ? 1 : 0;
function faceURL(v) {
  const j = G.bm.get(v.job), hat = v.hero ? 'hero' : v.guard ? v.lv > 2 ? 'gold' : 'iron' : j && ['farm', 'alch', 'workshop', 'mine'].includes(j.k) ? j.k : '', mood = moodOf(v), key = [fid(v), v.cloth, hat, mood].join(); if (FACES[key]) return FACES[key];
  const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d'), R = (a, b, w, h, k) => { x.fillStyle = k; x.fillRect(a, b, w, h); }, [skin, hair, st] = LOOKS[lookOf(v)], S = hexOf(skin), D = shadeOf(skin, .8), H = hexOf(hair), h2 = shadeOf(hair, .72), hl = shadeOf(hair, 1.3), K = '#2b1a26', helm = v.guard || v.hero;
  const [b0, b1] = v.hero ? ['#7a3430', '#8f4238'] : v.guard ? ['#33405e', '#3d4c6e'] : [['#5b4a3a', '#67553f'], ['#3f5a50', '#4a675b'], ['#5a4460', '#664e6c'], ['#4a5670', '#55627e']][roll(v, 2, 4)]; R(0, 0, 24, 24, b0); for (let i = 0; i < 24; i += 4) R(i, i % 8 ? 2 : 0, 2, 24, b1);
  const wide = roll(v, 3, 3) ? 5 : 6, L = 12 - wide, W = wide * 2, jaw = roll(v, 4, 2);
  /* hair behind the head */
  if (st === 1) { R(L - 2, 6, W + 4, 14, K); R(L - 1, 6, W + 2, 13, h2); } if (st === 4) { R(L - 2, 4, W + 4, 10, K); R(L - 1, 4, W + 2, 9, h2); } if (st === 2 && !helm) { R(9, 0, 6, 5, K); R(10, 1, 4, 3, H); }
  /* shoulders and neck */
  R(2, 20, 20, 4, K); R(4, 19, 16, 5, K); R(3, 21, 18, 3, hexOf(v.cloth)); R(5, 20, 14, 4, hexOf(v.cloth)); R(17, 21, 4, 3, shadeOf(v.cloth, .75)); R(9, 17, 6, 4, K); R(10, 17, 4, 4, D);
  if (v.guard) { R(3, 20, 5, 3, '#8a93a8'); R(16, 20, 5, 3, '#6c7488'); } if (v.hero) { R(3, 20, 5, 1, '#f0c050'); R(16, 20, 5, 1, '#f0c050'); }
  /* head */
  R(L - 1, 5, W + 2, 12, K); R(L, 4, W, 14, K); R(L, 5, W, 12, S); R(L + 1, 17, W - 2, 1, jaw ? S : K); if (jaw) { R(L + 1, 18, W - 2, 1, K); } else { R(L, 16, 1, 1, K); R(L + W - 1, 16, 1, 1, K); } R(L + W - 2, 6, 2, 10, D); R(L - 1, 10, 1, 3, S); R(L + W, 10, 1, 3, D);
  /* eyes, brows, nose and mouth. Fear opens the eyes and drops the mouth */
  const ey = 10, e1 = L + 2, e2 = L + W - 4, iris = ['#3b2620', '#33506e', '#44603a', '#6e4a2c'][roll(v, 5, 4)], tall = mood === 2 ? 3 : 2; for (const e of [e1, e2]) { R(e, ey - (tall - 2), 2, tall, '#f2e6cc'); R(e + (e === e1 ? 1 : 0), ey, 1, 2, iris); }
  const by = 8 - (mood === 2 ? 1 : 0), br = roll(v, 6, 3); R(e1 - (br > 1), by, 2 + (br > 0), 1, h2); R(e2, by, 2 + (br > 0), 1, h2); if (v.guard && mood < 2) { R(e1 + 1, by + 1, 1, 1, h2); R(e2, by + 1, 1, 1, h2); }
  const ns = roll(v, 7, 3); R(11, 11, 2, ns === 1 ? 3 : 2, D); if (ns === 2) R(10, 12, 4, 1, D); const my = 14; if (mood === 2) { R(11, my, 2, 2, K); } else { R(10, my, 4, 1, '#8a3f38'); if (!mood) { R(9, my - 1, 1, 1, '#8a3f38'); R(14, my - 1, 1, 1, '#8a3f38'); } }
  /* beard, and one thing that is theirs alone */
  if ((st === 0 || st === 3 || st === 5) && roll(v, 8, 5) < 3) { const f = roll(v, 9, 3); if (f) { R(L, 13, 2, 4, H); R(L + W - 2, 13, 2, 4, h2); R(L + 1, 15, W - 2, f > 1 ? 4 : 2, H); if (f > 1) R(L + 2, 19, W - 4, 1, h2); R(10, my, 4, 1, mood === 2 ? K : '#8a3f38'); } else R(9, my - 1, 6, 1, H); }
  const q = roll(v, 10, 9); if (q === 0) { for (const e of [e1, e2]) { R(e - 1, ey - 1, 4, 1, K); R(e - 1, ey + 2, 4, 1, K); R(e - 1, ey, 1, 2, K); R(e + 2, ey, 1, 2, K); } R(11, ey, 2, 1, K); } else if (q === 1) { R(e2, 7, 1, 7, '#a84a48'); } else if (q === 2) { R(e1 - 1, ey - 1, 4, 4, K); R(L, 8, 1, 2, K); R(L + 4, 8, W - 4, 1, K); } else if (q === 3) for (const [a, b] of [[e1 - 1, 13], [e1 + 1, 13], [e2, 13], [e2 + 2, 13]]) R(a, b, 1, 1, '#a8583c'); else if (q === 4) R(L - 1, 13, 1, 2, '#f0c050'); else if (q === 5) { R(L + 1, 13, 2, 1, '#d87a68'); R(L + W - 3, 13, 2, 1, '#d87a68'); }
  /* hair on top, or what is worn over it */
  if (helm) { const G1 = v.hero || v.lv > 2 ? '#f0c050' : '#5d6578'; R(L - 1, 2, W + 2, 6, K); R(L, 1, W, 1, K); R(L, 2, W, 5, '#a9b2c4'); R(L + W - 4, 2, 4, 5, '#7c8598'); R(L + 1, 3, 2, 2, '#dfe5ee'); R(L, 6, W, 1, G1); R(11, 7, 2, 4, K); R(11, 7, 1, 3, '#a9b2c4'); if (v.hero) { R(10, 0, 4, 5, K); R(11, 0, 2, 4, '#e8503c'); } }
  else if (hat === 'farm') { R(2, 6, 20, 2, K); R(3, 5, 18, 2, '#e0b85c'); R(L, 1, W, 4, K); R(L + 1, 1, W - 2, 4, '#f0c96a'); R(L + 1, 4, W - 2, 1, '#b5533c'); }
  else if (hat === 'mine') { R(L - 1, 2, W + 2, 5, K); R(L, 3, W, 3, '#d08a3c'); R(10, 2, 4, 4, K); R(11, 3, 2, 2, '#fff2b8'); }
  else { if (st !== 3) { R(L - 1, 3, W + 2, 4, K); R(L, 3, W, 3, H); R(L + 1, 3, 3, 1, hl); R(L - 1, 6, 2, st === 1 ? 9 : 3, H); R(L + W - 1, 6, 2, st === 1 ? 9 : 3, h2); if (st === 5) { R(L, 6, W, 2, H); R(L + W - 3, 6, 3, 2, h2); } if (st === 4) for (let i = 0; i < W + 2; i += 3) { R(L - 1 + i, 2, 2, 2, H); R(L + i, 6, 2, 1, h2); } if (st === 0) R(L, 6, 4, 1, H); } else { R(L + 1, 5, 3, 1, shadeOf(skin, 1.15)); R(L - 1, 8, 1, 3, H); R(L + W, 8, 1, 3, h2); }
    if (hat === 'workshop') { R(L - 1, 4, W + 2, 3, '#6e4636'); for (const e of [e1 - 1, e2 - 1]) { R(e, 3, 4, 4, K); R(e + 1, 4, 2, 2, '#8fd0e8'); } } if (hat === 'alch') { R(L - 3, 5, W + 6, 2, K); R(L - 1, 4, W + 2, 2, '#6a3fa8'); R(L + 1, 1, W - 2, 3, K); R(L + 2, 1, W - 4, 3, '#8a58c8'); R(L + 2, 3, W - 4, 1, '#f0c050'); } }
  if (Object.keys(FACES).length > 400) for (const k in FACES) delete FACES[k]; return FACES[key] = c.toDataURL();
}
const mug = (v, s = 48) => `<img class="face" src="${faceURL(v)}" width="${s}" height="${s}" alt="">`;
