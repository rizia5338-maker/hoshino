import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'

// Memperbesar 2x (maks 2048 px), mengurangi noise, mempertajam, dan sedikit memperkuat warna
const saring =
  "scale=w='min(iw*2,2048)':h='min(ih*2,2048)':force_original_aspect_ratio=decrease:flags=lanczos," +
  'hqdn3d=1.5:1.5:6:6,unsharp=5:5:0.9:5:5:0.0,eq=contrast=1.05:saturation=1.12'

const proses = async (sock, m) => {
  const media = cariMedia(m, ['image'])
  if (!media) return m.balas('Kirim gambar dengan caption .remini, atau reply gambar dengan .remini')

  await m.balas('⏳ Memproses gambar...')
  const dir = buatDir()
  try {
    const masuk = path.join(dir, 'masuk.jpg')
    const keluar = path.join(dir, 'hasil.jpg')
    fs.writeFileSync(masuk, await unduh(sock, media.target))
    await ffmpeg(['-y', '-i', masuk, '-vf', saring, '-q:v', '2', keluar])
    await sock.sendMessage(
      m.chat,
      { image: fs.readFileSync(keluar), caption: '✨ Selesai (diperbesar & dipertajam)' },
      { quoted: m.raw }
    )
  } catch (e) {
    await m.balas(`Gagal memproses gambar: ${e.message}`.slice(0, 400))
  } finally {
    hapusDir(dir)
  }
}

export default [
  {
    name: 'remini',
    cat: 'media',
    desc: 'Perjelas gambar buram: diperbesar 2x, dikurangi noise, dipertajam (bukan AI)',
    run: proses,
  },
  { name: 'hd', hidden: true, cat: 'media', desc: 'Sama seperti .remini', run: proses },
]