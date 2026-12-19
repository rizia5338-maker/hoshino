import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir } from '../lib/media.js'
import { config } from '../config.js'

const P = config.prefix
const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '')

// ---------- .warna ----------
const namaWarna = {
  merah: 'FF0000', biru: '0000FF', hijau: '008000', kuning: 'FFFF00', ungu: '800080', oranye: 'FFA500',
  pink: 'FFC0CB', hitam: '000000', putih: 'FFFFFF', abu: '808080', abuabu: '808080', cokelat: '8B4513',
  coklat: '8B4513', tosca: '40E0D0', emas: 'FFD700', perak: 'C0C0C0', krem: 'FFFDD0', navy: '000080',
  biruLaut: '000080', hijaumuda: '90EE90', birumuda: 'ADD8E6', maroon: '800000', salmon: 'FA8072',
}

const hslDari = (r, g, b) => {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]
}

const bacaWarna = (args) => {
  const mentah = args.join(' ').trim()
  const rgb = mentah.match(/^(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})$/)
  if (rgb) {
    const v = rgb.slice(1).map(Number)
    if (v.some((x) => x > 255)) return null
    return v.map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()
  }
  const t = mentah.toLowerCase().replace(/^#/, '')
  if (namaWarna[norm(t)]) return namaWarna[norm(t)]
  if (/^[0-9a-f]{3}$/.test(t)) return [...t].map((c) => c + c).join('').toUpperCase()
  if (/^[0-9a-f]{6}$/.test(t)) return t.toUpperCase()
  return null
}

const warna = async (sock, m) => {
  if (!m.args.length) {
    return m.balas(
      `🎨 *WARNA*\n\n▸ ${P}warna ff5733\n▸ ${P}warna #f53\n▸ ${P}warna 255 87 51\n▸ ${P}warna biru\n▸ ${P}warna acak\n\n` +
        `Nama yang dikenal: ${Object.keys(namaWarna).filter((k) => k !== 'biruLaut').join(', ')}`
    )
  }

  const hex =
    m.args[0].toLowerCase() === 'acak'
      ? Array.from({ length: 3 }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, '0')).join('').toUpperCase()
      : bacaWarna(m.args)
  if (!hex) return m.balas('Warna tidak dikenali. Contoh: .warna ff5733, .warna 255 87 51, atau .warna biru')

  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  const [h, s, l] = hslDari(r, g, b)

  const dir = buatDir()
  try {
    const png = path.join(dir, 'warna.png')
    await ffmpeg(['-y', '-f', 'lavfi', '-i', `color=c=0x${hex}:s=400x400`, '-frames:v', '1', png])
    await sock.sendMessage(
      m.chat,
      { image: fs.readFileSync(png), caption: `🎨 *#${hex}*\n\nHEX : #${hex}\nRGB : ${r}, ${g}, ${b}\nHSL : ${h}°, ${s}%, ${l}%` },
      { quoted: m.raw }
    )
  } catch (e) {
    // Gambar gagal dibuat: kirim kodenya saja
    await m.balas(`🎨 *#${hex}*\n\nHEX : #${hex}\nRGB : ${r}, ${g}, ${b}\nHSL : ${h}°, ${s}%, ${l}%`)
  } finally {
    hapusDir(dir)
  }
}

