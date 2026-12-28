/* ---------- 8. Hand-plotted pixel art: font, icons, frames ---------- */
const FONT = { h: 9, map: {} };
(function () {
  const base = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0000070000 001C224100 0041221C00 14083E0814 08083E0808 0100C00000 0808080808 0060600000 2010080402 3E5149453E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503 3649494936 064949291E 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906 324979413E 7E1111117E 7F49494936 3E41414122 7F4141221C 7F49494941 7F09090901 3E4149497A 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F020C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 4649494931 01017F0101 3F4040403F 1F2040201F 3F4038403F 6314081463 0708700807 6151494543 007F414100 0204081020 0041417F00 0402010204 4040404040 0001020400 2054545478 7F48444438 3844444420 384444487F 3854545418 087E090102 0 7F08040478 00447D4000 0 7F10284400 00417F4000 7C04180478 7C08040478 3844444438 0 0 7C08040408 4854545420 043F444020 3C4040207C 1C2040201C 3C4030403C 4428102844 0 4464544C44 0008364100 00007F0000 0041360800 0804081008'.split(' ');
  base.forEach((h, i) => { if (h.length < 10) return; const c = []; for (let k = 0; k < 5; k++) c.push(parseInt(h.substr(k * 2, 2), 16)); FONT.map[32 + i] = c; });
  Object.assign(FONT.map, { 103: [0x38, 0x144, 0x144, 0x144, 0xFC], 112: [0x1FC, 0x44, 0x44, 0x44, 0x38], 113: [0x38, 0x44, 0x44, 0x44, 0x1FC], 121: [0x3C, 0x140, 0x140, 0x140, 0xFC], 106: [0x100, 0x100, 0xFD], 44: [0x100, 0xC0], 59: [0x100, 0xD8], 215: [0x44, 0x28, 0x10, 0x28, 0x44], 183: [0x18, 0x18], 8217: [7] });
  for (const k in FONT.map) { let c = FONT.map[k]; while (c.length && !c[c.length - 1]) c = c.slice(0, -1); while (c.length && !c[0]) c = c.slice(1); FONT.map[k] = c; } FONT.map[32] = [0, 0];
  /* digits share one width so counters do not jitter */
  FONT.map[49] = [0, 0x42, 0x7F, 0x40, 0];
})();
/* pack the plotted glyphs into a real TrueType font in memory */
function buildTTF() {
  const U = 128, codes = Object.keys(FONT.map).map(Number).sort((a, b) => a - b), W8 = () => { const a = []; return { a, u8(v) { a.push(v & 255); }, u16(v) { a.push(v >> 8 & 255, v & 255); }, u32(v) { a.push(v >>> 24, v >> 16 & 255, v >> 8 & 255, v & 255); }, str(s) { for (const c of s) a.push(c.charCodeAt(0)); }, pad() { while (a.length & 3) a.push(0); } }; };
  const glyf = W8(), loca = W8(), hmtx = W8(); let mp = 0, mc = 0, n = 0; const glyph = (cols, adv) => {
    loca.u32(glyf.a.length); n++; const rects = [], used = {}; cols.forEach((c, x) => { for (let y = 0; y < 9; y++) if (c >> y & 1 && !used[x + ',' + y]) { let w = 1; while (x + w < cols.length && cols[x + w] >> y & 1 && !used[(x + w) + ',' + y]) w++; let h = 1; if (w === 1) while (y + h < 9 && c >> (y + h) & 1) h++; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) used[(x + i) + ',' + (y + j)] = 1; rects.push([x * U - 3, (7 - y - h) * U - 3, (x + w) * U + 3, (7 - y) * U + 3]); } });
    let x0 = 0, y0 = 0, x1 = 0, y1 = 0; if (rects.length) { x0 = Math.min(...rects.map(r => r[0])); y0 = Math.min(...rects.map(r => r[1])); x1 = Math.max(...rects.map(r => r[2])); y1 = Math.max(...rects.map(r => r[3])); glyf.u16(rects.length); [x0, y0, x1, y1].forEach(v => glyf.u16(v)); rects.forEach((r, i) => glyf.u16(i * 4 + 3)); glyf.u16(0); const P = []; for (const r of rects) P.push([r[0], r[1]], [r[0], r[3]], [r[2], r[3]], [r[2], r[1]]); P.forEach(() => glyf.u8(1)); let q = 0; for (const p of P) { glyf.u16(p[0] - q); q = p[0]; } q = 0; for (const p of P) { glyf.u16(p[1] - q); q = p[1]; } glyf.pad(); mp = Math.max(mp, P.length); mc = Math.max(mc, rects.length); }
    hmtx.u16(adv); hmtx.u16(x0); };
  glyph([0x7F, 0x41, 0x41, 0x7F], 5 * U); for (const c of codes) glyph(FONT.map[c], (FONT.map[c].length + 1) * U); loca.u32(glyf.a.length);
  const cmap = W8(), segs = []; codes.forEach((c, i) => { const s = segs[segs.length - 1]; if (s && c === s[1] + 1) s[1] = c; else segs.push([c, c, i + 1]); }); segs.push([0xFFFF, 0xFFFF, 0]); const sc = segs.length, sr = 2 * 2 ** Math.floor(Math.log2(sc)); cmap.u16(0); cmap.u16(1); cmap.u16(3); cmap.u16(1); cmap.u32(12); cmap.u16(4); cmap.u16(16 + sc * 8); cmap.u16(0); cmap.u16(sc * 2); cmap.u16(sr); cmap.u16(Math.log2(sr / 2)); cmap.u16(sc * 2 - sr); segs.forEach(s => cmap.u16(s[1])); cmap.u16(0); segs.forEach(s => cmap.u16(s[0])); segs.forEach(s => cmap.u16(s[0] === 0xFFFF ? 1 : s[2] - s[0])); segs.forEach(() => cmap.u16(0));
  const head = W8(); head.u32(0x10000); head.u32(0x10000); head.u32(0); head.u32(0x5F0F3CF5); head.u16(3); head.u16(1024); head.u32(0); head.u32(0); head.u32(0); head.u32(0); [-3, -259, 800, 900].forEach(v => head.u16(v)); head.u16(0); head.u16(8); head.u16(2); head.u16(1); head.u16(0);
  const hhea = W8(); hhea.u32(0x10000);[960, -256, 0, 800, 0, 0, 800, 1, 0, 0, 0, 0, 0, 0, 0, n].forEach(v => hhea.u16(v)); const maxp = W8(); maxp.u32(0x10000);[n, mp, mc, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0].forEach(v => maxp.u16(v));
  const os = W8();[3, 640, 400, 5, 0, 512, 512, 0, 0, 512, 512, 0, 400, 64, 384, 0].forEach(v => os.u16(v)); for (let i = 0; i < 10; i++) os.u8(0); for (let i = 0; i < 4; i++) os.u32(i ? 0 : 3); os.str('VALE'); os.u16(0x40); os.u16(32); os.u16(0xFFFF);[960, -256, 0, 960, 256].forEach(v => os.u16(v)); os.u32(1); os.u32(0);[640, 896, 0, 32, 1].forEach(v => os.u16(v));
  const name = W8(), ns = [[1, 'Vale Pixel'], [2, 'Regular'], [4, 'Vale Pixel'], [6, 'ValePixel']]; name.u16(0); name.u16(ns.length); name.u16(6 + ns.length * 12); let o = 0; for (const [id, s] of ns) { [3, 1, 0x409, id, s.length * 2, o].forEach(v => name.u16(v)); o += s.length * 2; } for (const [, s] of ns) for (const c of s) name.u16(c.charCodeAt(0));
  const post = W8(); post.u32(0x30000); post.u32(0); post.u16(-128); post.u16(64); for (let i = 0; i < 5; i++) post.u32(0);
  const T = { 'OS/2': os, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post }, keys = Object.keys(T).sort((a, b) => a < b ? -1 : 1), out = W8(), nt = keys.length; out.u32(0x10000); out.u16(nt); out.u16(128); out.u16(3); out.u16(nt * 16 - 128); let off = 12 + nt * 16; const body = []; for (const k of keys) { const t = T[k], len = t.a.length; t.pad(); let s = 0; for (let i = 0; i < t.a.length; i += 4) s = (s + ((t.a[i] << 24 | t.a[i + 1] << 16 | t.a[i + 2] << 8 | t.a[i + 3]) >>> 0)) >>> 0; out.str(k); out.u32(s); out.u32(off); out.u32(len); off += t.a.length; body.push(t.a); }
  const r = new Uint8Array(off); r.set(out.a); let q = out.a.length; for (const b of body) { r.set(b, q); q += b.length; } return r.buffer;
}
const IPAL = { k: '#2b1a26', w: '#f2e6cc', c: '#cbbd9f', r: '#c9543c', o: '#e8843c', y: '#f0c050', g: '#7f9a4c', b: '#6d93c4', s: '#a5a2ac', d: '#6c6878', t: '#8a5c3e', p: '#c08c58', n: '#e0ad84', v: '#8fd0b8', m: '#5a3b30' };
const ICONS = {
  wood: '..........|..kkkkkkk.|.ktttttppk|kttmtttpwp|ktttttmppk|.kkkkkkkk.|kttttmtppk|kmtttttpwp|kttttttppk|.kkkkkkkk.',
  stone: '..........|...kkkk...|..kwssskk.|.kwssssddk|.ksssssddk|kwsskksddk|kssskwsddk|ksskwssddk|.kkkkkkkk.|..........',
  food: '..........|...kkkkk..|.kkppppkk.|kpwppwpppk|kppwppwppk|kpppppppok|kopppppook|.kooooook.|..kkkkkk..|..........',
  tools: '.kkkk.....|kwsssk....|kssssdkk..|kddddksk..|.kkkktkk..|...kptk...|..kptk....|.kptk.....|kptk......|.kk.......',
  gold: '..........|...kkkk...|..kywyyk..|.kywyyyok.|.kyykkyok.|.kyykkyok.|.kyyyyyok.|..kyyook..|...kkkk...|..........',
  ore: '..........|...kkk....|..kbwbkk..|.kbwbbdbk.|.ksbbdsbk.|ksskdsbwdk|kdsssbwbdk|kddsssbdk.|.kkkkkkk..|..........',
  grain: '....k.....|...kyk.k..|..kywkyk..|.kykyykyk.|.kyykykyk.|..kykyyk..|...kgkk...|...kgk....|..kgk.....|..kk......',
  flour: '..........|..kkkkkk..|...ktck...|..kwwwwk..|.kwwwwwck.|.kwwtwwck.|.kwtytwck.|.kwwtwcck.|..kccccck.|...kkkkk..',
  water: '....kk....|....kk....|...kbbk...|...kbbk...|..kbbbbk..|.kbwbbbbk.|.kbwbbbbk.|.kbbwbbbk.|..kbbbbk..|...kkkk...',
  light: '....kk....|...kyyk...|...kywyk..|...kyyok..|....kok...|...kkkkk..|...kwwck..|...kwwck..|...kwwck..|...kkkkk..',
  folk: '...kkkk...|..kmmmmk..|..kmnnmk..|..knnnnk..|...knnk...|..krrrrk..|.krrrrrrk.|.knrrrrnk.|..kmkkmk..|..kk..kk..',
  guard: '..kkkk..k.|.kssssk.kw|.kskksk.kw|.knnnnk.kt|..knnk..kt|.krrssskkt|krrrrssnkt|krrrrsskkt|.krrkdk.kt|..kk.kk..k',
  heart: '..........|.kkk.kkk..|krwrkrrrk.|krwrrrrrk.|krrrrrrrk.|.krrrrrk..|..krrrk...|...krk....|....k.....|..........',
  build: '..kkkkk...|.kssssskk.|kwssssssdk|kssksssddk|.kk.kptkk.|....kpk...|....kpk...|....kpk...|....ktk...|.....k....',
  bell: '....kk....|...kyyk...|..kywyok..|..kyyyok..|.kywyyyok.|.kyyyyyok.|kyyyyyyyok|kkkkkkkkkk|...koyk...|....kk....',
  eye: '..........|...kkkk...|.kkwwwwkk.|kwwbbbbwwk|kwbbkkbbwk|kwbbkkbbwk|kwwbbbbwwk|.kkwwwwkk.|...kkkk...|..........',
  pause: '..........|.kkkk.kkkk|.kwwk.kwwk|.kwwk.kwwk|.kwwk.kwwk|.kwwk.kwwk|.kwwk.kwwk|.kcck.kcck|.kkkk.kkkk|..........',
  play: '..........|..kkk.....|..kwwkk...|..kwwwwkk.|..kwwwwwwk|..kwwwwwck|..kwwwcck.|..kwcckk..|..kkk.....|..........',
  menu: '..........|kkkkkkkkkk|kwwwwwwwck|kkkkkkkkkk|kwwwwwwwck|kkkkkkkkkk|kwwwwwwwck|kkkkkkkkkk|..........|..........',
  sun: '....y.....|.y..y..y..|..kkkkk...|..kyyyok..|yykywyokyy|..kyyyok..|..kyoook..|..kkkkk...|.y..y..y..|....y.....',
  moon: '..........|...kkkk...|..kwwck...|.kwwck....|.kwck.....|.kwck.....|.kwwck..k.|..kwwckkck|...kwwcck.|....kkkk..',
  bed: '..........|kk........|ktk.......|ktkwwkkkk.|ktwwwrrrrk|ktrrrrrrrk|kttttttttk|ktkkkkkktk|kk......kk|..........',
  ghost: '...kkkk...|..kvvvvk..|.kvvvvvvk.|.kvkvvkvk.|.kvkvvkvk.|.kvvvvvvk.|.kvvkkvvk.|.kvvvvvvk.|.kvkvvkvk.|..k.kk.k..',
  flag: '.kk.......|.ktkkkkk..|.ktrrrrrk.|.ktrrrrk..|.ktrrrrrk.|.ktkkkkk..|.ktk......|.ktk......|.ktk......|..k.......',
  no: '..........|.kk....kk.|krrk..krrk|.krrkkrrk.|..krrrrk..|..krrrrk..|.krrkkrrk.|krrk..krrk|.kk....kk.|..........',
  yes: '..........|........kk|.......kgk|......kggk|kk...kggk.|kgk.kggk..|kggkggk...|.kgggk....|..kgk.....|...k......',
  rot: '..........|...kkkkk.k|..kwwwwwkk|.kwkkkkwwk|.kwk.kkwwk|.kwk.....k|.kwk...kk.|.kwwkkkwk.|..kwwwwk..|...kkkk...',
  zz: '..........|.kkkkk....|.kwwwk....|..kwkkkkk.|.kwkkwwwk.|.kwwwkwkk.|.kkkkwk...|...kwwwk..|...kkkkk..|..........',
  box: '..........|.kkkkkkkk.|ktpptpptpk|kppppppppk|kkkkkkkkkk|kttpttpttk|kttpttpttk|kttpttpttk|.kkkkkkkk.|..........',
  sound: '....k.....|...kwk..k.|.kkwwk.k.k|kwwwwkk.kk|kwwwwk.k.k|kccwwk.k.k|kccwwkk.kk|.kkcwk.k.k|...kck..k.|....k.....',
  mute: '....k.....|...kwk....|.kkwwkr..r|kwwwwkkrr.|kwwwwk.rr.|kccwwk.rr.|kccwwkkrr.|.kkcwkr..r|...kck....|....k.....'
};
Object.assign(ICONS, {
  herb: '...kk.....|..kggk.kk.|..kgggkggk|...kggggk.|.kkkggkk..|kgggkgk...|.kgggggk..|..kkkgk...|....kgk...|.....k....',
  bone: '......kk..|.....kwwk.|....kwwwkk|....kwwwwk|...kwwkkk.|.kkwwk....|kwwwwk....|kkwwwk....|.kwwk.....|..kk......',
  gem: '..........|...kkkk...|..kLPPLk..|.kLPPPPPk.|kLPPPPPPDk|.kPPPPPDk.|..kPPPDk..|...kPDk...|....kk....|..........',
  gear: '...kkkk...|.kkkyykkk.|kyykyykyyk|kyyyyyyyyk|.kyykkyyk.|.kyykkyyk.|kyyyyyyyyk|kyykyykyyk|.kkkyykkk.|...kkkk...',
  star: '....kk....|...kyyk...|...kyyk...|kkkkyykkkk|kyyyyyyyyk|.kkyyyykk.|..kyyyyk..|.kyykkyyk.|.kyk..kyk.|.kk....kk.',
  spear: '......kkk.|.....kssk.|.....kwsk.|....ktkk..|...kpk....|..kpk.....|.kpk......|kpk.......|ktk.......|.k........',
  sword: '.......kkk|......kwsk|.....kwsk.|....kwsk..|kk.kwsk...|kykwsk....|.kyyk.....|.ktkyk....|ktk.kk....|.k........',
  hammer: '..kkkkkk..|.kwsssssk.|.kssssddk.|.kssssddk.|..kkpkkk..|...kpk....|...kpk....|...kpk....|...ktk....|....k.....',
  bow: '..kkkk....|.kwkkpkk..|kwk..ktpk.|.kwk..ktk.|..kwk..kpk|...kwk.kpk|....kwkkpk|.....kwktk|......kwpk|.......kk.',
  leather: '.kk...kk..|ktpkkkptk.|kptpppptk.|kkptpptkk.|.kpyyppk..|.ktpppptk.|.kpttttpk.|.kppppppk.|..kkkkkk..|..........',
  mail: '.kk...kk..|kswkkkwsk.|kwsssssdk.|kkssssdkk.|.kwsdsdk..|.ksdsdsk..|.kwsdsdk..|.ksdsdsk..|..kkkkk...|..........',
  cloak: '...kkkk...|..kbbbbk..|.kbbyybbk.|.kbkyykbk.|.kbbkkbbk.|kbbbkkbbbk|kbbk..kbbk|kbbk..kbbk|kbk....kbk|.k......k.',
  fire: '....kk....|....kwk...|....kck...|...kkkkk..|..koooook.|.korryoork|.koryyyork|.koryyyork|..koooook.|...kkkkk..',
  bright: '....kk....|....kwk...|....kck...|...kkkkk..|..kyyyyyk.|.kyywwyyyk|.kywwwwyyk|.kyywwyyyk|..kyyyyyk.|...kkkkk..',
  heal: '....kk....|....kwk...|....kck...|...kkkkk..|..kvvvvvk.|.kvvwwvvvk|.kvwwwwvvk|.kvvwwvvvk|..kvvvvvk.|...kkkkk..',
  skull: '..kkkkkk..|.kwwwwwwk.|kwwwwwwwck|kwkkwwkkck|kwkkwwkkck|kwwwkkwwck|.kwwwwwck.|..kwkwkk..|..kwkwck..|...kkkk...',
  puff: '..........|...kkk....|..kcwwkk..|.kcwwwwck.|kcwwwwwwck|kccwwwwcck|.kkcccckk.|...kkkk...|..........|..........',
  up: '....kk....|...kggk...|..kgwggk..|.kgwggggk.|kgwggggggk|kkkkggkkkk|...kggk...|...kggk...|...kggk...|...kkkk...',
  rain: '...kkkk...|.kkddddkk.|kdddsssddk|kddddddddk|.kkkkkkkk.|.b..b..b..|b..b..b...|..b..b..b.|.b..b..b..|..........',
  red: '..........|...kkkk...|..krrrrk..|.krrorrrk.|krrrrrrrrk|krorrrrork|.krrrorrk.|..krrrrk..|...kkkk...|..........',
  fog: '..........|..cccc....|.cwwwwcccc|cwwwwwwwwc|.cccccccc.|...ccccc..|.ccwwwwwcc|cwwwwwwwc.|.cccccc...|..........'
}); { const F = (a, b) => ICONS.bright.replace(/y/g, a).replace(/w/g, (m, i) => i > 40 ? b : m); ICONS.frost = F('b', 'w'); ICONS.acid = F('g', 'y'); ICONS.sleep = F('P', 'L'); ICONS.might = F('r', 'o'); ICONS.stone_s = F('d', 's'); }
Object.assign(ICONS, {
  moss: '..........|...k..k...|..kgkkgk..|.kggggggk.|kgvggvgggk|kggggggvgk|kgvgggggdk|.kddggddk.|..kkkkkk..|..........',
  tooth: '..........|..kkkkkk..|.kwwwwwwk.|.kwwwwwck.|.kwwwwwck.|.kwwccwck.|.kwckkwck.|.kwck.kck.|..kk..kk..|..........',
  honey: '..kkkkkk..|..kppppk..|...kttk...|..kmmmmk..|.kmmkmmmk.|.kmkmmmmk.|.kmmmmmtk.|.kmmmmttk.|..kkkkkk..|..........',
  salt: '..........|....kk....|...kwwk...|..kwwbbk..|.kwwbbwbk.|.kwbbwbbk.|kwwbwwbbbk|kkkkkkkkkk|..........|..........',
  eye: '..........|...kkkk...|..kwwwwk..|.kwwbbwwk.|.kwbkkbwk.|.kwbkkbwk.|.kwwbbwrk.|..krwrrk..|...kkkk...|..........',
  feather: '.......kk.|.....kkok.|....kooyk.|...koroyk.|..korroyk.|..krrook..|.kkroyk...|.kpkkk....|kpk.......|.k........',
  root: '...gk.kg..|...kgkgk..|....kpk...|..kkpppkk.|.kpkppkppk|.kppppppk.|..kpkkpk..|..kppppk..|...ktpk...|....kk....',
  ink: '...kkkk...|...kppk...|..kkddkk..|.kdbDDDDk.|kdbDDDDDDk|kDDDkDDkDk|kDDDDDDDDk|kDDDkkDDDk|.kDDDDDDk.|..kkkkkk..'
}); Object.assign(IPAL, { P: '#a06ae8', L: '#d8b4ff', D: '#6a3fa8' });
const ICV = {}, ICU = {};
function plotIcons() { for (const n in ICONS) { const c = document.createElement('canvas'); c.width = c.height = 10; const x = c.getContext('2d'); ICONS[n].split('|').forEach((r, j) => [...r].forEach((q, i) => { if (IPAL[q]) { x.fillStyle = IPAL[q]; x.fillRect(i, j, 1, 1); } })); ICV[n] = c; const b = document.createElement('canvas'); b.width = b.height = 60; const y = b.getContext('2d'); y.imageSmoothingEnabled = false; y.drawImage(c, 0, 0, 60, 60); ICU[n] = b.toDataURL(); } }
const ico = (n, s = 20) => `<img class="i" src="${ICU[n]}" width="${s}" height="${s}" alt="">`;
/* nine-slice pixel frames for panels and buttons */
function plotFrames() {
  const mk = (rows, pal) => { const c = document.createElement('canvas'); c.width = c.height = rows.length * 6; const x = c.getContext('2d'); rows.forEach((r, j) => [...r].forEach((q, i) => { if (pal[q]) { x.fillStyle = pal[q]; x.fillRect(i * 6, j * 6, 6, 6); } })); return `url(${c.toDataURL()})`; }, rs = document.documentElement.style;
  const f = ['..kkkkk..', '.kaaaaak.', 'kabbbbbak', 'kabcccbdk', 'kabcccbdk', 'kabcccbdk', 'kabbbbbdk', '.kadddsk.', '..kkkkk..'], g = ['.kkkkkkk.', 'kaaaaaaak', 'kabbbbbdk', 'kabbbbbdk', 'kabbbbbdk', 'kabbbbbdk', 'kabbbbbdk', 'kdddddddk', '.kkkkkkk.'];
  rs.setProperty('--frame', mk(f, { k: '#150d17', a: '#a3714a', b: '#6e4636', c: '#2a1c2a', d: '#50323a', s: '#50323a' }));
  rs.setProperty('--btn', mk(g, { k: '#150d17', a: '#8d6350', b: '#553844', d: '#3b2632' })); rs.setProperty('--btnon', mk(g, { k: '#150d17', a: '#ffc890', b: '#c95a38', d: '#8a3530' })); rs.setProperty('--slot', mk(g, { k: '#150d17', a: '#1b1220', b: '#231727', d: '#4a3140' }));
}
/* blueprint thumbnails: the real building mesh, drawn in software on squared paper */
const BPC = {};
/* a creature's portrait uses the same drawing, on a dark ground */
function blueprint(k, dark, tint) {
  const key = tint === undefined ? k : k + tint, tc = tint !== undefined && [tint >> 16, tint >> 8 & 255, tint & 255].map(q => q / 255); if (BPC[key]) return BPC[key]; const c = document.createElement('canvas'), S = 48; c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = dark ? '#3a3350' : '#28486a'; x.fillRect(0, 0, S, S); x.fillStyle = dark ? '#453d5e' : '#35597c'; for (let i = 3; i < S; i += 6) { x.fillRect(i, 0, 1, S); x.fillRect(0, i, S, 1); }
  const T = [], put = (n, ox = 0, oz = 0) => { const m = MODELS[n]; if (!m) return; const d = m.data; for (let i = 0; i < d.length; i += 30) { const p = [0, 10, 20].map(o => { const X = d[i + o] + ox, Y = d[i + o + 1], Z = d[i + o + 2] + oz, a = .62, u = X * Math.cos(a) - Z * Math.sin(a), w = X * Math.sin(a) + Z * Math.cos(a); return [u, Y * .84 - w * .5, w * .84 + Y * .5]; }); const n3 = [d[i + 3], d[i + 4], d[i + 5]], l = .5 + .5 * Math.max(0, n3[0] * .55 + n3[1] * .7 + n3[2] * .45); T.push({ p, z: (p[0][2] + p[1][2] + p[2][2]) / 3, c: [6, 7, 8].map(o => Math.min(255, (tc && d[i + 9] === 9 ? tc[o - 6] : dark ? d[i + o] * .8 + .16 : d[i + o]) * l * (dark ? 360 : 285)) | 0) }); } };
  if (k === 'road') for (let i = 0; i < 3; i++) put('plank', 0, i - 1); else if (k === 'wall') for (let i = -1; i < 2; i++) put('wall', i); else if (k === 'raze') { put('ruin'); } else put(k); if (k === 'farm') for (let i = 0; i < 12; i++) put('crop', -2 + i % 4 * 1.2, -1 + (i >> 2) * 1.2);
  let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const t of T) for (const p of t.p) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); e = Math.min(e, p[1]); f = Math.max(f, p[1]); } const s = (S - 8) / Math.max(b - a, f - e), ox = S / 2 - (a + b) / 2 * s, oy = S / 2 + (e + f) / 2 * s; T.sort((p, q) => p.z - q.z);
  for (const t of T) { x.fillStyle = x.strokeStyle = `rgb(${t.c})`; x.lineWidth = .5; x.beginPath(); t.p.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](ox + p[0] * s, oy - p[1] * s)); x.closePath(); x.fill(); x.stroke(); } return BPC[key] = c.toDataURL();
}
