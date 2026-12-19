import { db, getUser } from '../lib/db.js'
import { xpUntuk, levelDari, pangkat } from '../lib/level.js'
import { statusVip } from '../lib/vip.js'
import { nomorDari } from '../lib/util.js'
import { ambilTarget } from '../lib/target.js'

const angka = (n) => Number(n || 0).toLocaleString('id-ID')

const singkat = (n) => {
  n = Number(n) || 0
  const f = (v, s) => v.toFixed(1).replace('.', ',').replace(/,0$/, '') + s
  if (n >= 1e12) return f(n / 1e12, 'T')
  if (n >= 1e9) return f(n / 1e9, 'M')
  if (n >= 1e6) return f(n / 1e6, 'jt')
  if (n >= 1e3) return f(n / 1e3, 'rb')
  return String(n)
}

const bar = (isi, total, panjang = 10) => {
  if (!total) return '▱'.repeat(panjang)
  const n = Math.max(0, Math.min(panjang, Math.round((isi / total) * panjang)))
  return '▰'.repeat(n) + '▱'.repeat(panjang - n)
}

const sensor = (no) => (no.length > 8 ? no.slice(0, 4) + '••••••' + no.slice(-4) : no)

const sisaWaktu = (ms) => {
  const j = Math.floor(ms / 3600000)
  const mnt = Math.ceil((ms % 3600000) / 60000)
  return j > 0 ? `${j}j ${mnt}m` : `${mnt}m`
}

const peringkat = (id, nilai) => {
  const urut = Object.entries(db.users).sort((a, b) => nilai(b[1]) - nilai(a[1]))
  return { no: urut.findIndex(([k]) => k === id) + 1, dari: urut.length }
}

const tampilProfil = async (s, m) => {
  const t = ambilTarget(m)
  const idTarget = t ? t.jid : m.sender
  const diriSendiri = !t || idTarget === m.sender

  if (!diriSendiri && !db.users[idTarget])
    return m.balas(`Pemain *${t.nomor}* belum punya data. Dia belum memakai bot.`)

  const u = diriSendiri ? getUser(m.sender, m.nama) : db.users[idTarget]
  const xp = u.xp || 0
  const lv = levelDari(xp)
  const awal = xpUntuk(lv)
  const akhir = xpUntuk(lv + 1)
  const isi = xp - awal
  const total = akhir - awal
  const persen = total ? Math.round((isi / total) * 100) : 0
  const bank = u.bank || 0
  const dompet = u.poin || 0
  const rp = peringkat(idTarget, (x) => (x.poin || 0) + (x.bank || 0))
  const rl = peringkat(idTarget, (x) => x.xp || 0)

  const nomor = nomorDari(idTarget)
  const sejak = u.daftar
    ? new Date(u.daftar).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '-'

  const baris = [
    '┏━━━ ✦ PROFIL ✦ ━━━┓',
    `┃ 👤 ${u.nama || '-'}`,
    `┃ 🎖️ ${statusVip(u)}`,
    `┃ ☎️ ${diriSendiri ? nomor : sensor(nomor)}`,
    '┣━━━━━━━━━━━━━━━━━━',
    `┃ 🌟 Lv. ${angka(lv)}`,
    `┃    ${pangkat(lv)}`,
    `┃ ${bar(isi, total)} ${persen}%`,
    `┃ ✨ ${singkat(isi)} / ${singkat(total)}`,
    '┣━━━━━━━━━━━━━━━━━━',
    `┃ 💎 ${angka(dompet + bank)} poin`,
    `┃ 💰 Tunai ${angka(dompet)}`,
    `┃ 🏦 Bank ${angka(bank)}`,
    '┣━━━━━━━━━━━━━━━━━━',
    `┃ 🏆 #${rp.no}/${rp.dari} poin`,
    `┃ 🏅 #${rl.no}/${rl.dari} level`,
  ]

  if (diriSendiri) {
    const sekarang = Date.now()
    const sisaDaily = (u.daily || 0) + 24 * 3600 * 1000 - sekarang
    const sisaKerja = (u.kerja || 0) + 3600 * 1000 - sekarang
    baris.push(
      '┣━━━━━━━━━━━━━━━━━━',
      `┃ 🎁 Daily ${sisaDaily > 0 ? `⏳ ${sisaWaktu(sisaDaily)}` : '✅ siap'}`,
      `┃ 🛠️ Kerja ${sisaKerja > 0 ? `⏳ ${sisaWaktu(sisaKerja)}` : '✅ siap'}`,
    )
  }

  baris.push(`┗━ 📅 Sejak ${sejak} ━`)
  await m.balas(baris.join('\n'))
}

export default [
  { name: 'profil', cat: 'database', desc: 'Profil lengkap: koin, XP, level, peringkat (.profil, atau tag/reply/nomor orang lain)', run: tampilProfil },
  { name: 'profile', hidden: true, cat: 'database', desc: 'Sama seperti .profil', run: tampilProfil },
]