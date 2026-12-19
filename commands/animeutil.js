import { getUser, simpanDB } from '../lib/db.js'
import { config } from '../config.js'

const P = config.prefix
const MAKS = 30

// ======================= .watchlist =======================
const bar = (ep, total) => {
  const n = Math.round(Math.min(1, ep / total) * 10)
  return '█'.repeat(n) + '░'.repeat(10 - n)
}

const cari = (daftar, q) => {
  if (/^\d{1,2}$/.test(q)) return daftar[parseInt(q, 10) - 1]
  const k = q.toLowerCase()
  return daftar.find((x) => x.judul.toLowerCase() === k) || daftar.find((x) => x.judul.toLowerCase().includes(k))
}

const baris = (x, i) => {
  const selesai = x.total && x.ep >= x.total
  return `${i + 1}. ${selesai ? '✅' : '▶️'} *${x.judul}*\n    ${x.ep}${x.total ? `/${x.total}` : ''} episode${x.total ? ` ${bar(x.ep, x.total)} ${Math.round((x.ep / x.total) * 100)}%` : ''}`
}

const bantuanWatch =
  `📺 *WATCHLIST ANIME*\n\n` +
  `▸ ${P}watchlist tambah <judul> [total episode]\n   contoh: ${P}watchlist tambah Frieren 28\n` +
  `▸ ${P}watchlist ep <nomor/judul> <episode> — atur progres\n▸ ${P}watchlist next <nomor/judul> — maju 1 episode\n▸ ${P}watchlist selesai <nomor/judul>\n` +
  `▸ ${P}watchlist hapus <nomor/judul>\n▸ ${P}watchlist — lihat daftar`

const watchlist = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  u.watch ||= []
  const sub = (m.args[0] || '').toLowerCase()
  const sisa = m.args.slice(1)

  if (!sub || sub === 'list') {
    if (!u.watch.length) return m.balas(`Daftarmu masih kosong.\n\n${bantuanWatch}`)
    return m.balas(`📺 *WATCHLIST ${(u.nama || '').toUpperCase()}*\n\n${u.watch.map(baris).join('\n')}`)
  }

  if (sub === 'tambah' || sub === 'add') {
    let total = 0
    if (sisa.length > 1 && /^\d{1,4}$/.test(sisa[sisa.length - 1])) total = parseInt(sisa.pop(), 10)
    const judul = sisa.join(' ').trim().slice(0, 40)
    if (!judul) return m.balas(`Contoh: ${P}watchlist tambah Frieren 28`)
    if (u.watch.length >= MAKS) return m.balas(`Daftar penuh (maks ${MAKS}). Hapus yang sudah selesai.`)
    u.watch.push({ judul, total, ep: 0 })
    simpanDB()
    return m.balas(`✅ Ditambahkan: *${judul}*${total ? ` (${total} episode)` : ''}`)
  }

  if (['ep', 'next', 'selesai', 'hapus'].includes(sub)) {
    let ep = null
    const arg = [...sisa]
    if (sub === 'ep') {
      if (arg.length < 2 || !/^\d{1,4}$/.test(arg[arg.length - 1])) return m.balas(`Contoh: ${P}watchlist ep 1 12`)
      ep = parseInt(arg.pop(), 10)
    }
    const x = cari(u.watch, arg.join(' ').trim())
    if (!x) return m.balas(`Judul tidak ditemukan.\n\n${u.watch.length ? u.watch.map(baris).join('\n') : 'Daftarmu masih kosong.'}`)

    if (sub === 'hapus') {
      u.watch.splice(u.watch.indexOf(x), 1)
      simpanDB()
      return m.balas(`🗑️ Dihapus: ${x.judul}`)
    }
    if (sub === 'selesai') {
      if (!x.total) return m.balas('Total episode belum diatur. Atur progres dengan .watchlist ep <nomor> <episode>')
      x.ep = x.total
    } else if (sub === 'next') {
      x.ep = x.total ? Math.min(x.total, x.ep + 1) : x.ep + 1
    } else {
      if (x.total && ep > x.total) return m.balas(`${x.judul} hanya ${x.total} episode.`)
      x.ep = ep
    }
    simpanDB()
    return m.balas(`📺 ${baris(x, u.watch.indexOf(x))}${x.total && x.ep >= x.total ? '\n\n🎉 Selesai ditonton!' : ''}`)
  }

  await m.balas(bantuanWatch)
}

// ======================= .marathon =======================
const marathon = async (s, m) => {
  const ep = parseInt(m.args[0], 10)
  const menit = m.args[1] !== undefined ? parseFloat(m.args[1]) : 24
  const jamPerHari = m.args[2] !== undefined ? parseFloat(m.args[2]) : 3
  if (!(ep >= 1 && ep <= 5000) || !(menit >= 1 && menit <= 300) || !(jamPerHari >= 0.5 && jamPerHari <= 24)) {
    return m.balas(
      `🍿 *MARATHON ANIME*\n\n${P}marathon <jumlah episode> [menit per episode] [jam nonton per hari]\n\nContoh:\n${P}marathon 28 (28 episode, 24 menit per episode, 3 jam per hari)\n${P}marathon 500 24 4\n\nEpisode 1-5000.`
    )
  }

  const totalJam = (ep * menit) / 60
  const hari = Math.ceil(totalJam / jamPerHari)
  const selesai = new Date(Date.now() + hari * 86400000).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  await m.balas(
    `🍿 *MARATHON ANIME*\n\n📺 ${ep} episode × ${menit} menit\n⏱️ Total tonton: *${totalJam.toFixed(1)} jam* (${(totalJam / 24).toFixed(1)} hari nonstop)\n` +
      `🗓️ Kalau ${jamPerHari} jam per hari: *${hari} hari*\n🏁 Selesai sekitar ${selesai}\n\n_Jangan lupa istirahat dan minum air, Sensei. 😴_`
  )
}

export default [
  { name: 'watchlist', cat: 'tools', desc: 'Catatan progres nonton anime (.watchlist tambah Frieren 28, .watchlist next 1)', run: watchlist },
  { name: 'marathon', cat: 'tools', desc: 'Hitung durasi maraton anime (.marathon 500 24 4)', run: marathon },
]