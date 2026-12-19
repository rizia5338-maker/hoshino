// Gambar papan TicTacToe & Wordle bergaya Lichess. Membaca pesan teks game lalu menggantinya dengan gambar.
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let kv = null
async function kanvas() {
  if (kv) return kv
  kv = await import('@napi-rs/canvas')
  try { kv.GlobalFonts.registerFromPath(path.join(ROOT, 'fonts', 'DejaVuSans.ttf'), 'DejaVu Sans') } catch {}
  return kv
}
const F = (px, tebal = false) => `${tebal ? 'bold ' : ''}${px}px "DejaVu Sans", sans-serif`
const LATAR = '#161512'
const PANEL = '#262421'
const TERANG = '#f0d9b5'
const GELAP = '#b58863'

// ---------- Tic Tac Toe ----------
const GARIS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const SEL = /❌|⭕|[1-9]\uFE0F?\u20E3/gu

function bacaTTT(teks) {
  const baris = []
  const sisa = []
  for (const l of teks.split('\n')) {
    const t = l.trim()
    const c = t.match(SEL)
    if (c && c.length === 3 && t.replace(SEL, '') === '') baris.push(c)
    else sisa.push(l)
  }
  if (baris.length !== 3) return null
  const sel = baris.flat().map((c) => (c === '❌' ? 'X' : c === '⭕' ? 'O' : c[0]))
  const menang = GARIS.find(([a, b, c]) => (sel[a] === 'X' || sel[a] === 'O') && sel[a] === sel[b] && sel[a] === sel[c]) || []
  return { sel, menang, caption: sisa.join('\n').replace(/\n{3,}/g, '\n\n').trim() }
}

async function gambarTTT({ sel, menang }) {
  const { createCanvas } = await kanvas()
  const C = 170
  const PAD = 90
  const S = C * 3 + PAD * 2
  const cv = createCanvas(S, S)
  const x = cv.getContext('2d')
  x.fillStyle = LATAR
  x.fillRect(0, 0, S, S)
  for (let i = 0; i < 9; i++) {
    const r = Math.floor(i / 3)
    const c = i % 3
    const px = PAD + c * C
    const py = PAD + r * C
    const terang = (r + c) % 2 === 0
    x.fillStyle = terang ? TERANG : GELAP
    x.fillRect(px, py, C, C)
    if (menang.includes(i)) {
      x.fillStyle = 'rgba(155, 199, 0, 0.5)'
      x.fillRect(px, py, C, C)
    }
    const cx = px + C / 2
    const cy = py + C / 2
    x.lineCap = 'round'
    if (sel[i] === 'X') {
      x.strokeStyle = '#ca3431'
      x.lineWidth = 18
      x.beginPath(); x.moveTo(cx - 48, cy - 48); x.lineTo(cx + 48, cy + 48)
      x.moveTo(cx + 48, cy - 48); x.lineTo(cx - 48, cy + 48); x.stroke()
    } else if (sel[i] === 'O') {
      x.strokeStyle = '#1baca6'
      x.lineWidth = 18
      x.beginPath(); x.arc(cx, cy, 50, 0, Math.PI * 2); x.stroke()
    } else {
      x.globalAlpha = 0.4
      x.fillStyle = terang ? GELAP : TERANG
      x.font = F(56, true)
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillText(sel[i], cx, cy + 3)
      x.globalAlpha = 1
    }
  }
  return cv.toBuffer('image/png')
}

// ---------- Wordle ----------
function bacaWordle(teks) {
  const baris = []
  const sisa = []
  for (const l of teks.split('\n')) {
    const m = l.match(/^\s*((?:(?:🟩|🟨|⬛)\uFE0F?){5})\s+((?:\S\s){4}\S)\s*$/u)
    if (m) {
      const st = m[1].match(/🟩|🟨|⬛/gu).map((e) => (e === '🟩' ? 'g' : e === '🟨' ? 'y' : 'x'))
      baris.push({ st, huruf: m[2].replace(/\s/g, '') })
    } else sisa.push(l)
  }
  if (!baris.length) return null
  return { baris, caption: sisa.join('\n').replace(/\n{3,}/g, '\n\n').trim() }
}

