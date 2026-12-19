import { downloadMediaMessage } from '@whiskeysockets/baileys'
import pino from 'pino'
import { daftarPengirim, statusDari } from '../lib/statusstore.js'
import { ambilTarget } from '../lib/target.js'
import { config } from '../config.js'

const P = config.prefix
const MAKS_KIRIM = 5
const MAKS_UKURAN = 30 * 1024 * 1024
const jam = (t) => new Date(t).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false })

const kirimStatus = async (sock, tujuan, s) => {
  const label = `📥 Status ${s.nama || s.ids[0]} • ${jam(s.t)} WIB`

  if (s.jenis === 'extendedTextMessage' || s.jenis === 'conversation') {
    const teks = s.isi.extendedTextMessage?.text || s.isi.conversation || ''
    return sock.sendMessage(tujuan, { text: `${label}\n\n${teks}` })
  }

  const buf = await downloadMediaMessage(s.raw, 'buffer', {}, { logger: pino({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage })
  if (buf.length > MAKS_UKURAN) throw new Error('berkas terlalu besar')

  const cap = s.isi.imageMessage?.caption || s.isi.videoMessage?.caption || ''
  const caption = cap ? `${label}\n${cap}` : label

  if (s.jenis === 'imageMessage') return sock.sendMessage(tujuan, { image: buf, caption })
  if (s.jenis === 'videoMessage') return sock.sendMessage(tujuan, { video: buf, caption })

  await sock.sendMessage(tujuan, { text: label })
  return sock.sendMessage(tujuan, {
    audio: buf,
    mimetype: s.isi.audioMessage?.mimetype || 'audio/ogg; codecs=opus',
    ptt: !!s.isi.audioMessage?.ptt,
  })
}

export default {
  name: 'colong',
  cat: 'owner',
  owner: true,
  desc: 'Ambil status WhatsApp yang diterima bot (.colong untuk daftar, .colong 1, .colong 628xxx, atau tag orangnya)',
  run: async (sock, m) => {
    const pengirim = daftarPengirim()
    const arg = m.args[0] || ''

    if (!arg) {
      if (!pengirim.length) {
        return m.balas(
          `📥 *COLONG STATUS*\n\nBelum ada status yang tersimpan.\n\nBot hanya menyimpan status yang masuk selagi bot menyala, maksimal 24 jam, dan hanya dari kontak yang membagikan statusnya ke nomor bot.`
        )
      }
      const baris = pengirim.slice(0, 20).map((e, i) => `${i + 1}. ${e.nama || '(tanpa nama)'} — ${e.ids[0]} • ${e.n} status`)
      return m.balas(
        `📥 *STATUS TERSIMPAN*\n\n${baris.join('\n')}\n\nAmbil: *${P}colong <nomor urut>* atau *${P}colong 628xxx*\nSatu status saja: *${P}colong 1 2* (status ke-2 dari yang terbaru)\n_Hasilnya dikirim ke PM-mu._`
      )
    }

    let ids
    if (/^\d{1,2}$/.test(arg)) {
      const e = pengirim[parseInt(arg, 10) - 1]
      if (!e) return m.balas(`Nomor urut ${arg} tidak ada. Lihat daftar dengan ${P}colong`)
      ids = e.ids
    } else {
      const t = ambilTarget(m)
      if (!t) return m.balas(`Contoh: ${P}colong 1, ${P}colong 6281234567890, atau tag orangnya.`)
      ids = [t.nomor]
    }

    const semua = statusDari(ids)
    if (!semua.length) {
      return m.balas('Tidak ada status tersimpan dari orang itu.\n_Kalau nomornya tidak cocok, pakai nomor urut dari daftar .colong (WhatsApp kadang memakai ID berbeda dari nomor telepon)._')
    }

    let pilihan
    if (/^\d{1,2}$/.test(m.args[1] || '')) {
      const s = semua[parseInt(m.args[1], 10) - 1]
      pilihan = s ? [s] : []
      if (!pilihan.length) return m.balas(`Hanya ada ${semua.length} status dari orang itu.`)
    } else {
      pilihan = semua.slice(0, MAKS_KIRIM).reverse() // urut dari yang paling lama ke terbaru
    }

    // Selalu ke PM owner supaya status orang lain tidak muncul di grup
    const tujuan = m.isGroup ? m.pmJid || m.sender : m.chat
    let ok = 0
    for (const s of pilihan) {
      try {
        await kirimStatus(sock, tujuan, s)
        ok++
      } catch (e) {
        console.log(`✖ colong: ${e.message}`)
      }
    }

    const ringkas = `${ok}/${pilihan.length} status dikirim${m.isGroup ? ' ke PM-mu' : ''}.`
    await m.balas(ok ? `📥 ${ringkas}${ok < pilihan.length ? '\n_Sebagian gagal diunduh, mungkin sudah kedaluwarsa._' : ''}` : '❌ Tidak ada status yang berhasil diunduh. Mungkin sudah kedaluwarsa.')
  },
}
