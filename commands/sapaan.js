import fs from 'fs'
import path from 'path'

const COOLDOWN = 5000 // jeda per orang per chat
const DIR = path.join(process.cwd(), 'media', 'pagi')
const PAGI = /\b(selamat pagi|met pagi|ohayou|ohayo|good morning|gud morning)\b/
const SALAM = /as+alamu?a?l[ae][iy]?kum/ // dicocokkan ke teks tanpa spasi/tanda baca

const terakhir = new Map()
let bawaan = null

// Pilih acak dari media/pagi/*.webp; kalau kosong pakai sticker bawaan buatan sharp
async function stikerPagi() {
  const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.webp')) : []
  if (files.length) return fs.readFileSync(path.join(DIR, files[Math.floor(Math.random() * files.length)]))
  if (bawaan) return bawaan
  const { default: sharp } = await import('sharp')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <rect width="512" height="512" rx="90" fill="#FFD166"/>
    <circle cx="256" cy="190" r="95" fill="#FF9F1C"/>
    <text x="256" y="400" font-size="70" font-family="sans-serif" font-weight="bold" fill="#5C3D00" text-anchor="middle">Selamat Pagi</text>
  </svg>`
  return (bawaan = await sharp(Buffer.from(svg)).webp().toBuffer())
}

const boleh = (chat, sender, jenis) => {
  const k = `${chat}:${sender}:${jenis}`
  if (Date.now() - (terakhir.get(k) || 0) < COOLDOWN) return false
  terakhir.set(k, Date.now())
  return true
}

async function sapa(sock, m) {
  console.log('[sapaan] masuk:', JSON.stringify(m.teks), 'fromMe=', m.raw?.key?.fromMe)
  try {
    if (m.raw?.key?.fromMe) return false
    const t = String(m.teks || '').toLowerCase()
    if (!t || t.length > 80) return false
    const huruf = t.replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()

    if (false && SALAM.test(huruf.replace(/\s/g, ''))) {
      if (boleh(m.chat, m.sender, 'salam'))
        await sock.sendMessage(m.chat, { text: "Wa'alaikumussalam warahmatullahi wabarakatuh 🙏" }, { quoted: m.raw })
    } else if (PAGI.test(huruf) || (huruf.split(' ').length <= 3 && /(^| )pagi( |$)/.test(huruf))) {
      if (boleh(m.chat, m.sender, 'pagi'))
        await sock.sendMessage(m.chat, { sticker: await stikerPagi() }, { quoted: m.raw })
    }
  } catch (e) {
    console.log('sapaan:', e.message)
  }
  return false // jangan menghalangi hook lain
}

export default {
  name: 'sapaan',
  cat: 'game',
  desc: 'Balasan otomatis: selamat pagi/ohayou/good morning (sticker) (salam dimatikan)',
  onMessage: sapa,
}
