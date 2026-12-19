import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'

const ukur = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

export default {
  name: 'kompres',
  cat: 'media',
  desc: 'Kecilkan ukuran video atau gambar (reply atau kirim dengan caption .kompres)',
  run: async (sock, m) => {
    const media = cariMedia(m, ['video', 'image'])
    if (!media) return m.balas('Kirim video/gambar dengan caption .kompres, atau reply dengan .kompres')

    await m.balas('🗜️ Mengompres...')
    const dir = buatDir()
    try {
      const data = await unduh(sock, media.target)
      const masuk = path.join(dir, 'masuk.bin')
      fs.writeFileSync(masuk, data)

      const adaVideo = media.tipe === 'video'
      const keluar = path.join(dir, adaVideo ? 'kecil.mp4' : 'kecil.jpg')

      if (adaVideo) {
        const args = ['-y', '-t', '180', '-i', masuk, '-vf', 'scale=-2:min(480\\,ih)', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart']
        try {
          await ffmpeg([...args, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '32', '-pix_fmt', 'yuv420p', keluar])
        } catch {
          await ffmpeg([...args, '-c:v', 'mpeg4', '-q:v', '9', keluar])
        }
      } else {
        await ffmpeg(['-y', '-i', masuk, '-vf', 'scale=min(1280\\,iw):-2', '-q:v', '6', keluar])
      }

      if (!fs.existsSync(keluar) || fs.statSync(keluar).size < 500) throw new Error('hasil kosong')
      const asli = data.length
      const baru = fs.statSync(keluar).size

      if (baru >= asli) return await m.balas(`✅ Sudah cukup kecil (${ukur(asli)}), tidak ada yang bisa dihemat.`)

      const keterangan = `🗜️ ${ukur(asli)} → ${ukur(baru)} (hemat ${Math.round((1 - baru / asli) * 100)}%)`
      const isi = fs.readFileSync(keluar)
      await sock.sendMessage(m.chat, adaVideo ? { video: isi, caption: keterangan } : { image: isi, caption: keterangan }, { quoted: m.raw })
    } catch (e) {
      await m.balas(`Gagal mengompres: ${e.message}`.slice(0, 400))
    } finally {
      hapusDir(dir)
    }
  },
}