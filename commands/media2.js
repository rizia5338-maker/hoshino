import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'

export default [
  {
    name: 'toimg',
    cat: 'media',
    desc: 'Ubah stiker jadi gambar (reply stiker dengan .toimg), stiker biasa',
    run: async (sock, m) => {
      const media = cariMedia(m, ['sticker'])
      if (!media) return m.balas('Reply stiker dengan .toimg')
      const dir = buatDir()
      try {
        const masuk = path.join(dir, 'masuk.webp')
        const keluar = path.join(dir, 'gambar.png')
        fs.writeFileSync(masuk, await unduh(sock, media.target))
        await ffmpeg(['-y', '-i', masuk, '-frames:v', '1', keluar])
        await sock.sendMessage(m.chat, { image: fs.readFileSync(keluar) }, { quoted: m.raw })
      } catch (e) {
        await m.balas(`Gagal mengubah stiker (stiker bergerak belum didukung): ${e.message}`.slice(0, 400))
      } finally {
        hapusDir(dir)
      }
    },
  },
  {
    name: 'speed',
    cat: 'media',
    desc: 'Ubah kecepatan audio (reply audio/voice note dengan .speed 1.5), rentang 0.5-2',
    run: async (sock, m) => {
      const x = parseFloat((m.args[0] || '').replace(',', '.'))
      if (!x || x < 0.5 || x > 2) return m.balas('Contoh: reply audio dengan .speed 1.5\n(rentang 0.5 sampai 2, di bawah 1 = lebih lambat)')
      const media = cariMedia(m, ['audio', 'video'])
      if (!media) return m.balas('Reply audio atau voice note dengan .speed 1.5')
      const dir = buatDir()
      try {
        const masuk = path.join(dir, 'masuk.bin')
        const keluar = path.join(dir, 'hasil.mp3')
        fs.writeFileSync(masuk, await unduh(sock, media.target))
        await ffmpeg(['-y', '-t', '300', '-i', masuk, '-vn', '-filter:a', `atempo=${x}`, '-c:a', 'libmp3lame', '-q:a', '4', keluar])
        await sock.sendMessage(m.chat, { audio: fs.readFileSync(keluar), mimetype: 'audio/mpeg' }, { quoted: m.raw })
      } catch (e) {
        await m.balas(`Gagal mengubah kecepatan: ${e.message}`.slice(0, 400))
      } finally {
        hapusDir(dir)
      }
    },
  },
]