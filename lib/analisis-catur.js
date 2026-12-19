// Analisis catur ala chess.com memakai Stockfish. Perintah: .analisis
import { spawn } from 'child_process'
import { Chess } from 'chess.js'
import path from 'path'
import { fileURLToPath } from 'url'
import { semuaGame } from './caturgame.js'
import { gambarPNG } from './catur.js'
import { config } from '../config.js'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const P = config.prefix || '.'
const MS = config.analisisMs || 500 // waktu mikir per posisi (ms)
const MAKS_PLY = 120
const nomor = (j = '') => String(j).split('@')[0].split(':')[0]

// ---------- Kategori langkah ----------
const KELAS = {
  brilliant: { label: 'Brilliant', simbol: '!!', warna: '#1baca6' },
  great: { label: 'Great', simbol: '!', warna: '#5c8bb0' },
  best: { label: 'Best', simbol: '★', warna: '#81b64c' },
  excellent: { label: 'Excellent', simbol: '✓', warna: '#96bc4b' },
  good: { label: 'Good', simbol: '+', warna: '#a3b78a' },
  book: { label: 'Book', simbol: 'B', warna: '#a88865' },
  inaccuracy: { label: 'Inaccuracy', simbol: '?!', warna: '#f7c631' },
  mistake: { label: 'Mistake', simbol: '?', warna: '#e58f2a' },
  miss: { label: 'Miss', simbol: '×', warna: '#ff7769' },
  blunder: { label: 'Blunder', simbol: '??', warna: '#ca3431' },
}
const URUT = Object.keys(KELAS)

