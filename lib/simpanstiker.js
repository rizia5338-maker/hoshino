import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import { downloadMediaMessage } from '@whiskeysockets/baileys'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIR = path.join(__dirname, '..', 'media', 'stiker')
fs.mkdirSync(DIR, { recursive: true })

const angka = (j) => String(j || '').split('@')[0].split(':')[0]

export function pasangSimpanStiker(sock) {
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      try {
        const st = msg.message?.stickerMessage
        if (!st || !msg.key.fromMe) continue

        // Hanya stiker yang dikirim ke chat bot sendiri ("Pesan ke diri sendiri")
        const diri = [angka(sock.user?.id), angka(sock.user?.lid)]
        if (!diri.includes(angka(msg.key.remoteJid))) continue

        const buf = await downloadMediaMessage(msg, 'buffer', {})
        const nama = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10) + '.webp'
        const file = path.join(DIR, nama)
        if (fs.existsSync(file)) continue

        fs.writeFileSync(file, buf)
        // Stiker pertama otomatis jadi like.webp
        const like = path.join(DIR, 'like.webp')
        if (!fs.existsSync(like)) fs.copyFileSync(file, like)
        console.log('Stiker disimpan:', nama)
      } catch (e) {
        console.error('Gagal simpan stiker:', e.message)
      }
    }
  })
}
