import { db, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { infoGrup, butuhAdmin } from '../lib/grup.js'

const LINK = /(https?:\/\/|www\.|chat\.whatsapp\.com\/)\S+/i

const pengaturan = (chat) => {
  db.settings.grup ||= {}
  db.settings.grup[chat] ||= { antilink: false }
  return db.settings.grup[chat]
}

export default [
  {
    name: 'tagall',
    cat: 'group',
    desc: 'Tag semua anggota (.tagall pesan opsional)',
    run: async (sock, m) => {
      const g = await butuhAdmin(sock, m)
      if (!g) return
      const pesan = m.args.join(' ').trim() || 'Perhatian semua!'
      const anggota = g.meta.participants.map((p) => p.id)
      // Dikirim per 50 orang supaya pesan tidak terlalu panjang
      for (let i = 0; i < anggota.length; i += 50) {
        const bagian = anggota.slice(i, i + 50)
        const daftar = bagian.map((id) => `▸ @${nomorDari(id)}`).join('\n')
        await sock.sendMessage(
          m.chat,
          { text: `📢 *${pesan}*\n\n${daftar}`, mentions: bagian },
          i === 0 ? { quoted: m.raw } : {}
        )
      }
    },
  },
  {
    name: 'hidetag',
    cat: 'group',
    desc: 'Kirim pesan yang menyebut semua anggota tanpa terlihat (.hidetag pesan)',
    run: async (sock, m) => {
      const g = await butuhAdmin(sock, m)
      if (!g) return
      const pesan = m.args.join(' ').trim()
      if (!pesan) return m.balas('Contoh: .hidetag rapat jam 8 malam')
      await sock.sendMessage(m.chat, { text: pesan, mentions: g.meta.participants.map((p) => p.id) })
    },
  },
  {
    name: 'antilink',
    cat: 'group',
    desc: 'Hapus pesan berisi link dari non-admin (.antilink on / off)',
    run: async (sock, m) => {
      const g = await butuhAdmin(sock, m)
      if (!g) return
      const s = pengaturan(m.chat)
      const pilih = (m.args[0] || '').toLowerCase()
      if (!['on', 'off'].includes(pilih)) {
        return m.balas(`Antilink grup ini: *${s.antilink ? 'ON' : 'OFF'}*\nContoh: .antilink on`)
      }
      s.antilink = pilih === 'on'
      simpanDB()
      let t = `✅ Antilink *${pilih.toUpperCase()}*`
      if (s.antilink && !g.isBotAdmin) t += '\n\n⚠️ Bot belum jadi admin grup, jadi tidak bisa menghapus pesan. Jadikan bot admin dulu.'
      await m.balas(t)
    },
    // Dipanggil untuk setiap pesan biasa (tanpa prefix) di grup
    onMessage: async (sock, m) => {
      if (!m.isGroup || m.isOwner || !LINK.test(m.teks)) return false
      if (!db.settings.grup?.[m.chat]?.antilink) return false
      try {
        const g = await infoGrup(sock, m)
        if (g.isAdmin || !g.isBotAdmin) return false
        await sock.sendMessage(m.chat, { delete: m.raw.key })
        await sock.sendMessage(m.chat, {
          text: `🚫 @${nomorDari(m.sender)} dilarang mengirim link di grup ini.`,
          mentions: [m.sender],
        })
        return true
      } catch {
        return false
      }
    },
  },
  {
    name: 'grup',
    cat: 'group',
    desc: 'Tutup/buka chat grup (.grup tutup / buka)',
    run: async (sock, m) => {
      const g = await butuhAdmin(sock, m)
      if (!g) return
      const pilih = (m.args[0] || '').toLowerCase()
      if (!['tutup', 'buka'].includes(pilih)) return m.balas('Contoh: .grup tutup atau .grup buka')
      if (!g.isBotAdmin) return m.balas('⚠️ Jadiken urag admin hela.')
      try {
        await sock.groupSettingUpdate(m.chat, pilih === 'tutup' ? 'announcement' : 'not_announcement')
        await m.balas(pilih === 'tutup' ? '🔒 Grup ditutup. Hanya admin yang bisa mengirim pesan.' : '🔓 Grup dibuka. Semua anggota bisa mengirim pesan.')
      } catch (e) {
        await m.balas(`Gagal mengubah pengaturan: ${e.message}`.slice(0, 300))
      }
    },
  },
]