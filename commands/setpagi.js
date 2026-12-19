import fs from 'fs'
import path from 'path'

const DIR = path.join(process.cwd(), 'media', 'pagi')

// Cari paket baileys yang dipasang di package.json, lalu ambil fungsi unduhnya
async function unduhStiker(stiker) {
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'))
  const kandidat = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((n) => /baileys/i.test(n))
  let dl
  for (const n of kandidat) {
    try {
      const mod = await import(n)
      dl = mod.downloadContentFromMessage || mod.default?.downloadContentFromMessage
      if (dl) break
    } catch {}
  }
  if (!dl) throw new Error('fungsi unduh dari paket baileys tidak ditemukan')
  const stream = await dl(stiker, 'sticker')
  const bagian = []
  for await (const c of stream) bagian.push(c)
  return Buffer.concat(bagian)
}

const daftar = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.webp')) : [])

export default {
  name: 'setpagi',
  cat: 'owner',
  owner: true,
  desc: 'Tambah sticker selamat pagi: balas sticker dengan .setpagi (.setpagi list / reset)',
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    fs.mkdirSync(DIR, { recursive: true })

    if (sub === 'list') return m.balas(`🌅 Ada ${daftar().length} sticker selamat pagi.`)
    if (sub === 'reset') {
      for (const f of daftar()) fs.unlinkSync(path.join(DIR, f))
      return m.balas('🗑️ Semua sticker selamat pagi dihapus. Bot kembali memakai sticker bawaan.')
    }

    const st = m.raw?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.stickerMessage
    if (!st) return m.balas('Balas sebuah *sticker* dengan perintah ini.\nContoh: balas sticker lalu ketik .setpagi')

    try {
      const buf = await unduhStiker(st)
      fs.writeFileSync(path.join(DIR, `pagi-${Date.now()}.webp`), buf)
      return m.balas(`✅ Sticker disimpan. Total sekarang ${daftar().length}. Dipilih acak saat ada yang bilang selamat pagi.`)
    } catch (e) {
      return m.balas('⚠️ Gagal menyimpan sticker: ' + e.message)
    }
  },
}
