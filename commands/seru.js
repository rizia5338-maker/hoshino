import { animeGombal, animeReceh } from '../lib/data/anime.js'
import { acak, hash, nomorDari } from '../lib/util.js'
import { ambilTarget } from '../lib/target.js'
import { commands } from '../lib/loader.js'
import { config } from '../config.js'

const P = config.prefix

const gombal = [...animeGombal,
  'Kamu itu seperti Wi-Fi, bikin aku nggak bisa jauh-jauh dari kamu. 📶',
  'Boleh pinjam senyummu? Punyaku hilang waktu lihat kamu. 😊',
  'Tolong periksa jantungku, tiap dekat kamu kayaknya ada kerusakan: berdebar terus. ❤️',
  'Kamu lagi capek ya? Soalnya dari tadi lari-lari di pikiranku. 🏃',
  'Kalau kamu jadi kopi, aku rela begadang tiap malam. ☕',
  'Kamu tahu kenapa aku suka hujan? Karena bareng kamu, berteduh pun terasa hangat. 🌧️',
  'Kamu pasti Google ya, soalnya semua yang kucari ada di kamu. 🔍',
  'Aku nggak butuh peta, asal tujuannya kamu. 🗺️',
  'Kamu mirip charger, bikin aku penuh semangat lagi. 🔋',
  'Jangan jadi sinyal ya, sebentar ada sebentar hilang. 📵',
  'Kalau cinta itu salah, aku nggak mau benar. 💘',
]

const receh = [...animeReceh,
  'Kenapa tukang parkir nggak pernah tersesat? Karena arahnya cuma satu: mundur, mundur, mundur. 🅿️',
  'Kenapa laut asin? Karena ikannya keringetan. 🐟',
  'Kenapa kulkas nggak pernah panik? Karena kepalanya selalu dingin. 🧊',
  'Kenapa pensil sedih? Karena hidupnya terus diraut. ✏️',
  'Apa yang paling sabar di dunia? Lampu merah, nunggu terus sampai hijau. 🚦',
  'Kenapa pocong nggak bisa ikut balapan? Karena kakinya terikat, start-nya selalu melompat. 👻',
  'Kenapa sapi hitam putih? Karena dia lagi nonton TV jadul. 🐄',
  'Kenapa kalender sering stres? Karena hari-harinya dihitung terus. 📅',
  'Kenapa HP nggak pernah lapar? Karena sudah dikasih snack berupa data. 📱',
  'Kenapa ayam jago bangun paling pagi? Karena nggak ada tombol snooze di lehernya. 🐓',
  'Kenapa sepeda nggak bisa berdiri sendiri? Karena standarnya belum dipasang. 🚲',
  'Kenapa dompet akhir bulan sering murung? Karena isinya tinggal harapan. 👛',
  'Kenapa kucing oren selalu menang? Karena dia nggak pernah ikut kompetisi, langsung jadi juara hati. 🐱',
]

const pujian = [
  'Kamu orang yang menyenangkan diajak ngobrol.',
  'Senyummu bikin suasana jadi lebih hangat.',
  'Kamu pekerja keras, dan itu terlihat.',
  'Teman-temanmu beruntung punya kamu.',
  'Kamu lucu tanpa perlu usaha keras.',
  'Idemu sering bikin orang lain terbantu.',
  'Kamu pendengar yang baik.',
  'Kamu lebih kuat dari yang kamu kira.',
  'Gayamu punya karakter sendiri, dan itu keren.',
  'Kehadiranmu bikin grup ini lebih ramai dan seru.',
  'Kamu sabar, dan itu langka di zaman sekarang.',
  'Kamu pantas dapat hari yang baik hari ini.',
]

