import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import * as GT from '../../lib/gametimer.js'

const PESAN_SALAH = GT.PESAN_SALAH || '❌ Bot salah'
const DETIK = 30
const HADIAH = 10
const HURUF = ['A', 'B', 'C', 'D']
const kirim = (sock, chat, text) => sock.sendMessage(chat, { text }).catch(() => {})
const sama = (a = [], b = []) => a.some((x) => b.includes(x))

// o = pilihan (jawaban benar selalu urutan pertama), diacak saat ditampilkan
const soal = [
  { q: 'Siapa pengarang manga One Piece?', o: ['Eiichiro Oda', 'Masashi Kishimoto', 'Akira Toriyama', 'Hajime Isayama'] },
  { q: 'Desa tempat Naruto tinggal bernama?', o: ['Konoha', 'Suna', 'Kiri', 'Iwa'] },
  { q: 'Studio animasi yang membuat film Spirited Away?', o: ['Studio Ghibli', 'Toei Animation', 'Madhouse', 'MAPPA'] },
  { q: 'Makhluk kuning yang menjadi maskot Pokemon?', o: ['Pikachu', 'Raichu', 'Meowth', 'Psyduck'] },
  { q: 'Dalam Death Note, Shinigami bernama Ryuk menyukai buah apa?', o: ['Apel', 'Jeruk', 'Pisang', 'Anggur'] },
  { q: 'Ras asal Son Goku dalam Dragon Ball adalah?', o: ['Saiyan', 'Namekian', 'Majin', 'Android'] },
  { q: 'Siapa nama adik Tanjiro yang berubah menjadi iblis?', o: ['Nezuko', 'Kanao', 'Shinobu', 'Mitsuri'] },
  { q: 'Olahraga apa yang dimainkan dalam anime Haikyuu!!?', o: ['Voli', 'Basket', 'Sepak bola', 'Tenis'] },
  { q: 'Siapa pengarang manga Attack on Titan?', o: ['Hajime Isayama', 'Eiichiro Oda', 'Tite Kubo', 'Kohei Horikoshi'] },
  { q: 'Tubuh Luffy menjadi seperti apa karena buah iblis yang ia makan?', o: ['Karet', 'Api', 'Es', 'Petir'] },
  { q: 'Doraemon mengeluarkan alat-alat ajaib dari?', o: ['Kantong empat dimensi', 'Topi baling-baling', 'Tas sekolah Nobita', 'Mesin waktu saja'] },
  { q: 'Anggota tubuh apa yang hilang dari Edward Elric di Fullmetal Alchemist?', o: ['Lengan kanan dan kaki kiri', 'Lengan kiri dan kaki kanan', 'Kedua mata', 'Kedua kaki'] },
  { q: 'Jurus terkenal Goku yang diawali kata "Kame" adalah?', o: ['Kamehameha', 'Kamekaze', 'Kamisori', 'Kamui'] },
  { q: 'Siapa pemilik buku Death Note yang menjadi tokoh utama?', o: ['Light Yagami', 'L Lawliet', 'Near', 'Ryuzaki Mello'] },
  { q: 'Siapa nama asli Sailor Moon?', o: ['Usagi Tsukino', 'Ami Mizuno', 'Rei Hino', 'Minako Aino'] },
  { q: 'Film anime Kimi no Na wa (Your Name) disutradarai oleh?', o: ['Makoto Shinkai', 'Hayao Miyazaki', 'Mamoru Hosoda', 'Satoshi Kon'] },
  { q: 'Anya Forger adalah tokoh dari anime?', o: ['Spy x Family', 'Chainsaw Man', 'Bleach', 'Haikyuu!!'] },
  { q: 'Pokemon pertama bertipe api yang bisa dipilih di awal game Kanto?', o: ['Charmander', 'Bulbasaur', 'Squirtle', 'Vulpix'] },
  { q: 'Guru Naruto yang bermasker dan suka membaca buku adalah?', o: ['Kakashi', 'Jiraiya', 'Iruka', 'Asuma'] },
  { q: 'Kapal pertama Luffy dan kru Topi Jerami bernama?', o: ['Going Merry', 'Thousand Sunny', 'Moby Dick', 'Red Force'] },
  { q: 'Siapa tokoh utama Jujutsu Kaisen?', o: ['Yuuji Itadori', 'Satoru Gojo', 'Megumi Fushiguro', 'Sukuna'] },
  { q: 'Berapa jumlah Dragon Ball yang harus dikumpulkan untuk memanggil naga Shenron?', o: ['7', '5', '9', '10'] },
  { q: 'Makhluk hutan besar berbulu abu-abu dalam film Studio Ghibli bernama?', o: ['Totoro', 'Kodama', 'Calcifer', 'Jiji'] },
  { q: 'Teman sekelas Nobita yang bertubuh besar dan suka bernyanyi sumbang adalah?', o: ['Giant (Jaian)', 'Suneo', 'Dekisugi', 'Shizuka'] },
]

