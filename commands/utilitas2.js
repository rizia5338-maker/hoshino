import { config } from '../config.js'

const P = config.prefix

const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const namaHari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

// Tanggal hari ini menurut WIB
const hariIniWIB = () => {
  const [y, mo, d] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).split('-').map(Number)
  return { y, mo, d }
}

// ---------- .kalender ----------
const kalender = async (s, m) => {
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

  const mulai = (new Date(tahun, bulan - 1, 1).getDay() + 6) % 7 // Senin = 0
  const jumlah = new Date(tahun, bulan, 0).getDate()
  const sel = Array(mulai).fill('  ').concat(Array.from({ length: jumlah }, (_, i) => String(i + 1).padStart(2, ' ')))
  const baris = []
  for (let i = 0; i < sel.length; i += 7) baris.push(sel.slice(i, i + 7).join(' '))

  const judul = `${namaBulan[bulan - 1].toUpperCase()} ${tahun}`
  const tengah = ' '.repeat(Math.max(0, Math.floor((20 - judul.length) / 2))) + judul
  let teks = '```\n' + tengah + '\nSn Sl Rb Km Jm Sb Mg\n' + baris.join('\n') + '\n```'

  if (bulan === h.mo && tahun === h.y) {
    const hari = namaHari[new Date(Date.UTC(h.y, h.mo - 1, h.d)).getUTCDay()]
    teks += `\n📍 Hari ini: ${hari}, ${h.d} ${namaBulan[h.mo - 1]} ${h.y}`
  }
  teks += `\n_Tanggal merah tidak ditampilkan._`
  await m.balas(`📅 *KALENDER*\n\n${teks}`)
}

// ---------- .weton ----------
const pasaran = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon']
const neptuHari = [5, 4, 3, 7, 8, 6, 9] // Minggu..Sabtu
const neptuPasaran = [5, 9, 7, 4, 8] // Legi, Pahing, Pon, Wage, Kliwon

const parseTanggal = (s = '') => {
  const t = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (!t) return null
  const [, d, mo, y] = t.map(Number)
  if (y < 1900 || y > 2200) return null
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null
  return { d, mo, y, dt }
}

const weton = async (s, m) => {
  let tgl
  if (!m.args.length) {
    const h = hariIniWIB()
    tgl = { d: h.d, mo: h.mo, y: h.y, dt: new Date(Date.UTC(h.y, h.mo - 1, h.d)) }
  } else {
    tgl = parseTanggal(m.args[0])
    if (!tgl) return m.balas(`Contoh: ${P}weton 17-08-1945\n(format tanggal-bulan-tahun, atau kosong untuk hari ini)`)
  }

  // 1 Januari 1970 adalah Kamis Wage, jadi pasaran dihitung dari selisih hari
  const hari = Math.round(tgl.dt.getTime() / 86400000)
  const iP = (((3 + hari) % 5) + 5) % 5
  const iH = tgl.dt.getUTCDay()
  const nh = neptuHari[iH]
  const np = neptuPasaran[iP]

  await m.balas(
    `🔮 *WETON*\n${tgl.d} ${namaBulan[tgl.mo - 1]} ${tgl.y}\n\n` +
      `📅 *${namaHari[iH]} ${pasaran[iP]}*\n🔢 Neptu: ${nh} + ${np} = *${nh + np}*\n\n_Perhitungan penanggalan Jawa, hanya hiburan dan tradisi._`
  )
}

// ---------- .fancy ----------
const gaya = (nama, up, low, dig, fix) => ({
  nama,
  ubah: (t) => {
    const h = [...t]
      .map((c) => {
        if (c >= 'A' && c <= 'Z') return up == null ? c : String.fromCodePoint(up + c.charCodeAt(0) - 65)
        if (c >= 'a' && c <= 'z') return low == null ? c : String.fromCodePoint(low + c.charCodeAt(0) - 97)
        if (c >= '0' && c <= '9') return dig == null ? c : String.fromCodePoint(dig + c.charCodeAt(0) - 48)
        return c
      })
      .join('')
    return fix ? fix(h) : h
  },
})

const kecil = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ'][i]]))

const daftarGaya = [
  gaya('Tebal', 0x1d400, 0x1d41a, 0x1d7ce),
  gaya('Miring', 0x1d434, 0x1d44e, null, (h) => h.replaceAll('\u{1D455}', '\u210E')),
  gaya('Tebal Miring', 0x1d468, 0x1d482, null),
  gaya('Tulisan Tangan', 0x1d4d0, 0x1d4ea, null),
  gaya('Gotik', 0x1d56c, 0x1d586, null),
  gaya('Sans Tebal', 0x1d5d4, 0x1d5ee, 0x1d7ec),
  gaya('Mesin Tik', 0x1d670, 0x1d68a, 0x1d7f6),
  gaya('Lebar', 0xff21, 0xff41, 0xff10),
  gaya('Lingkaran', 0x24b6, 0x24d0, null),
  { nama: 'Kapital Kecil', ubah: (t) => [...t.toLowerCase()].map((c) => kecil[c] ?? c).join('') },
]

