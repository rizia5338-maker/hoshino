import { hash, acak, rand } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix
const hariWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const bar = (persen) => '█'.repeat(Math.round(persen / 10)) + '░'.repeat(10 - Math.round(persen / 10))

// ======================= .karaktermu =======================
const karakter = [
  ['Naruto Uzumaki', 'Pantang menyerah dan mudah berteman, meski kadang ceroboh.'],
  ['Monkey D. Luffy', 'Bebas, polos, dan selalu lapar, tapi setia sampai akhir.'],
  ['Son Goku', 'Haus tantangan dan baik hati, kadang lupa hal-hal biasa seperti pulang.'],
  ['Hoshino', 'Santai, suka tidur siang, tapi bisa diandalkan saat penting.'],
  ['Levi Ackerman', 'Dingin dan disiplin, sangat benci kotoran.'],
  ['Anya Forger', 'Polos, suka kacang, dan pandai menebak isi hati orang.'],
  ['Saitama', 'Kuat tanpa pamer, dan sangat peduli diskon belanja.'],
  ['Tanjiro Kamado', 'Baik hati, gigih, dan sangat menyayangi keluarga.'],
  ['Light Yagami', 'Cerdas dan penuh perhitungan. Hati-hati dengan ambisimu.'],
  ['Pikachu', 'Kecil tapi bertenaga, dan suka "menyetrum" suasana.'],
  ['Doraemon', 'Penolong yang selalu punya solusi, asal ada dorayaki.'],
  ['Mikasa Ackerman', 'Setia dan tangguh melindungi orang tersayang.'],
  ['Killua Zoldyck', 'Cerdas, lincah, dan setia pada sahabat.'],
  ['Megumin', 'Dramatis dan sangat bersemangat soal satu hal yang disukai.'],
  ['Roronoa Zoro', 'Tenang, setia, dan sering tersesat di jalan.'],
  ['Frieren', 'Tenang, sering lupa waktu, dan perlahan belajar menghargai orang.'],
]

const karaktermu = async (s, m) => {
  const nama = m.args.join(' ').trim() || m.nama
  if (nama.length > 30) return m.balas('Nama maksimal 30 karakter.')
  const [kar, sifat] = karakter[hash(`karakter|${nama.toLowerCase()}`) % karakter.length]
  const cocok = 60 + (hash(`cocok|${nama.toLowerCase()}`) % 41)
  await m.balas(
    `🎭 *KARAKTER ANIME ${nama.toUpperCase()}*\n\nKamu paling mirip dengan:\n*${kar}*\n\n📖 ${sifat}\n💞 Kecocokan: ${bar(cocok)} ${cocok}%\n\n_Hanya hiburan, hasilnya tetap untuk nama yang sama._`
  )
}

// ======================= .jurus =======================
const elemen = ['Api', 'Petir', 'Angin', 'Es', 'Bayangan', 'Cahaya', 'Badai', 'Ombak', 'Gerhana', 'Bintang', 'Kabut', 'Tanah']
const bentuk = ['Naga', 'Phoenix', 'Serigala', 'Pedang', 'Tinju', 'Tebasan', 'Tsunami', 'Cakram', 'Panah', 'Rubah', 'Meteor']
const gaya = ['Seribu Bayangan', 'Tak Terbatas', 'Penghancur Dunia', 'Pamungkas', 'Kegelapan', 'Terlarang', 'Langit Merah', 'Surgawi', 'Tujuh Samudra']
const efek = [
  'perut langsung lapar parah', 'mendadak mengantuk', 'dompet menipis', 'lupa PR yang belum dikerjakan', 'rambut mengembang seharian',
  'suara jadi serak', 'ingin makan ramen', 'tidak bisa berhenti menguap', 'jadi ingin rebahan',
]

const jurus = async (s, m) => {
  const nama = m.args.join(' ').trim() || m.nama
  if (nama.length > 25) return m.balas('Nama maksimal 25 karakter.')
  await m.balas(
    `⚡ *JURUS PAMUNGKAS*\n\n🥷 Pengguna: ${nama}\n🔥 *${nama} no Jutsu:*\n*${acak(elemen)} ${acak(bentuk)} ${acak(gaya)}*\n\n` +
      `💪 Kekuatan: ${rand(1000, 9999)}\n🩹 Efek samping: ${acak(efek)}\n\n_Ketik ${P}jurus lagi untuk jurus baru._`
  )
}

// ======================= .cekotaku =======================
const cekotaku = async (s, m) => {
  const nama = m.args.join(' ').trim() || m.nama
  if (nama.length > 30) return m.balas('Nama maksimal 30 karakter.')
  const persen = hash(`otaku|${nama.toLowerCase()}|${hariWIB()}`) % 101
  const [gelar, komentar] =
    persen < 20 ? ['Normie', 'Belum terjerat dunia anime. Awas, godaannya banyak.']
    : persen < 40 ? ['Penonton Santai', 'Nonton kalau ada waktu luang, tidak sampai begadang.']
    : persen < 60 ? ['Penggemar Setia', 'Sudah punya anime favorit dan watchlist yang panjang.']
    : persen < 80 ? ['Otaku Sejati', 'Hafal opening, punya koleksi, dan sulit diajak ngobrol soal lain.']
    : ['Raja Otaku', 'Level legendaris. Dunia nyata sering terlupakan.']

  await m.balas(`🍥 *CEK OTAKU ${nama.toUpperCase()}*\n\n${bar(persen)} *${persen}%*\n🏅 Gelar: *${gelar}*\n\n${komentar}\n\n_Hanya hiburan, berubah tiap hari._`)
}

export default [
  { name: 'karaktermu', cat: 'fun', desc: 'Karakter anime yang paling mirip denganmu (.karaktermu atau .karaktermu Riz)', run: karaktermu },
  { name: 'jurus', cat: 'fun', desc: 'Buat nama jurus pamungkas acak (.jurus atau .jurus Riz)', run: jurus },
  { name: 'cekotaku', cat: 'fun', desc: 'Cek tingkat keotakuan, berubah tiap hari (.cekotaku atau .cekotaku Riz)', run: cekotaku },
]