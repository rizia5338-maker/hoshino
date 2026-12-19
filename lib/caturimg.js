// Render papan catur dari FEN -> Buffer PNG. 100% Node bawaan (zlib), tanpa sharp/canvas/font.
// Bidak digambar sebagai vektor lalu di-rasterisasi dengan anti-alias.
import zlib from 'node:zlib'

const K = 72 // ukuran kotak (px)
const M = 28 // margin koordinat
const W = K * 8 + M * 2
const SS = 4 // supersampling

const TERANG = [240, 217, 181]
const GELAP = [181, 136, 99]
const LATAR = [43, 43, 43]
const TEKS = [216, 216, 216]
const SOROT = [255, 213, 74]

// ---------- bidak (kotak 45x45) ----------
const BIDAK = {
  p: { c: [[22.5, 14, 6]], p: ['M14 36 C14 27 18 23 22.5 20 C27 23 31 27 31 36 Z', 'M11.5 36 H33.5 V40 H11.5 Z'] },
  r: {
    p: ['M11 40 V36 H34 V40 Z', 'M13.5 36 V31 H31.5 V36 Z', 'M15.5 31 V17 H29.5 V31 Z', 'M11 17 V9 H15.5 V12 H19.5 V9 H25.5 V12 H29.5 V9 H34 V17 Z'],
    l: [[15.5, 17, 29.5, 17, 1.2], [15.5, 31, 29.5, 31, 1.2]],
  },
  n: { p: ['M11 40 C11 31 13 25 18 21 C15 20 13 18 12 15 L21 6 L22 2 L25 5 C33 7 39 16 39 40 Z'], c: [], d: [[21, 13, 1.6]], l: [[12.5, 17, 17, 18, 1.1]] },
  b: {
    c: [[22.5, 10.5, 3.4]],
    p: ['M11 40 C11 37 15 37 16.5 35 H28.5 C30 37 34 37 34 40 Z', 'M15.5 35 C14 28 15.5 23 22.5 15 C29.5 23 31 28 29.5 35 Z'],
    l: [[19, 24, 26, 17, 1.6], [22.5, 20, 22.5, 29, 1.6]],
  },
  q: {
    c: [[9, 12.5, 2.4], [17.5, 9.5, 2.4], [22.5, 8.5, 2.4], [27.5, 9.5, 2.4], [36, 12.5, 2.4]],
    p: ['M10 40 V36 L12 33 H33 L35 36 V40 Z', 'M12 33 L9 14 L16 24 L18 12 L22.5 24 L27 12 L29 24 L36 14 L33 33 Z'],
    l: [[12, 33, 33, 33, 1.1]],
  },
  k: {
    p: ['M21 3 H24 V6 H27.5 V9 H24 V13 H21 V9 H17.5 V6 H21 Z', 'M20 19 H25 V12 H20 Z', 'M11 40 V36 L13 33 C9 27 10 19 22.5 19 C35 19 36 27 32 33 L34 36 V40 Z'],
    l: [[13, 33, 32, 33, 1.1]],
  },
}

// ---------- rasterisasi ----------
function jalur(d) {
  const tok = d.match(/[A-Za-z]|-?\d*\.?\d+/g)
  const polys = []
  let cur = [], i = 0, x = 0, y = 0, cmd = ''
  const n = () => +tok[i++]
  const kurva = (x0, y0, x1, y1, x2, y2, x3, y3) => {
    for (let t = 1; t <= 14; t++) {
      const u = t / 14, v = 1 - u
      cur.push([v * v * v * x0 + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3, v * v * v * y0 + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3])
    }
  }
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++]
    const rel = cmd === cmd.toLowerCase()
    const C = cmd.toUpperCase()
    if (C === 'Z') { if (cur.length) polys.push(cur); cur = []; continue }
    if (C === 'M') { if (cur.length) polys.push(cur); cur = []; const a = n(), b = n(); x = rel ? x + a : a; y = rel ? y + b : b; cur.push([x, y]); cmd = rel ? 'l' : 'L' }
    else if (C === 'L') { const a = n(), b = n(); x = rel ? x + a : a; y = rel ? y + b : b; cur.push([x, y]) }
    else if (C === 'H') { const a = n(); x = rel ? x + a : a; cur.push([x, y]) }
    else if (C === 'V') { const a = n(); y = rel ? y + a : a; cur.push([x, y]) }
    else if (C === 'C') {
      const p = [n(), n(), n(), n(), n(), n()]
      const o = rel ? [x, y, x, y, x, y] : [0, 0, 0, 0, 0, 0]
      const [x1, y1, x2, y2, x3, y3] = p.map((v, k) => v + o[k])
      kurva(x, y, x1, y1, x2, y2, x3, y3); x = x3; y = y3
    }
  }
  if (cur.length) polys.push(cur)
  return polys
}
const lingkaran = (cx, cy, r) => [Array.from({ length: 28 }, (_, k) => [cx + r * Math.cos((k / 28) * 2 * Math.PI), cy + r * Math.sin((k / 28) * 2 * Math.PI)])]
function garis(x1, y1, x2, y2, w) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1
  const nx = (-dy / L) * (w / 2), ny = (dx / L) * (w / 2)
  return [[[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]]]
}

