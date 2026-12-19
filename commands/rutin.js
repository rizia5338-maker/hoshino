import { getUser, simpanDB } from '../lib/db.js'
import { config } from '../config.js'

const P = config.prefix || '.'
const tglWIB = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

// ======================= .habit =======================
const MAKS_HABIT = 10

const streakAktif = (h) => (h.terakhir === tglWIB() || h.terakhir === tglWIB(Date.now() - 86400000) ? h.streak : 0)
const cariHabit = (daftar, q) => (/^\d{1,2}$/.test(q) ? daftar[parseInt(q, 10) - 1] : daftar.find((h) => h.nama.toLowerCase() === q.toLowerCase()) || daftar.find((h) => h.nama.toLowerCase().includes(q.toLowerCase())))

const barisHabit = (h, i) => {
  const hariIni = h.terakhir === tglWIB()
  return `${i + 1}. ${hariIni ? '✅' : '⬜'} *${h.nama}*\n    🔥 ${streakAktif(h)} hari • terbaik ${h.terbaik} • total ${h.total}x`
}

const bantuanHabit =
  `🔥 *HABIT TRACKER*\n\n▸ ${P}habit tambah <nama> — contoh: ${P}habit tambah olahraga\n▸ ${P}habit selesai <nama/nomor> — tandai selesai hari ini\n▸ ${P}habit — lihat semua\n▸ ${P}habit hapus <nama/nomor>\n\n` +
  `Streak naik kalau kamu menyelesaikannya tiap hari. Kalau satu hari terlewat, streak kembali ke 1. Hari dihitung WIB, maksimal ${MAKS_HABIT} kebiasaan.`

const habit = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  u.habit ||= []
  const sub = (m.args[0] || '').toLowerCase()
  const sisa = m.args.slice(1).join(' ').trim()

  if (!sub || sub === 'list') {
    if (!u.habit.length) return m.balas(bantuanHabit)
    const selesai = u.habit.filter((h) => h.terakhir === tglWIB()).length
    return m.balas(`🔥 *HABIT ${(u.nama || m.nama).toUpperCase()}*\n\n${u.habit.map(barisHabit).join('\n')}\n\n📊 Hari ini: ${selesai}/${u.habit.length} selesai`)
  }

  if (sub === 'tambah' || sub === 'add') {
    const nama = sisa.slice(0, 30)
    if (!nama) return m.balas(`Contoh: ${P}habit tambah olahraga`)
    if (u.habit.some((h) => h.nama.toLowerCase() === nama.toLowerCase())) return m.balas('Kebiasaan itu sudah ada.')
    if (u.habit.length >= MAKS_HABIT) return m.balas(`Maksimal ${MAKS_HABIT} kebiasaan. Hapus yang tidak dipakai dulu.`)
    u.habit.push({ nama, streak: 0, terbaik: 0, total: 0, terakhir: '' })
    simpanDB()
    return m.balas(`✅ Kebiasaan ditambahkan: *${nama}*\nSelesaikan hari ini dengan ${P}habit selesai ${nama}`)
  }

  if (['selesai', 'done', 'cek'].includes(sub)) {
    const h = cariHabit(u.habit, sisa)
    if (!h) return m.balas(`Kebiasaan tidak ditemukan.\n\n${u.habit.length ? u.habit.map(barisHabit).join('\n') : 'Daftarmu masih kosong.'}`)
    if (h.terakhir === tglWIB()) return m.balas(`✅ *${h.nama}* sudah kamu selesaikan hari ini. Streak: 🔥 ${h.streak} hari.`)

    h.streak = h.terakhir === tglWIB(Date.now() - 86400000) ? h.streak + 1 : 1
    h.terbaik = Math.max(h.terbaik, h.streak)
    h.total++
    h.terakhir = tglWIB()
    simpanDB()
    const rekor = h.streak === h.terbaik && h.streak > 1 ? '\n🏆 Rekor terbaru!' : ''
    return m.balas(`✅ *${h.nama}* selesai!\n🔥 Streak: ${h.streak} hari • terbaik ${h.terbaik} • total ${h.total}x${rekor}`)
  }

  if (sub === 'hapus' || sub === 'del') {
    const h = cariHabit(u.habit, sisa)
    if (!h) return m.balas('Kebiasaan tidak ditemukan.')
    u.habit.splice(u.habit.indexOf(h), 1)
    simpanDB()
    return m.balas(`🗑️ Dihapus: ${h.nama}`)
  }

  await m.balas(bantuanHabit)
}

