import { getUser, simpanDB } from '../../lib/db.js'
import { rand } from '../../lib/util.js'
import { config } from '../../config.js'

const P = config.prefix
const JENIS = {
  mochi: { nama: 'Mochi', e: '🐱', ket: 'kucing putih yang suka tidur' },
  taiyaki: { nama: 'Taiyaki', e: '🦊', ket: 'rubah kecil yang lincah' },
  dango: { nama: 'Dango', e: '🐰', ket: 'kelinci pemalu yang manis' },
  ramen: { nama: 'Ramen', e: '🐶', ket: 'anjing setia yang selalu lapar' },
  mikan: { nama: 'Mikan', e: '🐹', ket: 'hamster oranye yang gesit' },
}
const BIAYA_MAKAN = 15
const CD = { makan: 5 * 60000, main: 10 * 60000, tidur: 3 * 3600000 }
const LV_MAKS = 20

const tglWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const batas = (n) => Math.max(0, Math.min(100, n))
const bar = (n) => '█'.repeat(Math.round(n / 10)) + '░'.repeat(10 - Math.round(n / 10))
const menitTeks = (ms) => {
  const m = Math.ceil(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)}j ${m % 60}m` : `${m}m`
}

// Statistik turun pelan seiring waktu. Pet tidak pernah mati, nilainya hanya berhenti di 0.
const perbarui = (p) => {
  const jam = Math.max(0, (Date.now() - p.t) / 3600000)
  p.kenyang = batas(p.kenyang - 4 * jam)
  p.energi = batas(p.energi - 2 * jam)
  p.senang = batas(p.senang - (p.kenyang <= 0 ? 6 : 3) * jam)
  p.t = Date.now()
}

const tambahExp = (p, n) => {
  p.exp += n
  let naik = 0
  while (p.lv < LV_MAKS && p.exp >= 20 * p.lv) {
    p.exp -= 20 * p.lv
    p.lv++
    naik++
  }
  if (p.lv >= LV_MAKS) p.exp = 0
  return naik
}
const infoNaik = (naik, p) => (naik ? `\n🎉 ${p.nama} naik ke level *${p.lv}*!` : '')

const tunggu = (p, k) => Math.max(0, (p.cd[k] || 0) + CD[k] - Date.now())

const suasana = (p) => {
  if (p.kenyang < 20) return 'Lapar sekali 🍙'
  if (p.energi < 20) return 'Mengantuk berat 😴'
  if (p.senang < 20) return 'Merasa kesepian 🥺'
  if (Math.min(p.kenyang, p.senang, p.energi) >= 70) return 'Ceria! ✨'
  return 'Baik-baik saja 🙂'
}

const tampil = (p) => {
  const j = JENIS[p.jenis]
  return (
    `${j.e} *${p.nama}* (${j.ket})\n` +
    `⭐ Level ${p.lv}${p.lv < LV_MAKS ? ` • EXP ${p.exp}/${20 * p.lv}` : ' (maks)'}\n\n` +
    `🍙 Kenyang ${bar(p.kenyang)} ${Math.round(p.kenyang)}%\n💖 Senang  ${bar(p.senang)} ${Math.round(p.senang)}%\n⚡ Energi  ${bar(p.energi)} ${Math.round(p.energi)}%\n\n` +
    `Suasana: ${suasana(p)}`
  )
}

const bantuan = (ada) =>
  ada
    ? `\n\n▸ ${P}pet makan — beri makan (${BIAYA_MAKAN} poin)\n▸ ${P}pet main — bermain bersama\n▸ ${P}pet tidur — istirahat\n▸ ${P}pet hadiah — poin harian dari pet-mu\n▸ ${P}pet nama <nama baru>\n▸ ${P}pet lepas`
    : `\n\nJenis hewan:\n${Object.entries(JENIS).map(([k, j]) => `${j.e} *${k}* — ${j.ket}`).join('\n')}\n\nAdopsi: *${P}pet adopsi <jenis> [nama]*\nContoh: ${P}pet adopsi mochi Hoshi`

const pet = async (sock, m) => {
  const u = getUser(m.sender, m.nama)
  const sub = (m.args[0] || '').toLowerCase()
  let p = u.pet

  if (sub === 'adopsi') {
    if (p) return m.balas(`Kamu sudah punya ${p.nama}. Lepas dulu dengan *${P}pet lepas* kalau mau adopsi yang lain.`)
    const jenis = (m.args[1] || '').toLowerCase()
    if (!JENIS[jenis]) return m.balas(`🐾 *ADOPSI PET*${bantuan(false)}`)
    const nama = m.args.slice(2).join(' ').trim().slice(0, 15) || JENIS[jenis].nama
    u.pet = { jenis, nama, kenyang: 80, senang: 80, energi: 80, exp: 0, lv: 1, t: Date.now(), cd: {}, hadiah: '' }
    simpanDB()
    return m.balas(`🎉 Kamu mengadopsi ${JENIS[jenis].e} *${nama}*!\n\n${tampil(u.pet)}${bantuan(true)}`)
  }

  if (!p) return m.balas(`🐾 *PET*\nKamu belum punya hewan peliharaan.${bantuan(false)}`)
  p.cd ||= {}
  perbarui(p)

  if (!sub || sub === 'status') {
    simpanDB()
    return m.balas(`🐾 *PET-MU*\n\n${tampil(p)}${bantuan(true)}`)
  }

  if (sub === 'makan') {
    const sisa = tunggu(p, 'makan')
    if (sisa > 0) return m.balas(`🍙 ${p.nama} masih kenyang. Coba lagi ${menitTeks(sisa)} lagi.`)
    if (u.poin < BIAYA_MAKAN) return m.balas(`💸 Makanan butuh ${BIAYA_MAKAN} poin. Poinmu ${u.poin}.`)
    u.poin -= BIAYA_MAKAN
    p.kenyang = batas(p.kenyang + 35)
    p.cd.makan = Date.now()
    const naik = tambahExp(p, 3)
    simpanDB()
    return m.balas(`🍙 ${p.nama} makan dengan lahap! (-${BIAYA_MAKAN} poin)\n\n${tampil(p)}${infoNaik(naik, p)}`)
  }

  if (sub === 'main') {
    const sisa = tunggu(p, 'main')
    if (sisa > 0) return m.balas(`🎾 ${p.nama} masih capek bermain. Coba lagi ${menitTeks(sisa)} lagi.`)
    if (p.energi < 15) return m.balas(`😴 ${p.nama} terlalu lelah untuk bermain. Tidurkan dulu dengan *${P}pet tidur*.`)
    p.energi = batas(p.energi - 15)
    p.senang = batas(p.senang + 25)
    p.kenyang = batas(p.kenyang - 5)
    p.cd.main = Date.now()
    const naik = tambahExp(p, 5)
    simpanDB()
    return m.balas(`🎾 Kamu bermain bersama ${p.nama}!\n\n${tampil(p)}${infoNaik(naik, p)}`)
  }

  if (sub === 'tidur') {
    const sisa = tunggu(p, 'tidur')
    if (sisa > 0) return m.balas(`😴 ${p.nama} belum mengantuk. Coba lagi ${menitTeks(sisa)} lagi.`)
    p.energi = batas(p.energi + 40)
    p.cd.tidur = Date.now()
    const naik = tambahExp(p, 1)
    simpanDB()
    return m.balas(`😴 ${p.nama} tidur nyenyak.\n\n${tampil(p)}${infoNaik(naik, p)}`)
  }

  if (sub === 'hadiah') {
    if (p.hadiah === tglWIB()) return m.balas(`🎁 ${p.nama} sudah memberi hadiah hari ini. Kembali lagi besok.`)
    if (p.kenyang < 40 || p.senang < 40) return m.balas(`🥺 ${p.nama} belum dalam kondisi baik (kenyang dan senang minimal 40%). Rawat dulu dengan ${P}pet makan dan ${P}pet main.`)
    const poin = 15 + p.lv * 2 + rand(0, 5)
    u.poin += poin
    p.hadiah = tglWIB()
    const naik = tambahExp(p, 5)
    simpanDB()
    return m.balas(`🎁 ${JENIS[p.jenis].e} *${p.nama}* membawakan hadiah: *+${poin} poin*!\n💰 Saldo: ${u.poin}${infoNaik(naik, p)}`)
  }

  if (sub === 'nama') {
    const baru = m.args.slice(1).join(' ').trim().slice(0, 15)
    if (!baru) return m.balas(`Contoh: ${P}pet nama Hoshi`)
    p.nama = baru
    simpanDB()
    return m.balas(`✏️ Namanya sekarang *${baru}*.`)
  }

  if (sub === 'lepas') {
    if ((m.args[1] || '').toLowerCase() !== 'ya') return m.balas(`⚠️ Melepas ${p.nama} akan menghapusnya selamanya (level ${p.lv}).\nKalau yakin: *${P}pet lepas ya*`)
    delete u.pet
    simpanDB()
    return m.balas(`👋 ${p.nama} dilepas ke alam bebas. Terima kasih sudah merawatnya.`)
  }

  await m.balas(`🐾 *PET-MU*\n\n${tampil(p)}${bantuan(true)}`)
}

export default { name: 'pet', cat: 'game', desc: 'Hewan peliharaan virtual bertema anime (.pet adopsi mochi, .pet makan, .pet main, .pet hadiah)', run: pet }