// Isi poligon (nonzero) pada grid boolean G x G (G = K*SS), koordinat dari 45 -> G
function isi(polys, G) {
  const g = new Uint8Array(G * G)
  const sk = G / 45
  const tepi = []
  for (const p of polys) for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length]
    if (a[1] !== b[1]) tepi.push([a[0] * sk, a[1] * sk, b[0] * sk, b[1] * sk])
  }
  for (let r = 0; r < G; r++) {
    const yc = r + 0.5
    const xs = []
    for (const [x1, y1, x2, y2] of tepi) {
      if ((y1 <= yc && y2 > yc) || (y2 <= yc && y1 > yc)) xs.push([x1 + ((yc - y1) / (y2 - y1)) * (x2 - x1), y2 > y1 ? 1 : -1])
    }
    xs.sort((a, b) => a[0] - b[0])
    let w = 0
    for (let k = 0; k < xs.length - 1; k++) {
      w += xs[k][1]
      if (w !== 0) {
        const a = Math.max(0, Math.round(xs[k][0] - 0.5)), b = Math.min(G, Math.round(xs[k + 1][0] - 0.5))
        for (let c = a; c < b; c++) g[r * G + c] = 1
      }
    }
  }
  return g
}

function lebarkan(g, G, R) {
  // dilasi lingkaran radius R (subpixel)
  const pref = (row) => { const p = new Int32Array(G + 1); for (let c = 0; c < G; c++) p[c + 1] = p[c] + g[row * G + c]; return p }
  const P = Array.from({ length: G }, (_, r) => pref(r))
  const out = new Uint8Array(G * G)
  for (let dy = -R; dy <= R; dy++) {
    const e = Math.floor(Math.sqrt(R * R - dy * dy))
    for (let r = 0; r < G; r++) {
      const rr = r + dy
      if (rr < 0 || rr >= G) continue
      const p = P[rr]
      for (let c = 0; c < G; c++) {
        if (out[r * G + c]) continue
        const a = Math.max(0, c - e), b = Math.min(G, c + e + 1)
        if (p[b] - p[a] > 0) out[r * G + c] = 1
      }
    }
  }
  return out
}

const turun = (g, G) => {
  const out = new Float32Array(K * K)
  for (let r = 0; r < K; r++) for (let c = 0; c < K; c++) {
    let s = 0
    for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) s += g[(r * SS + y) * G + c * SS + x]
    out[r * K + c] = s / (SS * SS)
  }
  return out
}

const cache = {}
function topeng(jenis) {
  if (cache[jenis]) return cache[jenis]
  const def = BIDAK[jenis], G = K * SS
  const badan = [], detail = []
  for (const d of def.p || []) badan.push(...jalur(d))
  for (const [cx, cy, r] of def.c || []) badan.push(...lingkaran(cx, cy, r))
  for (const l of def.l || []) detail.push(...garis(...l))
  for (const [cx, cy, r] of def.d || []) detail.push(...lingkaran(cx, cy, r))
  const gb = isi(badan, G)
  const t = {
    isi: turun(gb, G),
    garis: turun(lebarkan(gb, G, Math.round(SS * 1.6)), G),
    detail: detail.length ? turun(isi(detail, G), G) : null,
  }
  return (cache[jenis] = t)
}

