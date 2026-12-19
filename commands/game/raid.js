import { bonusPersen } from '../../lib/karakter.js'
import { getUser, simpanDB } from '../../lib/db.js'
import { acak, rand } from '../../lib/util.js'
import { levelDari } from '../../lib/level.js'
import { config } from '../../config.js'

const P = config.prefix
const DURASI = 5 * 60 * 1000 // waktu mengalahkan boss
const JEDA_SERANG = 8000
const JEDA_RAID = 10 * 60 * 1000 // jarak antar boss di satu grup (owner dikecualikan)
const HADIAH_DASAR = 100
const HADIAH_PER_ORANG = 100
const HADIAH_MAKS = 1000
const BONUS_AKHIR = 20

const bosses = [
  { n: 'Titan Raksasa', e: '🗿', hp: 1500 },
  { n: 'Raja Iblis Kegelapan', e: '😈', hp: 2000 },
  { n: 'Naga Api Purba', e: '🐉', hp: 1800 },
  { n: 'Slime Raksasa', e: '🟢', hp: 1000 },
  { n: 'Hantu Perpustakaan Tua', e: '👻', hp: 1200 },
  { n: 'Golem Batu Abydos', e: '🪨', hp: 1600 },
  { n: 'Kraken Samudra Dalam', e: '🦑', hp: 1700 },
]

const raids = new Map() // chat -> raid
const terakhirRaid = new Map() // chat -> waktu boss terakhir dipanggil
const terakhirSerang = new Map() // chat|pengirim -> waktu

const barHp = (r) => {
  const n = Math.max(0, Math.min(10, Math.ceil((r.hp / r.maxHp) * 10)))
  return '🟥'.repeat(n) + '⬜'.repeat(10 - n)
}
const sisaDetik = (r) => Math.max(0, Math.ceil((r.mulai + DURASI - Date.now()) / 1000))
const status = (r) => `${r.e} *${r.n}*\n${barHp(r)}\n❤️ HP: ${r.hp}/${r.maxHp}\n⏱️ Sisa waktu: ${Math.floor(sisaDetik(r) / 60)}m ${sisaDetik(r) % 60}d\n👥 Penyerang: ${r.dmg.size}`

const kabur = (sock, chat, r) => {
  if (raids.get(chat) !== r) return
  raids.delete(chat)
  sock.sendMessage(chat, { text: `⌛ ${r.e} *${r.n}* melarikan diri!\nSisa HP ${r.hp}/${r.maxHp}. Coba lagi dengan ${P}raid.` }).catch(() => {})
}

const menang = async (sock, m, r) => {
  clearTimeout(r.timer)
  raids.delete(m.chat)

  const daftar = [...r.dmg.entries()].map(([jid, x]) => ({ jid, ...x })).sort((a, b) => b.jml - a.jml)
  const total = daftar.reduce((a, x) => a + x.jml, 0) || 1
  const pool = Math.min(HADIAH_MAKS, HADIAH_DASAR + HADIAH_PER_ORANG * daftar.length)
  const medali = ['🥇', '🥈', '🥉']
  const baris = []

  for (const [i, x] of daftar.entries()) {
    let hadiah = Math.max(5, Math.round((pool * x.jml) / total))
    if (x.jid === m.sender) hadiah += BONUS_AKHIR
    getUser(x.jid, x.nama).poin += hadiah
    if (i < 5) baris.push(`${medali[i] || `${i + 1}.`} ${x.nama} — ${x.jml} damage (+${hadiah} poin)`)
  }
  simpanDB()

  await sock
    .sendMessage(m.chat, {
      text:
        `🎉 *BOSS TUMBANG!*\n${r.e} *${r.n}* berhasil dikalahkan oleh ${daftar.length} penyerang!\n\n` +
        `🗡️ Serangan terakhir: *${m.nama}* (+${BONUS_AKHIR} poin bonus)\n\n🏆 *Damage terbesar*\n${baris.join('\n')}\n\n` +
        `💰 Total hadiah dibagi sesuai damage.\n_Boss berikutnya dalam ${JEDA_RAID / 60000} menit._`,
    })
    .catch(() => {})
}

export default [
  {
    name: 'raid',
    cat: 'game',
    desc: 'Panggil boss bersama di grup, lalu keroyok dengan .serang (5 menit, hadiah dibagi sesuai damage)',
    run: async (sock, m) => {
      if (!m.isGroup) return m.balas('Raid dimainkan di grup supaya bisa keroyokan.')
      const sub = (m.args[0] || '').toLowerCase()
      const r = raids.get(m.chat)

      if (sub === 'stop') {
        if (!r) return m.balas('Tidak ada boss yang sedang aktif.')
        if (!m.isOwner && !(r.pemula || []).some((x) => (m.ids || []).includes(x))) return m.balas('⛔ Hanya pemanggil boss atau owner yang bisa menghentikan.')
        clearTimeout(r.timer)
        raids.delete(m.chat)
        return m.balas('🛑 Raid dihentikan.')
      }

      if (r) return m.balas(`⚔️ *RAID BERJALAN*\n\n${status(r)}\n\nSerang dengan *${P}serang*!`)

      const tunggu = (terakhirRaid.get(m.chat) || 0) + JEDA_RAID - Date.now()
      if (!m.isOwner && tunggu > 0) return m.balas(`⏳ Boss berikutnya bisa dipanggil ${Math.ceil(tunggu / 60000)} menit lagi.`)

      const b = acak(bosses)
      const baru = { ...b, maxHp: b.hp, dmg: new Map(), mulai: Date.now(), pemula: m.ids || [], timer: null }
      baru.timer = setTimeout(() => kabur(sock, m.chat, baru), DURASI)
      raids.set(m.chat, baru)
      terakhirRaid.set(m.chat, Date.now())

      await m.balas(
        `🚨 *BOSS MUNCUL!*\n\n${status(baru)}\n\nKeroyok bersama dengan *${P}serang* (jeda ${JEDA_SERANG / 1000} detik per orang).\nKalahkan dalam ${DURASI / 60000} menit, atau dia kabur!\n💰 Hadiah dibagi sesuai damage.`
      )
    },
  },
  {
    name: 'serang',
    cat: 'game',
    desc: 'Serang boss yang dipanggil dengan .raid (jeda 8 detik, makin tinggi level makin kuat)',
    run: async (sock, m) => {
      const r = raids.get(m.chat)
      if (!r) return m.balas(`Tidak ada boss. Panggil dengan *${P}raid*.`)

      const kunci = `${m.chat}|${m.sender}`
      const tunggu = (terakhirSerang.get(kunci) || 0) + JEDA_SERANG - Date.now()
      if (!m.isOwner && tunggu > 0) return m.react('⏳')
      terakhirSerang.set(kunci, Date.now())

      const u = getUser(m.sender, m.nama)
      const lv = Math.min(levelDari(u.xp || 0), 30)
      const kritis = Math.random() < 0.12
      let dmg = Math.round((rand(40, 120) + lv * 2) * (1 + bonusPersen(u, 'petarung')))
      if (kritis) dmg *= 2
      dmg = Math.min(dmg, r.hp)
      r.hp -= dmg

      const x = r.dmg.get(m.sender) || { nama: m.nama, jml: 0, n: 0 }
      x.nama = m.nama
      x.jml += dmg
      x.n++
      r.dmg.set(m.sender, x)

      if (r.hp <= 0) return menang(sock, m, r)
      await m.balas(`${kritis ? '💥 *KRITIS!* ' : '⚔️ '}*${m.nama}* menyerang: -${dmg} HP\n${barHp(r)} ${r.hp}/${r.maxHp}`)
    },
  },
]