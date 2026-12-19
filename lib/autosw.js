import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const STIKER_DIR = path.join(__dirname, '..', 'media', 'stiker')
fs.mkdirSync(STIKER_DIR, { recursive: true })

const STIKER_LIKE = path.join(STIKER_DIR, 'like.webp')

const daftarReaksi = () =>
  fs.readdirSync(STIKER_DIR)
    .filter((f) => f.endsWith('.webp') && f !== 'like.webp')
    .map((f) => path.join(STIKER_DIR, f))

const acak = (arr) => arr[Math.floor(Math.random() * arr.length)]
const jeda = (ms) => new Promise((r) => setTimeout(r, ms))

export function pasangAutoSW(sock) {
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      if (msg.key.remoteJid !== 'status@broadcast') continue
      if (msg.key.fromMe || !msg.message) continue

      const pemilik = msg.key.participant
      if (!pemilik) continue

      // JID untuk kirim stiker: utamakan nomor telepon
      const tujuan =
        [msg.key.participantAlt, pemilik].find((j) => j && j.endsWith('@s.whatsapp.net')) || pemilik

      try {
        await jeda(3000 + Math.random() * 5000)

        // 1. Lihat status
        await sock.readMessages([msg.key])

        // 2. Like (reaksi emoji)
        await sock.sendMessage(
          'status@broadcast',
          { react: { text: '💚', key: msg.key } },
          { statusJidList: [pemilik, sock.user.id] }
        )

        // 3. Stiker like
        if (fs.existsSync(STIKER_LIKE)) {
          await sock.sendMessage(tujuan, { sticker: fs.readFileSync(STIKER_LIKE) }, { quoted: msg })
        }

        // 4. Stiker reaksi acak
        const reaksi = daftarReaksi()
        if (reaksi.length) {
          await sock.sendMessage(tujuan, { sticker: fs.readFileSync(acak(reaksi)) }, { quoted: msg })
        }
      } catch (e) {
        console.error('Gagal reaksi SW:', e.message)
      }
    }
  })
}
