import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import { kotak } from '../../lib/tampil.js'

const P = config.prefix || '.'
const HADIAH = 15
const DETIK = 30
const games = (globalThis.__tebakBendera ||= new Map())

// [kode ISO, nama, ...alias]
const NEGARA = [
  ['id', 'indonesia'], ['my', 'malaysia'], ['sg', 'singapura', 'singapore'], ['th', 'thailand'], ['vn', 'vietnam'],
  ['ph', 'filipina', 'philippines'], ['jp', 'jepang', 'japan'], ['kr', 'korea selatan', 'korea'], ['cn', 'tiongkok', 'china', 'cina'],
  ['in', 'india'], ['sa', 'arab saudi', 'saudi arabia'], ['tr', 'turki', 'turkey'], ['ru', 'rusia', 'russia'], ['au', 'australia'],
  ['nz', 'selandia baru', 'new zealand'], ['us', 'amerika serikat', 'amerika', 'usa'], ['ca', 'kanada', 'canada'], ['br', 'brasil', 'brazil'],
  ['ar', 'argentina'], ['mx', 'meksiko', 'mexico'], ['gb', 'inggris', 'britania raya', 'uk'], ['fr', 'prancis', 'perancis', 'france'],
  ['de', 'jerman', 'germany'], ['it', 'italia', 'italy'], ['es', 'spanyol', 'spain'], ['pt', 'portugal'], ['nl', 'belanda', 'netherlands'],
  ['be', 'belgia', 'belgium'], ['ch', 'swiss', 'switzerland'], ['se', 'swedia', 'sweden'], ['no', 'norwegia', 'norway'], ['dk', 'denmark'],
  ['fi', 'finlandia', 'finland'], ['gr', 'yunani', 'greece'], ['pl', 'polandia', 'poland'], ['ua', 'ukraina', 'ukraine'], ['eg', 'mesir', 'egypt'],
  ['za', 'afrika selatan', 'south africa'], ['ng', 'nigeria'], ['ma', 'maroko', 'morocco'], ['pk', 'pakistan'], ['bd', 'bangladesh'],
  ['ir', 'iran'], ['iq', 'irak', 'iraq'], ['ae', 'uni emirat arab', 'emirat'], ['qa', 'qatar'], ['ps', 'palestina', 'palestine'],
  ['bn', 'brunei'], ['kh', 'kamboja', 'cambodia'], ['mm', 'myanmar'], ['cl', 'chili', 'chile'], ['co', 'kolombia', 'colombia'], ['cu', 'kuba', 'cuba'],
]

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim()

const selesai = (chat) => {
  const g = games.get(chat)
  if (g) {
    clearTimeout(g.timer)
    games.delete(chat)
  }
  return g
}

export default {
  name: 'tebakbendera',
  cat: 'game',
  desc: `Tebak negara dari gambar bendera (${P}tebakbendera). Benar +${HADIAH} poin`,

  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()

    if (sub === 'stop' || sub === 'batal') {
      const g = selesai(m.chat)
      if (!g) return m.balas('Tidak ada game yang berjalan.')
      return m.balas(
        kotak('🛑 DIHENTIKAN', [[`Jawabannya: ${g.nama.toUpperCase()}`]], `main lagi: ${P}tebakbendera`)
      )
    }

    if (games.has(m.chat)) {
      return m.balas(
        kotak('🚩 TEBAK BENDERA', [
          ['Masih ada soal yang belum terjawab.'],
          [`🏳️ Menyerah: ${P}tebakbendera stop`],
        ], 'game sedang berjalan')
      )
    }

    const [kode, nama, ...alias] = acak(NEGARA)
    const g = { kode, nama, jawab: [nama, ...alias].map(norm), timer: null }
    games.set(m.chat, g)

    try {
      await sock.sendMessage(
        m.chat,
        {
          image: { url: `https://flagcdn.com/w640/${kode}.png` },
          caption: kotak('🚩 TEBAK BENDERA', [
            ['🏴 Bendera negara apa ini?'],
            [`⏱️ ${DETIK} detik · 🎁 +${HADIAH} poin`],
          ], 'ketik nama negaranya langsung'),
        },
        { quoted: m.raw }
      )
    } catch (e) {
      selesai(m.chat)
      return m.balas('⚠️ Gagal mengirim gambar bendera: ' + e.message)
    }

    g.timer = setTimeout(() => {
      if (games.get(m.chat) !== g) return
      games.delete(m.chat)
      sock
        .sendMessage(m.chat, {
          text: kotak('⏰ WAKTU HABIS', [[`Jawabannya: ${g.nama.toUpperCase()}`]], `coba lagi: ${P}tebakbendera`),
        })
        .catch(() => {})
    }, DETIK * 1000)
  },

  onMessage: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g) return false
    const t = norm(m.teks)
    if (!t || !g.jawab.includes(t)) return false

    selesai(m.chat)
    const u = getUser(m.sender, m.nama)
    u.poin = (u.poin || 0) + HADIAH
    simpanDB()

    await m.balas(
      kotak('🎉 BENAR!', [
        [`👤 ${m.nama}`, `🚩 ${g.nama.toUpperCase()}`],
        [`🎁 +${HADIAH} poin`, `💰 Total ${u.poin}`],
      ], `lanjut: ${P}tebakbendera`)
    )
    return true
  },
}