import { downloadMediaMessage } from '@whiskeysockets/baileys'
import sharp from 'sharp'
import { getKey } from '../lib/apikey.js'

const MODEL = process.env.EDITIMG_MODEL || 'kontext'

async function upload(buf) {
  const blob = () => new Blob([buf], { type: 'image/jpeg' })
  const coba = [
    async () => {
      const f = new FormData()
      f.append('reqtype', 'fileupload')
      f.append('fileToUpload', blob(), 'in.jpg')
      return (await (await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: f })).text()).trim()
    },
    async () => {
      const f = new FormData()
      f.append('reqtype', 'fileupload')
      f.append('time', '1h')
      f.append('fileToUpload', blob(), 'in.jpg')
      return (await (await fetch('https://litterbox.catbox.moe/resources/internals/api.php', { method: 'POST', body: f })).text()).trim()
    },
    async () => {
      const f = new FormData()
      f.append('files[]', blob(), 'in.jpg')
      return (await (await fetch('https://uguu.se/upload?output=text', { method: 'POST', body: f })).text()).trim()
    },
  ]
  for (const fn of coba) {
    try {
      const url = await fn()
      if (url.startsWith('http')) return url
    } catch {}
  }
  throw new Error('Upload gambar gagal di semua layanan')
}

// Filter lokal (tanpa API)
const LOKAL = [
  [/hitam\s*putih|grayscale|monokrom/i, (s) => s.grayscale()],
  [/sepia|jadul|vintage/i, (s) => s.grayscale().tint({ r: 112, g: 66, b: 20 })],
  [/blur|buram|kabur/i, (s) => s.blur(8)],
  [/negatif|invert|balik\s*warna/i, (s) => s.negate({ alpha: false })],
  [/terang|cerah/i, (s) => s.modulate({ brightness: 1.3 })],
  [/gelap/i, (s) => s.modulate({ brightness: 0.7 })],
  [/cermin|balik|flip/i, (s) => s.flop()],
]

function pesanError(e) {
  const msg = String(e.message || e)
  const kode = msg.match(/API (\d{3})/)?.[1]
  if (kode === '422' || /moderation|content_safety|disallowed/i.test(msg))
    return '🚫 Gambar atau prompt ditolak moderasi konten penyedia API.\nCoba gambar lain atau prompt yang lebih netral.'
  if (kode === '401' || kode === '403') return '🔑 API key ditolak. Cek EDITIMG_API_KEY di .env'
  if (kode === '402') return '💳 Saldo atau kuota API habis.'
  if (kode === '429') return '⏳ Terlalu banyak permintaan. Coba lagi sebentar lagi.'
  return 'Gagal edit gambar: ' + msg.slice(0, 200)
}

export default {
  name: 'editimg',
  run: async (sock, m) => {
    const prompt = m.args.join(' ').trim()
    if (!prompt)
      return m.balas(
        'Balas/kirim gambar lalu ketik:\n.editimg ubah jadi gaya anime\n\n' +
        'Tanpa API (instan): hitam putih, sepia, blur, negatif, terang, gelap, cermin'
      )

    const ctx = m.raw.message?.extendedTextMessage?.contextInfo
    let target = null
    if (m.raw.message?.imageMessage) target = m.raw
    else if (ctx?.quotedMessage?.imageMessage) {
      target = {
        key: { remoteJid: m.chat, id: ctx.stanzaId, participant: ctx.participant },
        message: ctx.quotedMessage,
      }
    }
    if (!target) return m.balas('Balas atau kirim gambar dulu.')

    await m.react('⏳')
    try {
      const buf = await downloadMediaMessage(target, 'buffer', {})

      // 1) Filter lokal kalau cocok
      const lokal = LOKAL.find(([re]) => re.test(prompt))
      if (lokal) {
        const hasil = await lokal[1](sharp(buf)).jpeg({ quality: 90 }).toBuffer()
        await sock.sendMessage(m.chat, { image: hasil, caption: '✅ Selesai (edit lokal)' }, { quoted: m.raw })
        return m.react('✅')
      }

      // 2) Selain itu pakai API
      const key = getKey('editimg') || process.env.EDITIMG_API_KEY
      if (!key) {
        await m.react('❌')
        return m.balas('API key belum diset. Owner: ketik .setapikey <key> di chat pribadi bot.')
      }
      const link = await upload(buf)
      const url =
        `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}` +
        `?model=${MODEL}&nologo=true&image=${encodeURIComponent(link)}`

      const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } })
      if (!res.ok) throw new Error(`API ${res.status}: ${(await res.text()).slice(0, 400)}`)
      const hasil = Buffer.from(await res.arrayBuffer())

      await sock.sendMessage(m.chat, { image: hasil, caption: '✅ Selesai' }, { quoted: m.raw })
      await m.react('✅')
    } catch (e) {
      await m.react('❌')
      await m.balas(pesanError(e))
    }
  },
}
