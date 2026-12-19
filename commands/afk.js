import { db, getUser, simpanDB } from '../lib/db.js'
import { formatSisa } from '../lib/vip.js'
import { config } from '../config.js'

export default {
  name: 'afk',
  cat: 'tools',
  desc: 'Tandai dirimu sedang AFK (.afk lagi makan), bot memberi tahu yang menyebutmu',
  run: async (s, m) => {
    const alasan = m.args.join(' ').trim().slice(0, 100) || 'tanpa alasan'
    const u = getUser(m.sender, m.nama)
    u.afk = { alasan, waktu: Date.now() }
    simpanDB()
    await m.balas(`😴 *${m.nama}* sekarang AFK: ${alasan}\nAku akan memberi tahu orang yang menyebutmu. Kirim pesan apa saja untuk kembali.`)
  },

  // Dicek untuk setiap pesan di grup. Selalu mengembalikan false supaya pesan tetap diproses.
  onSemua: async (sock, m) => {
    if (!m.isGroup) return false

    // Kembali dari AFK
    const saya = db.users[m.sender]
    if (saya?.afk && !m.teks.toLowerCase().startsWith(config.prefix + 'afk')) {
      const lama = formatSisa(Date.now() - saya.afk.waktu)
      delete saya.afk
      simpanDB()
      await m.balas(`Si eta ngges balik deui, *${m.nama}*! Kamu AFK selama ${lama}.`)
    }

    // Menyebut atau me-reply orang yang sedang AFK
    const ctx = m.raw.message?.extendedTextMessage?.contextInfo
    const disebut = new Set([...(ctx?.mentionedJid || []), ctx?.participant].filter(Boolean))
    const kabar = []
    for (const jid of disebut) {
      const u = db.users[jid]
      if (u?.afk && jid !== m.sender) {
        kabar.push(`😴 *${u.nama || 'Dia'}* sedang AFK sejak ${formatSisa(Date.now() - u.afk.waktu)} lalu: ${u.afk.alasan}`)
      }
    }
    if (kabar.length) await m.balas(kabar.join('\n'))
    return false
  },
}