// ---------- Database pembukaan (ringkas) ----------
const PEMBUKAAN = [
  ["King's Pawn Opening", 'e4'], ["Queen's Pawn Opening", 'd4'], ['English Opening', 'c4'],
  ['Réti Opening', 'Nf3'], ["Bird's Opening", 'f4'],
  ["King's Pawn Game", 'e4 e5'], ["Queen's Pawn Game", 'd4 d5'],
  ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4'], ['Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
  ['Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'], ['Two Knights Defense', 'e4 e5 Nf3 Nc6 Bc4 Nf6'],
  ['Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5'], ['Ruy Lopez: Morphy Defense', 'e4 e5 Nf3 Nc6 Bb5 a6'],
  ['Ruy Lopez: Berlin Defense', 'e4 e5 Nf3 Nc6 Bb5 Nf6'],
  ['Scotch Game', 'e4 e5 Nf3 Nc6 d4'], ["Petrov's Defense", 'e4 e5 Nf3 Nf6'],
  ['Philidor Defense', 'e4 e5 Nf3 d6'], ["King's Gambit", 'e4 e5 f4'], ['Vienna Game', 'e4 e5 Nc3'],
  ["Bishop's Opening", 'e4 e5 Bc4'], ['Center Game', 'e4 e5 d4'],
  ['Four Knights Game', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
  ['Sicilian Defense', 'e4 c5'], ['Sicilian: Open', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4'],
  ['Sicilian: Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],
  ['Sicilian: Dragon', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'],
  ['Sicilian: Sveshnikov', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5'],
  ['Sicilian: Alapin', 'e4 c5 c3'], ['Sicilian: Closed', 'e4 c5 Nc3'],
  ['French Defense', 'e4 e6'], ['French: Advance', 'e4 e6 d4 d5 e5'],
  ['French: Winawer', 'e4 e6 d4 d5 Nc3 Bb4'], ['French: Tarrasch', 'e4 e6 d4 d5 Nd2'],
  ['Caro-Kann Defense', 'e4 c6'], ['Caro-Kann: Advance', 'e4 c6 d4 d5 e5'],
  ['Caro-Kann: Classical', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5'],
  ['Scandinavian Defense', 'e4 d5'], ['Pirc Defense', 'e4 d6 d4 Nf6 Nc3 g6'],
  ["Alekhine's Defense", 'e4 Nf6'], ['Modern Defense', 'e4 g6'],
  ["Queen's Gambit", 'd4 d5 c4'], ["Queen's Gambit Accepted", 'd4 d5 c4 dxc4'],
  ["Queen's Gambit Declined", 'd4 d5 c4 e6'], ['Slav Defense', 'd4 d5 c4 c6'],
  ['London System', 'd4 d5 Nf3 Nf6 Bf4'], ["King's Indian Defense", 'd4 Nf6 c4 g6 Nc3 Bg7'],
  ['Nimzo-Indian Defense', 'd4 Nf6 c4 e6 Nc3 Bb4'], ["Queen's Indian Defense", 'd4 Nf6 c4 e6 Nf3 b6'],
  ['Grünfeld Defense', 'd4 Nf6 c4 g6 Nc3 d5'], ['Dutch Defense', 'd4 f5'],
  ['Benoni Defense', 'd4 Nf6 c4 c5 d5'], ['Catalan Opening', 'd4 Nf6 c4 e6 g3'],
  ['Trompowsky Attack', 'd4 Nf6 Bg5'], ["King's Indian Attack", 'Nf3 d5 g3'],
  ['Réti: Queen\'s Gambit Reversed', 'Nf3 d5 c4'],
]

const bersih = (s) => s.replace(/[+#]/g, '')
function cariPembukaan(sanList) {
  const s = sanList.map(bersih)
  let terbaik = { nama: null, panjang: 0 }
  for (const [nama, urut] of PEMBUKAAN) {
    const arr = urut.split(' ')
    if (arr.length > terbaik.panjang && arr.length <= s.length && arr.every((m, i) => m === s[i])) {
      terbaik = { nama, panjang: arr.length }
    }
  }
  return terbaik
}

// ---------- Mesin Stockfish ----------
let proc = null
let buf = ''
let handler = null
let antrean = Promise.resolve()

function nyalakan() {
  if (proc) return proc
  proc = spawn(config.stockfish || 'stockfish', [], { stdio: ['pipe', 'pipe', 'ignore'] })
  proc.stdin.on('error', () => {})
  proc.stdout.on('data', (d) => {
    buf += d
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim()
      buf = buf.slice(i + 1)
      handler?.(l)
    }
  })
  const mati = (e) => {
    proc = null
    handler?.({ galat: e })
  }
  proc.on('error', mati)
  proc.on('close', () => mati(new Error('mesin berhenti')))
  proc.stdin.write('uci\nsetoption name MultiPV value 2\nsetoption name Hash value 16\n')
  return proc
}

const konversi = (b, putihJalan) => {
  let cp = b.tipe === 'cp' ? b.nilai : b.nilai > 0 ? 10000 - b.nilai : -(10000 + b.nilai)
  return putihJalan ? cp : -cp
}

// Semua nilai dari sudut pandang PUTIH.
// { cp, cp2 (garis ke-2 atau null), best (SAN), uci, pv (array UCI) }
export function evaluasi(fen, ms = MS) {
  const kerja = () =>
    new Promise((resolve, reject) => {
      const c = new Chess(fen)
      const putihJalan = fen.split(' ')[1] === 'w'
      if (c.isCheckmate()) return resolve({ cp: putihJalan ? -10000 : 10000, cp2: null, best: null, uci: null, pv: [] })
      if (c.isGameOver()) return resolve({ cp: 0, cp2: null, best: null, uci: null, pv: [] })

      let p
      try { p = nyalakan() } catch (e) { return reject(e) }
      const baris = {}
      const timer = setTimeout(() => {
        handler = null
        try { p.stdin.write('stop\n') } catch {}
        reject(new Error('mesin tidak merespons'))
      }, ms + 15000)

      handler = (l) => {
        if (typeof l === 'object') {
          clearTimeout(timer)
          handler = null
          return reject(l.galat)
        }
        if (l.startsWith('info') && l.includes(' pv ') && !/lowerbound|upperbound/.test(l)) {
          const mp = +((l.match(/multipv (\d+)/) || [])[1] || 1)
          const sc = l.match(/score (cp|mate) (-?\d+)/)
          if (sc) baris[mp] = { tipe: sc[1], nilai: +sc[2], pv: l.split(' pv ')[1].trim().split(/\s+/) }
        } else if (l.startsWith('bestmove')) {
          clearTimeout(timer)
          handler = null
          const uci = l.split(' ')[1]
          let best = null
          try { best = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san } catch {}
          resolve({
            cp: baris[1] ? konversi(baris[1], putihJalan) : 0,
            cp2: baris[2] ? konversi(baris[2], putihJalan) : null,
            best,
            uci,
            pv: baris[1]?.pv || [],
          })
        }
      }
      try { p.stdin.write(`position fen ${fen}\ngo movetime ${ms}\n`) } catch (e) { clearTimeout(timer); handler = null; reject(e) }
    })
  const hasil = antrean.then(kerja, kerja)
  antrean = hasil.catch(() => {})
  return hasil
}

// ---------- Rumus ----------
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp)))) - 1)
const akurasi = (drop) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, drop)) - 3.1669))
const fmtCp = (cp) => (Math.abs(cp) >= 9000 ? (cp > 0 ? '+M' : '-M') : `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(1)}`)
const nomorLangkah = (i) => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}`

const TABEL_RATING = [[0, 100], [40, 300], [55, 600], [65, 900], [75, 1300], [85, 1800], [92, 2250], [96, 2600], [100, 3000]]
function ratingDari(a) {
  for (let i = 1; i < TABEL_RATING.length; i++) {
    if (a <= TABEL_RATING[i][0]) {
      const [x0, y0] = TABEL_RATING[i - 1]
      const [x1, y1] = TABEL_RATING[i]
      return Math.round((y0 + ((y1 - y0) * (a - x0)) / (x1 - x0)) / 50) * 50
    }
  }
  return 3000
}

// ---------- Deteksi pengorbanan (untuk Brilliant) ----------
const NILAI = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
function materi(c, warna) {
  let t = 0
  for (const row of c.board()) for (const p of row) if (p) t += (p.color === warna ? 1 : -1) * NILAI[p.type]
  return t
}
// fenSesudah = posisi setelah langkah; pv = garis terbaik lawan dari posisi itu
function sakrifis(fenSebelum, fenSesudah, pv, warna) {
  try {
    const awal = materi(new Chess(fenSebelum), warna)
    const c = new Chess(fenSesudah)
    const n = Math.min(pv.length, 8)
    const genap = n - (n % 2) // berhenti setelah langkah pemain (rekapture ikut dihitung)
    if (genap < 2) return false
    for (let k = 0; k < genap; k++) {
      const u = pv[k]
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    }
    return materi(c, warna) - awal <= -2
  } catch {
    return false
  }
}

// ---------- Analisis game ----------
export async function analisisGame(sanList) {
  const c = new Chess()
  const fens = [c.fen()]
  const langkah = []
  for (const sn of sanList.slice(0, MAKS_PLY)) {
    let r
    try { r = c.move(sn) } catch { break }
    langkah.push({ san: r.san, from: r.from, to: r.to, uci: r.from + r.to + (r.promotion || ''), warna: r.color, tangkap: !!r.captured })
    fens.push(c.fen())
  }
  const ev = []
  for (const fen of fens) ev.push(await evaluasi(fen))

  const buku = cariPembukaan(langkah.map((m) => m.san))
  const kosong = () => ({ akur: [], ...Object.fromEntries(URUT.map((k) => [k, 0])) })
  const stat = { w: kosong(), b: kosong() }
  let terburuk = null
  let dropSebelumnya = 0

  langkah.forEach((m, i) => {
    const tanda = m.warna === 'w' ? 1 : -1
    const sb = ev[i]
    const sa = ev[i + 1]
    const winSebelum = winPct(tanda * sb.cp)
    const winSesudah = winPct(tanda * sa.cp)
    let drop = Math.max(0, winSebelum - winSesudah)
    if (sb.uci && sb.uci === m.uci) drop = 0

    let kelas
    if (i < buku.panjang) {
      kelas = 'book'
    } else if (drop <= 2) {
      const prev = langkah[i - 1]
      const rekapt = prev && m.tangkap && prev.to === m.to
      const celah = sb.cp2 != null ? winSebelum - winPct(tanda * sb.cp2) : 0
      if (sakrifis(fens[i], fens[i + 1], sa.pv, m.warna) && winSesudah >= 45 && winSebelum <= 82) kelas = 'brilliant'
      else if (celah >= 15 && !rekapt) kelas = 'great'
      else if (drop <= 0.5) kelas = 'best'
      else kelas = 'excellent'
    } else if (drop <= 5) kelas = 'good'
    else if (drop <= 10) kelas = 'inaccuracy'
    else if (drop <= 20) kelas = 'mistake'
    else kelas = 'blunder'

    // Miss: lawan baru salah besar tapi peluangnya tidak dimanfaatkan
    if ((kelas === 'inaccuracy' || kelas === 'mistake') && dropSebelumnya >= 15 && winSebelum >= 60) kelas = 'miss'

    m.kelas = kelas
    m.drop = drop
    const s = stat[m.warna]
    s[kelas]++
    s.akur.push(['book', 'brilliant', 'great'].includes(kelas) ? akurasi(0) : akurasi(drop))
    if (['mistake', 'blunder', 'miss'].includes(kelas) && drop >= 20 && (!terburuk || drop > terburuk.drop)) {
      terburuk = { i, drop, san: m.san, from: m.from, to: m.to, best: sb.best, bestUci: sb.uci, kelas }
    }
    dropSebelumnya = drop
  })

  const rata = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
  const rataW = rata(stat.w.akur)
  const rataB = rata(stat.b.akur)
  return {
    langkah, fens, ev, stat, rataW, rataB,
    ratingW: ratingDari(rataW), ratingB: ratingDari(rataB),
    opening: buku.nama,
    brilliant: langkah.map((m, i) => (m.kelas === 'brilliant' ? i : -1)).filter((i) => i >= 0),
    terburuk,
    evalAkhir: ev[ev.length - 1].cp,
    jumlah: langkah.length,
  }
}

// ---------- Gambar ----------
let kv = null
async function kanvas() {
  if (kv) return kv
  kv = await import('@napi-rs/canvas')
  try { kv.GlobalFonts.registerFromPath(path.join(ROOT, 'fonts', 'DejaVuSans.ttf'), 'DejaVu Sans') } catch {}
  return kv
}
const F = (px, tebal = false) => `${tebal ? 'bold ' : ''}${px}px "DejaVu Sans", sans-serif`

async function ringkasanPNG(r, nama) {
  const { createCanvas } = await kanvas()
  const W = 800
  const H = 1010
  const cv = createCanvas(W, H)
  const x = cv.getContext('2d')
  const potong = (t, maks) => {
    let s = String(t)
    while (s.length > 1 && x.measureText(s).width > maks) s = s.slice(0, -2) + '…'
    return s
  }

  x.fillStyle = '#312e2b'
  x.fillRect(0, 0, W, H)
  x.textBaseline = 'middle'
  x.textAlign = 'left'
  x.fillStyle = '#ffffff'
  x.font = F(30, true)
  x.fillText('Game Review', 24, 40)
  x.fillStyle = '#bababa'
  x.font = F(18)
  x.fillText(potong(r.opening ? `♟ ${r.opening}` : '♟ Pembukaan tidak dikenali', W - 48), 24, 76)

  // kotak pemain
  const kotak = [
    { w: 'w', x: 24, nama: nama.putih, akur: r.rataW, rating: r.ratingW },
    { w: 'b', x: W / 2 + 8, nama: nama.hitam, akur: r.rataB, rating: r.ratingB },
  ]
  for (const k of kotak) {
    x.fillStyle = '#262421'
    x.beginPath(); x.roundRect(k.x, 100, W / 2 - 32, 130, 12); x.fill()
    x.beginPath(); x.arc(k.x + 28, 130, 10, 0, Math.PI * 2)
    x.fillStyle = k.w === 'w' ? '#ffffff' : '#000000'; x.fill()
    x.lineWidth = 2; x.strokeStyle = k.w === 'w' ? '#000000' : '#ffffff'; x.stroke()
    x.textAlign = 'left'
    x.font = F(20); x.fillStyle = '#ffffff'
    x.fillText(potong(k.nama, W / 2 - 32 - 70), k.x + 48, 130)
    x.font = F(44, true); x.fillStyle = '#81b64c'
    x.fillText(`${k.akur.toFixed(1)}%`, k.x + 20, 176)
    x.font = F(15); x.fillStyle = '#bababa'
    x.fillText(`Akurasi • perkiraan rating ~${k.rating}`, k.x + 20, 212)
  }

  // grafik evaluasi
  const gx = 24, gy = 250, gw = W - 48, gh = 200
  const n = Math.max(1, r.ev.length - 1)
  const px = (k) => gx + (gw * k) / n
  const py = (cp) => gy + gh * (1 - winPct(cp) / 100)
  x.fillStyle = '#262421'
  x.beginPath(); x.roundRect(gx, gy, gw, gh, 12); x.fill()
  x.save()
  x.beginPath(); x.roundRect(gx, gy, gw, gh, 12); x.clip()
  x.beginPath()
  x.moveTo(px(0), gy + gh)
  r.ev.forEach((e, k) => x.lineTo(px(k), py(e.cp)))
  x.lineTo(px(n), gy + gh)
  x.closePath()
  x.fillStyle = '#e8e8e8'
  x.fill()
  x.setLineDash([6, 6])
  x.strokeStyle = '#7a7a7a'
  x.lineWidth = 1
  x.beginPath(); x.moveTo(gx, gy + gh / 2); x.lineTo(gx + gw, gy + gh / 2); x.stroke()
  x.setLineDash([])
  x.restore()
  r.langkah.forEach((m, i) => {
    if (!['brilliant', 'great', 'mistake', 'blunder', 'miss'].includes(m.kelas)) return
    x.beginPath(); x.arc(px(i + 1), py(r.ev[i + 1].cp), 5, 0, Math.PI * 2)
    x.fillStyle = KELAS[m.kelas].warna; x.fill()
  })

  // tabel kategori
  const ty = 470
  x.fillStyle = '#262421'
  x.beginPath(); x.roundRect(24, ty, W - 48, H - ty - 24, 12); x.fill()
  const X1 = 560, X2 = 690
  x.textAlign = 'center'
  x.font = F(16, true); x.fillStyle = '#bababa'
  x.fillText('Putih', X1, ty + 28)
  x.fillText('Hitam', X2, ty + 28)
  URUT.forEach((k, idx) => {
    const y = ty + 76 + idx * 42
    const kl = KELAS[k]
    x.beginPath(); x.arc(56, y, 14, 0, Math.PI * 2); x.fillStyle = kl.warna; x.fill()
    x.fillStyle = '#ffffff'; x.font = F(14, true); x.textAlign = 'center'
    x.fillText(kl.simbol, 56, y + 1)
    x.textAlign = 'left'; x.font = F(20); x.fillStyle = kl.warna
    x.fillText(kl.label, 84, y)
    x.textAlign = 'center'; x.font = F(22, true)
    const cw = r.stat.w[k]
    const cb = r.stat.b[k]
    x.fillStyle = cw ? '#ffffff' : '#6b6b6b'; x.fillText(String(cw), X1, y)
    x.fillStyle = cb ? '#ffffff' : '#6b6b6b'; x.fillText(String(cb), X2, y)
  })
  x.textAlign = 'center'; x.font = F(13); x.fillStyle = '#7a7a7a'
  x.fillText(`Stockfish • ${r.jumlah} langkah • evaluasi akhir ${fmtCp(r.evalAkhir)}`, W / 2, H - 44)
  return cv.toBuffer('image/png')
}

// Papan dengan panah dan lencana kategori (harus cocok dengan SQ/PAD di lib/catur.js)
const SQ = 90
const BP = 44
const pusat = (sq) => [BP + (sq.charCodeAt(0) - 97) * SQ + SQ / 2, BP + (8 - parseInt(sq[1])) * SQ + SQ / 2]

async function papanAnotasi(fen, { merah, hijau, badge, terakhir }) {
  const { createCanvas, loadImage } = await kanvas()
  const dasar = await gambarPNG({ w: fen.split(' ')[1] === 'w', fen }, terakhir || null)
  const img = await loadImage(dasar)
  const cv = createCanvas(img.width, img.height)
  const x = cv.getContext('2d')
  x.drawImage(img, 0, 0)

  const panah = (dari, ke, warna) => {
    const [x1, y1] = pusat(dari)
    const [x2, y2] = pusat(ke)
    const a = Math.atan2(y2 - y1, x2 - x1)
    const k = 30
    x.globalAlpha = 0.85
    x.strokeStyle = warna; x.fillStyle = warna
    x.lineWidth = 14; x.lineCap = 'round'
    x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2 - Math.cos(a) * k * 0.8, y2 - Math.sin(a) * k * 0.8); x.stroke()
    x.beginPath()
    x.moveTo(x2, y2)
    x.lineTo(x2 - k * Math.cos(a - Math.PI / 6), y2 - k * Math.sin(a - Math.PI / 6))
    x.lineTo(x2 - k * Math.cos(a + Math.PI / 6), y2 - k * Math.sin(a + Math.PI / 6))
    x.closePath(); x.fill()
    x.globalAlpha = 1
  }
  if (merah) panah(merah[0], merah[1], '#ca3431')
  if (hijau) panah(hijau[0], hijau[1], '#81b64c')
  if (badge) {
    const [cx, cy] = pusat(badge.sq)
    const bx = cx + SQ / 2 - 14
    const by = cy - SQ / 2 + 14
    const kl = KELAS[badge.kelas]
    x.beginPath(); x.arc(bx, by, 16, 0, Math.PI * 2); x.fillStyle = kl.warna; x.fill()
    x.lineWidth = 2; x.strokeStyle = '#ffffff'; x.stroke()
    x.fillStyle = '#ffffff'; x.font = F(15, true); x.textAlign = 'center'; x.textBaseline = 'middle'
    x.fillText(kl.simbol, bx, by + 1)
  }
  return cv.toBuffer('image/png')
}

// ---------- Perintah WhatsApp ----------
let sibuk = false

async function tangani(sock, m) {
  const isi = m.message?.ephemeralMessage?.message || m.message
  if (!isi || m.key.remoteJid === 'status@broadcast') return
  const teks = (isi.conversation || isi.extendedTextMessage?.text || '').trim()
  if (!teks.startsWith(P)) return
  const cmd = teks.slice(P.length).split(/\s+/)[0].toLowerCase()
  if (!['analisis', 'analisa', 'analysis'].includes(cmd)) return

  const chat = m.key.remoteJid
  const pengirim = m.key.fromMe ? sock.user.id : m.key.participant || chat
  const bal = (text) => sock.sendMessage(chat, { text }, { quoted: m })
  const owner = m.key.fromMe || [].concat(config.owner || config.owners || []).map((x) => nomor(String(x))).includes(nomor(pengirim))

  if (!owner && semuaGame().some((g) => g.chat === chat)) {
    return bal('🚫 Sedang ada permainan catur di chat ini. Analisis dibuka setelah game selesai (anti curang).')
  }
  const data = globalThis.__caturTerakhir?.get(chat)
  if (!data || data.san.length < 2) return bal('Belum ada game catur yang selesai di chat ini (minimal 2 langkah). Analisis hanya menyimpan game terakhir sejak bot menyala.')
  if (sibuk) return bal('⏳ Masih ada analisis berjalan, coba lagi sebentar.')

  sibuk = true
  try {
    const perkiraan = Math.ceil(((Math.min(data.san.length, MAKS_PLY) + 1) * MS) / 1000)
    await bal(`🔍 Menganalisis ${data.san.length} langkah dengan Stockfish… (±${perkiraan} detik)`)
    const r = await analisisGame(data.san)
    const pemain = (w) => (w === 'w' ? data.putih : data.hitam)

    const caption =
      `🔍 *ANALISIS CATUR*\n` +
      `${r.opening ? `♟ ${r.opening}\n` : ''}` +
      `⚪ ${data.putih}: *${r.rataW.toFixed(1)}%* (~${r.ratingW})\n` +
      `⚫ ${data.hitam}: *${r.rataB.toFixed(1)}%* (~${r.ratingB})` +
      `${r.jumlah < data.san.length ? `\n\n(Dianalisis ${r.jumlah} langkah pertama.)` : ''}`
    try {
      await sock.sendMessage(chat, { image: await ringkasanPNG(r, { putih: data.putih, hitam: data.hitam }), caption })
    } catch (e) {
      console.log(`✖ analisis: gagal bikin gambar ringkasan (${e.message})`)
      await bal(caption)
    }

    // papan langkah Brilliant (maksimal 2)
    for (const i of r.brilliant.slice(0, 2)) {
      const mv = r.langkah[i]
      try {
        const image = await papanAnotasi(r.fens[i + 1], { badge: { sq: mv.to, kelas: 'brilliant' }, terakhir: { from: mv.from, to: mv.to } })
        await sock.sendMessage(chat, { image, caption: `💎 *Langkah brilian!* ${nomorLangkah(i)} *${mv.san}* oleh ${pemain(mv.warna)}` })
      } catch (e) {
        console.log(`✖ analisis: gagal bikin papan brilliant (${e.message})`)
      }
    }

    // papan langkah terburuk: panah merah (dimainkan) dan hijau (terbaik), posisi sebelum langkah
    if (r.terburuk) {
      const t = r.terburuk
      const mv = r.langkah[t.i]
      try {
        const hijau = t.bestUci && t.bestUci !== mv.from + mv.to + (mv.promotion || '') ? [t.bestUci.slice(0, 2), t.bestUci.slice(2, 4)] : null
        const image = await papanAnotasi(r.fens[t.i], { merah: [mv.from, mv.to], hijau, badge: { sq: mv.to, kelas: t.kelas } })
        await sock.sendMessage(chat, {
          image,
          caption: `${KELAS[t.kelas].simbol} *Langkah terburuk:* ${nomorLangkah(t.i)} *${t.san}* oleh ${pemain(mv.warna)} (${KELAS[t.kelas].label})${t.best ? `\n✅ Terbaik: *${t.best}*` : ''}\n🔴 dimainkan  🟢 terbaik`,
        })
      } catch (e) {
        console.log(`✖ analisis: gagal bikin papan terburuk (${e.message})`)
        await bal(`💥 Langkah terburuk: ${nomorLangkah(t.i)} *${t.san}*${t.best ? `\n✅ Seharusnya: *${t.best}*` : ''}`)
      }
    }
  } catch (e) {
    const tidakAda = e?.code === 'ENOENT'
    console.log(`✖ analisis: ${e.message}`)
    await bal(tidakAda ? '❌ Stockfish belum terpasang. Jalankan di Termux: *pkg install stockfish*' : `❌ Analisis gagal: ${e.message}`)
  } finally {
    sibuk = false
  }
}

export function pasangAnalisis(sock) {
  if (sock.__analisis) return
  sock.__analisis = true
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const m of messages) {
      try { await tangani(sock, m) } catch (e) { console.log(`✖ analisis: ${e.message}`) }
    }
  })
}
