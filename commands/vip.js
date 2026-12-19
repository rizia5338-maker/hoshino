import { getUser, simpanDB } from '../lib/db.js'
import { aktif, sisa, formatSisa, tambahVip } from '../lib/vip.js'
import { rand, nomorDari } from '../lib/util.js'
import { ambilTarget } from '../lib/target.js'

const JEDA_BONUS = 12 * 3600 * 1000

// Format: .addvip 7 (diri sendiri) | .addvip 628xxx 7 | tag/reply orang lalu .addvip 7
const bacaTarget = (m) => {
  const mentah = m.args[m.args.length - 1] || ''
  const hari = parseInt(mentah, 10)
  if (!/^\d{1,3}$/.test(mentah) || hari < 1 || hari > 365) return null
  const target = ambilTarget(m) || (m.args.length === 1 ? { jid: m.sender, nomor: nomorDari(m.sender) } : null)
  if (!target) return null
  return { hari, target }
}

export default [
  {
    name: 'vip',
    cat: 'vip',
    desc: 'Cek status VIP dan keuntungannya',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      const status = aktif(u) ? `👑 *VIP aktif*\nSisa: ${formatSisa(sisa(u))}` : '🆓 Status: Free'
      await m.balas(
        `${status}\n\n*Keuntungan VIP:*\n▸ XP 2x dari tiap perintah\n▸ .vipbonus (50-100 poin tiap 12 jam)\n\nBeli VIP di *.shop*`
      )
    },
  },
  {
    name: 'vipbonus',
    cat: 'vip',
    desc: 'Klaim bonus poin VIP (50-100 poin, tiap 12 jam)',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      if (!aktif(u)) return m.balas('🔒 Fitur ini khusus VIP. Lihat paket di *.shop*')
      const tunggu = (u.vipBonus || 0) + JEDA_BONUS - Date.now()
      if (tunggu > 0) return m.balas(`⏳ Sudah diklaim. Coba lagi ${formatSisa(tunggu)} lagi.`)
      const dapat = rand(50, 100)
      u.poin += dapat
      u.vipBonus = Date.now()
      simpanDB()
      await m.balas(`👑 Bonus VIP: +${dapat} poin\n💰 Total: ${u.poin}`)
    },
  },
  {
    name: 'addvip',
    cat: 'owner',
    owner: true,
    desc: 'Beri VIP (.addvip 7, .addvip 628xxx 7, atau tag/reply lalu .addvip 7)',
    run: async (s, m) => {
      const h = bacaTarget(m)
      if (!h) return m.balas('Contoh:\n.addvip 7 (untuk dirimu)\n.addvip 6281234567890 7\nTag/reply orangnya lalu .addvip 7\n(jumlah hari 1-365)')
      const u = getUser(h.target.jid)
      tambahVip(u, h.hari)
      simpanDB()
      await m.balas(`👑 VIP *${h.target.nomor}* +${h.hari} hari\nSisa: ${formatSisa(sisa(u))}`)
    },
  },
  {
    name: 'delvip',
    cat: 'owner',
    owner: true,
    desc: 'Cabut VIP (.delvip 628xxx, atau tag/reply orangnya)',
    run: async (s, m) => {
      const t = ambilTarget(m) || (m.args.length === 0 ? { jid: m.sender, nomor: nomorDari(m.sender) } : null)
      if (!t) return m.balas('Contoh: .delvip 6281234567890\nAtau tag/reply orangnya.')
      const u = getUser(t.jid)
      if (!aktif(u)) return m.balas('Orang itu tidak sedang VIP.')
      u.vipSampai = 0
      simpanDB()
      await m.balas(`✅ VIP *${t.nomor}* dicabut.`)
    },
  },
]