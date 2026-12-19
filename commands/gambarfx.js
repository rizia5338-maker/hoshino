import sharp from 'sharp'
import { profilecard } from '../lib/profilecmd.js'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { ambilGambar } from '../lib/medialib.js'
import { FONT } from '../lib/fontutil.js'
import { db } from '../lib/db.js'
import { getKey } from '../lib/apikey.js'

const butuhGambar = (p, contoh) => `Kirim/balas gambar lalu ketik:\n${p}${contoh}`

async function jalankan(m, fn) {
  await m.react?.('⏳')
  try {
    await fn()
    await m.react?.('✅')
  } catch (e) {
    await m.react?.('❌')
    await m.balas('Gagal: ' + String(e.message || e).slice(0, 250))
  }
}

// ---------- PIXELATE ----------
async function pixelate(sock, m) {
  const n = Math.min(100, Math.max(2, parseInt(m.args[0]) || 16))
  const buf = await ambilGambar(m)
  if (!buf) return m.balas(butuhGambar('.pixelate', ' 16\n(angka 2-100, makin besar makin kasar)'))
  return jalankan(m, async () => {
    const base = await sharp(buf).rotate()
      .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).toBuffer()
    const { width: w, height: h } = await sharp(base).metadata()
    const kecil = await sharp(base)
      .resize(Math.max(1, Math.round(w / n)), Math.max(1, Math.round(h / n)), { kernel: 'cubic' })
      .toBuffer()
    const hasil = await sharp(kecil).resize(w, h, { kernel: 'nearest' }).jpeg({ quality: 92 }).toBuffer()
    await sock.sendMessage(m.chat, { image: hasil, caption: `✅ Pixelate (${n})` }, { quoted: m.raw })
  })
}

// ---------- INVERT ----------
async function invert(sock, m) {
  const buf = await ambilGambar(m)
  if (!buf) return m.balas(butuhGambar('.invert', ''))
  return jalankan(m, async () => {
    const hasil = await sharp(buf).rotate().negate({ alpha: false }).jpeg({ quality: 92 }).toBuffer()
    await sock.sendMessage(m.chat, { image: hasil, caption: '✅ Invert' }, { quoted: m.raw })
  })
}

// ---------- REMOVEBG ----------
async function removebg(sock, m) {
  const buf = await ambilGambar(m)
  if (!buf) return m.balas(butuhGambar('.removebg', '\n.removebg stiker  (hasil jadi stiker)'))
  const key = getKey('removebg') || process.env.REMOVEBG_API_KEY
  if (!key) return m.balas('API key removebg belum diset.\nOwner: .setapikey removebg <key> (di chat pribadi bot)\nKey didapat dari remove.bg/api')

  return jalankan(m, async () => {
    const jpg = await sharp(buf).rotate()
      .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 92 }).toBuffer()
    const form = new FormData()
    form.append('image_file', new Blob([jpg], { type: 'image/jpeg' }), 'in.jpg')
    form.append('size', 'auto')

    const res = await fetch('https://api.remove.bg/v1.0/removebg', {
      method: 'POST', headers: { 'X-Api-Key': key }, body: form,
    })
    if (!res.ok) {
      const kode = res.status
      if (kode === 402) throw new Error('Kuota remove.bg habis.')
      if (kode === 401 || kode === 403) throw new Error('API key removebg ditolak. Cek .setapikey removebg')
      if (kode === 429) throw new Error('Terlalu banyak permintaan, coba lagi sebentar.')
      throw new Error(`API ${kode}: ${(await res.text()).slice(0, 150)}`)
    }
    const png = Buffer.from(await res.arrayBuffer())

    if (/stiker|sticker/i.test(m.args.join(' '))) {
      const webp = await sharp(png)
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 90 }).toBuffer()
      await sock.sendMessage(m.chat, { sticker: webp }, { quoted: m.raw })
    } else {
      // dikirim sebagai dokumen agar transparansinya tidak hilang
      await sock.sendMessage(m.chat,
        { document: png, mimetype: 'image/png', fileName: 'removebg.png', caption: '✅ Latar dihapus' },
        { quoted: m.raw })
    }
  })
}

export default [
  { name: 'pixelate', cat: 'edit', desc: 'Efek pixel pada gambar', run: pixelate },
  { name: 'pixel', cat: 'edit', desc: 'Alias pixelate', run: pixelate },
  { name: 'invert', cat: 'edit', desc: 'Balik warna gambar', run: invert },
  { name: 'removebg', cat: 'edit', desc: 'Hapus latar gambar (butuh API key)', run: removebg },
  { name: 'rmbg', cat: 'edit', desc: 'Alias removebg', run: removebg },
  { name: 'profilecard', cat: 'info', desc: 'Kartu profil dengan foto, poin, rank', run: profilecard },
  { name: 'profilexard', cat: 'info', desc: 'Alias profilecard', run: profilecard },
]