async function gambarWordle({ baris }) {
  const { createCanvas } = await kanvas()
  const T = 96
  const G = 10
  const PAD = 80
  const BAR = Math.max(6, baris.length)
  const dalam = 5 * T + 4 * G
  const H = BAR * T + (BAR - 1) * G + PAD * 2
  const W = Math.max(dalam + PAD * 2, Math.round(H * 0.85))
  const OX = Math.round((W - dalam) / 2)
  const cv = createCanvas(W, H)
  const x = cv.getContext('2d')
  x.fillStyle = LATAR
  x.fillRect(0, 0, W, H)
  const WARNA = { g: '#629924', y: '#c8a43a', x: '#3c3a37' }
  for (let r = 0; r < BAR; r++) {
    for (let c = 0; c < 5; c++) {
      const px = OX + c * (T + G)
      const py = PAD + r * (T + G)
      const b = baris[r]
      x.beginPath()
      x.roundRect(px, py, T, T, 10)
      if (b) {
        x.fillStyle = WARNA[b.st[c]]
        x.fill()
        x.fillStyle = '#ffffff'
        x.font = F(50, true)
        x.textAlign = 'center'
        x.textBaseline = 'middle'
        x.fillText(b.huruf[c], px + T / 2, py + T / 2 + 3)
      } else {
        x.fillStyle = PANEL
        x.fill()
        x.lineWidth = 3
        x.strokeStyle = '#4a4744'
        x.stroke()
      }
    }
  }
  return cv.toBuffer('image/png')
}

// ---------- Ular Tangga ----------
const UT_TANGGA = { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 }
const UT_ULAR = { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78 }
const UT_IKON = ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠']
const UT_WARNA = ['#ca3431', '#3b82f6', '#629924', '#f7c631', '#8e44ad', '#e58f2a']
const RE_POS = /^\s*(🔴|🔵|🟢|🟡|🟣|🟠)\s+(.+?)\s+[▓░]{10}\s+(\d+)\/100\s*$/u
const RE_AKHIR = /^\s*(🔴|🔵|🟢|🟡|🟣|🟠)\s+(.+?)\s+—\s+kotak\s+(\d+)\s*$/u

function bacaUT(teks) {
  const pemain = []
  const sisa = []
  for (const l of teks.split('\n')) {
    const m = l.match(RE_POS) || l.match(RE_AKHIR)
    if (m) pemain.push({ warna: UT_IKON.indexOf(m[1]), nama: m[2], pos: +m[3] })
    else sisa.push(l)
  }
  if (!pemain.length) return null
  const caption = sisa.join('\n').replace(/\*Hasil akhir\*\n?/, '').replace(/\n{3,}/g, '\n\n').trim()
  return { pemain, caption }
}

