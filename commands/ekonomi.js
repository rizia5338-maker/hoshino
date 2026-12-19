import { animeKerja } from '../lib/data/anime.js'
import { getUser, simpanDB } from '../lib/db.js'
import { acak, rand } from '../lib/util.js'

const pekerjaan = animeKerja

export default {
  name: 'kerja',
  cat: 'database',
  desc: 'Cari poin dengan bekerja (bisa tiap 1 jam)',
  run: async (s, m) => {
    const u = getUser(m.sender, m.nama)
    const jeda = 3600 * 1000
    const sisa = (u.kerja || 0) + jeda - Date.now()
    if (sisa > 0) return m.balas(`😮‍💨 Kamu masih capek. Kerja lagi ${Math.ceil(sisa / 60000)} menit lagi.`)
    const dapat = rand(5, 15)
    u.poin += dapat
    u.kerja = Date.now()
    simpanDB()
    await m.balas(`🛠️ Kamu ${acak(pekerjaan)} dan dapat *${dapat} poin*\n💰 Total: ${u.poin}`)
  },
}