import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import { WAKTU, setWaktu, hapusWaktu } from '../../lib/gametimer.js'
import { cocok } from '../../lib/jawab.js'
import { soalFamily } from '../../lib/data/family100.js'

const DETIK = WAKTU.family100 ?? 90
const POIN = 5 // per jawaban benar
const games = new Map() // chat -> { q, jawab: [{ tampil, variants, oleh }] }

const papan = (g, buka = false) => {
  let t = `👨‍👩‍👧‍👦 *FAMILY 100*\n\n${g.q}\n\n`
  g.jawab.forEach((j, i) => {
    if (j.oleh) t += `${i + 1}. ✅ *${j.tampil}* — ${j.oleh}\n`
    else if (buka) t += `${i + 1}. 🔓 ${j.tampil}\n`
    else t += `${i + 1}. ❓ ${'_ '.repeat(j.tampil.replace(/[^a-z0-9]/gi, '').length).trim()}\n`
  })
  return t.trim()
}

export default {
  name: 'family100',
  cat: 'game',
  desc: `Tebak banyak jawaban bareng-bareng, ${POIN} poin per jawaban, waktu ${DETIK} detik`,
  run: async (sock, m) => {
    if (games.has(m.chat)) return m.balas(`Game masih berjalan:\n\n${papan(games.get(m.chat))}`)
    const s = acak(soalFamily)
    const g = {
      q: s.q,
      jawab: s.a.map((v) => ({ tampil: v[0], variants: v, oleh: null })),
    }
    games.set(m.chat, g)
    await m.balas(
      `${papan(g)}\n\n💰 ${POIN} poin per jawaban benar\n⏱️ Waktu: ${DETIK} detik\n_Semua orang boleh menjawab, kirim satu jawaban per pesan_`
    )
    setWaktu(
      `family100:${m.chat}`,
      DETIK,
      () => {
        if (games.get(m.chat) !== g) return
        games.delete(m.chat)
        sock.sendMessage(m.chat, { text: `⏰ Waktu habis!\n\n${papan(g, true)}` }).catch(() => {})
      },
      (sisa) => {
        if (games.get(m.chat) === g) sock.sendMessage(m.chat, { text: `⏳ Sisa ${sisa} detik!` }).catch(() => {})
      }
    )
  },
  onSemua: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g || m.teks.toLowerCase().trim() !== config.prefix + 'nyerah') return false
    games.delete(m.chat)
    hapusWaktu(`family100:${m.chat}`)
    await m.balas(`🏳️ Menyerah!\n\n${papan(g, true)}`)
    return true
  },
  onMessage: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g || m.teks.length > 25) return false

    const baru = g.jawab.find((j) => !j.oleh && cocok(m.teks, j.variants))
    if (!baru) {
      // Sudah pernah dijawab orang lain: kasih tanda 🔁. Jawaban salah dibiarkan supaya chat tidak ramai.
      if (g.jawab.some((j) => j.oleh && cocok(m.teks, j.variants))) await m.react('🔁')
      return false
    }

    baru.oleh = m.nama
    const u = getUser(m.sender, m.nama)
    u.poin += POIN
    simpanDB()

    if (g.jawab.every((j) => j.oleh)) {
      games.delete(m.chat)
      hapusWaktu(`family100:${m.chat}`)
      await m.balas(`🎉 Semua jawaban terjawab!\n\n${papan(g)}`)
    } else {
      await m.balas(`${papan(g)}\n\n+${POIN} poin untuk *${m.nama}*`)
    }
    return true
  },
}