async function gambarUT({ pemain }) {
  const { createCanvas } = await kanvas()
  const SQ = 70
  const PAD = 44
  const B = SQ * 10
  const W = B + PAD * 2
  const baris = Math.ceil(pemain.length / 3)
  const H = W + 16 + baris * 40
  const cv = createCanvas(W, H)
  const x = cv.getContext('2d')
  x.fillStyle = LATAR
  x.fillRect(0, 0, W, H)

  const sel = (p) => {
    const i = p - 1
    const r = Math.floor(i / 10)
    let c = i % 10
    if (r % 2) c = 9 - c
    return { r, c }
  }
  const tengah = (p) => {
    const { r, c } = sel(p)
    return [PAD + c * SQ + SQ / 2, PAD + (9 - r) * SQ + SQ / 2]
  }

  // petak + nomor
  for (let p = 1; p <= 100; p++) {
    const { r, c } = sel(p)
    const px = PAD + c * SQ
    const py = PAD + (9 - r) * SQ
    const terang = (r + c) % 2 === 1
    x.fillStyle = terang ? TERANG : GELAP
    x.fillRect(px, py, SQ, SQ)
    if (p === 100) {
      x.fillStyle = 'rgba(155, 199, 0, 0.45)'
      x.fillRect(px, py, SQ, SQ)
    }
    x.fillStyle = terang ? GELAP : TERANG
    x.font = F(13, true)
    x.textAlign = 'left'
    x.textBaseline = 'top'
    x.fillText(String(p), px + 5, py + 4)
  }

  // tangga
  x.lineCap = 'round'
  for (const [a, b] of Object.entries(UT_TANGGA)) {
    const [x1, y1] = tengah(+a)
    const [x2, y2] = tengah(+b)
    const len = Math.hypot(x2 - x1, y2 - y1)
    const nx = (-(y2 - y1) / len) * 9
    const ny = ((x2 - x1) / len) * 9
    x.globalAlpha = 0.95
    x.strokeStyle = '#a8742f'
    x.lineWidth = 5
    const n = Math.max(2, Math.floor(len / 24))
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1)
      const mx = x1 + (x2 - x1) * t
      const my = y1 + (y2 - y1) * t
      x.beginPath(); x.moveTo(mx - nx, my - ny); x.lineTo(mx + nx, my + ny); x.stroke()
    }
    x.strokeStyle = '#6b4220'
    x.lineWidth = 7
    for (const s of [-1, 1]) {
      x.beginPath(); x.moveTo(x1 + nx * s, y1 + ny * s); x.lineTo(x2 + nx * s, y2 + ny * s); x.stroke()
    }
    x.globalAlpha = 1
  }

  // ular
  const warnaUlar = ['#2e8b57', '#c0392b', '#8e44ad', '#d68910']
  let u = 0
  for (const [a, b] of Object.entries(UT_ULAR)) {
    const [hx, hy] = tengah(+a)
    const [tx, ty] = tengah(+b)
    const len = Math.hypot(tx - hx, ty - hy)
    const px = -(ty - hy) / len
    const py = (tx - hx) / len
    const titik = []
    for (let k = 0; k <= 40; k++) {
      const t = k / 40
      const off = Math.sin(t * Math.PI * 3) * 14
      titik.push([hx + (tx - hx) * t + px * off, hy + (ty - hy) * t + py * off])
    }
    const warna = warnaUlar[u++ % warnaUlar.length]
    for (const [lebar, w] of [[15, 'rgba(0,0,0,0.45)'], [10, warna]]) {
      x.strokeStyle = w
      x.lineWidth = lebar
      x.beginPath()
      titik.forEach(([qx, qy], k) => (k ? x.lineTo(qx, qy) : x.moveTo(qx, qy)))
      x.stroke()
    }
    x.fillStyle = warna
    x.beginPath(); x.arc(hx, hy, 12, 0, Math.PI * 2); x.fill()
    x.fillStyle = '#ffffff'
    for (const s of [-1, 1]) {
      x.beginPath(); x.arc(hx + px * 5 * s, hy + py * 5 * s - 2, 3, 0, Math.PI * 2); x.fill()
    }
  }

  // pion
  const grup = {}
  pemain.forEach((p) => { if (p.pos >= 1) (grup[p.pos] ||= []).push(p) })
  for (const [pos, arr] of Object.entries(grup)) {
    const [cx, cy] = tengah(+pos)
    arr.forEach((p, i) => {
      const kol = Math.min(arr.length, 3)
      const brs = Math.ceil(arr.length / 3)
      const ox = ((i % 3) - (kol - 1) / 2) * 20
      const oy = (Math.floor(i / 3) - (brs - 1) / 2) * 20 + 8
      x.beginPath(); x.arc(cx + ox, cy + oy, 11, 0, Math.PI * 2)
      x.fillStyle = UT_WARNA[p.warna] || '#888888'
      x.fill()
      x.lineWidth = 3
      x.strokeStyle = '#ffffff'
      x.stroke()
    })
  }

  // legenda
  const lebarKol = B / 3
  pemain.forEach((p, i) => {
    const lx = PAD + (i % 3) * lebarKol
    const ly = W + 8 + Math.floor(i / 3) * 40 + 18
    x.beginPath(); x.arc(lx + 10, ly, 10, 0, Math.PI * 2)
    x.fillStyle = UT_WARNA[p.warna] || '#888888'
    x.fill()
    x.lineWidth = 2
    x.strokeStyle = '#ffffff'
    x.stroke()
    x.textBaseline = 'middle'
    x.font = F(16)
    x.textAlign = 'left'
    let nm = String(p.nama)
    while (nm.length > 1 && x.measureText(nm).width > lebarKol - 90) nm = nm.slice(0, -2) + '…'
    x.fillStyle = '#ffffff'
    x.fillText(nm, lx + 28, ly)
    x.font = F(16, true)
    x.textAlign = 'right'
    x.fillStyle = '#bababa'
    x.fillText(p.pos ? String(p.pos) : 'start', lx + lebarKol - 12, ly)
  })
  return cv.toBuffer('image/jpeg', 88)
}

