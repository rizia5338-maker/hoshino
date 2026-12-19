import { getUser, simpanDB } from '../lib/db.js'
import { config } from '../config.js'

const P = config.prefix
const angka = (n, d = 1) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d })

// ======================= .ukurban =======================
const reUkuran = /(\d{2,3})\s*\/\s*(\d{2,3})\s*[-\s]?\s*(?:ZR|R)?\s*[-\s]?\s*(\d{2})(?!\d)/gi
const ukuranValid = ([w, a, r]) => w >= 50 && w <= 360 && a >= 30 && a <= 130 && r >= 8 && r <= 24

const hitungBan = ([w, a, r]) => {
  const dinding = (w * a) / 100
  const pelek = r * 25.4
  const diameter = pelek + 2 * dinding
  return { w, a, r, dinding, pelek, diameter, keliling: (Math.PI * diameter) / 1000 }
}

const rincian = (b) =>
  `🛞 *${b.w}/${b.a}-${b.r}*\n` +
  `Lebar tapak    : ${b.w} mm\n` +
  `Tinggi dinding : ${angka(b.dinding)} mm (${b.a}% dari lebar)\n` +
  `Diameter pelek : ${angka(b.pelek)} mm (${b.r} inci)\n` +
  `Diameter total : *${angka(b.diameter)} mm* (${angka(b.diameter / 25.4)} inci)\n` +
  `Keliling       : ${angka(b.keliling, 2)} m\n` +
  `Putaran per km : ${angka(1000 / b.keliling, 0)}`

const ukurban = async (s, m) => {
  const ukuran = [...m.args.join(' ').matchAll(reUkuran)].map((x) => x.slice(1, 4).map(Number)).slice(0, 2)
  if (!ukuran.length) {
    return m.balas(
      `🛞 *UKURAN BAN*\n\n▸ ${P}ukurban 90/80-14\n▸ ${P}ukurban 120/70 R17\n▸ ${P}ukurban 80/90-14 90/80-14 (bandingkan dua ukuran)\n\n` +
        `Format: lebar(mm)/aspek(%) - diameter pelek (inci).`
    )
  }
  if (ukuran.some((u) => !ukuranValid(u))) return m.balas('Ukuran tidak masuk akal. Contoh yang benar: 90/80-14 atau 120/70-17.')

  const [a, b] = ukuran.map(hitungBan)
  if (!b) return m.balas(`${rincian(a)}\n\n_Bandingkan dua ukuran: ${P}ukurban 80/90-14 90/80-14_`)

  const selisih = b.diameter - a.diameter
  const persen = (selisih / a.diameter) * 100
  const speedo = 60 * (b.diameter / a.diameter)
  await m.balas(
    `🛞 *BANDINGKAN BAN*\n\n${rincian(a)}\n\n${rincian(b)}\n\n` +
      `📏 Selisih diameter: *${selisih >= 0 ? '+' : ''}${angka(selisih)} mm* (${persen >= 0 ? '+' : ''}${angka(persen, 2)}%)\n` +
      `⏱️ Kalau speedometer menunjuk 60 km/jam, kecepatan sebenarnya sekitar *${angka(speedo)} km/jam* (ban ${a.w}/${a.a}-${a.r} → ${b.w}/${b.a}-${b.r}).\n\n` +
      `_Perkiraan hitungan. Pastikan ukuran baru masih sesuai rekomendasi pabrikan dan lebar pelek._`
  )
}

// ======================= .tekanan =======================
const kePascal = { psi: 6.894757, bar: 100, kpa: 1, kgf: 98.0665, kg: 98.0665 } // dalam kPa

