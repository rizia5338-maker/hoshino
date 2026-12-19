const fs = require('fs')

// Daftar stiker (file .webp)
const STIKER_LIKE = './stiker/like.webp'
const STIKER_REAKSI = [
  './stiker/ketawa.webp',
  './stiker/love.webp',
  './stiker/wow.webp',
]

const acak = (arr) => arr[Math.floor(Math.random() * arr.length)]

sock.ev.on('messages.upsert', async ({ messages }) => {
  for (const msg of messages) {
    // Hanya proses status orang lain
    if (msg.key.remoteJid !== 'status@broadcast') continue
    if (msg.key.fromMe) continue

    const pemilik = msg.key.participant || msg.participant
    if (!pemilik) continue

    try {
      // 1. Lihat status
      await sock.readMessages([msg.key])

      // 2. Like (reaksi emoji)
      await sock.sendMessage(
        'status@broadcast',
        { react: { text: '💚', key: msg.key } },
        { statusJidList: [pemilik, sock.user.id] }
      )

      // 3. Stiker "like"
      await sock.sendMessage(
        pemilik,
        { sticker: fs.readFileSync(STIKER_LIKE) },
        { quoted: msg }
      )

      // 4. Reaksi stiker acak
      await sock.sendMessage(
        pemilik,
        { sticker: fs.readFileSync(acak(STIKER_REAKSI)) },
        { quoted: msg }
      )
    } catch (e) {
      console.error('Gagal reaksi SW:', e)
    }
  }
})