import path from 'path'
import { fileURLToPath } from 'url'
import { getUser, simpanDB } from '../../lib/db.js'
import { nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'

const P = config.prefix || '.'
const HADIAH = 25
const DETIK_GILIRAN = 60
const MENIT_LOBI = 5
const R = 6
const C = 7
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const rooms = (globalThis.__connect4 ||= new Map())

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const tag = (p) => `@${nomorDari(p.jid)}`
const pemain = (m, w) => ({ jid: m.sender, ids: m.ids || [], nama: m.nama, w })
const EMOJI = ['⚫', '🔴', '🟡']
const ANGKA = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣']

function garisMenang(b) {
  const arah = [[0, 1], [1, 0], [1, 1], [1, -1]]
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const v = b[r * C + c]
      if (!v) continue
      for (const [dr, dc] of arah) {
        const sel = []
        for (let k = 0; k < 4; k++) {
          const rr = r + dr * k
          const cc = c + dc * k
          if (rr < 0 || rr >= R || cc < 0 || cc >= C || b[rr * C + cc] !== v) break
          sel.push(rr * C + cc)
        }
        if (sel.length === 4) return sel
      }
    }
  }
  return null
}

function jatuhkan(b, col, w) {
  for (let r = R - 1; r >= 0; r--) {
    if (!b[r * C + col]) {
      b[r * C + col] = w
      return r * C + col
    }
  }
  return -1
}

const teksPapan = (b) => {
  const baris = []
  for (let r = 0; r < R; r++) baris.push(Array.from({ length: C }, (_, c) => EMOJI[b[r * C + c] || 0]).join(''))
  return baris.join('\n') + '\n' + ANGKA.join('')
}

let kv = null
async function kanvas() {
  if (kv) return kv
  kv = await import('@napi-rs/canvas')
  try { kv.GlobalFonts.registerFromPath(path.join(ROOT, 'fonts', 'DejaVuSans.ttf'), 'DejaVu Sans') } catch {}
  return kv
}

async function gambar(b, menang = [], terakhir = -1) {
  const { createCanvas } = await kanvas()
  const SQ = 90
  const PAD = 56
  const TOP = 100
  const W = C * SQ + PAD * 2
  const H = R * SQ + TOP + PAD
  const cv = createCanvas(W, H)
  const x = cv.getContext('2d')
  x.fillStyle = '#161512'
  x.fillRect(0, 0, W, H)

  // nomor kolom
  x.font = 'bold 28px "DejaVu Sans", sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillStyle = '#bababa'
  for (let c = 0; c < C; c++) x.fillText(String(c + 1), PAD + c * SQ + SQ / 2, TOP - 34)

  // papan biru
  x.fillStyle = '#2563eb'
  x.beginPath()
  x.roundRect(PAD - 10, TOP - 10, C * SQ + 20, R * SQ + 20, 18)
  x.fill()

  const WARNA = { 1: ['#ef4444', '#b91c1c'], 2: ['#facc15', '#a16207'] }
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      const i = r * C + c
      const cx = PAD + c * SQ + SQ / 2
      const cy = TOP + r * SQ + SQ / 2
      const v = b[i]
      x.beginPath()
      x.arc(cx, cy, 36, 0, Math.PI * 2)
      if (!v) {
        x.fillStyle = '#161512'
        x.fill()
        continue
      }
      x.fillStyle = WARNA[v][0]
      x.fill()
      x.lineWidth = 5
      x.strokeStyle = WARNA[v][1]
      x.stroke()
      x.beginPath()
      x.arc(cx, cy, 22, 0, Math.PI * 2)
      x.lineWidth = 3
      x.strokeStyle = 'rgba(255,255,255,0.35)'
      x.stroke()
      if (menang.includes(i)) {
        x.beginPath()
        x.arc(cx, cy, 40, 0, Math.PI * 2)
        x.lineWidth = 6
        x.strokeStyle = '#ffffff'
        x.stroke()
      } else if (i === terakhir) {
        x.beginPath()
        x.arc(cx, cy, 8, 0, Math.PI * 2)
        x.fillStyle = 'rgba(255,255,255,0.85)'
        x.fill()
      }
    }
  }
  return cv.toBuffer('image/png')
}

async function kirimPapan(sock, r, caption, menang = [], terakhir = -1) {
  const mentions = r.p.map((x) => x.jid)
  const kepala = `🔴🟡 *CONNECT FOUR*\n${tag(r.p[0])} (${EMOJI[1]}) vs ${tag(r.p[1])} (${EMOJI[2]})\n\n`
  try {
    const image = await gambar(r.b, menang, terakhir)
    await sock.sendMessage(r.chat, { image, caption: kepala + caption, mentions })
  } catch (e) {
    console.log(`✖ connect4: gagal bikin gambar (${e.message}), pakai teks`)
    await sock.sendMessage(r.chat, { text: kepala + teksPapan(r.b) + '\n\n' + caption, mentions }).catch(() => {})
  }
}

const hapus = (r) => {
  clearTimeout(r.timer)
  clearTimeout(r.lobi)
  rooms.delete(r.chat)
}