// ======================= .event =======================
const MAKS_EVENT = 20

const parseTgl = (s = '') => {
  const t = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (!t) return null
  const [, d, mo, y] = t.map(Number)
  if (y < 2000 || y > 2100) return null
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? dt.getTime() : null
}
const hariIni = () => {
  const [y, mo, d] = tglWIB().split('-').map(Number)
  return Date.UTC(y, mo - 1, d)
}
const sisaHari = (t) => Math.round((t - hariIni()) / 86400000)
const fmtTgl = (t) => {
  const d = new Date(t)
  return `${d.getUTCDate()} ${namaBulan[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
const labelSisa = (n) => (n === 0 ? '*HARI INI* 🎉' : n === 1 ? 'besok' : n > 0 ? `H-${n}` : `sudah lewat ${-n} hari`)

const urutEvent = (u) => [...(u.event || [])].sort((a, b) => a.t - b.t)
const barisEvent = (e, i) => `${i + 1}. *${e.nama}*\n    ${fmtTgl(e.t)} • ${labelSisa(sisaHari(e.t))}`

const bantuanEvent =
  `📆 *EVENT COUNTDOWN*\n\n▸ ${P}event tambah <nama> <dd-mm-yyyy>\n   contoh: ${P}event tambah Comifuro 20-12-2026\n▸ ${P}event — daftar dan sisa harinya\n▸ ${P}event hapus <nomor>\n▸ ${P}event bersih — hapus yang sudah lewat\n\nMaksimal ${MAKS_EVENT} acara.`

const event = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  u.event ||= []
  const sub = (m.args[0] || '').toLowerCase()

  if (!sub || sub === 'list') {
    const daftar = urutEvent(u)
    if (!daftar.length) return m.balas(bantuanEvent)
    return m.balas(`📆 *EVENT ${(u.nama || m.nama).toUpperCase()}*\n\n${daftar.map(barisEvent).join('\n')}`)
  }

  if (sub === 'tambah' || sub === 'add') {
    const arg = m.args.slice(1)
    const t = parseTgl(arg.pop())
    const nama = arg.join(' ').trim().slice(0, 40)
    if (!t || !nama) return m.balas(`Contoh: ${P}event tambah Comifuro 20-12-2026\n(format tanggal-bulan-tahun)`)
    if (u.event.length >= MAKS_EVENT) return m.balas(`Maksimal ${MAKS_EVENT} acara. Hapus yang sudah lewat dengan ${P}event bersih`)
    u.event.push({ nama, t })
    simpanDB()
    return m.balas(`✅ Ditambahkan: *${nama}*\n📅 ${fmtTgl(t)} • ${labelSisa(sisaHari(t))}`)
  }

  if (sub === 'hapus' || sub === 'del') {
    const e = urutEvent(u)[parseInt(m.args[1], 10) - 1]
    if (!e) return m.balas(`Nomor tidak valid. Lihat nomornya di ${P}event`)
    u.event.splice(u.event.indexOf(e), 1)
    simpanDB()
    return m.balas(`🗑️ Dihapus: ${e.nama}`)
  }

  if (sub === 'bersih') {
    const awal = u.event.length
    u.event = u.event.filter((e) => sisaHari(e.t) >= 0)
    simpanDB()
    return m.balas(`🧹 ${awal - u.event.length} acara yang sudah lewat dihapus.`)
  }

  await m.balas(bantuanEvent)
}

export default [
  { name: 'habit', cat: 'tools', desc: 'Pelacak kebiasaan harian dengan streak (.habit tambah olahraga, .habit selesai olahraga)', run: habit },
  { name: 'event', cat: 'tools', desc: 'Hitung mundur acara pribadi (.event tambah Comifuro 20-12-2026)', run: event },
]