import { animeKhodam } from '../lib/data/anime.js'
import { hash } from '../lib/util.js'

const daftar = [...animeKhodam,
  ['Cacing Nguliat', 'Dia bangun seperti baru tidur seribu tahun, tapi tetap minta lima menit lagi.'],
  ['Kopi Hitam Tanpa Gula', 'Dia pahit di awal, tapi bikin melek sepanjang hari.'],
  ['Kucing Oren Tengah Malam', 'Dia muncul tiba-tiba, mengeong tanpa alasan, lalu pergi seolah tidak terjadi apa-apa.'],
  ['Naga Warteg', 'Dia menyemburkan api kalau sambalnya kurang pedas.'],
  ['Macan Kos-kosan', 'Dia garang kalau ada yang berani mengambil jatah mie instannya.'],
  ['Wi-Fi Tetangga', 'Dia kelihatan dekat, tapi selalu minta password dulu.'],
  ['Sandal Jepit Pak RT', 'Dia sederhana, tapi kehadirannya dihormati seisi gang.'],
  ['Burung Perkutut Galau', 'Dia berkicau panjang soal hidup, padahal cuma lapar.'],
  ['Kipas Angin Berputar', 'Dia tidak ke mana-mana, tapi selalu sibuk muter.'],
  ['Sapu Lidi Perkasa', 'Dia kecil kalau sendirian, tapi kalau bersatu sanggup membersihkan seisi halaman.'],
  ['Panci Gosong', 'Dia sudah hangus, tapi masakannya tetap dicari orang.'],
  ['Nasi Padang Tiga Ribu', 'Dia legenda yang cuma ada di cerita orang tua.'],
  ['Becak Terbang', 'Dia pelan di darat, tapi mimpinya melayang-layang.'],
  ['Gerobak Cilok Misterius', 'Dia lewat tiap sore, tak ada yang tahu asalnya, tapi semua ingin kenal.'],
  ['Kerupuk Melempem', 'Dia lembek bukan karena lemah, tapi karena kelamaan menunggu.'],
  ['Remote Hilang', 'Dia selalu ada di rumah, tapi baru dicari saat dibutuhkan.'],
  ['Ayam Jago Kesiangan', 'Dia berkokok paling keras, tapi setelah matahari tinggi.'],
  ['Charger Setengah Hati', 'Dia mau mengisi daya, tapi hanya kalau kabelnya diposisikan pas.'],
]

export default {
  name: 'khodam',
  cat: 'fun',
  desc: 'Cek khodam lucu dari nama (.khodam Riz), hanya hiburan',
  run: async (s, m) => {
    const nama = m.args.join(' ').trim() || m.nama
    const [khodam, deskripsi] = daftar[hash('khodam' + nama) % daftar.length]
    await m.balas(
      `👻 *KHODAM ${nama.toUpperCase()}*\n\n` +
        `Khodam kamu: *${khodam}*\n` +
        `📜 ${deskripsi}\n\n` +
        `_Hanya hiburan, jangan dianggap serius ya._`
    )
  },
}