const pasangTimer = (sock, r) => {
  clearTimeout(r.timer)
  r.timer = setTimeout(async () => {
    if (rooms.get(r.chat) !== r || !r.mulai) return
    const kalah = r.p[r.g]
    const juara = r.p[1 - r.g]
    hapus(r)
    getUser(juara.jid, juara.nama).poin += HADIAH
    simpanDB()
    await sock
      .sendMessage(r.chat, {
        text: `⏰ ${tag(kalah)} terlalu lama berpikir.\n🏆 ${tag(juara)} menang! +${HADIAH} poin`,
        mentions: [kalah.jid, juara.jid],
      })
      .catch(() => {})
  }, DETIK_GILIRAN * 1000)
}

// return false kalau bukan giliran pemain ini
async function main(sock, m, r, col) {
  const p = r.p[r.g]
  if (!sama(p.ids, m.ids || [])) return false
  if (r.b[col]) {
    await m.react('❌')
    await m.balas('Kolom itu sudah penuh, pilih kolom lain.')
    return true
  }
  clearTimeout(r.timer)
  const idx = jatuhkan(r.b, col, p.w)
  const garis = garisMenang(r.b)
  if (garis) {
    hapus(r)
    getUser(p.jid, p.nama).poin += HADIAH
    simpanDB()
    await kirimPapan(sock, r, `🏆 ${tag(p)} ${EMOJI[p.w]} menang, 4 berderet!\n💰 +${HADIAH} poin`, garis, idx)
    return true
  }
  if (r.b.every(Boolean)) {
    hapus(r)
    await kirimPapan(sock, r, '🤝 Seri! Papan sudah penuh.', [], idx)
    return true
  }
  r.g = 1 - r.g
  pasangTimer(sock, r)
  const b = r.p[r.g]
  await kirimPapan(sock, r, `Giliran: ${tag(b)} ${EMOJI[b.w]}\nKetik *k1*-*k7* atau *${P}c4 <kolom>* (${DETIK_GILIRAN} detik)`, [], idx)
  return true
}

export default {
  name: 'c4',
  cat: 'game',
  desc: `Connect Four dua pemain (${P}c4 untuk buat/gabung, ${P}c4 stop). Menang +${HADIAH} poin`,

  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('Game ini dimainkan di grup, supaya ada lawannya.')
    const sub = (m.args[0] || '').toLowerCase()
    const r = rooms.get(m.chat)

    if (sub === 'stop' || sub === 'batal') {
      if (!r) return m.balas('Tidak ada game yang berjalan.')
      if (!r.p.some((x) => sama(x.ids, m.ids || [])) && !m.isOwner) return m.balas('⛔ Hanya pemain atau owner yang bisa menghentikan.')
      hapus(r)
      return m.balas('🛑 Game Connect Four dihentikan.')
    }

    if (/^[1-7]$/.test(sub)) {
      if (!r || !r.mulai) return m.balas(`Belum ada game berjalan. Ketik *${P}c4* untuk membuat.`)
      const ok = await main(sock, m, r, Number(sub) - 1)
      if (!ok) return m.balas('Bukan giliranmu.')
      return
    }

    if (!r) {
      const baru = { chat: m.chat, p: [pemain(m, 1)], b: Array(R * C).fill(0), g: 0, mulai: false, timer: null, lobi: null }
      baru.lobi = setTimeout(() => {
        if (rooms.get(m.chat) === baru && !baru.mulai) {
          rooms.delete(m.chat)
          sock.sendMessage(m.chat, { text: '⌛ Room Connect Four ditutup karena tidak ada lawan.' }).catch(() => {})
        }
      }, MENIT_LOBI * 60 * 1000)
      rooms.set(m.chat, baru)
      return m.balas(`🔴🟡 *CONNECT FOUR*\n\n${m.nama} (🔴) menunggu lawan.\nGabung dengan ketik *${P}c4*`)
    }

    if (r.mulai) return kirimPapan(sock, r, 'Game sedang berjalan.')
    if (sama(r.p[0].ids, m.ids || [])) return m.balas('Kamu sudah jadi pemain pertama. Tunggu lawan ya.')

    r.p.push(pemain(m, 2))
    r.mulai = true
    clearTimeout(r.lobi)
    r.g = Math.floor(Math.random() * 2)
    pasangTimer(sock, r)
    const a = r.p[r.g]
    await kirimPapan(sock, r, `Giliran pertama: ${tag(a)} ${EMOJI[a.w]}\nJatuhkan bidak: ketik *k1*-*k7* atau *${P}c4 <kolom>*\nEmpat berderet (datar, tegak, atau miring) menang.\n⏱️ ${DETIK_GILIRAN} detik per giliran`)
  },

  onMessage: async (sock, m) => {
    const r = rooms.get(m.chat)
    if (!r || !r.mulai) return false
    const t = m.teks.trim().match(/^k\s?([1-7])$/i)
    if (!t) return false
    return main(sock, m, r, Number(t[1]) - 1)
  },
}
