import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'

const P = config.prefix
const MAKS_TARUHAN = 100
const DETIK_DIAM = 120
const HIT = ['hit', 'tarik']
const STAND = ['stand', 'tahan']

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const angka = (n) => Number(n || 0).toLocaleString('id-ID')

const peringkat = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const jenis = ['♠️', '♥️', '♦️', '♣️']
const tarik = () => ({ r: acak(peringkat), s: acak(jenis) })
const nilaiKartu = (r) => (r === 'A' ? 11 : r === 'J' || r === 'Q' || r === 'K' ? 10 : Number(r))

const total = (tangan) => {
  let t = tangan.reduce((a, k) => a + nilaiKartu(k.r), 0)
  let ace = tangan.filter((k) => k.r === 'A').length
  while (t > 21 && ace > 0) {
    t -= 10
    ace--
  }
  return t
}
const teksTangan = (t) => t.map((k) => `${k.r}${k.s}`).join(' ')
const blackjackAlami = (t) => t.length === 2 && total(t) === 21

const sesi = [] // sesi yang berjalan

const bantuan =
  `🃏 *BLACKJACK*\n\n` +
  `▸ ${P}blackjack <taruhan> — mulai (1-${MAKS_TARUHAN} poin)\n` +
  `▸ balas *hit* — tarik kartu\n▸ balas *stand* — berhenti\n\n` +
  `Dekati 21 tanpa lewat. Dealer menarik kartu sampai minimal 17.\n` +
  `Menang 2x taruhan, blackjack (A + 10/J/Q/K) 2,5x, seri taruhan kembali.\n` +
  `Contoh: ${P}blackjack 20`

const tampilSementara = (s) =>
  `🃏 *BLACKJACK* — ${s.nama}\n💰 Taruhan: ${s.taruhan} poin\n\n` +
  `Kamu   : ${teksTangan(s.pemain)} (*${total(s.pemain)}*)\n` +
  `Dealer : ${s.dealer[0].r}${s.dealer[0].s} ❓\n\n` +
  `Balas *hit* untuk tarik kartu atau *stand* untuk berhenti.\n⏱️ ${DETIK_DIAM} detik`

const akhiri = async (sock, s, catatan = '') => {
  const i = sesi.indexOf(s)
  if (i < 0) return
  sesi.splice(i, 1)
  clearTimeout(s.timer)

  const tp = total(s.pemain)
  let hasil
  let bayar

  if (tp > 21) {
    hasil = '💥 Kamu bust (lebih dari 21). Kalah.'
    bayar = 0
  } else {
    while (total(s.dealer) < 17) s.dealer.push(tarik())
    const td = total(s.dealer)
    const bjP = blackjackAlami(s.pemain)
    const bjD = blackjackAlami(s.dealer)

    if (bjP && !bjD) {
      hasil = '🎉 BLACKJACK! Menang 2,5x.'
      bayar = Math.floor(s.taruhan * 2.5)
    } else if (bjD && !bjP) {
      hasil = '😵 Dealer blackjack. Kalah.'
      bayar = 0
    } else if (td > 21) {
      hasil = '🎉 Dealer bust! Kamu menang.'
      bayar = s.taruhan * 2
    } else if (tp > td) {
      hasil = '🎉 Kamu menang!'
      bayar = s.taruhan * 2
    } else if (tp === td) {
      hasil = '🤝 Seri. Taruhan kembali.'
      bayar = s.taruhan
    } else {
      hasil = '😝 Dealer menang.'
      bayar = 0
    }
  }

  const u = getUser(s.jid, s.nama)
  u.poin += bayar
  simpanDB()
  const selisih = bayar - s.taruhan

  await sock
    .sendMessage(s.chat, {
      text:
        `${catatan}🃏 *HASIL BLACKJACK* — ${s.nama}\n\n` +
        `Kamu   : ${teksTangan(s.pemain)} (*${tp}*)\n` +
        `Dealer : ${teksTangan(s.dealer)} (*${total(s.dealer)}*)\n\n${hasil}\n` +
        `${selisih >= 0 ? '📈 Untung' : '📉 Rugi'}: ${selisih >= 0 ? '+' : ''}${angka(selisih)} poin\n💰 Total: ${angka(u.poin)} poin`,
    })
    .catch(() => {})
}

const pasangTimer = (sock, s) => {
  clearTimeout(s.timer)
  s.timer = setTimeout(() => akhiri(sock, s, '⌛ Waktu habis, otomatis *stand*.\n\n'), DETIK_DIAM * 1000)
}

const aksi = async (sock, m, s, pilihan) => {
  if (pilihan === 'hit') {
    s.pemain.push(tarik())
    if (total(s.pemain) >= 21) return akhiri(sock, s) // bust atau tepat 21 (otomatis stand)
    pasangTimer(sock, s)
    return m.balas(tampilSementara(s))
  }
  return akhiri(sock, s)
}

export default [
  {
    name: 'blackjack',
    cat: 'game',
    desc: `Blackjack lawan dealer bot (.blackjack 20), taruhan 1-${MAKS_TARUHAN} poin, balas hit atau stand`,
    run: async (sock, m) => {
      const sub = (m.args[0] || '').toLowerCase()
      const s = sesi.find((x) => x.chat === m.chat && sama(x.ids, m.ids))

      if (HIT.includes(sub) || STAND.includes(sub)) {
        if (!s) return m.balas(`Kamu belum bermain. Mulai dengan ${P}blackjack <taruhan>`)
        return aksi(sock, m, s, HIT.includes(sub) ? 'hit' : 'stand')
      }
      if (s) return m.balas(tampilSementara(s))
      if (!sub) return m.balas(bantuan)

      if (!/^\d+$/.test(sub)) return m.balas(bantuan)
      const taruhan = parseInt(sub, 10)
      if (taruhan < 1 || taruhan > MAKS_TARUHAN) return m.balas(`Taruhan harus 1-${MAKS_TARUHAN} poin.`)

      const u = getUser(m.sender, m.nama)
      if (u.poin < taruhan) return m.balas(`💸 Poinmu kurang. Butuh ${taruhan}, kamu punya ${angka(u.poin)}.`)

      u.poin -= taruhan // taruhan ditahan sampai ronde selesai
      simpanDB()

      const baru = {
        chat: m.chat,
        ids: m.ids || [],
        jid: m.sender,
        nama: m.nama,
        taruhan,
        pemain: [tarik(), tarik()],
        dealer: [tarik(), tarik()],
        timer: null,
      }
      sesi.push(baru)

      if (blackjackAlami(baru.pemain)) return akhiri(sock, baru)
      pasangTimer(sock, baru)
      await m.balas(tampilSementara(baru))
    },

    // Balasan tanpa titik: hit / stand
    onMessage: async (sock, m) => {
      const s = sesi.find((x) => x.chat === m.chat && sama(x.ids, m.ids))
      if (!s) return false
      const t = m.teks.toLowerCase().trim()
      if (HIT.includes(t)) {
        await aksi(sock, m, s, 'hit')
        return true
      }
      if (STAND.includes(t)) {
        await aksi(sock, m, s, 'stand')
        return true
      }
      return false
    },
  },
  { name: 'bj', hidden: true, cat: 'game', desc: 'Sama seperti .blackjack', run: (sock, m) => m.balas(`Gunakan ${P}blackjack <taruhan>`) },
]