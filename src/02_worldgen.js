/* ---------- 2. World generation. Self-contained so it can run inside a Web Worker ---------- */
function genWorld(seed, size) {
  const N = size, V = N + 1, big = N > 256; let s = seed >>> 0;
  const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const cl = (x, a, b) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const h2 = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177)) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
  const fbm = (x, y, o) => { let v = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { v += a * noise(x, y); t += a; a *= .5; x = x * 2.03 + 17; y = y * 2.03 + 31; } return v / t; };
  const p1 = R() * 6.28, p2 = R() * 6.28;
  const rx = z => big ? 256 + 62 * Math.sin(z * .0125 + p1) + 14 * Math.sin(z * .05 + p2) : 128 + 30 * Math.sin(z * .021 + p1) + 11 * Math.sin(z * .052 + p2);
  const fords = [34 + R() * 16, 78 + R() * 12, 126 + R() * 14, 174 + R() * 12, 214 + R() * 12];
  if (big) for (let z = 262; z < N - 20; z += 44) fords.push(z + R() * 12);
  const H = new Float32Array(V * V);
  for (let z = 0; z < V; z++) for (let x = 0; x < V; x++) {
    const d = Math.abs(x - rx(z)), e = Math.min(x, z, V - 1 - x, V - 1 - z);
    let bed = -1.7; for (const f of fords) bed = Math.max(bed, -1.7 + 1.5 * sm(7, 3, Math.abs(z - f)));
    const roll = fbm(x * .02, z * .02, 4), far = sm(14, 90, d);
    let land = .9 + (roll - .3) * 5 * sm(8, 40, d) + far * 5;
    const hill = sm(.52, .72, fbm(x * .017 + 9, z * .017 + 4, 3)) * 9 * sm(20, 50, d);
    land += hill; land = land * .62 + .38 * (Math.floor(land / 2.6) * 2.6 + 2.6 * sm(.62, 1, land / 2.6 - Math.floor(land / 2.6)));
    land = Math.max(.55, land);
    let h = d < 5 ? bed : bed + (land - bed) * sm(5, 10, d);
    h += sm(26, 3, e) * (13 + 15 * fbm(x * .06, z * .06, 3)) * (.25 + .75 * sm(4, 26, d));
    H[z * V + x] = h;
  }
  /* find a calm place for the first village */
  let best = 1e9, sx = 100, sz = 128;
  for (let i = 0; i < 700; i++) {
    const x = big ? 176 + Math.floor(R() * 160) : 74 + Math.floor(R() * 108), z = big ? 196 + Math.floor(R() * 120) : 84 + Math.floor(R() * 88), d = Math.abs(x - rx(z)); if (d < 21 || d > 34) continue;
    let mn = 1e9, mx = -1e9; for (let a = -14; a <= 14; a += 4) for (let b = -14; b <= 14; b += 4) { const h = H[(z + a) * V + x + b]; mn = Math.min(mn, h); mx = Math.max(mx, h); }
    const q = mx - mn + (mn < .3 ? 9 : 0); if (q < best) { best = q; sx = x; sz = z; }
  }
  let sum = 0, k = 0; for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { sum += H[(sz + a) * V + sx + b]; k++; } const hs = Math.max(1, sum / k);
  for (let z = sz - 26; z <= sz + 26; z++) for (let x = sx - 26; x <= sx + 26; x++) { const t = sm(25, 13, Math.hypot(x - sx, z - sz)), i = z * V + x; if (H[i] > 0) H[i] += (hs + (fbm(x * .1, z * .1, 2) - .5) * .5 - H[i]) * t; }
  const mat = new Uint8Array(N * N), fert = new Uint8Array(N * N), slope = new Float32Array(N * N), hc = new Float32Array(N * N);
  const used = new Uint8Array(N * N), nodes = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const a = H[z * V + x], b = H[z * V + x + 1], c = H[(z + 1) * V + x], d = H[(z + 1) * V + x + 1], i = z * N + x;
    slope[i] = Math.max(a, b, c, d) - Math.min(a, b, c, d); hc[i] = (a + b + c + d) / 4;
    mat[i] = hc[i] < .5 ? 2 : slope[i] > 1.35 || hc[i] > 15 ? 3 : 0;
    fert[i] = Math.floor(255 * cl(1.15 - Math.abs(x + .5 - rx(z)) / (big ? 150 : 85) + (fbm(x * .05 + 40, z * .05, 3) - .5) * 1.1, .05, 1));
  }
  const free = (x, z) => x > 3 && z > 3 && x < N - 4 && z < N - 4 && !used[z * N + x] && hc[z * N + x] > .45 && slope[z * N + x] < 1.5;
  const put = (x, z, kind, sc) => { if (!free(x, z)) return false; used[z * N + x] = 1; nodes.push(x + .5 + (kind > 3 ? 0 : (R() - .5) * .6), z + .5 + (kind > 3 ? 0 : (R() - .5) * .6), kind, sc, R() * 6.28); return true; };
  /* barrows: reachable, spread around the start */
  const reach = new Uint8Array(N * N), q = [sz * N + sx]; reach[q[0]] = 1;
  for (let i = 0; i < q.length; i++) { const c = q[i], x = c % N; for (const o of [1, -1, N, -N]) { const n = c + o; if (n < 0 || n >= N * N || (o === 1 && x === N - 1) || (o === -1 && x === 0) || reach[n] || hc[n] < -.35 || slope[n] > 1.5) continue; reach[n] = 1; q.push(n); } }
  const barrows = [], a0 = R() * 6.28;
  for (let b = 0; b < 4; b++) {
    let bx = 0, bz = 0, bq = 1e9;
    for (let t = 0; t < 500; t++) {
      const a = a0 + b * 1.571 + (R() - .5) * .95, r = big ? 64 + R() * 50 : 56 + R() * 34, x = Math.round(sx + Math.cos(a) * r), z = Math.round(sz + Math.sin(a) * r);
      if (x < 22 || z < 22 || x > N - 23 || z > N - 23 || !reach[z * N + x] || Math.abs(x - rx(z)) < 14) continue;
      let sl = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) sl += slope[(z + i) * N + x + j];
      if (sl < bq) { bq = sl; bx = x; bz = z; }
    }
    if (bq < 1e9) {
      barrows.push(bx, bz);
      for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const r = Math.hypot(i, j) + (h2(bx + j, bz + i) - .5) * 3, c = (bz + i) * N + bx + j; if (r < 8 && hc[c] > .3) { mat[c] = 5; if (r < 4) used[c] = 1; } }
      for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = 4.5 + R() * 7; put(Math.floor(bx + Math.cos(a) * r), Math.floor(bz + Math.sin(a) * r), 2, .8 + R() * .5); }
    }
  }
  const cluster = (cx, cz, n, rad, kind) => { let c = 0; for (let i = 0; i < n * 14 && c < n; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * rad; if (put(Math.floor(cx + Math.cos(a) * r), Math.floor(cz + Math.sin(a) * r), kind, .8 + R() * .5)) { c++; if (kind === 5) for (let p = -2; p <= 2; p++) for (let o = -2; o <= 2; o++) { const u = (Math.floor(cz + Math.sin(a) * r) + p) * N + Math.floor(cx + Math.cos(a) * r) + o; if (u >= 0 && u < N * N && h2(u, 3) > .3 && hc[u] > .4) mat[u] = 4; } } } };
  const around = r0 => { for (let t = 0; t < 400; t++) { const a = R() * 6.28, r = r0 + R() * 5, x = Math.round(sx + Math.cos(a) * r), z = Math.round(sz + Math.sin(a) * r); if (reach[z * N + x] && slope[z * N + x] < .8 && hc[z * N + x] > .7) return [x, z]; } return [sx + r0, sz]; };
  let c = around(17); cluster(c[0], c[1], 9, 3.5, 4); c = around(27); cluster(c[0], c[1], 9, 4, 4); c = around(24); cluster(c[0], c[1], 8, 3, 5); c = around(40); cluster(c[0], c[1], 9, 3, 5);
  const m = big ? 4 : 1; for (let i = 0; i < 16 * m; i++) cluster(20 + R() * (N - 40), 20 + R() * (N - 40), 6 + R() * 7, 3 + R() * 3, 4);
  for (let i = 0; i < 9 * m; i++) cluster(24 + R() * (N - 48), 24 + R() * (N - 48), 5 + R() * 6, 3, 5);
  for (let i = 0; i < 4; i++) { c = around(12 + i * 2); cluster(c[0], c[1], 5, 2.6, 3); }
  for (let i = 0; i < 70 * m; i++) cluster(16 + R() * (N - 32), 16 + R() * (N - 32), 3 + R() * 4, 3, 3);
  for (let z = 4; z < N - 4; z++) for (let x = 4; x < N - 4; x++) {
    const i = z * N + x, ds = Math.hypot(x - sx, z - sz), f = fbm(x * .035 + 70, z * .035 + 20, 3) + sm(26, 8, Math.min(x, z, N - x, N - z)) * .2 + .1 * sm(17, 24, ds) * sm(40, 24, ds);
    if (mat[i] === 0 && f > .56) mat[i] = 1;
    if (hc[i] > 17 || ds < 12) continue;
    const p = f > .56 ? .15 + (f - .56) * 1.6 : f > .47 ? .02 : .004;
    if (R() < Math.min(p, .34)) put(x, z, hc[i] > 6 || noise(x * .06, z * .06) > .52 ? 0 : 1, .75 + R() * .6);
  }
  return { seed, size: N, H, mat, fert, nodes: new Float32Array(nodes), barrows, sx, sz };
}
function genWorldAsync(seed, size = BIG) {
  return new Promise(res => {
    try {
      const url = URL.createObjectURL(new Blob([genWorld.toString() + ';onmessage=e=>{const w=genWorld(e.data[0],e.data[1]);postMessage(w,[w.H.buffer,w.mat.buffer,w.fert.buffer,w.nodes.buffer])}'], { type: 'text/javascript' }));
      const w = new Worker(url), fail = () => { w.terminate(); res(genWorld(seed, size)); };
      const to = setTimeout(fail, 15000);
      w.onmessage = e => { clearTimeout(to); w.terminate(); URL.revokeObjectURL(url); genWorldAsync.worker = true; res(e.data); };
      w.onerror = () => { clearTimeout(to); fail(); };
      w.postMessage([seed, size]);
    } catch (e) { res(genWorld(seed, size)); }
  });
}