// ---------- .jamdunia ----------
const kota = [
  { n: 'Jakarta', tz: 'Asia/Jakarta', a: ['wib', 'jawa', 'sumatra', 'bandung', 'surabaya'] },
  { n: 'Makassar', tz: 'Asia/Makassar', a: ['wita', 'bali', 'denpasar'] },
  { n: 'Jayapura', tz: 'Asia/Jayapura', a: ['wit', 'papua', 'ambon'] },
  { n: 'Tokyo', tz: 'Asia/Tokyo', a: ['jepang', 'japan', 'osaka'] },
  { n: 'Seoul', tz: 'Asia/Seoul', a: ['korea'] },
  { n: 'Beijing', tz: 'Asia/Shanghai', a: ['shanghai', 'china', 'tiongkok'] },
  { n: 'Singapura', tz: 'Asia/Singapore', a: ['singapore'] },
  { n: 'Kuala Lumpur', tz: 'Asia/Kuala_Lumpur', a: ['malaysia'] },
  { n: 'Bangkok', tz: 'Asia/Bangkok', a: ['thailand'] },
  { n: 'Manila', tz: 'Asia/Manila', a: ['filipina'] },
  { n: 'Mumbai', tz: 'Asia/Kolkata', a: ['delhi', 'india'] },
  { n: 'Dubai', tz: 'Asia/Dubai', a: ['uea', 'uae'] },
  { n: 'Mekkah', tz: 'Asia/Riyadh', a: ['makkah', 'riyadh', 'madinah', 'arabsaudi'] },
  { n: 'Istanbul', tz: 'Europe/Istanbul', a: ['turki'] },
  { n: 'Kairo', tz: 'Africa/Cairo', a: ['cairo', 'mesir'] },
  { n: 'Moskow', tz: 'Europe/Moscow', a: ['moscow', 'rusia'] },
  { n: 'London', tz: 'Europe/London', a: ['inggris', 'uk'] },
  { n: 'Paris', tz: 'Europe/Paris', a: ['prancis', 'perancis'] },
  { n: 'Berlin', tz: 'Europe/Berlin', a: ['jerman'] },
  { n: 'Madrid', tz: 'Europe/Madrid', a: ['spanyol'] },
  { n: 'Amsterdam', tz: 'Europe/Amsterdam', a: ['belanda'] },
  { n: 'New York', tz: 'America/New_York', a: ['amerika', 'usa', 'washington'] },
  { n: 'Chicago', tz: 'America/Chicago', a: [] },
  { n: 'Los Angeles', tz: 'America/Los_Angeles', a: ['california'] },
  { n: 'Toronto', tz: 'America/Toronto', a: ['kanada'] },
  { n: 'Sao Paulo', tz: 'America/Sao_Paulo', a: ['brasil'] },
  { n: 'Sydney', tz: 'Australia/Sydney', a: ['melbourne', 'australia'] },
  { n: 'Auckland', tz: 'Pacific/Auckland', a: ['selandiabaru', 'newzealand'] },
]
const utama = ['Jakarta', 'Tokyo', 'Dubai', 'London', 'Paris', 'New York', 'Los Angeles', 'Sydney']

const offsetMenit = (tz, d = new Date()) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  )
  const lokal = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return Math.round((lokal - Math.floor(d.getTime() / 1000) * 1000) / 60000)
}

const jamDi = (k) => {
  const d = new Date()
  const tanggal = d.toLocaleDateString('id-ID', { timeZone: k.tz, weekday: 'long', day: 'numeric', month: 'long' })
  const jam = d.toLocaleTimeString('id-ID', { timeZone: k.tz, hour: '2-digit', minute: '2-digit', hour12: false })
  const selisih = offsetMenit(k.tz, d) - offsetMenit('Asia/Jakarta', d)
  let ket = 'sama dengan WIB'
  if (selisih !== 0) {
    const jml = Math.abs(selisih)
    const jamS = Math.floor(jml / 60)
    const mnt = jml % 60
    ket = `${jamS ? `${jamS} jam` : ''}${jamS && mnt ? ' ' : ''}${mnt ? `${mnt} menit` : ''} ${selisih > 0 ? 'lebih cepat' : 'lebih lambat'} dari WIB`
  }
  return { tanggal, jam, ket }
}

