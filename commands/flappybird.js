import fs from 'fs'
import path from 'path'
import { config } from '../config.js'

const FILE = path.join(process.cwd(), 'media', 'flappybird.html')

const perintah = async (sock, m) => {
  if (!fs.existsSync(FILE)) return m.balas('⚠️ File game belum ada (media/flappybird.html). Hubungi owner bot.')
  await sock.sendMessage(
    m.chat,
    {
      document: fs.readFileSync(FILE),
      mimetype: 'text/html',
      fileName: 'Burung-Terbang.html',
      caption: `🐦 *BURUNG TERBANG*\n\nUnduh file ini, lalu buka dengan browser (Chrome).\nKetuk layar untuk terbang dan lewati pipa sebanyak mungkin!\n\n_Main lagi kapan saja: ${config.prefix}flappybird_`,
    },
    { quoted: m.raw }
  )
}

export default [
  { name: 'flappybird', cat: 'game', desc: `Game burung terbang (file HTML, dimainkan di browser) (${config.prefix}flappybird)`, run: perintah },
  { name: 'flappy', cat: 'game', desc: 'Alias flappybird', run: perintah },
]
