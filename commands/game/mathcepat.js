import { getUser, simpanDB } from '../../lib/db.js'
import { nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'

const P = config.prefix || '.'
const RONDE = 5
const BONUS = 10
const LEVEL = { mudah: { poin: 5, detik: 20 }, sedang: { poin: 10, detik: 25 }, sulit: { poin: 20, detik: 35 } }
const games = (globalThis.__mathCepat ||= new Map())

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const tag = (jid) => `@${nomorDari(jid)}`

function soal(level) {
  const t = rnd(0, 2)
  if (level === 'mudah') {
    if (t === 0) { const a = rnd(1, 40); const b = rnd(1, 40); return [`${a} + ${b}`, a + b] }
    if (t === 1) { const a = rnd(10, 60); const b = rnd(1, a); return [`${a} - ${b}`, a - b] }
    const a = rnd(2, 9); const b = rnd(2, 9); return [`${a} × ${b}`, a * b]
  }
  if (level === 'sedang') {
    if (t === 0) { const a = rnd(20, 150); const b = rnd(20, 150); return [`${a} + ${b}`, a + b] }
    if (t === 1) { const a = rnd(50, 200); const b = rnd(10, a); return [`${a} - ${b}`, a - b] }
    const a = rnd(6, 15); const b = rnd(6, 15); return [`${a} × ${b}`, a * b]
  }
  if (t === 0) { const a = rnd(12, 40); const b = rnd(3, 12); const c = rnd(10, 99); return [`${a} × ${b} + ${c}`, a * b + c] }
  if (t === 1) { const a = rnd(5, 30); const b = rnd(5, 30); const c = rnd(3, 9); return [`(${a} + ${b}) × ${c}`, (a + b) * c] }
  const a = rnd(12, 40); const b = rnd(5, 15); const c = rnd(10, 60)
  return [`${a} × ${b} - ${c}`, a * b - c]
}

const kirim = (sock, g, text, mentions = []) => sock.sendMessage(g.chat, { text, mentions }).catch(() => {})

async function tanya(sock, g) {
  const [q, a] = soal(g.level)
  g.soal = q
  g.jawab = a
  clearTimeout(g.timer)
  g.timer = setTimeout(() => lewat(sock, g), LEVEL[g.level].detik * 1000)
  await kirim(sock, g, `🧮 *MATEMATIKA CEPAT* — Ronde ${g.ronde}/${RONDE}\n\n*${q} = ?*\n\n⏱️ ${LEVEL[g.level].detik} detik • 💰 ${LEVEL[g.level].poin} poin\nKetik jawabannya langsung, yang tercepat dan benar menang ronde ini.`)
}

async function lewat(sock, g) {
  if (games.get(g.chat) !== g || g.jawab === null) return
  const jawab = g.jawab
  g.jawab = null
  await kirim(sock, g, `⏰ Waktu habis! Jawabannya *${jawab}*`)
  await lanjut(sock, g)
}

async function lanjut(sock, g) {
  if (g.ronde >= RONDE) return selesai(sock, g)
  g.ronde++
  await tanya(sock, g)
}

async function selesai(sock, g) {
  clearTimeout(g.timer)
  games.delete(g.chat)
  const urut = [...g.skor.entries()].sort((a, b) => b[1].benar - a[1].benar)
  if (!urut.length) return kirim(sock, g, '🏁 *Selesai!* Tidak ada yang menjawab benar. Coba lagi dengan ' + P + 'mathcepat')
  const medali = ['🥇', '🥈', '🥉']
  let teks = '🏁 *MATEMATIKA CEPAT SELESAI*\n\n' + urut.map(([jid, s], i) => `${medali[i] || `${i + 1}.`} ${tag(jid)} — ${s.benar} benar`).join('\n')
  const [juara, s] = urut[0]
  if (urut.length === 1 || urut[1][1].benar < s.benar) {
    getUser(juara, s.nama).poin += BONUS
    simpanDB()
    teks += `\n\n🏆 Juara: ${tag(juara)}\n💰 Bonus +${BONUS} poin`
  }
  await kirim(sock, g, teks, urut.map(([jid]) => jid))
}

export default {
  name: 'mathcepat',
  cat: 'game',
  desc: `Adu cepat hitung 5 ronde (${P}mathcepat mudah/sedang/sulit, ${P}mathcepat stop)`,

  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    const g = games.get(m.chat)
    if (sub === 'stop' || sub === 'batal') {
      if (!g) return m.balas('Tidak ada game yang berjalan.')
      clearTimeout(g.timer)
      games.delete(m.chat)
      return m.balas('🛑 Matematika cepat dihentikan.')
    }
    if (g) return m.balas(`Masih ada game berjalan (ronde ${g.ronde}/${RONDE}). Ketik ${P}mathcepat stop untuk menghentikan.`)
    const level = LEVEL[sub] ? sub : 'mudah'
    const baru = { chat: m.chat, level, ronde: 1, soal: '', jawab: null, skor: new Map(), timer: null }
    games.set(m.chat, baru)
    await kirim(sock, baru, `🧮 *MATEMATIKA CEPAT* dimulai!\nLevel: *${level}* • ${RONDE} ronde\nPilih level lain: ${P}mathcepat mudah | sedang | sulit`)
    await tanya(sock, baru)
  },

  onMessage: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g || g.jawab === null) return false
    const t = m.teks.replace(/\s+/g, '')
    if (!/^-?\d+$/.test(t) || Number(t) !== g.jawab) return false
    g.jawab = null
    clearTimeout(g.timer)
    const s = g.skor.get(m.sender) || { nama: m.nama, benar: 0 }
    s.benar++
    g.skor.set(m.sender, s)
    const u = getUser(m.sender, m.nama)
    u.poin = (u.poin || 0) + LEVEL[g.level].poin
    simpanDB()
    await kirim(sock, g, `✅ ${tag(m.sender)} benar! *${g.soal} = ${t}*\n+${LEVEL[g.level].poin} poin • 💰 Total: ${u.poin}`, [m.sender])
    await lanjut(sock, g)
    return true
  },
}
