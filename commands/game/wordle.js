import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import { tambahGambar } from '../../lib/gambargame.js'

const P = config.prefix
const HADIAH = 25
const MAKS_TEBAK = 6
const MENIT_DIAM = 5

const kata = [
  'bantu', 'bawah', 'bunga', 'cinta', 'dapur', 'darah', 'dunia', 'gagah', 'gajah', 'garam', 'rudal',
  'gigit', 'hebat', 'hidup', 'hitam', 'hujan', 'indah', 'jalan', 'jujur', 'kabar', 'kamar', 'rusdi',
  'kapal', 'kasur', 'kecil', 'kerja', 'kursi', 'lapar', 'makan', 'malam', 'mandi', 'manis', 'rizzz',
  'marah', 'mobil', 'murah', 'nasib', 'nyata', 'orang', 'pagar', 'pasar', 'pedas', 'tuang',
  'pelan', 'pintu', 'pisau', 'rumah', 'sabar', 'sakit', 'salju', 'sawah', 'segar', 'sehat', 'juang',
  'senja', 'siang', 'sinar', 'surat', 'tajam', 'tanah', 'tidur', 'tikus', 'tinta', 'tugas', 'ipung',
  'anime', 'manga', 'otaku', 'ninja', 'luffy', 'chibi', 'ujian', 'udang', 'udara', 'warna', 'warga', 'waktu', 'yakin', 'zebra', 'angin', 'bapak', 'regga',
  'batik', 'becak', 'bebek', 'benar', 'bunyi', 'buaya', 'cuaca', 'domba', 'gelas', 'harga', 'zacky',
  'jeruk', 'kebun', 'kelas', 'keras', 'kunci', 'layar', 'lampu', 'masak', 'mimpi', 'nenek', 'jilan',
  'nanas', 'nilai', 'pakai', 'pasti', 'pohon', 'putih', 'ramah', 'roket', 'rusak', 'sayur', 'faiqz',
  'susah', 'teman', 'telur', 'tepat', 'tomat', 'tulis', 'turun', 'ujung', 'usaha', 'wajah', 'alfar',
].filter((w) => w.length === 5)

const games = new Map() // chat -> { kata, tebakan: [], timer }

const feedback = (tebak, rahasia) => {
  const hasil = Array(5).fill('⬛')
  const sisa = {}
  for (let i = 0; i < 5; i++) {
    if (tebak[i] === rahasia[i]) hasil[i] = '🟩'
    else sisa[rahasia[i]] = (sisa[rahasia[i]] || 0) + 1
  }
  for (let i = 0; i < 5; i++) {
    if (hasil[i] === '🟩') continue
    if (sisa[tebak[i]] > 0) {
      hasil[i] = '🟨'
      sisa[tebak[i]]--
    }
  }
  return hasil.join('')
}

const papan = (g) =>
  g.tebakan.map((t) => `${feedback(t, g.kata)}  ${[...t.toUpperCase()].join(' ')}`).join('\n') +
  `\n\n🎯 Kesempatan: ${MAKS_TEBAK - g.tebakan.length} lagi`

const tutup = (chat) => {
  const g = games.get(chat)
  if (g) {
    clearTimeout(g.timer)
    games.delete(chat)
  }
  return g
}

const pasangTimer = (sock, chat, g) => {
  clearTimeout(g.timer)
  g.timer = setTimeout(() => {
    if (games.get(chat) !== g) return
    games.delete(chat)
    sock.sendMessage(chat, { text: `⌛ Wordle dihentikan karena tidak ada tebakan. Katanya: *${g.kata}*` }).catch(() => {})
  }, MENIT_DIAM * 60 * 1000)
}

const __asli = {
  name: 'wordle',
  cat: 'game',
  desc: `Tebak kata 5 huruf dalam ${MAKS_TEBAK} kesempatan (.wordle untuk mulai, .wordle kata untuk menebak), +${HADIAH} poin`,
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    const g = games.get(m.chat)

    if (sub === 'stop' || sub === 'nyerah') {
      if (!g) return m.balas('Tidak ada Wordle yang berjalan.')
      tutup(m.chat)
      return m.balas(`🏳️ Katanya: *${g.kata}*`)
    }

    if (!sub) {
      if (g) return m.balas(`🟩 *WORDLE* sedang berjalan\n\n${g.tebakan.length ? papan(g) : `Belum ada tebakan.\nTebak dengan *${P}wordle <kata>*`}`)
      const baru = { kata: acak(kata), tebakan: [], timer: null }
      games.set(m.chat, baru)
      pasangTimer(sock, m.chat, baru)
      return m.balas(
        `🟩 *WORDLE*\n\nTebak kata *5 huruf* dalam ${MAKS_TEBAK} kesempatan. Semua orang boleh ikut menebak.\n\n` +
          `🟩 huruf benar dan posisi benar\n🟨 huruf ada tapi posisi salah\n⬛ huruf tidak ada\n\n` +
          `Tebak dengan: *${P}wordle <kata>*\nContoh: ${P}wordle rumah\n💰 Yang menebak benar +${HADIAH} poin\n_Menyerah: ${P}wordle stop_`
      )
    }

    // Menebak
    if (!g) return m.balas(`Belum ada Wordle. Ketik *${P}wordle* untuk mulai.`)
    if (!/^[a-z]{5}$/.test(sub)) return m.balas('Tebakan harus tepat 5 huruf (a-z), satu kata.')
    if (g.tebakan.includes(sub)) return m.balas('Kata itu sudah ditebak, coba kata lain.')

    g.tebakan.push(sub)
    pasangTimer(sock, m.chat, g)

    if (sub === g.kata) {
      tutup(m.chat)
      const u = getUser(m.sender, m.nama)
      u.poin += HADIAH
      simpanDB()
      return m.balas(`🟩 *WORDLE*\n\n${papan({ ...g, tebakan: g.tebakan })}\n\n🎉 Benar, *${m.nama}*! Katanya *${g.kata}*\n+${HADIAH} poin\n💰 Total: ${u.poin}`)
    }
    if (g.tebakan.length >= MAKS_TEBAK) {
      tutup(m.chat)
      return m.balas(`🟩 *WORDLE*\n\n${g.tebakan.map((t) => `${feedback(t, g.kata)}  ${[...t.toUpperCase()].join(' ')}`).join('\n')}\n\n😝 Kesempatan habis. Katanya: *${g.kata}*`)
    }
    await m.balas(`🟩 *WORDLE*\n\n${papan(g)}`)
  },
}

export default tambahGambar(__asli, 'wordle')
