import { config } from '../config.js'

const P = config.prefix

const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const namaHari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const LEBAR = 27 // tujuh kolom, tiap kolom 4 karakter

// Tanggal hari ini menurut WIB
const hariIniWIB = () => {
  const [y, mo, d] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).split('-').map(Number)
  return { y, mo, d }
}

// Satu kolom selalu 4 karakter supaya rata. Hari ini diberi kurung siku.
const kolom = (hari, hariIni) => {
  const dd = String(hari).padStart(2, ' ')
  return hariIni ? `[${dd}]` : ` ${dd} `
}

const bangun = (bulan, tahun, hariIni) => {
  const mulai = (new Date(tahun, bulan - 1, 1).getDay() + 6) % 7 // Senin = 0
  const jumlah = new Date(tahun, bulan, 0).getDate()

  const baris = []
  let b = '  · '.repeat(mulai) // titik menandai kolom kosong sebelum tanggal 1
  let k = mulai
  for (let d = 1; d <= jumlah; d++) {
    b += kolom(d, d === hariIni)
    if (++k === 7) {
      baris.push(b.trimEnd())
      b = ''
      k = 0
    }
  }
  if (b.trim()) baris.push(b.trimEnd())

  const judul = `${namaBulan[bulan - 1].toUpperCase()} ${tahun}`
  const tengah = ' '.repeat(Math.max(0, Math.floor((LEBAR - judul.length) / 2))) + judul
  return '```\n' + [tengah, '-'.repeat(LEBAR), 'Sen Sel Rab Kam Jum Sab Min', ...baris].join('\n') + '\n```'
}

export default {
  name: 'kalender',
  cat: 'tools',
  desc: 'Kalender bulanan (.kalender, .kalender 12, .kalender 12 2026)',
  run: async (s, m) => {
    const h = hariIniWIB()
    let bulan = h.mo
    let tahun = h.y

    if (m.args[0] !== undefined) {
      bulan = parseInt(m.args[0], 10)
      if (m.args[1] !== undefined) tahun = parseInt(m.args[1], 10)
      if (!(bulan >= 1 && bulan <= 12) || !(tahun >= 1900 && tahun <= 2200)) {
        return m.balas(`Contoh: ${P}kalender, ${P}kalender 12, atau ${P}kalender 12 2026`)
      }
    }

    const iniBulanSekarang = bulan === h.mo && tahun === h.y
    let teks = `📅 *KALENDER*\n\n${bangun(bulan, tahun, iniBulanSekarang ? h.d : 0)}`

    if (iniBulanSekarang) {
      const hari = namaHari[new Date(Date.UTC(h.y, h.mo - 1, h.d)).getUTCDay()]
      teks += `\n📍 Hari ini: *${hari}, ${h.d} ${namaBulan[h.mo - 1]} ${h.y}*`
    }

    const sebelum = bulan === 1 ? { b: 12, t: tahun - 1 } : { b: bulan - 1, t: tahun }
    const sesudah = bulan === 12 ? { b: 1, t: tahun + 1 } : { b: bulan + 1, t: tahun }
    teks += `\n\n◀️ ${P}kalender ${sebelum.b} ${sebelum.t}\n▶️ ${P}kalender ${sesudah.b} ${sesudah.t}\n_Tanggal merah tidak ditampilkan._`

    await m.balas(teks)
  },
}