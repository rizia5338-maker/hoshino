import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import * as GT from '../../lib/gametimer.js'

const PESAN_SALAH = GT.PESAN_SALAH || '❌ Bot salah'
const DETIK = 60
const HADIAH = 15
const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const kirim = (sock, chat, text) => sock.sendMessage(chat, { text }).catch(() => {})

// e = susunan emoji, n = judul, a = variasi jawaban yang diterima (tanpa spasi)
const soal = [
  { e: '🍥🦊🥷', n: 'Naruto', a: [] },
  { e: '🏴‍☠️👒🍖', n: 'One Piece', a: ['onepiece', 'op'] },
  { e: '⚡🐭🔴⚪', n: 'Pokemon', a: ['pokemon', 'pikachu'] },
  { e: '🐉🔮7️⃣', n: 'Dragon Ball', a: ['dragonball', 'dragonballz', 'dbz'] },
  { e: '📓☠️🍎', n: 'Death Note', a: ['deathnote'] },
  { e: '🧱🏰👹', n: 'Attack on Titan', a: ['attackontitan', 'shingekinokyojin', 'aot', 'snk'] },
  { e: '🔪👺🌊', n: 'Demon Slayer', a: ['demonslayer', 'kimetsunoyaiba'] },
  { e: '👊💥🧑‍🦲', n: 'One Punch Man', a: ['onepunchman', 'opm', 'saitama'] },
  { e: '🏐🐦‍⬛🧡', n: 'Haikyuu', a: ['haikyuu', 'haikyu'] },
  { e: '🌸🧙‍♀️⏳', n: 'Frieren', a: ['frieren', 'sousounofrieren'] },
  { e: '🚀🐶🍜', n: 'Cowboy Bebop', a: ['cowboybebop', 'bebop'] },
  { e: '🧪🗿🔬', n: 'Dr. Stone', a: ['drstone', 'doctorstone'] },
  { e: '🤖🐱🎒', n: 'Doraemon', a: [] },
  { e: '🌙✨👧🗡️', n: 'Sailor Moon', a: ['sailormoon'] },
  { e: '🥜🕵️👧🧠', n: 'Spy x Family', a: ['spyxfamily', 'spyfamily'] },
  { e: '🌳☔🐱🚌', n: 'Totoro', a: ['totoro', 'myneighbortotoro', 'tonarinototoro'] },
  { e: '⚔️🎮🔒', n: 'Sword Art Online', a: ['swordartonline', 'sao'] },
  { e: '🎣🃏🧒', n: 'Hunter x Hunter', a: ['hunterxhunter', 'hxh'] },
  { e: '🏀🌑👤', n: 'Kuroko no Basket', a: ['kurokonobasket', 'kurokonobasuke', 'kuroko'] },
  { e: '😴🛡️🌸', n: 'Blue Archive', a: ['bluearchive', 'ba'] },
  { e: '☄️🏔️🧣', n: 'Your Name', a: ['yourname', 'kiminonawa'] },
  { e: '🪚🩸😈', n: 'Chainsaw Man', a: ['chainsawman'] },
  { e: '💀🧡🔥🪽', n: 'Fire Force', a: ['fireforce', 'enenshouboutai'] },
  { e: '🎤🎸😳', n: 'Bocchi the Rock', a: ['bocchitherock', 'bocchi'] },
]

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
  name: 'tebakanime',
  cat: 'game',
  desc: `Tebak judul anime dari susunan emoji, hadiah ${HADIAH} poin, waktu ${DETIK} detik`,

  run: async (sock, m) => {
    if (games.has(m.chat)) return m.balas(`Masih ada soal yang belum dijawab. Ketik ${config.prefix}nyerah untuk menyerah.`)
    const s = acak(soal)
    const g = { s, timers: [] }
    games.set(m.chat, g)

    try {
      await m.balas(
        `🧩 *TEBAK ANIME*\n\nAnime apakah ini?\n\n${s.e}\n\n💡 Petunjuk: huruf awal *${s.n[0]}*, ${s.n.replace(/[^A-Za-z0-9]/g, '').length} huruf\n💰 Hadiah: ${HADIAH} poin\n⏱️ Waktu: ${DETIK} detik\n_Balas dengan jawabanmu langsung_`
      )
    } catch (e) {
      selesai(m.chat)
      throw e
    }

    for (const sisa of [30, 10]) {
      g.timers.push(
        setTimeout(() => {
          if (games.get(m.chat) === g) kirim(sock, m.chat, `⏳ Sisa ${sisa} detik!`)
        }, (DETIK - sisa) * 1000)
      )
    }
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
    const t = norm(m.teks)
    if (!t) return false

    if (![g.s.n, ...g.s.a].some((v) => norm(v) === t)) {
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