const tekanan = async (s, m) => {
  const t = m.args.join('').toLowerCase().replace(',', '.').replace(/\/?cm[2²]/g, '')
  const p = t.match(/^(\d+(?:\.\d+)?)(psi|bar|kpa|kgf|kg)$/)
  if (!p) {
    return m.balas(
      `🧭 *KONVERSI TEKANAN*\n\n▸ ${P}tekanan 30 psi\n▸ ${P}tekanan 2,2 bar\n▸ ${P}tekanan 200 kpa\n▸ ${P}tekanan 2 kgf\n\nSatuan: psi, bar, kpa, kgf (kgf/cm²).`
    )
  }
  const kpa = parseFloat(p[1]) * kePascal[p[2]]
  if (!(kpa > 0) || kpa > 20000) return m.balas('Nilainya tidak masuk akal. Coba angka yang lebih kecil.')

  await m.balas(
    `🧭 *TEKANAN* ${p[1]} ${p[2]}\n\n` +
      `PSI       : *${angka(kpa / kePascal.psi, 1)}*\n` +
      `Bar       : *${angka(kpa / kePascal.bar, 2)}*\n` +
      `kPa       : *${angka(kpa, 0)}*\n` +
      `kgf/cm²   : *${angka(kpa / kePascal.kgf, 2)}*\n\n` +
      `_Tekanan angin yang tepat ada di stiker pada kendaraan atau buku manual, bukan dari sini._`
  )
}

// ======================= .servis =======================
const MAKS_SERVIS = 100
const tglPendek = (t) => new Date(t).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' })
const bacaKm = (s = '') => {
  const n = parseInt(String(s).replace(/\./g, ''), 10)
  return /^[\d.]+$/.test(String(s)) && n >= 0 && n <= 2000000 ? n : NaN
}

const bantuanServis =
  `🔧 *CATATAN SERVIS*\n\n` +
  `▸ ${P}servis tambah <km> <apa yang diservis>\n   contoh: ${P}servis tambah 12500 ganti oli\n` +
  `▸ ${P}servis list [kata] — daftar (bisa disaring)\n` +
  `▸ ${P}servis cek <km sekarang> — jarak sejak tiap servis terakhir\n` +
  `▸ ${P}servis hapus <nomor> — nomor dari list (1 = terbaru)\n\n` +
  `_Jadwal servis yang tepat ada di buku manual kendaraanmu._`

const servis = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  u.servis ||= []
  const sub = (m.args[0] || '').toLowerCase()

  if (sub === 'tambah' || sub === 'add') {
    const km = bacaKm(m.args[1])
    const ket = m.args.slice(2).join(' ').trim().slice(0, 60)
    if (isNaN(km) || !ket) return m.balas(`Contoh: ${P}servis tambah 12500 ganti oli`)
    u.servis.push({ t: Date.now(), km, ket })
    if (u.servis.length > MAKS_SERVIS) u.servis.splice(0, u.servis.length - MAKS_SERVIS)
    simpanDB()
    return m.balas(`🔧 Dicatat: *${ket}* pada ${angka(km, 0)} km`)
  }

  if (sub === 'list' || sub === 'riwayat') {
    const saring = m.args.slice(1).join(' ').toLowerCase()
    const daftar = [...u.servis].reverse().filter((e) => !saring || e.ket.toLowerCase().includes(saring)).slice(0, 15)
    if (!daftar.length) return m.balas(u.servis.length ? 'Tidak ada catatan yang cocok.' : `Belum ada catatan.\n\n${bantuanServis}`)
    return m.balas(`🔧 *RIWAYAT SERVIS*\n\n${daftar.map((e, i) => `${i + 1}. ${e.ket}\n    ${angka(e.km, 0)} km • ${tglPendek(e.t)}`).join('\n')}`)
  }

  if (sub === 'cek') {
    const km = bacaKm(m.args[1])
    if (isNaN(km)) return m.balas(`Contoh: ${P}servis cek 13000 (isi dengan angka odometermu sekarang)`)
    if (!u.servis.length) return m.balas(`Belum ada catatan.\n\n${bantuanServis}`)

    const terakhirPer = new Map() // keterangan -> catatan terbaru
    for (const e of u.servis) terakhirPer.set(e.ket.toLowerCase(), e)
    const baris = [...terakhirPer.values()]
      .map((e) => ({ e, jarak: km - e.km }))
      .sort((a, b) => b.jarak - a.jarak)
      .map(({ e, jarak }) =>
        jarak < 0
          ? `• ${e.ket}: kmmu lebih kecil dari catatan (${angka(e.km, 0)} km), cek lagi angkanya`
          : `• ${e.ket}: *${angka(jarak, 0)} km* sejak servis terakhir (${angka(e.km, 0)} km, ${tglPendek(e.t)})`
      )
    return m.balas(`🔧 *CEK SERVIS* (odometer ${angka(km, 0)} km)\n\n${baris.join('\n')}\n\n_Bandingkan dengan jadwal di buku manual._`)
  }

  if (sub === 'hapus') {
    const n = parseInt(m.args[1], 10)
    const idx = u.servis.length - n
    if (!n || n < 1 || idx < 0) return m.balas(`Nomor tidak valid. Lihat nomor di ${P}servis list (1 = terbaru).`)
    const [dibuang] = u.servis.splice(idx, 1)
    simpanDB()
    return m.balas(`🗑️ Dihapus: ${dibuang.ket} (${angka(dibuang.km, 0)} km)`)
  }

  await m.balas(bantuanServis)
}