// ---------- Ular Tangga gaya Ludo King ----------
async function gambarUTLudo({ pemain }) {
  const { createCanvas } = await kanvas()
  const SQ = 72
  const PAD = 40
  const HDR = 76
  const B = SQ * 10
  const W = B + PAD * 2
  const baris = Math.ceil(pemain.length / 3)
  const H = HDR + B + 14 + 30 + baris * 56
  const cv = createCanvas(W, H)
  const x = cv.getContext('2d')

  // latar ungu
  const bg = x.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#4b2fa0')
  bg.addColorStop(1, '#1a1148')
  x.fillStyle = bg
  x.fillRect(0, 0, W, H)

  // judul
  const pl = x.createLinearGradient(0, 14, 0, 62)
  pl.addColorStop(0, '#d9a05b')
  pl.addColorStop(1, '#8a5a2b')
  x.fillStyle = pl
  x.beginPath(); x.roundRect(W / 2 - 190, 14, 380, 50, 14); x.fill()
  x.lineWidth = 3; x.strokeStyle = '#5a3817'; x.stroke()
  x.font = F(30, true)
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.lineWidth = 5; x.strokeStyle = '#5a3817'
  x.strokeText('ULAR TANGGA', W / 2, 40)
  x.fillStyle = '#ffe27a'
  x.fillText('ULAR TANGGA', W / 2, 40)

  // bingkai kayu
  const kayu = x.createLinearGradient(0, HDR - 14, 0, HDR + B + 14)
  kayu.addColorStop(0, '#c98f4f')
  kayu.addColorStop(1, '#7a4a1e')
  x.save()
  x.shadowColor = 'rgba(0,0,0,0.5)'
  x.shadowBlur = 18
  x.shadowOffsetY = 6
  x.fillStyle = kayu
  x.beginPath(); x.roundRect(PAD - 14, HDR - 14, B + 28, B + 28, 20); x.fill()
  x.restore()
  x.lineWidth = 3; x.strokeStyle = '#4a2c10'
  x.beginPath(); x.roundRect(PAD - 14, HDR - 14, B + 28, B + 28, 20); x.stroke()

  const sel = (p) => {
    const i = p - 1
    const r = Math.floor(i / 10)
    let c = i % 10
    if (r % 2) c = 9 - c
    return { r, c }
  }
  const tengah = (p) => {
    const { r, c } = sel(p)
    return [PAD + c * SQ + SQ / 2, HDR + (9 - r) * SQ + SQ / 2]
  }

  // petak berwarna
  const PAL = ['#ffb3c1', '#a5d8ff', '#b2f2bb', '#ffe58f']
  for (let p = 1; p <= 100; p++) {
    const { r, c } = sel(p)
    const px = PAD + c * SQ
    const py = HDR + (9 - r) * SQ
    x.beginPath(); x.roundRect(px + 2, py + 2, SQ - 4, SQ - 4, 9)
    if (p === 100) {
      const g = x.createLinearGradient(px, py, px + SQ, py + SQ)
      g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#e0a020')
      x.fillStyle = g
    } else {
      x.fillStyle = PAL[(c + r * 2) % 4]
    }
    x.fill()
    x.lineWidth = 2; x.strokeStyle = 'rgba(0,0,0,0.2)'; x.stroke()
    x.textAlign = 'left'; x.textBaseline = 'top'
    x.font = F(15, true)
    x.fillStyle = 'rgba(70,40,20,0.8)'
    x.fillText(String(p), px + 8, py + 7)
  }
  // bintang di kotak 100
  {
    const [sx, sy] = tengah(100)
    x.beginPath()
    for (let k = 0; k < 10; k++) {
      const rad = k % 2 ? 8 : 18
      const a = -Math.PI / 2 + (k * Math.PI) / 5
      x.lineTo(sx + Math.cos(a) * rad, sy + 6 + Math.sin(a) * rad)
    }
    x.closePath()
    x.fillStyle = '#fff6c9'; x.fill()
    x.lineWidth = 2; x.strokeStyle = '#a86a00'; x.stroke()
  }
  // label start
  {
    const [sx, sy] = tengah(1)
    x.textAlign = 'center'; x.textBaseline = 'middle'
    x.font = F(11, true)
    x.fillStyle = 'rgba(70,40,20,0.75)'
    x.fillText('START', sx, sy + 24)
  }

  // tangga kayu
  x.lineCap = 'round'
  for (const [a, b] of Object.entries(UT_TANGGA)) {
    const [x1, y1] = tengah(+a)
    const [x2, y2] = tengah(+b)
    const len = Math.hypot(x2 - x1, y2 - y1)
    const nx = (-(y2 - y1) / len) * 11
    const ny = ((x2 - x1) / len) * 11
    const garis = (ox, oy, lebar, warna) => {
      x.strokeStyle = warna; x.lineWidth = lebar
      x.beginPath(); x.moveTo(x1 + ox, y1 + oy); x.lineTo(x2 + ox, y2 + oy); x.stroke()
    }
    const n = Math.max(2, Math.floor(len / 22))
    // bayangan
    x.globalAlpha = 0.3
    for (const s of [-1, 1]) garis(nx * s + 3, ny * s + 5, 8, '#000000')
    x.globalAlpha = 1
    // anak tangga
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1)
      const mx = x1 + (x2 - x1) * t
      const my = y1 + (y2 - y1) * t
      x.strokeStyle = '#8a4f1d'; x.lineWidth = 6
      x.beginPath(); x.moveTo(mx - nx, my - ny); x.lineTo(mx + nx, my + ny); x.stroke()
      x.strokeStyle = '#d99a5b'; x.lineWidth = 2
      x.beginPath(); x.moveTo(mx - nx, my - ny - 1); x.lineTo(mx + nx, my + ny - 1); x.stroke()
    }
    // sisi tangga
    for (const s of [-1, 1]) {
      garis(nx * s, ny * s, 8, '#6b3b12')
      garis(nx * s, ny * s - 1, 3, '#d99a5b')
    }
  }

  // ular
  const WARNA_ULAR = [
    ['#2fbf71', '#a4f0c4'], ['#e74c3c', '#ffb3a8'], ['#8e44ad', '#d9b3ec'], ['#f39c12', '#ffe0a3'],
  ]
  let u = 0
  for (const [a, b] of Object.entries(UT_ULAR)) {
    const [hx, hy] = tengah(+a)
    const [tx, ty] = tengah(+b)
    const len = Math.hypot(tx - hx, ty - hy)
    const px = -(ty - hy) / len
    const py = (tx - hx) / len
    const N = 60
    const pts = []
    for (let k = 0; k <= N; k++) {
      const t = k / N
      const off = Math.sin(t * Math.PI * 3) * 16
      pts.push({ x: hx + (tx - hx) * t + px * off, y: hy + (ty - hy) * t + py * off, r: 14 * (1 - t) + 4 * t })
    }
    const [warna, terang] = WARNA_ULAR[u++ % WARNA_ULAR.length]
    // bayangan
    x.fillStyle = 'rgba(0,0,0,0.3)'
    for (const q of pts) { x.beginPath(); x.arc(q.x + 3, q.y + 5, q.r + 1, 0, Math.PI * 2); x.fill() }
    // garis tepi
    x.fillStyle = 'rgba(20,20,20,0.85)'
    for (let k = N; k >= 0; k--) { const q = pts[k]; x.beginPath(); x.arc(q.x, q.y, q.r + 2, 0, Math.PI * 2); x.fill() }
    // badan belang (dari ekor ke kepala)
    for (let k = N; k >= 0; k--) {
      const q = pts[k]
      x.fillStyle = Math.floor(k / 4) % 2 ? warna : terang
      x.beginPath(); x.arc(q.x, q.y, q.r, 0, Math.PI * 2); x.fill()
    }
    // lidah
    const p3 = pts[3]
    const dx = hx - p3.x
    const dy = hy - p3.y
    const dl = Math.hypot(dx, dy) || 1
    const ux = dx / dl
    const uy = dy / dl
    const lx = hx + ux * 20
    const ly = hy + uy * 20
    x.strokeStyle = '#e11d48'; x.lineWidth = 3
    x.beginPath(); x.moveTo(hx + ux * 12, hy + uy * 12); x.lineTo(lx, ly)
    x.moveTo(lx, ly); x.lineTo(lx + ux * 7 - uy * 5, ly + uy * 7 + ux * 5)
    x.moveTo(lx, ly); x.lineTo(lx + ux * 7 + uy * 5, ly + uy * 7 - ux * 5)
    x.stroke()
    // kepala
    x.fillStyle = 'rgba(20,20,20,0.85)'
    x.beginPath(); x.arc(hx, hy, 17, 0, Math.PI * 2); x.fill()
    x.fillStyle = warna
    x.beginPath(); x.arc(hx, hy, 15, 0, Math.PI * 2); x.fill()
    // mata
    for (const s of [-1, 1]) {
      const ex = hx + px * 6 * s + ux * 3
      const ey = hy + py * 6 * s + uy * 3
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(ex, ey, 4.5, 0, Math.PI * 2); x.fill()
      x.fillStyle = '#111111'; x.beginPath(); x.arc(ex + ux * 1.5, ey + uy * 1.5, 2.2, 0, Math.PI * 2); x.fill()
    }
  }

  // pion mengkilap
  const pion = (cx, cy, warna) => {
    x.fillStyle = 'rgba(0,0,0,0.35)'
    x.beginPath(); x.ellipse(cx, cy + 13, 12, 4, 0, 0, Math.PI * 2); x.fill()
    const tubuh = () => {
      x.beginPath()
      x.moveTo(cx - 12, cy + 12)
      x.quadraticCurveTo(cx - 10, cy - 2, cx - 4, cy - 4)
      x.lineTo(cx + 4, cy - 4)
      x.quadraticCurveTo(cx + 10, cy - 2, cx + 12, cy + 12)
      x.closePath()
    }
    tubuh(); x.fillStyle = warna; x.fill()
    const sh = x.createLinearGradient(cx - 12, 0, cx + 12, 0)
    sh.addColorStop(0, 'rgba(255,255,255,0.45)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.35)')
    tubuh(); x.fillStyle = sh; x.fill()
    x.lineWidth = 2.5; x.strokeStyle = '#ffffff'; tubuh(); x.stroke()
    x.beginPath(); x.arc(cx, cy - 11, 9, 0, Math.PI * 2)
    x.fillStyle = warna; x.fill()
    const hg = x.createRadialGradient(cx - 3, cy - 14, 1, cx, cy - 11, 10)
    hg.addColorStop(0, 'rgba(255,255,255,0.85)'); hg.addColorStop(0.5, 'rgba(255,255,255,0)'); hg.addColorStop(1, 'rgba(0,0,0,0.3)')
    x.beginPath(); x.arc(cx, cy - 11, 9, 0, Math.PI * 2); x.fillStyle = hg; x.fill()
    x.lineWidth = 2.5; x.strokeStyle = '#ffffff'
    x.beginPath(); x.arc(cx, cy - 11, 9, 0, Math.PI * 2); x.stroke()
  }

  const grup = {}
  pemain.forEach((p) => { if (p.pos >= 1) (grup[p.pos] ||= []).push(p) })
  for (const [pos, arr] of Object.entries(grup)) {
    const [cx, cy] = tengah(+pos)
    arr.forEach((p, i) => {
      const kol = Math.min(arr.length, 3)
      const brs = Math.ceil(arr.length / 3)
      const ox = ((i % 3) - (kol - 1) / 2) * 20
      const oy = (Math.floor(i / 3) - (brs - 1) / 2) * 16
      pion(cx + ox, cy + oy + 4, UT_WARNA[p.warna] || '#888888')
    })
  }

  // legenda pemain
  const kolW = B / 3
  pemain.forEach((p, i) => {
    const lx = PAD + (i % 3) * kolW
    const ly = HDR + B + 30 + Math.floor(i / 3) * 56
    x.beginPath(); x.roundRect(lx, ly, kolW - 10, 48, 12)
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fill()
    x.lineWidth = 3; x.strokeStyle = UT_WARNA[p.warna] || '#888888'; x.stroke()
    pion(lx + 26, ly + 30, UT_WARNA[p.warna] || '#888888')
    x.textAlign = 'left'; x.textBaseline = 'middle'
    x.font = F(17, true)
    let nm = String(p.nama)
    while (nm.length > 1 && x.measureText(nm).width > kolW - 100) nm = nm.slice(0, -2) + '…'
    x.fillStyle = '#ffffff'
    x.fillText(nm, lx + 52, ly + 17)
    x.font = F(14)
    x.fillStyle = '#ffe27a'
    x.fillText(p.pos ? `Kotak ${p.pos}` : 'Start', lx + 52, ly + 36)
  })

  return cv.toBuffer('image/jpeg', 90)
}

