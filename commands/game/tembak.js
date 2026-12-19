import { getUser, simpanDB } from '../../lib/db.js'
import { config } from '../../config.js'

const P = config.prefix
const HADIAH = 10
const DETIK_BATAS = 10 // waktu menembak setelah aba-aba
const rounds = new Map() // chat -> { fase, mulai, curi: Set, timers }

const hentikan = (chat) => {
  const r = rounds.get(chat)
  if (r) {
    r.timers.forEach(clearTimeout)
    rounds.delete(chat)
  }
  return r
}

export default {
  name: 'tembak',
  cat: 'game',
  desc: `Tembak cepat di grup: setelah aba-aba, yang pertama ketik "dor" dapat +${HADIAH} poin`,
  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('Game ini dimainkan di grup, supaya ada lawannya.')
    if (rounds.has(m.chat)) return m.balas('Ronde masih berjalan, tunggu selesai.')

    const r = { fase: 'siap', mulai: 0, curi: new Set(), timers: [] }
    rounds.set(m.chat, r)

    await m.balas(
      `🔫 *TEMBAK CEPAT*\n\nSiap-siap... tunggu aba-aba!\n⚠️ Jangan ketik *dor* sebelum aba-aba, yang curi start didiskualifikasi.`
    )

    const tunggu = 3000 + Math.floor(Math.random() * 6000)
    r.timers.push(
      setTimeout(async () => {
        if (rounds.get(m.chat) !== r) return
        try {
          await sock.sendMessage(m.chat, { text: `🔫 *TEMBAK!!!*\n\nKetik *dor* sekarang!` })
        } catch {
          return hentikan(m.chat)
        }
        if (rounds.get(m.chat) !== r) return
        r.fase = 'tembak'
        r.mulai = Date.now()
        r.timers.push(
          setTimeout(() => {
            if (rounds.get(m.chat) !== r) return
            hentikan(m.chat)
            sock.sendMessage(m.chat, { text: '⌛ Tidak ada yang menembak. Ronde berakhir.' }).catch(() => {})
          }, DETIK_BATAS * 1000)
        )
      }, tunggu)
    )
  },

  onMessage: async (sock, m) => {
    const r = rounds.get(m.chat)
    if (!r || m.teks.toLowerCase().trim() !== 'dor') return false

    // Curi start
    if (r.fase === 'siap') {
      if (r.curi.has(m.sender)) return true
      r.curi.add(m.sender)
      await m.react('🚫')
      await m.balas(`🚫 *${m.nama}* curi start! Didiskualifikasi dari ronde ini.`)
      return true
    }

    if (r.curi.has(m.sender)) {
      await m.react('🚫')
      return true
    }

    const waktu = ((Date.now() - r.mulai) / 1000).toFixed(2)
    hentikan(m.chat)
    const u = getUser(m.sender, m.nama)
    u.poin += HADIAH
    simpanDB()
    await m.balas(`🎯 *${m.nama}* menembak paling cepat!\n⚡ Waktu: ${waktu} detik\n💰 +${HADIAH} poin (total ${u.poin})\n\n_Main lagi dengan ${P}tembak_`)
    return true
  },
}