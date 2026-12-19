import { acak, rand, nomorDari } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix

// ---------- Jawaban ----------
const apakah = [
  'Ya.', 'Tidak.', 'Mungkin.', 'Tentu saja!', 'Sepertinya iya.', 'Sepertinya tidak.',
  'Pasti!', 'Bisa jadi.', 'Tidak mungkin.', 'Jangan berharap terlalu banyak.',
  'Coba tanya lagi nanti.', 'Itu rahasia.',
]
const bolehkah = [
  'Boleh banget!', 'Jangan dulu.', 'Boleh, asal hati-hati.', 'Tidak boleh.',
  'Tanya dulu ke orang tuamu.', 'Silakan!', 'Pikir-pikir lagi.', 'Boleh, tapi jangan lebay.',
]
const dimana = [
  'di toko manga', 'di warung kopi', 'di rumah tetangga', 'di bawah kasur', 'di pasar',
  'di kafe anime', 'di konvensi anime', 'di kamar mandi', 'di dalam tas', 'di pinggir jalan',
  'di dalam kulkas', 'di bulan', 'di ujung dunia', 'di perpustakaan', 'di dekatmu',
  'di tempat yang tidak kamu duga',
]
const kenapa = [
  'Karena takdir.', 'Karena episode terbarunya belum rilis.', 'Karena memang begitu dari sananya.',
  'Karena kurang piknik.', 'Karena sinyalnya jelek.', 'Karena belum makan.', 'Karena hari Senin.',
  'Karena begitulah hidup.', 'Karena lagi maraton anime.', 'Karena kamu terlalu banyak mikir.',
  'Karena cuaca.', 'Karena alasan rahasia.',
]
const bagaimana = [
  'Pelan-pelan saja.', 'Dengan sabar dan secangkir kopi.', 'Tanya teman yang lebih ahli.',
  'Lakukan saja dulu, rapikan nanti.', 'Jangan lupa pakai helm.', 'Dengan sekuat tenaga!',
  'Tidak perlu dipikirkan, nikmati saja.', 'Coba cari tutorialnya.', 'Jalani saja.',
]
const siapaPm = ['Kamu 😏', 'Aku 🤖', 'Dia', 'Temanmu', 'Tetanggamu', 'Orang yang paling kamu kenal']

const kapan = () =>
  acak([
    `${rand(2, 59)} menit lagi`,
    `${rand(2, 23)} jam lagi`,
    `${rand(2, 30)} hari lagi`,
    `${rand(1, 11)} bulan lagi`,
    `${rand(1, 5)} tahun lagi`,
    'hari ini juga',
    'besok',
    'lusa',
    'minggu depan',
    'kalau sudah waktunya',
    'saat hujan turun di gurun',
    'tidak akan pernah',
  ])

const berapa = () => {
  const r = Math.random()
  if (r < 0.03) return 'Tak terhingga ♾️'
  if (r < 0.1) return String(rand(100, 1000))
  return String(rand(1, 100))
}

const seberapa = () => {
  const p = rand(0, 100)
  const penuh = Math.round(p / 10)
  const bar = '█'.repeat(penuh) + '░'.repeat(10 - penuh)
  const komentar = p < 20 ? 'Masih jauh.' : p < 50 ? 'Lumayan lah.' : p < 80 ? 'Cukup tinggi!' : 'Luar biasa!'
  return `${bar}\n*${p}%* — ${komentar}`
}

// ---------- Pembuat perintah ----------
const pertanyaan = (m) => m.args.join(' ').trim()

const buat = (nama, contoh, ikon, jawab, desc, hidden = false) => ({
  name: nama,
  cat: 'fun',
  hidden,
  desc,
  run: async (sock, m) => {
    const q = pertanyaan(m)
    if (!q) return m.balas(`Contoh: *${P}${nama} ${contoh}*`)
    if (q.length > 200) return m.balas('Pertanyaan maksimal 200 karakter.')
    const judul = nama.charAt(0).toUpperCase() + nama.slice(1)
    await m.balas(`${ikon} *${judul}* ${q}\n\n💬 ${jawab()}`)
  },
})

export default [
  buat('apakah', 'aku bakal sukses?', '🔮', () => acak(apakah), 'Tanya ya/tidak (.apakah aku bakal sukses?)'),
  buat('bolehkah', 'aku tidur siang?', '🤔', () => acak(bolehkah), 'Tanya boleh atau tidak (.bolehkah aku tidur siang?)'),
  buat('kapan', 'aku nonton anime baru?', '🗓️', () => `*${kapan()}*`, 'Tanya kapan (.kapan aku nonton anime baru?)'),
  buat('berapa', 'jumlah episode One Piece?', '🔢', () => `*${berapa()}*`, 'Tanya berapa (.berapa kali aku makan hari ini?)'),
  buat('seberapa', 'pintar aku?', '📊', seberapa, 'Ukur seberapa (.seberapa pintar aku?)'),
  buat('dimana', 'volume manga-ku?', '📍', () => `*${acak(dimana)}*`, 'Tanya dimana (.dimana volume manga-ku?)'),
  buat('kenapa', 'ayam menyeberang jalan?', '🧐', () => acak(kenapa), 'Tanya kenapa (.kenapa langit biru?)'),
  buat('bagaimana', 'cara jadi kaya?', '💡', () => acak(bagaimana), 'Tanya bagaimana (.bagaimana cara jadi kaya?)'),
  buat('gimana', 'cara jadi kaya?', '💡', () => acak(bagaimana), 'Sama seperti .bagaimana', true),

  {
    name: 'siapa',
    cat: 'fun',
    desc: 'Pilih anggota grup secara acak (.siapa yang paling ganteng?)',
    run: async (sock, m) => {
      const q = pertanyaan(m)
      if (!q) return m.balas(`Contoh: *${P}siapa yang paling ganteng?*`)
      if (q.length > 200) return m.balas('Pertanyaan maksimal 200 karakter.')

      // Chat pribadi: jawaban dari daftar umum
      if (!m.isGroup) return m.balas(`👤 *Siapa* ${q}\n\n💬 *${acak(siapaPm)}*\n\n_Di grup, aku memilih anggota sungguhan._`)

      const meta = await sock.groupMetadata(m.chat)
      const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
      const semuaId = (p) => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(nomorDari)
      const kandidat = meta.participants.filter((p) => !semuaId(p).some((i) => idBot.includes(i)))
      if (!kandidat.length) return m.balas('Tidak ada anggota yang bisa dipilih.')

      const dipilih = acak(kandidat)
      await sock.sendMessage(m.chat, {
        text: `👤 *Siapa* ${q}\n\n💬 Jawabannya: @${nomorDari(dipilih.id)}`,
        mentions: [dipilih.id],
      })
    },
  },
]