const jamdunia = async (s, m) => {
  const q = norm(m.args.join(' '))
  if (!q) {
    const baris = utama.map((n) => {
      const k = kota.find((x) => x.n === n)
      const j = jamDi(k)
      return `🕒 *${k.n}*  ${j.jam}\n    ${j.tanggal}`
    })
    return m.balas(`🌏 *JAM DUNIA*\n\n${baris.join('\n\n')}\n\n_Cari kota lain: ${P}jamdunia tokyo_`)
  }

  const k = kota.find((x) => norm(x.n) === q || x.a.includes(q))
  if (!k) return m.balas(`Kota tidak ada di daftar.\n\nTersedia: ${kota.map((x) => x.n).join(', ')}`)
  const j = jamDi(k)
  await m.balas(`🌏 *${k.n.toUpperCase()}*\n\n🕒 *${j.jam}*\n📅 ${j.tanggal}\n📍 ${j.ket}`)
}

// ---------- .persen ----------
const num = (s) => {
  const t = String(s).replace(/[%+]/g, '').replace(/^-/, '').replace(',', '.')
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return parseFloat(t.replace(/\./g, ''))
  return /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN
}
const fmt = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 })

const bantuanPersen =
  `🧮 *PERSEN*\n\n` +
  `▸ ${P}persen 20% 150\n   20% dari 150\n` +
  `▸ ${P}persen 30 150\n   30 adalah berapa persen dari 150\n` +
  `▸ ${P}persen 150 +20%\n   naik 20% dari 150\n` +
  `▸ ${P}persen 150 -20%\n   turun 20% dari 150\n\n` +
  `Kata "dari" boleh ditulis, misalnya ${P}persen 20% dari 150`

const persen = async (s, m) => {
  const args = m.args.filter((a) => a.toLowerCase() !== 'dari')
  if (args.length !== 2) return m.balas(bantuanPersen)
  const [a, b] = args
  const aP = a.endsWith('%')
  const bP = b.endsWith('%')

  // 20% 150  ->  20% dari 150
  if (aP && !bP) {
    const p = num(a)
    const dasar = num(b)
    if (isNaN(p) || isNaN(dasar)) return m.balas(bantuanPersen)
    return m.balas(`🧮 ${fmt(p)}% dari ${fmt(dasar)} = *${fmt((dasar * p) / 100)}*`)
  }

  // 150 +20% / 150 -20% / 150 20%
  if (bP && !aP) {
    const p = num(b)
    const dasar = num(a)
    if (isNaN(p) || isNaN(dasar)) return m.balas(bantuanPersen)
    const naik = b.startsWith('+')
    const turun = b.startsWith('-')
    const delta = (dasar * p) / 100
    if (naik) return m.balas(`🧮 ${fmt(dasar)} naik ${fmt(p)}%\n\n➕ Tambahan: ${fmt(delta)}\n= *${fmt(dasar + delta)}*`)
    if (turun) return m.balas(`🧮 ${fmt(dasar)} turun ${fmt(p)}%\n\n➖ Pengurangan: ${fmt(delta)}\n= *${fmt(dasar - delta)}*`)
    return m.balas(`🧮 ${fmt(p)}% dari ${fmt(dasar)} = *${fmt(delta)}*`)
  }

  // 30 150  ->  30 adalah berapa persen dari 150
  if (!aP && !bP) {
    const x = num(a)
    const y = num(b)
    if (isNaN(x) || isNaN(y)) return m.balas(bantuanPersen)
    if (y === 0) return m.balas('Pembaginya tidak boleh 0.')
    return m.balas(`🧮 ${fmt(x)} adalah *${fmt((x / y) * 100)}%* dari ${fmt(y)}`)
  }

  await m.balas(bantuanPersen)
}

export default [
  { name: 'warna', cat: 'tools', desc: 'Contoh warna dan kodenya (.warna ff5733, .warna biru, .warna acak)', run: warna },
  { name: 'jamdunia', cat: 'tools', desc: 'Jam di kota lain dan selisihnya dengan WIB (.jamdunia tokyo)', run: jamdunia },
  { name: 'persen', cat: 'tools', desc: 'Hitung persen (.persen 20% 150, .persen 30 150, .persen 150 +20%)', run: persen },
]