// ---------- Pembungkus ----------
const JENIS = {
  ttt: { awal: '❌⭕ *TIC TAC TOE*', baca: bacaTTT, gambar: gambarTTT },
  wordle: { awal: '🟩 *WORDLE*', baca: bacaWordle, gambar: gambarWordle },
  ulartangga: { cocok: (t) => /[▓░]{10}\s+\d+\/100/.test(t) || /—\s+kotak\s+\d+/.test(t), baca: bacaUT, gambar: gambarUTLudo },
}

async function cobaGambar(jenis, sock, chat, teks, mentions, quoted) {
  const J = JENIS[jenis]
  if (typeof teks !== 'string' || !(J.cocok ? J.cocok(teks) : teks.startsWith(J.awal))) return false
  try {
    const d = J.baca(teks)
    if (!d) return false
    const image = await J.gambar(d)
    await sock.sendMessage(chat, { image, caption: d.caption, mentions }, quoted ? { quoted } : undefined)
    return true
  } catch (e) {
    console.log(`✖ gambargame (${jenis}): ${e.message}, pakai teks`)
    return false
  }
}

const bungkusSock = (jenis, sock) =>
  new Proxy(sock, {
    get(t, k) {
      if (k === 'sendMessage') {
        return async (chat, isi, ...sisa) => {
          if (isi && (await cobaGambar(jenis, t, chat, isi.text, isi.mentions, sisa[0]?.quoted))) return
          return t.sendMessage(chat, isi, ...sisa)
        }
      }
      const v = t[k]
      return typeof v === 'function' ? v.bind(t) : v
    },
  })

const bungkusM = (jenis, sock, m) =>
  new Proxy(m, {
    get(t, k) {
      if (k === 'balas') {
        return async (teks, ...r) => {
          if (await cobaGambar(jenis, sock, t.chat, teks, r[0]?.mentions, t.raw)) return
          return t.balas(teks, ...r)
        }
      }
      const v = t[k]
      return typeof v === 'function' ? v.bind(t) : v
    },
  })

export function tambahGambar(def, jenis) {
  if (Array.isArray(def)) return def.map((d) => tambahGambar(d, jenis))
  const hasil = { ...def }
  for (const nama of ['run', 'onMessage', 'onSemua']) {
    if (typeof def[nama] !== 'function') continue
    hasil[nama] = (sock, m, ...r) => def[nama].call(def, bungkusSock(jenis, sock), bungkusM(jenis, sock, m), ...r)
  }
  return hasil
}