// ---------- font bitmap 5x7 untuk koordinat ----------
const FONT = {
  1: '..#..|.##..|..#..|..#..|..#..|..#..|.###.', 2: '.###.|#...#|....#|...#.|..#..|.#...|#####',
  3: '.###.|#...#|....#|..##.|....#|#...#|.###.', 4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
  5: '#####|#....|####.|....#|....#|#...#|.###.', 6: '..##.|.#...|#....|####.|#...#|#...#|.###.',
  7: '#####|....#|...#.|..#..|.#...|.#...|.#...', 8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.',
  a: '.....|.....|.###.|....#|.####|#...#|.####', b: '#....|#....|####.|#...#|#...#|#...#|####.',
  c: '.....|.....|.###.|#....|#....|#...#|.###.', d: '....#|....#|.####|#...#|#...#|#...#|.####',
  e: '.....|.....|.###.|#...#|#####|#....|.###.', f: '..##.|.#...|####.|.#...|.#...|.#...|.#...',
  g: '.....|.####|#...#|#...#|.####|....#|.###.', h: '#....|#....|####.|#...#|#...#|#...#|#...#',
}

// ---------- PNG ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc32 = (buf) => { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
function chunk(tipe, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(tipe), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function kePng(rgb, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))])
}

// ---------- papan ----------
function bacaFen(fen) {
  const rows = []
  for (const baris of fen.split(' ')[0].split('/')) {
    const r = []
    for (const c of baris) { if (/\d/.test(c)) for (let i = 0; i < +c; i++) r.push(null); else r.push(c) }
    rows.push(r)
  }
  return rows
}

/**
 * papanPng(fen, { balik, tandai })
 *  balik : true = sudut pandang hitam (default: ikut giliran di FEN)
 *  tandai: ['e2','e4'] kotak yang disorot (langkah terakhir)
 */
export function papanPng(fen, { balik, tandai = [] } = {}) {
  const papan = bacaFen(fen)
  const flip = balik ?? fen.split(' ')[1] === 'b'
  const img = Buffer.alloc(W * W * 3)
  const tulis = (x, y, [r, g, b], a = 1) => {
    if (x < 0 || y < 0 || x >= W || y >= W) return
    const o = (y * W + x) * 3
    img[o] = img[o] * (1 - a) + r * a; img[o + 1] = img[o + 1] * (1 - a) + g * a; img[o + 2] = img[o + 2] * (1 - a) + b * a
  }
  for (let i = 0; i < W * W; i++) { img[i * 3] = LATAR[0]; img[i * 3 + 1] = LATAR[1]; img[i * 3 + 2] = LATAR[2] }

  for (let br = 0; br < 8; br++) for (let kl = 0; kl < 8; kl++) {
    const rr = flip ? 7 - br : br, cc = flip ? 7 - kl : kl
    const x0 = M + kl * K, y0 = M + br * K
    const warna = (br + kl) % 2 === 0 ? TERANG : GELAP
    const nama = 'abcdefgh'[cc] + (8 - rr)
    const sorot = tandai.includes(nama)
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { tulis(x0 + x, y0 + y, warna); if (sorot) tulis(x0 + x, y0 + y, SOROT, 0.5) }
    const ch = papan[rr]?.[cc]
    if (!ch) continue
    const putih = ch === ch.toUpperCase()
    const t = topeng(ch.toLowerCase())
    const cIsi = putih ? [253, 253, 253] : [38, 38, 38]
    const cGaris = putih ? [20, 20, 20] : [0, 0, 0]
    const cDetail = putih ? [20, 20, 20] : [230, 230, 230]
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) {
      const i = y * K + x
      if (t.garis[i] > 0) tulis(x0 + x, y0 + y, cGaris, t.garis[i])
      if (t.isi[i] > 0) tulis(x0 + x, y0 + y, cIsi, t.isi[i])
      if (t.detail && t.detail[i] > 0) tulis(x0 + x, y0 + y, cDetail, t.detail[i] * (t.isi[i] > 0 ? 1 : 0))
    }
  }

  const huruf = (ch, cx, cy) => {
    const g = FONT[ch].split('|'), S = 2
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '#') for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) tulis(cx - 5 + c * S + a, cy - 7 + r * S + b, TEKS)
  }
  for (let i = 0; i < 8; i++) {
    const h = 'abcdefgh'[flip ? 7 - i : i], a = String(flip ? i + 1 : 8 - i)
    huruf(h, M + i * K + K / 2, W - 7); huruf(h, M + i * K + K / 2, 21)
    huruf(a, 14, M + i * K + K / 2 + 1); huruf(a, W - 14, M + i * K + K / 2 + 1)
  }
  return kePng(img, W, W)
}