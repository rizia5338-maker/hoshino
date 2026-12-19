import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'
import { cariFont, bungkus, esc } from '../lib/font.js'
import { config } from '../config.js'

const P = config.prefix
const NOFONT = 'Font tidak ditemukan. Taruh file font .ttf apa pun di folder media dengan nama font.ttf, lalu coba lagi.'

// Teks dari argumen, atau dari pesan yang di-reply
const ambilTeks = (m) => {
  if (m.args.length) return m.args.join(' ').trim()
  const q = m.raw.message?.extendedTextMessage?.contextInfo?.quotedMessage
  return (q?.conversation || q?.extendedTextMessage?.text || '').trim()
}

// ---------- .brat ----------
const brat = async (sock, m) => {
  const teks = ambilTeks(m).toLowerCase()
  if (!teks) return m.balas(`Contoh: *${P}brat halo semuanya*\nAtau reply sebuah pesan teks dengan ${P}brat`)
  if (teks.length > 150) return m.balas('Teks maksimal 150 karakter.')
  const font = cariFont(false)
  if (!font) return m.balas(NOFONT)

  // Makin pendek teks, makin besar hurufnya
  const ukuran = teks.length <= 8 ? 150 : teks.length <= 25 ? 100 : teks.length <= 60 ? 68 : 48
  const baris = bungkus(teks, Math.max(4, Math.floor(464 / (ukuran * 0.52))))

  const dir = buatDir()
  try {
    const tf = path.join(dir, 'teks.txt')
    const keluar = path.join(dir, 'brat.webp')
    fs.writeFileSync(tf, baris.join('\n'))
    const vf =
      `drawtext=fontfile='${esc(font)}':textfile='${esc(tf)}':expansion=none:fontsize=${ukuran}` +
      `:fontcolor=black:x=24:y=24:line_spacing=${Math.round(ukuran * 0.08)},gblur=sigma=1.4`
    await ffmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=0x8ACF00:s=512x512', '-vf', vf, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '90', keluar])
    if (!fs.existsSync(keluar)) throw new Error('hasil kosong')
    await sock.sendMessage(m.chat, { sticker: fs.readFileSync(keluar) }, { quoted: m.raw })
  } catch (e) {
    await m.balas(`Gagal membuat brat: ${e.message}`.slice(0, 400))
  } finally {
    hapusDir(dir)
  }
}

// ---------- .smeme ----------
const smeme = async (sock, m) => {
  const mentah = ambilTeks(m)
  const bagian = mentah.split('|').map((x) => x.trim().toUpperCase())
  const atas = bagian[0] || ''
  const bawah = bagian[1] || ''
  if (!atas && !bawah) return m.balas(`Reply gambar atau stiker dengan:\n*${P}smeme teks atas | teks bawah*\n\nContoh: ${P}smeme kamu | ketika hari senin`)
  if (atas.length > 80 || bawah.length > 80) return m.balas('Tiap teks maksimal 80 karakter.')

  const media = cariMedia(m, ['image', 'sticker'])
  if (!media) return m.balas(`Kirim gambar dengan caption ${P}smeme atas | bawah, atau reply gambar/stiker dengan perintah itu.`)
  const font = cariFont(true)
  if (!font) return m.balas(NOFONT)

  // Cari ukuran huruf terbesar yang membuat teks muat maksimal 3 baris
  const pilihUkuran = (t) => {
    for (const u of [52, 44, 36, 30, 24]) {
      const b = bungkus(t, Math.floor(480 / (u * 0.62)))
      if (b.length <= 3) return { u, b }
    }
    return { u: 22, b: bungkus(t, 40).slice(0, 3) }
  }

  const dir = buatDir()
  try {
    const masuk = path.join(dir, 'masuk.bin')
    const keluar = path.join(dir, 'smeme.webp')
    fs.writeFileSync(masuk, await unduh(sock, media.target))

    const filter = []
    const tulis = (nama, baris, ukuran, dariAtas) => {
      const tinggi = Math.round(ukuran * 1.18)
      baris.forEach((b, i) => {
        const tf = path.join(dir, `${nama}${i}.txt`)
        fs.writeFileSync(tf, b)
        const y = dariAtas ? `${10 + i * tinggi}` : `h-${10 + (baris.length - i) * tinggi}`
        filter.push(
          `drawtext=fontfile='${esc(font)}':textfile='${esc(tf)}':expansion=none:fontsize=${ukuran}` +
            `:fontcolor=white:borderw=3:bordercolor=black:x=(w-text_w)/2:y=${y}`
        )
      })
    }
    if (atas) {
      const { u, b } = pilihUkuran(atas)
      tulis('atas', b, u, true)
    }
    if (bawah) {
      const { u, b } = pilihUkuran(bawah)
      tulis('bawah', b, u, false)
    }

    const vf = [
      'scale=512:512:force_original_aspect_ratio=decrease',
      'format=rgba',
      ...filter,
      'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
    ].join(',')
    await ffmpeg(['-y', '-i', masuk, '-vf', vf, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '80', keluar])
    if (!fs.existsSync(keluar)) throw new Error('hasil kosong')
    await sock.sendMessage(m.chat, { sticker: fs.readFileSync(keluar) }, { quoted: m.raw })
  } catch (e) {
    await m.balas(`Gagal membuat stiker meme: ${e.message}`.slice(0, 400))
  } finally {
    hapusDir(dir)
  }
}

export default [
  { name: 'brat', cat: 'media', desc: 'Stiker teks gaya brat (.brat halo semuanya)', run: brat },
  { name: 'smeme', cat: 'media', desc: 'Stiker meme dari gambar/stiker (.smeme teks atas | teks bawah), reply gambar', run: smeme },
]