const fancy = async (s, m) => {
  let pilih = null
  let args = m.args
  if (/^\d{1,2}$/.test(args[0] || '')) {
    pilih = parseInt(args[0], 10)
    args = args.slice(1)
  }
  const teks = args.join(' ').trim()
  if (!teks) {
    return m.balas(`Contoh:\n${P}fancy halo semua  (semua gaya)\n${P}fancy 3 halo semua  (hanya gaya nomor 3)\n\nGaya tersedia: ${daftarGaya.map((g, i) => `${i + 1}. ${g.nama}`).join(', ')}`)
  }
  if (teks.length > 40) return m.balas('Teks maksimal 40 karakter.')

  if (pilih !== null) {
    if (pilih < 1 || pilih > daftarGaya.length) return m.balas(`Pilih gaya nomor 1-${daftarGaya.length}.`)
    return m.balas(daftarGaya[pilih - 1].ubah(teks))
  }
  await m.balas(`🔤 *FANCY TEXT*\n\n${daftarGaya.map((g, i) => `${i + 1}. ${g.ubah(teks)}`).join('\n')}\n\n_Ketuk dan tahan salah satu baris untuk menyalin._`)
}

// ---------- .morse ----------
const kodeMorse = {
  a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---',
  k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-',
  u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.',
  '(': '-.--.', ')': '-.--.-', ':': '---...', '=': '-...-', '+': '.-.-.', '-': '-....-', '@': '.--.-.',
}
const balikMorse = Object.fromEntries(Object.entries(kodeMorse).map(([k, v]) => [v, k]))

const keMorse = (t) =>
  t
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => [...w].map((c) => kodeMorse[c] ?? '').filter(Boolean).join(' '))
    .filter(Boolean)
    .join(' / ')

const dariMorse = (t) =>
  t
    .trim()
    .split(/\s*\/\s*/)
    .map((w) => w.trim().split(/\s+/).map((k) => balikMorse[k] ?? '?').join(''))
    .join(' ')

const morse = async (s, m) => {
  let mode = null
  let args = m.args
  if (['enc', 'dec'].includes((args[0] || '').toLowerCase())) {
    mode = args[0].toLowerCase()
    args = args.slice(1)
  }
  const isi = args.join(' ').trim()
  if (!isi) {
    return m.balas(`📡 *MORSE*\n\n▸ ${P}morse halo dunia → jadi morse\n▸ ${P}morse .... .- .-.. --- → jadi teks\n\nPisahkan kata dengan / (garis miring).\nPaksa mode: ${P}morse enc ... atau ${P}morse dec ...`)
  }
  if (isi.length > 300) return m.balas('Teks maksimal 300 karakter.')

  const dekode = mode ? mode === 'dec' : /^[.\-/\s]+$/.test(isi)
  const hasil = dekode ? dariMorse(isi) : keMorse(isi)
  if (!hasil.trim()) return m.balas('Tidak ada karakter yang bisa diubah.')
  await m.balas(`📡 *MORSE* (${dekode ? 'ke teks' : 'ke morse'})\n\n${hasil}`)
}

// ---------- .patungan ----------
const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID')

// "150rb" = 150.000, "1,5jt" = 1.500.000, "150.000" = 150000
const uang = (s = '') => {
  const t = s.toLowerCase().match(/^([\d.,]+)(rb|k|ribu|jt|juta)?$/)
  if (!t) return NaN
  const dasar = t[2] ? parseFloat(t[1].replace(',', '.')) : parseFloat(t[1].replace(/\./g, '').replace(',', '.'))
  const kali = !t[2] ? 1 : ['rb', 'k', 'ribu'].includes(t[2]) ? 1e3 : 1e6
  return dasar * kali
}

const patungan = async (s, m) => {
  const total = uang(m.args[0])
  const n = parseInt(m.args[1], 10)
  const persen = m.args[2] !== undefined ? parseFloat(String(m.args[2]).replace('%', '').replace(',', '.')) : 0

  if (!(total > 0) || total > 1e10 || !(n >= 2 && n <= 100) || !(persen >= 0 && persen <= 100)) {
    return m.balas(
      `🧾 *PATUNGAN*\n\n${P}patungan <total> <jumlah orang> [persen tambahan]\n\n` +
        `Contoh:\n${P}patungan 150rb 4\n${P}patungan 150.000 4 11  (tambah pajak/servis 11%)\n${P}patungan 1,5jt 6`
    )
  }

  const tambahan = (total * persen) / 100
  const bayar = total + tambahan
  const per = bayar / n
  const bulat = Math.ceil(per / 100) * 100
  const lebih = bulat * n - bayar

  await m.balas(
    `🧾 *PATUNGAN*\n\n` +
      `Total      : ${rupiah(total)}\n` +
      (persen > 0 ? `Tambahan ${persen}% : ${rupiah(tambahan)}\nTotal bayar: ${rupiah(bayar)}\n` : '') +
      `Jumlah orang: ${n}\n\n` +
      `💰 Per orang: *${rupiah(per)}*\n` +
      `🔼 Dibulatkan: *${rupiah(bulat)}* per orang${lebih >= 1 ? ` (kelebihan ${rupiah(lebih)} total)` : ''}`
  )
}

export default [
  { name: 'kalender', cat: 'tools', desc: 'Kalender bulanan (.kalender, .kalender 12, .kalender 12 2026)', run: kalender },
  { name: 'weton', cat: 'tools', desc: 'Hari, pasaran Jawa, dan neptu (.weton 17-08-1945)', run: weton },
  { name: 'fancy', cat: 'tools', desc: 'Ubah teks ke 10 gaya huruf unik (.fancy halo, .fancy 3 halo)', run: fancy },
  { name: 'font', hidden: true, cat: 'tools', desc: 'Sama seperti .fancy', run: fancy },
  { name: 'morse', cat: 'tools', desc: 'Teks jadi sandi morse dan sebaliknya (.morse halo)', run: morse },
  { name: 'patungan', cat: 'tools', desc: 'Hitung patungan (.patungan 150rb 4 11), persen = pajak atau servis', run: patungan },
]