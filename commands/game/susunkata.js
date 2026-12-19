import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import * as GT from '../../lib/gametimer.js'

const PESAN_SALAH = GT.PESAN_SALAH || '❌ Bot salah'
const DETIK = 60
const HADIAH = 15
const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const urutHuruf = (w) => [...w].sort().join('')
const kirim = (sock, chat, text) => sock.sendMessage(chat, { text }).catch(() => {})

// [kategori, kata] — satu kata, huruf saja, tanpa spasi
const kata = [
  ['Karakter anime', 'naruto'], ['Karakter anime', 'sasuke'], ['Karakter anime', 'sakura'], ['Karakter anime', 'kakashi'],
  ['Karakter anime', 'luffy'], ['Karakter anime', 'zoro'], ['Karakter anime', 'sanji'], ['Karakter anime', 'chopper'],
  ['Karakter anime', 'goku'], ['Karakter anime', 'vegeta'], ['Karakter anime', 'pikachu'], ['Karakter anime', 'doraemon'],
  ['Karakter anime', 'nobita'], ['Karakter anime', 'totoro'], ['Karakter anime', 'tanjiro'], ['Karakter anime', 'nezuko'],
  ['Karakter anime', 'hoshino'], ['Karakter anime', 'saitama'], ['Karakter anime', 'mikasa'], ['Karakter anime', 'killua'],
  ['Karakter anime', 'megumin'], ['Karakter anime', 'itadori'], ['Karakter anime', 'frieren'],
  ['Istilah anime', 'otaku'], ['Istilah anime', 'manga'], ['Istilah anime', 'anime'], ['Istilah anime', 'cosplay'],
  ['Istilah anime', 'senpai'], ['Istilah anime', 'sensei'], ['Istilah anime', 'kawaii'], ['Istilah anime', 'chibi'],
  ['Istilah anime', 'mecha'], ['Istilah anime', 'isekai'], ['Istilah anime', 'shonen'], ['Istilah anime', 'waifu'],
  ['Istilah anime', 'tsundere'], ['Istilah anime', 'opening'], ['Istilah anime', 'episode'], ['Istilah anime', 'fandom'],
  ['Makanan Jepang', 'ramen'], ['Makanan Jepang', 'onigiri'], ['Makanan Jepang', 'takoyaki'], ['Makanan Jepang', 'dango'],
  ['Makanan Jepang', 'sushi'], ['Makanan Jepang', 'mochi'], ['Makanan Jepang', 'bento'], ['Makanan Jepang', 'tempura'],
  ['Makanan Jepang', 'udon'], ['Makanan Jepang', 'matcha'], ['Makanan Jepang', 'taiyaki'],
  ['Tempat', 'konoha'], ['Tempat', 'akihabara'], ['Tempat', 'tokyo'], ['Tempat', 'kyoto'], ['Tempat', 'osaka'],
  ['Tempat', 'okinawa'], ['Tempat', 'hokkaido'], ['Tempat', 'abydos'],
]
const daftarKata = new Set(kata.map(([, w]) => w))

// Acak huruf, pastikan hasilnya berbeda dari kata aslinya
const acakHuruf = (w) => {
  const h = [...w]
  for (let t = 0; t < 30; t++) {
    for (let i = h.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[h[i], h[j]] = [h[j], h[i]]
    }
    if (h.join('') !== w) return h
  }
  return [...w].reverse()
}

const games = new Map() // chat -> { s, timers }

const selesai = (chat) => {
  const g = games.get(chat)
  if (g) {
    g.timers.forEach(clearTimeout)
    games.delete(chat)
  }
  return g
}

export default {
  name: 'susunkata',
  cat: 'game',
  desc: `Susun huruf acak jadi kata bertema anime, hadiah ${HADIAH} poin, waktu ${DETIK} detik`,

  run: async (sock, m) => {
    if (games.has(m.chat)) return m.balas(`Masih ada soal yang belum dijawab. Ketik ${config.prefix}nyerah untuk menyerah.`)
    const [kategori, w] = acak(kata)
    const s = { n: w, kategori, huruf: acakHuruf(w) }
    const g = { s, timers: [] }
    games.set(m.chat, g)

    try {
      await m.balas(
        `🔤 *SUSUN KATA*\n\nSusun huruf ini jadi kata:\n\n*${s.huruf.join(' ').toUpperCase()}*\n\n` +
          `💡 Kategori: ${kategori}, ${w.length} huruf\n💰 Hadiah: ${HADIAH} poin\n⏱️ Waktu: ${DETIK} detik\n_Balas dengan satu kata saja_`
      )
    } catch (e) {
      selesai(m.chat)
      throw e
    }

    g.timers.push(
      setTimeout(() => {
        if (games.get(m.chat) === g) kirim(sock, m.chat, `⏳ Sisa 30 detik!\n💡 Huruf awalnya: *${w[0].toUpperCase()}*`)
      }, (DETIK - 30) * 1000)
    )
    g.timers.push(
      setTimeout(() => {
        if (games.get(m.chat) === g) kirim(sock, m.chat, '⏳ Sisa 10 detik!')
      }, (DETIK - 10) * 1000)
    )
    g.timers.push(
      setTimeout(() => {
        if (games.get(m.chat) !== g) return
        selesai(m.chat)
        kirim(sock, m.chat, `⏰ Waktu habis! Jawabannya: *${s.n}*`)
      }, DETIK * 1000)
    )
  },

  // .nyerah
  onSemua: async (sock, m) => {
    if (!games.has(m.chat) || m.teks.toLowerCase().trim() !== config.prefix + 'nyerah') return false
    const g = selesai(m.chat)
    await m.balas(`🏳️ Jawabannya: *${g.s.n}*`)
    return true
  },

  onMessage: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g || m.teks.length > 30) return false

    // Hanya satu kata dengan jumlah huruf yang sama yang dianggap tebakan; obrolan lain diabaikan
    const kataTebak = m.teks.trim()
    if (/\s/.test(kataTebak)) return false
    const t = norm(kataTebak)
    if (!t || t.length !== g.s.n.length) return false

    const benar = t === g.s.n || (urutHuruf(t) === urutHuruf(g.s.n) && daftarKata.has(t))
    if (!benar) {
      await sock.sendMessage(m.chat, { react: { text: '❌', key: m.raw.key } }).catch(() => {})
      await m.balas(PESAN_SALAH)
      return false
    }

    selesai(m.chat)
    const u = getUser(m.sender, m.nama)
    u.poin += HADIAH
    simpanDB()
    await m.balas(`✅ Benar, *${m.nama}*! Jawabannya *${g.s.n}*\n+${HADIAH} poin\n💰 Total: ${u.poin}`)
    return true
  },
}