// ======================= .hijriah =======================
const namaHari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

const formatHijriah = (dt) => {
  let h
  try {
    h = new Intl.DateTimeFormat('id-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dt)
  } catch {
    h = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(dt)
  }
  return /\bH\b|AH/.test(h) ? h : `${h} H`
}

const hijriah = async (s, m) => {
  let y, mo, d
  if (!m.args.length) {
    ;[y, mo, d] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).split('-').map(Number)
  } else {
    const t = (m.args[0] || '').match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
    if (!t) return m.balas(`Contoh: ${P}hijriah (hari ini) atau ${P}hijriah 17-08-2026`)
    ;[d, mo, y] = t.slice(1).map(Number)
  }
  const dt = new Date(Date.UTC(y, mo - 1, d, 12))
  if (y < 1900 || y > 2100 || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return m.balas('Tanggal tidak valid (tahun 1900-2100).')
  }

  await m.balas(
    `🌙 *KALENDER HIJRIAH*\n\n📅 Masehi  : ${namaHari[dt.getUTCDay()]}, ${d} ${namaBulan[mo - 1]} ${y}\n🌙 Hijriah : *${formatHijriah(dt)}*\n\n` +
      `_Memakai kalender Umm al-Qura. Penetapan awal bulan di Indonesia (sidang isbat Kemenag) bisa berbeda satu hari._`
  )
}

// ======================= .biner =======================
const biner = async (s, m) => {
  const args = [...m.args]
  const hex = (args[0] || '').toLowerCase() === 'hex'
  if (hex) args.shift()
  const isi = args.join(' ').trim()

  if (!isi) {
    return m.balas(
      `🔢 *BINER / HEX*\n\n▸ ${P}biner halo → jadi biner\n▸ ${P}biner 01101000 01100001 → jadi teks\n▸ ${P}biner hex halo → jadi heksadesimal\n▸ ${P}biner hex 68 61 6c 6f → jadi teks\n\n` +
        `Bentuk biner/hex otomatis dikenali dan diubah kembali ke teks.`
    )
  }
  if (isi.length > 300) return m.balas('Maksimal 300 karakter.')

  const rapat = isi.replace(/\s+/g, '')
  const dekode = hex
    ? /^[0-9a-f]+$/i.test(rapat) && rapat.length % 2 === 0 && rapat.length >= 2
    : /^[01]+$/.test(rapat) && rapat.length % 8 === 0 && rapat.length >= 8

  if (dekode) {
    const potong = hex ? rapat.match(/.{2}/g).map((x) => parseInt(x, 16)) : rapat.match(/.{8}/g).map((x) => parseInt(x, 2))
    const teks = Buffer.from(potong).toString('utf8')
    if (teks.includes('\uFFFD')) return m.balas('Isinya bukan teks yang valid.')
    return m.balas(`🔢 *${hex ? 'HEX' : 'BINER'} → TEKS*\n\n${teks}`)
  }

  const bytes = [...Buffer.from(isi, 'utf8')]
  const hasil = hex
    ? bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')
    : bytes.map((b) => b.toString(2).padStart(8, '0')).join(' ')
  await m.balas(`🔢 *TEKS → ${hex ? 'HEX' : 'BINER'}*\n\n${hasil}`)
}

export default [
  { name: 'hijriah', cat: 'tools', desc: 'Tanggal Hijriah (.hijriah atau .hijriah 17-08-2026)', run: hijriah },
  { name: 'biner', cat: 'tools', desc: 'Teks ke biner dan sebaliknya (.biner halo, .biner hex halo)', run: biner },
]