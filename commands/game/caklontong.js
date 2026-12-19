import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import { WAKTU, setWaktu, hapusWaktu } from '../../lib/gametimer.js'
import { cocok, salah } from '../../lib/jawab.js'
import { soalCak } from '../../lib/data/caklontong.js'

const DETIK = WAKTU.caklontong ?? 60
const HADIAH = 20
const games = new Map() // chat -> soal

export default {
  name: 'caklontong',
  cat: 'game',
  desc: `Tebak-tebakan lucu dengan jawaban nyeleneh, hadiah ${HADIAH} poin, waktu ${DETIK} detik`,
  run: async (sock, m) => {
    if (games.has(m.chat)) return m.balas(`Masih ada soal yang belum dijawab. Ketik ${config.prefix}nyerah untuk menyerah.`)
    const s = acak(soalCak)
    games.set(m.chat, s)
    await m.balas(
      `🤪 *CAK LONTONG*\n\n${s.q}\n\n💰 Hadiah: ${HADIAH} poin\n⏱️ Waktu: ${DETIK} detik\n_Jawab singkat, boleh pakai kalimat_`
    )
    setWaktu(
      `caklontong:${m.chat}`,
      DETIK,
      () => {
        if (games.get(m.chat) !== s) return
        games.delete(m.chat)
        sock.sendMessage(m.chat, { text: `⏰ Waktu habis! Jawabannya: *${s.a[0]}*\n😄 ${s.info}` }).catch(() => {})
      },
      (sisa) => {
        if (games.get(m.chat) === s) sock.sendMessage(m.chat, { text: `⏳ Sisa ${sisa} detik!` }).catch(() => {})
      }
    )
  },
  onSemua: async (sock, m) => {
    const s = games.get(m.chat)
    if (!s || m.teks.toLowerCase().trim() !== config.prefix + 'nyerah') return false
    games.delete(m.chat)
    hapusWaktu(`caklontong:${m.chat}`)
    await m.balas(`🏳️ Jawabannya: *${s.a[0]}*\n😄 ${s.info}`)
    return true
  },
  onMessage: async (sock, m) => {
    const s = games.get(m.chat)
    if (!s || m.teks.length > 40) return false
    if (!cocok(m.teks, s.a, true)) {
      await salah(sock, m)
      return false
    }
    games.delete(m.chat)
    hapusWaktu(`caklontong:${m.chat}`)
    const u = getUser(m.sender, m.nama)
    u.poin += HADIAH
    simpanDB()
    await m.balas(`✅ Benar, *${m.nama}*! +${HADIAH} poin\n😄 ${s.info}\n💰 Total: ${u.poin}`)
    return true
  },
}