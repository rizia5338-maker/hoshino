import { setWaktu, hapusWaktu } from '../../lib/gametimer.js'
import { config } from '../../config.js'
import { kotak } from '../../lib/tampil.js'

const P = config.prefix
const DETIK_DIAM = 180 // sesi dihentikan kalau tidak dijawab selama ini
const sesi = [] // sesi yang berjalan

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const kartu = Array.from({ length: 5 }, (_, k) =>
  Array.from({ length: 31 }, (_, i) => i + 1).filter((n) => n & (1 << k))
)

const YA = ['ya', 'y', 'iya', 'yes', 'yoi', 'ada', 'betul', 'benar']
const TIDAK = ['tidak', 'n', 'tdk', 'no', 'nggak', 'ngga', 'enggak', 'gak', 'ga', 'bukan', 'tak']

const cari = (m) => sesi.find((s) => s.chat === m.chat && sama(s.ids, m.ids))
const hapus = (s) => {
  hapusWaktu(s.kunci)
  const i = sesi.indexOf(s)
  if (i >= 0) sesi.splice(i, 1)
}

// Angka kartu per baris (4 angka), dibungkus monospace satu baris
// supaya rata di dalam kotak
const barisKartu = (k) => {
  const baris = []
  for (let i = 0; i < kartu[k].length; i += 4) {
    const isi = kartu[k].slice(i, i + 4).map((n) => String(n).padStart(2, '0')).join('   ')
    baris.push('```' + isi + '```')
  }
  return baris
}

const bulatan = (i) => '●'.repeat(i) + '○'.repeat(5 - i)

const teksKartu = (s) =>
  kotak('🔮 TEBAK PIKIRAN', [
    [`🃏 Kartu ${s.i + 1}/5  ${bulatan(s.i)}`],
    barisKartu(s.i),
    ['Apakah angkamu ada di kartu ini?'],
  ], 'balas: ya / tidak')

const pasangWaktu = (sock, s) =>
  setWaktu(s.kunci, DETIK_DIAM, () => {
    if (!sesi.includes(s)) return
    hapus(s)
    sock
      .sendMessage(s.chat, {
        text: kotak('⌛ SESI BERAKHIR', [[`Sesi ${s.nama} dihentikan karena tidak dijawab.`]], `main lagi: ${P}tebakpikiran`),
      })
      .catch(() => {})
  })

export default {
  name: 'tebakpikiran',
  cat: 'game',
  desc: 'Bot menebak angka 1-31 yang kamu pikirkan lewat 5 kartu ya/tidak',
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    const ada = cari(m)

    if (sub === 'stop' || sub === 'batal') {
      if (!ada) return m.balas('Kamu tidak sedang bermain tebak pikiran.')
      hapus(ada)
      return m.balas(kotak('🛑 DIHENTIKAN', [['Tebak pikiran dihentikan.']], `main lagi: ${P}tebakpikiran`))
    }
    if (ada) return m.balas(teksKartu(ada))

    const s = {
      chat: m.chat,
      ids: m.ids || [],
      nama: m.nama,
      i: 0,
      total: 0,
      kunci: `tebakpikiran:${m.chat}|${(m.ids || [])[0] || m.sender}`,
    }
    sesi.push(s)
    pasangWaktu(sock, s)

    await m.balas(
      kotak('🔮 TEBAK PIKIRAN', [
        ['Pikirkan satu angka 1 sampai 31,', 'jangan beri tahu aku.'],
        ['Aku tunjukkan 5 kartu.', '✅ ya: angkamu ada di kartu', '❎ tidak: angkamu tidak ada'],
      ], `berhenti: ${P}tebakpikiran stop`)
    )
    await m.balas(teksKartu(s))
  },

  onMessage: async (sock, m) => {
    const s = cari(m)
    if (!s) return false
    const t = m.teks.toLowerCase().trim()
    const ya = YA.includes(t)
    if (!ya && !TIDAK.includes(t)) return false

    if (ya) s.total += 1 << s.i
    s.i++

    if (s.i < 5) {
      pasangWaktu(sock, s)
      await m.balas(teksKartu(s))
      return true
    }

    hapus(s)
    if (s.total === 0) {
      await m.balas(
        kotak('🤨 HMM...', [
          ['Semua jawabanmu tidak.', 'Kamu tidak memikirkan angka 1-31, ya? 😏'],
        ], `coba lagi: ${P}tebakpikiran`)
      )
    } else {
      await m.balas(
        kotak('🔮 PIKIRANMU TERBACA!', [
          ['Angka yang kamu pikirkan:', `✨ ${s.total} ✨`],
          ['Benar kan? 😎'],
        ], `main lagi: ${P}tebakpikiran`)
      )
    }
    return true
  },
}