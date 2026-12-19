import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'

const MAKS_STIKER = 950 * 1024 // batas stiker bergerak WhatsApp sekitar 1 MB

const kotak = 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:-1:-1:color=0x00000000'

const ok = (f) => fs.existsSync(f) && fs.statSync(f).size >= 1000

// WebP bergerak punya penanda "ANIM" di dalam file
const bergerak = (f) => {
  try {
    return fs.readFileSync(f).includes('ANIM')
  } catch {
    return false
  }
}

// Dicoba berurutan dari kualitas tinggi ke rendah sampai hasilnya bergerak dan muat di bawah 1 MB
const percobaan = [
  { enc: 'libwebp_anim', q: 55, fps: 15, t: 8 },
  { enc: 'libwebp_anim', q: 35, fps: 12, t: 6 },
  { enc: 'libwebp_anim', q: 20, fps: 10, t: 5 },
  { enc: 'libwebp', q: 55, fps: 15, t: 8 },
  { enc: 'libwebp', q: 30, fps: 10, t: 5 },
]

const stikerGerak = async (masuk, keluar) => {
  let pernahBergerak = false
  for (const p of percobaan) {
    try {
      fs.rmSync(keluar, { force: true })
      await ffmpeg([
        '-y', '-t', String(p.t), '-i', masuk,
        '-vf', `fps=${p.fps},${kotak}`,
        '-an', '-c:v', p.enc, '-quality', String(p.q), '-compression_level', '4', '-loop', '0',
        keluar,
      ])
      if (!ok(keluar) || !bergerak(keluar)) continue
      pernahBergerak = true
      if (fs.statSync(keluar).size <= MAKS_STIKER) return keluar
    } catch {
      // encoder tidak ada atau gagal, coba percobaan berikutnya
    }
  }
  if (pernahBergerak) throw new Error('Videonya terlalu berat untuk dijadikan stiker (lebih dari 1 MB). Coba video yang lebih pendek.')
  throw new Error('ffmpeg di HP-mu belum bisa membuat stiker bergerak. Coba: pkg upgrade ffmpeg')
}

const buatSticker = async (sock, m) => {
  const media = cariMedia(m, ['image', 'video'])
  if (!media) return m.balas('Kirim gambar/video pendek dengan caption .s, atau reply gambar/video dengan .s')

  const dir = buatDir()
  const masuk = path.join(dir, 'masuk.bin')
  const keluar = path.join(dir, 'stiker.webp')

  try {
    fs.writeFileSync(masuk, await unduh(sock, media.target))

    if (media.tipe === 'image') {
      await ffmpeg(['-y', '-i', masuk, '-vf', kotak, '-c:v', 'libwebp', '-quality', '70', keluar])
    } else {
      await stikerGerak(masuk, keluar)
    }
    await sock.sendMessage(m.chat, { sticker: fs.readFileSync(keluar) }, { quoted: m.raw })
  } catch (e) {
    await m.balas(`Gagal memproses: ${e.message}`.slice(0, 400))
  } finally {
    hapusDir(dir)
  }
}

export default [
  { name: 'sticker', hidden: true, cat: 'media', desc: 'Sama seperti .s', run: buatSticker },
  { name: 's', cat: 'media', desc: 'Buat stiker dari gambar atau video pendek (kirim atau reply)', run: buatSticker },
]