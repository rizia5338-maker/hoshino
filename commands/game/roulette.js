import { getUser, simpanDB } from '../../lib/db.js'
import { config } from '../../config.js'

const P = config.prefix
const MAKS = 100
const MAKS_ANGKA = 10
const JEDA = 5000
const terakhir = new Map()
const angka = (n) => Number(n || 0).toLocaleString('id-ID')

const merah = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])
const warna = (n) => (n === 0 ? '🟢' : merah.has(n) ? '🔴' : '⚫')

const aturan = {
  merah: (n) => n !== 0 && merah.has(n),
  hitam: (n) => n !== 0 && !merah.has(n),
  ganjil: (n) => n !== 0 && n % 2 === 1,
  genap: (n) => n !== 0 && n % 2 === 0,
  kecil: (n) => n >= 1 && n <= 18,
  besar: (n) => n >= 19 && n <= 36,
}

const bantuan =
  `🎡 *ROULETTE*\n\n` +
  `▸ ${P}roulette <taruhan> <pilihan>\n\n` +
  `*Pilihan* (menang 2x):\nmerah, hitam, ganjil, genap, kecil (1-18), besar (19-36)\n` +
  `*Angka 0-36* (menang 36x, taruhan maks ${MAKS_ANGKA} poin)\n\n` +
  `Angka 0 (hijau) membuat semua pilihan warna/ganjil/genap kalah.\n` +
  `Taruhan 1-${MAKS} poin.\nContoh: ${P}roulette 20 merah  atau  ${P}roulette 5 17`

export default {
  name: 'roulette',
  cat: 'game',
  desc: `Roulette (.roulette 20 merah), pilih warna/ganjil/genap/kecil/besar atau angka 0-36`,
  run: async (sock, m) => {
    if (!/^\d+$/.test(m.args[0] || '')) return m.balas(bantuan)
    const taruhan = parseInt(m.args[0], 10)
    const pilih = (m.args[1] || '').toLowerCase()
    const pilihAngka = /^\d{1,2}$/.test(pilih) ? parseInt(pilih, 10) : null

    const valid = aturan[pilih] || (pilihAngka !== null && pilihAngka >= 0 && pilihAngka <= 36)
    if (!valid) return m.balas(bantuan)
    if (taruhan < 1 || taruhan > MAKS) return m.balas(`Taruhan harus 1-${MAKS} poin.`)
    if (pilihAngka !== null && taruhan > MAKS_ANGKA) return m.balas(`Taruhan di angka maksimal ${MAKS_ANGKA} poin.`)

    const tunggu = (terakhir.get(m.sender) || 0) + JEDA - Date.now()
    if (tunggu > 0) return m.balas(`⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi.`)

    const u = getUser(m.sender, m.nama)
    if (u.poin < taruhan) return m.balas(`💸 Poinmu kurang. Butuh ${taruhan}, kamu punya ${angka(u.poin)}.`)
    terakhir.set(m.sender, Date.now())

    const n = Math.floor(Math.random() * 37)
    const menang = pilihAngka !== null ? n === pilihAngka : aturan[pilih](n)
    const pengali = pilihAngka !== null ? 36 : 2

    u.poin -= taruhan
    if (menang) u.poin += taruhan * pengali
    simpanDB()

    const label = pilihAngka !== null ? `angka ${pilihAngka}` : pilih.toUpperCase()
    const selisih = menang ? taruhan * (pengali - 1) : -taruhan
    await m.balas(
      `🎡 *ROULETTE*\n\nBola berhenti di: ${warna(n)} *${n}*\n` +
        `🎯 Pilihanmu: ${label} (${taruhan} poin)\n\n` +
        `${menang ? `🎉 Menang! +${angka(selisih)} poin` : `😝 Kalah. ${angka(selisih)} poin`}\n💰 Total: ${angka(u.poin)} poin`
    )
  },
}