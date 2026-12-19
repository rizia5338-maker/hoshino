import { nomorDari } from '../lib/util.js'
import { infoGrup } from '../lib/grup.js'
import { config } from '../config.js'

const P = config.prefix

// QR bersifat opsional: kalau paketnya belum dipasang, hanya .qr yang tidak jalan
let QR = null
try {
  QR = (await import('qrcode')).default
} catch {}

export default [
  {
    name: 'qr',
    cat: 'tools',
    desc: 'Buat kode QR dari teks atau link (.qr https://contoh.com)',
    run: async (sock, m) => {
      const teks = m.args.join(' ').trim()
      if (!teks) return m.balas(`Contoh: *${P}qr https://contoh.com*`)
      if (teks.length > 500) return m.balas('Teks maksimal 500 karakter.')
      if (!QR) return m.balas('Paket QR belum terpasang. Jalankan: npm i qrcode, lalu restart bot.')
      try {
        const gambar = await QR.toBuffer(teks, { width: 600, margin: 2 })
        await sock.sendMessage(m.chat, { image: gambar, caption: '🔳 Kode QR' }, { quoted: m.raw })
      } catch (e) {
        await m.balas(`Gagal membuat QR: ${e.message}`.slice(0, 300))
      }
    },
  },
  {
    name: 'del',
    cat: 'tools',
    desc: 'Hapus pesan bot (reply pesannya). Di grup, bot admin bisa hapus pesan orang lain',
    run: async (sock, m) => {
      const ctx = m.raw.message?.extendedTextMessage?.contextInfo
      if (!ctx?.stanzaId) return m.balas(`Reply pesan yang mau dihapus dengan *${P}del*`)

      const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
      const penulis = ctx.participant || (m.isGroup ? null : m.chat)
      const punyaBot = penulis ? idBot.includes(nomorDari(penulis)) : false

      try {
        if (punyaBot) {
          await sock.sendMessage(m.chat, { delete: { remoteJid: m.chat, fromMe: true, id: ctx.stanzaId, participant: m.isGroup ? penulis : undefined } })
          return
        }
        // Pesan orang lain: hanya admin grup/owner, dan bot harus admin
        if (!m.isGroup) return m.balas('Di chat pribadi aku hanya bisa menghapus pesanku sendiri.')
        const g = await infoGrup(sock, m)
        if (!g.isAdmin && !m.isOwner) return m.balas('⛔ Hanya admin yang bisa menghapus pesan orang lain.')
        if (!g.isBotAdmin) return m.balas('⚠️ Jadikan bot admin grup dulu supaya bisa menghapus pesan orang lain.')
        await sock.sendMessage(m.chat, { delete: { remoteJid: m.chat, fromMe: false, id: ctx.stanzaId, participant: penulis } })
      } catch (e) {
        await m.balas(`Gagal menghapus: ${e.message}`.slice(0, 300))
      }
    },
  },
  {
    name: 'owner',
    cat: 'info',
    desc: 'Kirim kontak owner bot',
    run: async (sock, m) => {
      const nomor = nomorDari(sock.user?.id)
      const vcard =
        `BEGIN:VCARD\nVERSION:3.0\nFN:Owner ${config.namaBot}\nORG:${config.namaBot};\n` +
        `TEL;type=CELL;type=VOICE;waid=${nomor}:+${nomor}\nEND:VCARD`
      await sock.sendMessage(
        m.chat,
        { contacts: { displayName: `Owner ${config.namaBot}`, contacts: [{ vcard }] } },
        { quoted: m.raw }
      )
    },
  },
]