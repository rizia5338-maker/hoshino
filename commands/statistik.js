import { db, simpanDB } from '../lib/db.js'
import { commands } from '../lib/loader.js'
import { config } from '../config.js'

const P = config.prefix
const hariWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

const lamaAktif = (s) => {
  const h = Math.floor(s / 86400)
  const j = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h ? `${h} hari ` : ''}${j} jam ${m} menit`
}

export default {
  name: 'statistik',
  cat: 'owner',
  owner: true,
  desc: 'Statistik bot: perintah paling sering dipakai, uptime, error hari ini (.statistik reset untuk mengosongkan)',
  run: async (sock, m) => {
    if ((m.args[0] || '').toLowerCase() === 'reset') {
      db.settings.statCmd = {}
      simpanDB()
      return m.balas('🗑️ Hitungan pemakaian perintah dikosongkan.')
    }

    const urut = Object.entries(db.settings.statCmd || {}).sort((a, b) => b[1] - a[1])
    const total = urut.reduce((a, [, n]) => a + n, 0)
    const top = urut.slice(0, 10).map(([nama, n], i) => `${i + 1}. ${P}${nama} — ${n.toLocaleString('id-ID')}x`)
    const err = db.settings.statError
    const mem = (process.memoryUsage().rss / 1048576).toFixed(0)

    await m.balas(
      `📊 *STATISTIK ${config.namaBot.toUpperCase()}*\n\n` +
        `⏱️ Aktif   : ${lamaAktif(process.uptime())}\n💾 Memori  : ${mem} MB\n👥 Pengguna: ${Object.keys(db.users).length}\n🧩 Perintah: ${commands.size}\n` +
        `🐞 Error hari ini: ${err?.tgl === hariWIB() ? err.n : 0}\n\n` +
        `🔥 *Paling sering dipakai* (total ${total.toLocaleString('id-ID')}x)\n${top.join('\n') || 'Belum ada data.'}\n\n_Hitungan dimulai sejak fitur statistik dipasang._`
    )
  },
}