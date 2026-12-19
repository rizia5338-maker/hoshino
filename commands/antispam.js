import { db, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { infoGrup, butuhAdmin } from '../lib/grup.js'
import { pengaturanGrup } from '../lib/pgrup.js'

const BATAS = 3 // jumlah pesan...
const JENDELA = 8000 // ...dalam 8 detik dianggap spam
const MAKS_PERINGATAN = 3 // peringatan ke-3 = dikeluarkan dari grup
const RESET_PERINGATAN = 10 * 60 * 1000 // peringatan dihapus setelah 10 menit tenang

const riwayat = new Map() // "grup|pengirim" -> [waktu pesan]
const peringatan = new Map() // "grup|pengirim" -> { n, terakhir }

export default {
  name: 'antispam',
  cat: 'group',
  desc: 'Peringatkan dan keluarkan pengirim pesan beruntun (.antispam on / off)',
  run: async (sock, m) => {
    const g = await butuhAdmin(sock, m)
    if (!g) return
    const s = pengaturanGrup(m.chat)
    const pilih = (m.args[0] || '').toLowerCase()
    if (!['on', 'off'].includes(pilih)) {
      return m.balas(
        `Antispam grup ini: *${s.antispam ? 'ON' : 'OFF'}*\n` +
          `Aturan: ${BATAS} pesan dalam ${JENDELA / 1000} detik = peringatan, ${MAKS_PERINGATAN}x peringatan = dikeluarkan.\n\nContoh: .antispam on`
      )
    }
    s.antispam = pilih === 'on'
    simpanDB()
    let t = `✅ Antispam *${pilih.toUpperCase()}*`
    if (s.antispam && !g.isBotAdmin) t += '\n\n⚠️ Jadikan saya admin dlu lah aj.'
    await m.balas(t)
  },

  // Dicek untuk setiap pesan di grup
  onSemua: async (sock, m) => {
    if (!m.isGroup || m.isOwner) return false
    if (!db.settings.grup?.[m.chat]?.antispam) return false

    const kunci = `${m.chat}|${m.sender}`
    const sekarang = Date.now()
    const daftar = (riwayat.get(kunci) || []).filter((t) => sekarang - t < JENDELA)
    daftar.push(sekarang)
    riwayat.set(kunci, daftar)
    if (daftar.length < BATAS) return false
    riwayat.delete(kunci)

    const g = await infoGrup(sock, m)
    if (g.isAdmin) return false // admin dikecualikan

    let w = peringatan.get(kunci)
    if (!w || sekarang - w.terakhir > RESET_PERINGATAN) w = { n: 0, terakhir: sekarang }
    w.n++
    w.terakhir = sekarang
    peringatan.set(kunci, w)

    const jid = m.raw.key.participant || m.sender
    const tag = `@${nomorDari(jid)}`

    if (w.n >= MAKS_PERINGATAN) {
      peringatan.delete(kunci)
      if (g.isBotAdmin) {
        try {
          await sock.groupParticipantsUpdate(m.chat, [jid], 'remove')
          await sock.sendMessage(m.chat, { text: `🚫 ${tag} dikeluarkan karena spam.`, mentions: [jid] })
          return true
        } catch {}
      }
      await sock.sendMessage(m.chat, {
        text: `🚫 ${tag} sudah ${MAKS_PERINGATAN}x spam, tapi bot bukan admin sehingga tidak bisa mengeluarkan.`,
        mentions: [jid],
      })
      return true
    }

    await sock.sendMessage(m.chat, {
      text: `⚠️ ${tag} jangan spam ya! (peringatan ${w.n}/${MAKS_PERINGATAN})`,
      mentions: [jid],
    })
    return true
  },
}