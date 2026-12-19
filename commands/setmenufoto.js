import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { cariMedia, unduh } from '../lib/media.js'
import { config } from '../config.js'

const P = config.prefix
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'media')

export default {
  name: 'setmenufoto',
  cat: 'owner',
  owner: true,
  desc: 'Ganti foto di atas .menu (kirim foto dengan caption .setmenufoto, atau reply foto)',
  run: async (sock, m) => {
    const media = cariMedia(m, ['image'])
    if (!media) {
      return m.balas(`📸 Kirim sebuah *foto* (bukan dokumen) dengan caption *${P}setmenufoto*, atau reply foto itu dengan *${P}setmenufoto*.`)
    }
    try {
      const data = await unduh(sock, media.target)
      if (data.length > 10 * 1024 * 1024) return m.balas('Foto terlalu besar (maks 10 MB).')

      fs.mkdirSync(dir, { recursive: true })
      for (const f of ['menu.jpg', 'menu.jpeg', 'menu.png']) fs.rmSync(path.join(dir, f), { force: true })
      fs.writeFileSync(path.join(dir, 'menu.jpg'), data)

      await sock.sendMessage(m.chat, { image: data, caption: `✅ Foto menu diganti.\nKetik *${P}menu* untuk melihat hasilnya.` }, { quoted: m.raw })
    } catch (e) {
      console.log(`✖ setmenufoto: ${e.message}`)
      await m.balas(`Gagal menyimpan foto: ${e.message}`.slice(0, 300))
    }
  },
}