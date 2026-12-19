import { getUser, simpanDB } from '../../lib/db.js'
import { nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'
import { setWaktu, hapusWaktu } from '../../lib/gametimer.js'
import { tambahGambar } from '../../lib/gambargame.js'

const P = config.prefix
const HADIAH = 20
const DETIK_GILIRAN = 60
const MENIT_LOBI = 5
const rooms = new Map() // chat -> room

const garis = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const angka = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣']

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const kunci = (chat) => `ttt:${chat}`
const papan = (r) => [0, 3, 6].map((i) => r.b.slice(i, i + 3).map((c, j) => c || angka[i + j]).join('')).join('\n')
const tag = (p) => `@${nomorDari(p.jid)}`
const buat = (m, tanda) => ({ jid: m.sender, ids: m.ids || [], nama: m.nama, tanda })

const menang = (b) => {
  for (const [a, c, d] of garis) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a]
  return null
}

const hapusRoom = (r) => {
  hapusWaktu(kunci(r.chat))
  rooms.delete(r.chat)
}

const pasangTimer = (sock, r) => {
  setWaktu(kunci(r.chat), DETIK_GILIRAN, async () => {
    if (rooms.get(r.chat) !== r || !r.mulai) return
    const kalah = r.p[r.g]
    const juara = r.p[1 - r.g]
    rooms.delete(r.chat)
    getUser(juara.jid, juara.nama).poin += HADIAH
    simpanDB()
    await sock
      .sendMessage(r.chat, {
        text: `⏰ ${tag(kalah)} terlalu lama berpikir.\n🏆 ${tag(juara)} menang! +${HADIAH} poin`,
        mentions: [kalah.jid, juara.jid],
      })
      .catch(() => {})
  })
}

const __asli = {
  name: 'ttt',
  cat: 'game',
  desc: `Tic Tac Toe dua pemain (.ttt untuk buat/gabung, .ttt stop). Menang +${HADIAH} poin`,
  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('Game ini dimainkan di grup, supaya ada lawannya.')
    const sub = (m.args[0] || '').toLowerCase()
    const r = rooms.get(m.chat)

    if (sub === 'stop' || sub === 'batal') {
      if (!r) return m.balas('Tidak ada game yang berjalan.')
      if (!r.p.some((x) => sama(x.ids, m.ids)) && !m.isOwner) return m.balas('⛔ Hanya pemain atau owner yang bisa menghentikan.')
      hapusRoom(r)
      return m.balas('🛑 Game Tic Tac Toe dihentikan.')
    }

    if (!r) {
      const baru = { chat: m.chat, p: [buat(m, '❌')], b: Array(9).fill(null), g: 0, mulai: false }
      rooms.set(m.chat, baru)
      setWaktu(kunci(m.chat), MENIT_LOBI * 60, () => {
        if (rooms.get(m.chat) === baru && !baru.mulai) {
          rooms.delete(m.chat)
          sock.sendMessage(m.chat, { text: '⌛ Room Tic Tac Toe ditutup karena tidak ada lawan.' }).catch(() => {})
        }
      })
      return m.balas(`❌⭕ *TIC TAC TOE*\n\n${m.nama} (❌) menunggu lawan.\nGabung dengan ketik *${P}ttt*`)
    }

    if (r.mulai) return m.balas(`Game sedang berjalan:\n\n${papan(r)}`)
    if (sama(r.p[0].ids, m.ids)) return m.balas('Kamu sudah jadi pemain pertama. Tunggu lawan ya.')

    r.p.push(buat(m, '⭕'))
    r.mulai = true
    r.g = Math.floor(Math.random() * 2)
    pasangTimer(sock, r)
    await sock.sendMessage(r.chat, {
      text:
        `❌⭕ *TIC TAC TOE*\n\n${tag(r.p[0])} (❌) vs ${tag(r.p[1])} (⭕)\n\n${papan(r)}\n\n` +
        `Giliran pertama: ${tag(r.p[r.g])} ${r.p[r.g].tanda}\nKetik angka 1-9 untuk memilih kotak.\n⏱️ ${DETIK_GILIRAN} detik per giliran`,
      mentions: r.p.map((x) => x.jid),
    })
  },

  onMessage: async (sock, m) => {
    const r = rooms.get(m.chat)
    if (!r || !r.mulai) return false
    const t = m.teks.trim()
    if (!/^[1-9]$/.test(t)) return false

    const pemain = r.p[r.g]
    if (!sama(pemain.ids, m.ids)) return false // bukan giliranmu atau bukan pemain

    const i = Number(t) - 1
    if (r.b[i]) {
      await m.react('❌')
      await m.balas('Kotak itu sudah terisi, pilih yang lain.')
      return true
    }
    r.b[i] = pemain.tanda

    const w = menang(r.b)
    if (w) {
      hapusRoom(r)
      getUser(pemain.jid, pemain.nama).poin += HADIAH
      simpanDB()
      await sock.sendMessage(r.chat, {
        text: `❌⭕ *TIC TAC TOE*\n\n${papan(r)}\n\n🏆 ${tag(pemain)} (${w}) menang!\n💰 +${HADIAH} poin`,
        mentions: [pemain.jid],
      })
      return true
    }
    if (r.b.every(Boolean)) {
      hapusRoom(r)
      await m.balas(`❌⭕ *TIC TAC TOE*\n\n${papan(r)}\n\n🤝 Seri! Tidak ada pemenang.`)
      return true
    }

    r.g = 1 - r.g
    pasangTimer(sock, r)
    await sock.sendMessage(r.chat, {
      text: `❌⭕ *TIC TAC TOE*\n\n${papan(r)}\n\nGiliran: ${tag(r.p[r.g])} ${r.p[r.g].tanda}`,
      mentions: [r.p[r.g].jid],
    })
    return true
  },
}

export default tambahGambar(__asli, 'ttt')