const acakUrut = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const games = new Map() // chat -> { s, pilihan, benar, salah, timers }

const selesai = (chat) => {
  const g = games.get(chat)
  if (g) {
    g.timers.forEach(clearTimeout)
    games.delete(chat)
  }
  return g
}

export default {
  name: 'trivia',
  cat: 'game',
  desc: `Trivia anime pilihan ganda A-D, hadiah ${HADIAH} poin, waktu ${DETIK} detik`,

  run: async (sock, m) => {
    if (games.has(m.chat)) return m.balas(`Masih ada soal yang belum dijawab. Ketik ${config.prefix}nyerah untuk menyerah.`)
    const s = acak(soal)
    const benarTeks = s.o[0]
    const pilihan = acakUrut(s.o)
    const g = { s, pilihan, benar: HURUF[pilihan.indexOf(benarTeks)], salah: new Set(), timers: [] }
    games.set(m.chat, g)

    try {
      await m.balas(
        `🧠 *TRIVIA ANIME*\n\n${s.q}\n\n${pilihan.map((p, i) => `${HURUF[i]}. ${p}`).join('\n')}\n\n💰 Hadiah: ${HADIAH} poin\n⏱️ Waktu: ${DETIK} detik\n_Balas dengan huruf jawabanmu (A, B, C, atau D). Tiap orang satu kesempatan._`
      )
    } catch (e) {
      selesai(m.chat)
      throw e
    }

    g.timers.push(
      setTimeout(() => {
        if (games.get(m.chat) !== g) return
        selesai(m.chat)
        kirim(sock, m.chat, `⏰ Waktu habis! Jawabannya: *${g.benar}. ${benarTeks}*`)
      }, DETIK * 1000)
    )
  },

  // .nyerah
  onSemua: async (sock, m) => {
    if (!games.has(m.chat) || m.teks.toLowerCase().trim() !== config.prefix + 'nyerah') return false
    const g = selesai(m.chat)
    await m.balas(`🏳️ Jawabannya: *${g.benar}. ${g.s.o[0]}*`)
    return true
  },

  onMessage: async (sock, m) => {
    const g = games.get(m.chat)
    const t = m.teks.trim().toUpperCase()
    if (!g || !/^[A-D]$/.test(t)) return false

    if (sama(m.ids, [...g.salah])) {
      await sock.sendMessage(m.chat, { react: { text: '🚫', key: m.raw.key } }).catch(() => {})
      return true
    }

    if (t !== g.benar) {
      for (const id of m.ids || []) g.salah.add(id)
      await sock.sendMessage(m.chat, { react: { text: '❌', key: m.raw.key } }).catch(() => {})
      await m.balas(PESAN_SALAH)
      return true
    }

    selesai(m.chat)
    const u = getUser(m.sender, m.nama)
    u.poin += HADIAH
    simpanDB()
    await m.balas(`✅ Benar, *${m.nama}*! Jawabannya *${g.benar}. ${g.s.o[0]}*\n+${HADIAH} poin\n💰 Total: ${u.poin}`)
    return true
  },
}