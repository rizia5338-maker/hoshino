import { db, getUser, simpanDB } from '../lib/db.js'
import { rand } from '../lib/util.js'

export default [
  {
    name: 'profil',
    cat: 'database',
    desc: 'Lihat profil & poinmu',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      simpanDB()
      await m.balas(
        `╭─「 👤 PROFIL 」\n│ Nama : ${u.nama}\n│ Poin : ${u.poin}\n│ Sejak: ${new Date(
          u.daftar
        ).toLocaleDateString('id-ID')}\n╰───────────`
      )
    },
  },
  {
    name: 'daily',
    cat: 'database',
    desc: 'Klaim poin harian (20-50 poin)',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      const sisa = u.daily + 24 * 3600 * 1000 - Date.now()
      if (sisa > 0) {
        const j = Math.floor(sisa / 3600000)
        const mnt = Math.floor((sisa % 3600000) / 60000)
        return m.balas(`⏳ Sudah diklaim. Coba lagi ${j}j ${mnt}m lagi.`)
      }
      const dapat = rand(20, 50)
      u.poin += dapat
      u.daily = Date.now()
      simpanDB()
      await m.balas(`🎁 Klaim harian: +${dapat} poin\n💰 Total: ${u.poin}`)
    },
  },
  {
    name: 'top',
    cat: 'database',
    desc: 'Peringkat poin tertinggi',
    run: async (s, m) => {
      const urut = Object.values(db.users).sort((a, b) => b.poin - a.poin).slice(0, 10)
      if (!urut.length) return m.balas('Belum ada data.')
      const medali = ['🥇', '🥈', '🥉']
      const baris = urut.map((u, i) => `${medali[i] || `${i + 1}.`} ${u.nama || 'Tanpa nama'} — ${u.poin}`)
      await m.balas(`🏆 *TOP POIN*\n\n${baris.join('\n')}`)
    },
  },
]