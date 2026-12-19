import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { spawn } from 'child_process'
import { ffmpeg, buatDir, hapusDir } from '../lib/media.js'
import { cariFont, bungkus, esc } from '../lib/font.js'
import { config } from '../config.js'

const P = config.prefix
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const skrip = path.join(root, 'lib', 'brat.py')
const cacheEmoji = path.join(root, 'media', 'emoji')
const NOFONT = 'Font tidak ditemukan. Taruh file font .ttf apa pun di folder media dengan nama font.ttf, lalu coba lagi.'

const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const adaEmoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u

// Pecah teks jadi kata-kata, tiap kata berisi huruf dan emoji
const pecah = (teks) => {
  const kata = []
  let cur = []
  for (const { segment } of seg.segment(teks)) {
    if (/^\s+$/.test(segment)) {
      if (cur.length) {
        kata.push(cur)
        cur = []
      }
      continue
    }
    cur.push(adaEmoji.test(segment) ? { t: 'e', v: segment } : { t: 'c', v: segment })
  }
  if (cur.length) kata.push(cur)
  // Kata yang terlalu panjang dipotong tiap 14 karakter
  return kata.flatMap((k) => {
    const bagian = []
    for (let i = 0; i < k.length; i += 14) bagian.push(k.slice(i, i + 14))
    return bagian
  })
}

const kodeEmoji = (s) => {
  const cps = [...s].map((c) => c.codePointAt(0).toString(16))
  return (cps.includes('200d') ? cps : cps.filter((c) => c !== 'fe0f')).join('-')
}

// Unduh gambar emoji (Twemoji), disimpan supaya tidak diunduh ulang
const ambilEmoji = async (s) => {
  const kode = kodeEmoji(s)
  const file = path.join(cacheEmoji, `${kode}.png`)
  if (fs.existsSync(file)) return file
  try {
    const r = await fetch(`https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${kode}.png`, {
      signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return null
    fs.mkdirSync(cacheEmoji, { recursive: true })
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()))
    return file
  } catch {
    return null
  }
}

const jalankanPython = (input) =>
  new Promise((res, rej) => {
    const coba = (cmd, sisa) => {
      let selesai = false
      const akhir = (err) => {
        if (selesai) return
        selesai = true
        clearTimeout(timer)
        err ? rej(err) : res()
      }
      const p = spawn(cmd, [skrip], { stdio: ['pipe', 'pipe', 'pipe'] })
      const timer = setTimeout(() => {
        p.kill()
        akhir(new Error('Python terlalu lama'))
      }, 30000)
      let galat = ''
      p.stderr.on('data', (d) => (galat += d))
      p.stdin.on('error', () => {})
      p.on('error', (e) => {
        if (e.code === 'ENOENT' && sisa.length) {
          selesai = true
          clearTimeout(timer)
          return coba(sisa[0], sisa.slice(1))
        }
        akhir(new Error(e.code === 'ENOENT' ? 'Python belum terpasang' : e.message))
      })
      p.on('close', (kode) => akhir(kode === 0 ? null : new Error(galat.trim().split('\n').pop() || 'Python gagal')))
      p.stdin.end(JSON.stringify(input))
    }
    coba('python3', ['python'])
  })

// Cadangan tanpa emoji lewat ffmpeg, latar putih
const bratCadangan = async (dir, teks, keluar) => {
  const font = cariFont(false)
  if (!font) throw new Error(NOFONT)
  const ukuran = teks.length <= 8 ? 150 : teks.length <= 25 ? 100 : teks.length <= 60 ? 68 : 48
  const baris = bungkus(teks, Math.max(4, Math.floor(464 / (ukuran * 0.52))))
  const tf = path.join(dir, 'teks.txt')
  fs.writeFileSync(tf, baris.join('\n'))
  const vf =
    `drawtext=fontfile='${esc(font)}':textfile='${esc(tf)}':expansion=none:fontsize=${ukuran}` +
    `:fontcolor=black:x=24:y=24:line_spacing=${Math.round(ukuran * 0.08)},gblur=sigma=1.4`
  await ffmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=white:s=512x512', '-vf', vf, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '90', keluar])
}

const ambilTeks = (m) => {
  if (m.args.length) return m.args.join(' ').trim()
  const q = m.raw.message?.extendedTextMessage?.contextInfo?.quotedMessage
  return (q?.conversation || q?.extendedTextMessage?.text || '').trim()
}

const brat = async (sock, m) => {
  const teks = ambilTeks(m).toLowerCase()
  if (!teks) return m.balas(`Contoh: *${P}brat halo semuanya 😎*\nAtau reply sebuah pesan teks dengan ${P}brat`)
  if (teks.length > 150) return m.balas('Teks maksimal 150 karakter.')

  const dir = buatDir()
  try {
    const keluar = path.join(dir, 'brat.webp')
    const font = cariFont(false)
    let gagalEmoji = 0
    let dipakaiCadangan = false

    try {
      if (!font) throw new Error(NOFONT)
      const kata = []
      for (const k of pecah(teks)) {
        const baru = []
        for (const tk of k) {
          if (tk.t === 'c') baru.push(tk)
          else {
            const f = await ambilEmoji(tk.v)
            if (f) baru.push({ t: 'e', f })
            else gagalEmoji++
          }
        }
        if (baru.length) kata.push(baru)
      }
      if (!kata.length) throw new Error('teks kosong')

      const png = path.join(dir, 'brat.png')
      await jalankanPython({ font, out: png, words: kata })
      await ffmpeg(['-y', '-i', png, '-c:v', 'libwebp', '-quality', '90', keluar])
    } catch (e) {
      // Python/Pillow belum ada: pakai cara lama tanpa emoji
      dipakaiCadangan = true
      await bratCadangan(dir, teks.replace(/\p{Extended_Pictographic}/gu, '').trim() || '.', keluar)
    }

    if (!fs.existsSync(keluar)) throw new Error('hasil kosong')
    await sock.sendMessage(m.chat, { sticker: fs.readFileSync(keluar) }, { quoted: m.raw })

    if (dipakaiCadangan && adaEmoji.test(teks)) {
      await m.balas('ℹ️ Emoji tidak ditampilkan karena Python/Pillow belum terpasang. Jalankan: pkg install python python-pillow')
    } else if (gagalEmoji) {
      await m.balas(`ℹ️ ${gagalEmoji} emoji tidak bisa dimuat (cek internet atau emoji itu belum didukung).`)
    }
  } catch (e) {
    await m.balas(`Gagal membuat brat: ${e.message}`.slice(0, 400))
  } finally {
    hapusDir(dir)
  }
}

export default { name: 'brat', cat: 'media', desc: 'Stiker teks gaya brat berlatar putih, emoji ikut tampil (.brat halo 😎)', run: brat }