const sifat = [
  'baik hati tapi pelupa', 'pemberani kalau ada yang menemani', 'tenang seperti air di telaga',
  'ceria dan susah diam', 'cerdas, tapi malas buka buku', 'setia kawan sampai ke warung',
  'pekerja keras kalau sedang semangat', 'pendiam tapi isi kepalanya ramai', 'dermawan kalau lagi gajian',
]
const hobi = [
  'tidur siang', 'makan gorengan', 'mendengarkan lagu sambil melamun', 'main game sampai lupa waktu',
  'berburu diskon', 'ngopi sambil ngobrol', 'bersepeda santai', 'rebahan sambil scroll HP',
]
const nasib = [
  'sukses di usia yang tak terduga', 'punya banyak teman yang setia', 'selalu menemukan jalan keluar',
  'bertemu rezeki dari arah yang tidak disangka', 'jadi orang yang dirindukan',
  'hidup tenang dengan secangkir kopi', 'jadi juragan sesuatu yang berhubungan dengan roda',
]

const hariIni = () => new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' })

export default [
  {
    name: 'gombal',
    cat: 'fun',
    desc: 'Gombalan receh',
    run: async (s, m) => m.balas(`💘 ${acak(gombal)}`),
  },
  {
    name: 'receh',
    cat: 'fun',
    desc: 'Lelucon receh acak',
    run: async (s, m) => m.balas(`😂 ${acak(receh)}`),
  },
  {
    name: 'pujian',
    cat: 'fun',
    desc: 'Kirim pujian untuk seseorang (.pujian @orang, atau tanpa target untuk dirimu)',
    run: async (sock, m) => {
      const t = ambilTarget(m)
      const jid = t?.jid || m.sender
      await sock.sendMessage(
        m.chat,
        { text: `🌟 Untuk @${nomorDari(jid)}:\n\n${acak(pujian)}`, mentions: [jid] },
        { quoted: m.raw }
      )
    },
  },
  {
    name: 'cekiq',
    cat: 'fun',
    desc: 'Cek "IQ" lucu, berubah tiap hari (.cekiq Riz), hanya hiburan',
    run: async (s, m) => {
      const nama = m.args.join(' ').trim() || m.nama
      if (nama.length > 30) return m.balas('Nama maksimal 30 karakter.')
      const iq = 70 + (hash(`iq|${nama}|${hariIni()}`) % 81)
      const kata =
        iq < 85 ? 'Santai, yang penting bahagia.'
        : iq < 100 ? 'Lumayan, masih ada ruang untuk berkembang.'
        : iq < 115 ? 'Rata-rata, pas dan seimbang.'
        : iq < 130 ? 'Wah, pintar!'
        : 'Jenius! Tapi pastikan nggak lupa di mana kamu menyimpan manga-mu. 📚'
      await m.balas(`🧠 *CEK IQ ${nama.toUpperCase()}*\n\nHari ini: *${iq}*\n${kata}\n\n_Hanya hiburan, hasilnya berubah tiap hari._`)
    },
  },
  {
    name: 'artinama',
    cat: 'fun',
    desc: 'Arti nama karangan (.artinama Riz), hanya hiburan',
    run: async (s, m) => {
      const nama = m.args.join(' ').trim() || m.nama
      if (nama.length > 30) return m.balas('Nama maksimal 30 karakter.')
      const a = sifat[hash(`s|${nama}`) % sifat.length]
      const b = hobi[hash(`h|${nama}`) % hobi.length]
      const c = nasib[hash(`n|${nama}`) % nasib.length]
      await m.balas(`🔮 *ARTI NAMA ${nama.toUpperCase()}*\n\nOrang yang ${a}, suka ${b}, dan ditakdirkan ${c}.\n\n_Hanya hiburan, arti karangan._`)
    },
  },
  {
    name: 'funmenulama', hidden: true,
    cat: 'info',
    desc: 'Daftar fitur seru-seruan',
    run: async (s, m) => {
      const daftar = [...commands.values()].filter((c) => c.cat === 'fun' && !c.hidden)
      if (!daftar.length) return m.balas('Belum ada fitur seru-seruan.')
      await m.balas(
        `🎉 *FUN MENU*\n\n╭─「 🎉 SERU-SERUAN 」\n${daftar.map((c) => `│ ▸ ${P}${c.name}`).join('\n')}\n╰───────────\n\n` +
          `🎮 Game lebih banyak: *${P}allmenu*\n📖 Penjelasan: *${P}help <perintah>*`
      )
    },
  },
]