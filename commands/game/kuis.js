import { getUser, simpanDB } from '../../lib/db.js'
import { acak, rand } from '../../lib/util.js'
import { soal } from '../../lib/data/tebakan.js'
import { WAKTU, PESAN_SALAH, setWaktu, hapusWaktu } from '../../lib/gametimer.js'

// Soal tambahan bersifat opsional: kalau filenya belum ada, game tetap jalan
let soal2 = []
try {
  soal2 = (await import('../../lib/data/tebakan2.js')).soal2
} catch {}

const games = new Map() // chat -> { jawaban, hadiah }
const angkaGame = new Map() // chat -> { n, coba }
const mathGame = new Map() // chat -> { q, jwb }

// Jawaban salah: reaksi ❌ di pesan + balasan teks (tambahan opsional di baris bawah)
const salah = async (sock, m, tambahan = '') => {
  await sock.sendMessage(m.chat, { react: { text: '❌', key: m.raw.key } }).catch(() => {})
  await m.balas(tambahan ? `${PESAN_SALAH}\n${tambahan}` : PESAN_SALAH)
}

// Pengingat sisa waktu, hanya dikirim kalau game yang sama masih berjalan
const pengingat = (sock, chat, masihAda) => (sisa) => {
  if (masihAda()) sock.sendMessage(chat, { text: `⏳ Sisa ${sisa} detik!` }).catch(() => {})
}

const buatSoalMath = () => {
  const op = acak(['+', '-', '×'])
  let a, b, jwb
  if (op === '×') {
    a = rand(2, 12)
    b = rand(2, 12)
    jwb = a * b
  } else {
    a = rand(10, 99)
    b = rand(10, 99)
    if (op === '-' && b > a) [a, b] = [b, a]
    jwb = op === '+' ? a + b : a - b
  }
  return { q: `${a} ${op} ${b}`, jwb }
}

const menang = (m, hadiah) => {
  const u = getUser(m.sender, m.nama)
  u.poin += hadiah
  simpanDB()
  return u.poin
}

