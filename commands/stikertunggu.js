import fs from 'fs'
import path from 'path'
import { db, simpanDB } from '../lib/db.js'
import { DIR, daftar, aktif } from '../lib/stikertunggu.js'
import { config } from '../config.js'

const P = config.prefix || '.'
const isi = (raw) => raw?.message?.ephemeralMessage?.message || raw?.message
async function baileys() {
  try { return await import('@whiskeysockets/baileys') } catch { return await import('baileys') }
}

export default {
  name: 'stikertunggu',
  cat: 'tools',
  desc: `Stiker otomatis saat bot minta tunggu (${P}stikertunggu tambah/list/hapus/on/off)`,
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    const f = daftar()

    if (!sub || sub === 'list') {
      return m.balas(
        `🎴 *STIKER JEDA* (${aktif() ? 'aktif' : 'nonaktif'})\nTerpasang: ${f.length} stiker\n\n` +
          `▸ Balas stiker dengan *${P}stikertunggu tambah*\n▸ ${P}stikertunggu hapus <nomor>\n▸ ${P}stikertunggu on / off`
      )
    }
    if (!m.isOwner) return m.balas('⛔ Hanya owner yang bisa mengatur ini.')

    if (sub === 'on' || sub === 'off') {
      db.settings.stikerTunggu = sub === 'on'
      simpanDB()
      return m.balas(`🎴 Stiker jeda sekarang ${sub === 'on' ? 'aktif' : 'nonaktif'}.`)
    }

    if (sub === 'mode') {
      const v = (m.args[1] || '').toLowerCase()
      if (!['semua', 'tunggu'].includes(v)) return m.balas('Mode: *semua* (stiker di setiap perintah) atau *tunggu* (hanya saat bot minta tunggu)')
      db.settings.stikerMode = v
      simpanDB()
      return m.balas('🎴 Mode stiker: ' + v)
    }

    if (sub === 'hapus') {
      const n = parseInt(m.args[1])
      if (!f[n - 1]) return m.balas(`Nomor tidak ada. Ada ${f.length} stiker.`)
      fs.rmSync(path.join(DIR, f[n - 1]))
      return m.balas('🗑️ Stiker dihapus.')
    }

    if (sub === 'tambah') {
      const ctx = isi(m.raw)?.extendedTextMessage?.contextInfo
      const q = ctx?.quotedMessage
      const st = q?.stickerMessage || q?.ephemeralMessage?.message?.stickerMessage
      if (!st) return m.balas(`Balas sebuah *stiker* dengan *${P}stikertunggu tambah*.`)
      try {
        const { downloadMediaMessage } = await baileys()
        const buf = await downloadMediaMessage({ key: { remoteJid: m.chat, id: ctx.stanzaId, participant: ctx.participant }, message: { stickerMessage: st } }, 'buffer', {})
        fs.mkdirSync(DIR, { recursive: true })
        fs.writeFileSync(path.join(DIR, `${Date.now()}.webp`), buf)
        return m.balas(`✅ Stiker ditambahkan. Total ${daftar().length}.`)
      } catch (e) {
        return m.balas('⚠️ Gagal menyimpan stiker: ' + e.message)
      }
    }
    await m.balas(`Perintah: tambah, list, hapus, on, off`)
  },
}
