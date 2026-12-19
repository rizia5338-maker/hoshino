import { getUser, simpanDB } from '../lib/db.js'
import { levelDari } from '../lib/level.js'
import { nomorDari } from '../lib/util.js'
import { ambilTarget } from '../lib/target.js'

// Format: .addxp 100 (diri sendiri) | .addxp 628xxx 100 | tag/reply orang lalu .addxp 100
// Angka minus mengurangi (hasil tidak bisa di bawah 0). Jumlah maksimal 7 digit.
const baca = (m) => {
  const mentah = m.args[m.args.length - 1] || ''
  if (!/^-?\d{1,7}$/.test(mentah)) return null
  const jumlah = parseInt(mentah, 10)
  const target =
    ambilTarget(m) ||
    (m.args.length === 1 ? { jid: m.sender, nomor: nomorDari(m.sender) } : null)
  if (!target || !jumlah) return null
  return { jumlah, target }
}

export default [
  {
    name: 'addxp',
    cat: 'owner',
    owner: true,
    desc: 'Tambah/kurangi XP (.addxp 100, .addxp 628xxx 100, atau tag/reply lalu .addxp 100)',
    run: async (s, m) => {
      const h = baca(m)
      if (!h) return m.balas('Contoh:\n.addxp 100 (untuk dirimu)\n.addxp 6281234567890 100\nTag/reply orangnya lalu .addxp 100\n(angka minus untuk mengurangi)')
      const u = getUser(h.target.jid)
      u.xp = Math.max(0, (u.xp || 0) + h.jumlah)
      u.level = levelDari(u.xp) // level ikut disesuaikan tanpa hadiah poin
      simpanDB()
      await m.balas(`✅ XP *${h.target.nomor}* ${h.jumlah > 0 ? '+' : ''}${h.jumlah}\nTotal XP: ${u.xp} (Level ${u.level})`)
    },
  },
  {
    name: 'adduang',
    cat: 'owner',
    owner: true,
    desc: 'Tambah/kurangi poin (.adduang 500, .adduang 628xxx 500, atau tag/reply lalu .adduang 500)',
    run: async (s, m) => {
      const h = baca(m)
      if (!h) return m.balas('Contoh:\n.adduang 500 (untuk dirimu)\n.adduang 6281234567890 500\nTag/reply orangnya lalu .adduang 500\n(angka minus untuk mengurangi)')
      const u = getUser(h.target.jid)
      u.poin = Math.max(0, u.poin + h.jumlah)
      simpanDB()
      await m.balas(`✅ Poin *${h.target.nomor}* ${h.jumlah > 0 ? '+' : ''}${h.jumlah}\nTotal poin: ${u.poin}`)
    },
  },
]