export default [
  {
    name: 'tebak',
    cat: 'game',
    desc: `Tebak-tebakan, hadiah 10 poin, waktu ${WAKTU.tebak} detik`,
    run: async (sock, m) => {
      if (games.has(m.chat)) return m.balas('Masih ada soal yang belum dijawab. Ketik .nyerah untuk menyerah.')
      const s = acak([...soal, ...soal2])
      const g = { jawaban: s.a, hadiah: 10 }
      games.set(m.chat, g)
      await m.balas(
        `🎯 *TEBAK-TEBAKAN BERHADIAH*\n\n${s.q}\n\n💰 Hadiah: 10 poin\n⏱️ Waktu: ${WAKTU.tebak} detik\n_Balas dengan jawabanmu langsung_`
      )
      setWaktu(
        `tebak:${m.chat}`,
        WAKTU.tebak,
        () => {
          if (games.get(m.chat) !== g) return
          games.delete(m.chat)
          sock.sendMessage(m.chat, { text: `⏰ Waktu habis! Jawabannya: *${g.jawaban}*` }).catch(() => {})
        },
        pengingat(sock, m.chat, () => games.get(m.chat) === g)
      )
    },
    onMessage: async (sock, m) => {
      const g = games.get(m.chat)
      if (!g) return false
      if (m.teks.toLowerCase().trim() !== g.jawaban) {
        // Hanya pesan pendek yang dianggap jawaban, supaya obrolan biasa tidak ikut dibalas
        if (m.teks.length <= 25) await salah(sock, m)
        return false
      }
      games.delete(m.chat)
      hapusWaktu(`tebak:${m.chat}`)
      const total = menang(m, g.hadiah)
      await m.balas(`✅ Benar, *${m.nama}*! +${g.hadiah} poin\n💰 Total: ${total}`)
      return true
    },
  },
  {
    name: 'tebakangka',
    cat: 'game',
    desc: `Tebak angka 1-100, hadiah 15 poin, waktu ${WAKTU.tebakangka} detik`,
    run: async (sock, m) => {
      if (angkaGame.has(m.chat)) return m.balas('Game tebak angka masih berwalk. Ketik .nyerah bisi lier.')
      if (mathGame.has(m.chat)) return m.balas('Selesaikan soal .math dulu, atau ketik .nyerah.')
      const a = { n: rand(1, 100), coba: 0 }
      angkaGame.set(m.chat, a)
      await m.balas(
        `🔢 *TEBAK ANGKA*\n\nAku memikirkan angka 1-100.\nBalas dengan angka tebakanmu!\n💰 Hadiah: 15 poin\n⏱️ Waktu: ${WAKTU.tebakangka} detik`
      )
      setWaktu(
        `tebakangka:${m.chat}`,
        WAKTU.tebakangka,
        () => {
          if (angkaGame.get(m.chat) !== a) return
          angkaGame.delete(m.chat)
          sock.sendMessage(m.chat, { text: `⏰ Waktuna Beak Angkanya: *${a.n}*` }).catch(() => {})
        },
        pengingat(sock, m.chat, () => angkaGame.get(m.chat) === a)
      )
    },
    onMessage: async (sock, m) => {
      const a = angkaGame.get(m.chat)
      const t = m.teks.trim()
      if (!a || !/^\d{1,3}$/.test(t)) return false
      const tebakan = parseInt(t, 10)
      a.coba++
      if (tebakan === a.n) {
        angkaGame.delete(m.chat)
        hapusWaktu(`tebakangka:${m.chat}`)
        const total = menang(m, 15)
        await m.balas(`🎉 Benar! Angkanya *${a.n}* (${a.coba}x tebakan)\n+15 poin untuk *${m.nama}*\n💰 Total: ${total}`)
      } else {
        await salah(sock, m, tebakan < a.n ? '⬆️ Angkana letik teing, gedean.' : '⬇️ Angakana gede teing, letikan..')
      }
      return true
    },
  },
  {
    name: 'math',
    cat: 'game',
    desc: `Soal hitungan cepat, hadiah 10 poin, waktu ${WAKTU.math} detik`,
    run: async (sock, m) => {
      if (mathGame.has(m.chat)) return m.balas('Soal tadi can dijawab, jawab hela.')
      if (angkaGame.has(m.chat)) return m.balas('beresken hela anu tadi bisi nabrak .nyerah.')
      const s = buatSoalMath()
      mathGame.set(m.chat, s)
      await m.balas(
        `🧮 *MATH CEPAT*\n\nBerapa hasil dari *${s.q}* ?\n\n💰 Hadiah: 10 poin\n⏱️ Waktu: ${WAKTU.math} detik\n_Balas dengan angkanya_`
      )
      setWaktu(
        `math:${m.chat}`,
        WAKTU.math,
        () => {
          if (mathGame.get(m.chat) !== s) return
          mathGame.delete(m.chat)
          sock.sendMessage(m.chat, { text: `⏰ Waktu habis! ${s.q} = *${s.jwb}*` }).catch(() => {})
        },
        pengingat(sock, m.chat, () => mathGame.get(m.chat) === s)
      )
    },
    onMessage: async (sock, m) => {
      const s = mathGame.get(m.chat)
      const t = m.teks.trim()
      if (!s || !/^-?\d+$/.test(t)) return false
      if (parseInt(t, 10) !== s.jwb) {
        await salah(sock, m)
        return false
      }
      mathGame.delete(m.chat)
      hapusWaktu(`math:${m.chat}`)
      const total = menang(m, 10)
      await m.balas(`✅ Benar, *${m.nama}*! ${s.q} = ${s.jwb}\n+10 poin\n💰 Total: ${total}`)
      return true
    },
  },
  {
    name: 'nyerah',
    cat: 'game',
    desc: 'Naon nyerah ah, te rame',
    run: async (sock, m) => {
      const g = games.get(m.chat)
      const a = angkaGame.get(m.chat)
      const s = mathGame.get(m.chat)
      if (!g && !a && !s) return m.balas('Aweh game anu yang sedang berwalk.')
      if (g) {
        games.delete(m.chat)
        hapusWaktu(`tebak:${m.chat}`)
        await m.balas(`🏳️ Jawabannya: *${g.jawaban}*`)
      }
      if (a) {
        angkaGame.delete(m.chat)
        hapusWaktu(`tebakangka:${m.chat}`)
        await m.balas(`🏳️ Angkanya: *${a.n}*`)
      }
      if (s) {
        mathGame.delete(m.chat)
        hapusWaktu(`math:${m.chat}`)
        await m.balas(`🏳️ ${s.q} = *${s.jwb}*`)
      }
    },
  },
]