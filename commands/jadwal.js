import { db, getUser, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix
const HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const alias = { senin: 1, sen: 1, selasa: 2, sel: 2, rabu: 3, rab: 3, kamis: 4, kam: 4, jumat: 5, jum: 5, sabtu: 6, sab: 6, minggu: 7, min: 7, ahad: 7 }
const MAKS = 30
const SEBELUM = 5 // menit sebelum mulai
const KUNCI_TIMER = '__hoshinoJadwalTimer'

// Waktu sekarang di WIB (UTC+7)
const wib = () => {
  const d = new Date(Date.now() + 7 * 3600000)
  const hari = d.getUTCDay() === 0 ? 7 : d.getUTCDay()
  return { hari, menit: d.getUTCHours() * 60 + d.getUTCMinutes(), tgl: d.toISOString().slice(0, 10) }
}
const menitDari = (jam = '') => {
  const t = jam.match(/^(\d{1,2})[:.](\d{2})$/)
  if (!t || +t[1] > 23 || +t[2] > 59) return null
  return +t[1] * 60 + +t[2]
}
const fmt = (menit) => `${String(Math.floor(menit / 60)).padStart(2, '0')}:${String(menit % 60).padStart(2, '0')}`
const urut = (u) => [...(u.jadwal || [])].sort((a, b) => a.hari - b.hari || a.menit - b.menit)

// ---------- Pengingat otomatis ----------
let sockTerakhir = null
const periksa = async () => {
  const sock = globalThis.sockAktif || sockTerakhir
  if (!sock) return
  const w = wib()
  let berubah = false
  for (const [jid, u] of Object.entries(db.users)) {
    if (!u.jadwal?.length || u.jadwalIngat === false) continue
    for (const e of u.jadwal) {
      if (e.hari !== w.hari || e.sudah === w.tgl) continue
      const sisa = e.menit - w.menit
      if (sisa <= SEBELUM && sisa >= -2) {
        e.sudah = w.tgl
        berubah = true
        await sock
          .sendMessage(e.chat || jid, {
            text: `📺 *JADWAL*\n@${nomorDari(jid)} *${e.judul}* ${sisa > 0 ? `mulai ${sisa} menit lagi` : 'sudah mulai'} (${fmt(e.menit)} WIB)!`,
            mentions: [jid],
          })
          .catch(() => {})
      }
    }
  }
  if (berubah) simpanDB()
}
if (globalThis[KUNCI_TIMER]) clearInterval(globalThis[KUNCI_TIMER])
globalThis[KUNCI_TIMER] = setInterval(() => periksa().catch(() => {}), 30000)

const bantuan =
  `📅 *JADWAL MINGGUAN*\n\n▸ ${P}jadwal tambah <hari> <jam> <judul>\n   contoh: ${P}jadwal tambah senin 23:00 Frieren\n▸ ${P}jadwal — jadwal hari ini dan besok\n▸ ${P}jadwal semua — seluruh minggu\n` +
  `▸ ${P}jadwal hapus <nomor> — nomor dari ${P}jadwal semua\n▸ ${P}jadwal ingat on / off — pengingat ${SEBELUM} menit sebelum mulai\n\nHari: senin, selasa, rabu, kamis, jumat, sabtu, minggu. Waktu WIB, maksimal ${MAKS} jadwal.`

const jadwal = async (sock, m) => {
  sockTerakhir = sock
  const u = getUser(m.sender, m.nama)
  u.jadwal ||= []
  const sub = (m.args[0] || '').toLowerCase()

  if (sub === 'tambah' || sub === 'add') {
    const h = alias[(m.args[1] || '').toLowerCase()]
    const menit = menitDari(m.args[2])
    const judul = m.args.slice(3).join(' ').trim().slice(0, 40)
    if (!h || menit === null || !judul) return m.balas(`Format belum tepat.\n\n${bantuan}`)
    if (u.jadwal.length >= MAKS) return m.balas(`Jadwal penuh (maks ${MAKS}). Hapus yang tidak dipakai dengan ${P}jadwal hapus <nomor>`)

    const w = wib()
    const e = { hari: h, menit, judul, chat: m.chat, sudah: '' }
    if (h === w.hari && menit - w.menit <= SEBELUM) e.sudah = w.tgl // jangan langsung mengingatkan yang sudah dekat
    u.jadwal.push(e)
    simpanDB()
    return m.balas(`✅ Ditambahkan: *${judul}*\n🗓️ ${HARI[h]} ${fmt(menit)} WIB\n_Pengingat ${SEBELUM} menit sebelumnya dikirim ke chat ini._`)
  }

  if (sub === 'hapus' || sub === 'del') {
    const daftar = urut(u)
    const e = daftar[parseInt(m.args[1], 10) - 1]
    if (!e) return m.balas(`Nomor tidak valid. Lihat nomornya di ${P}jadwal semua`)
    u.jadwal.splice(u.jadwal.indexOf(e), 1)
    simpanDB()
    return m.balas(`🗑️ Dihapus: ${e.judul} (${HARI[e.hari]} ${fmt(e.menit)})`)
  }

  if (sub === 'ingat') {
    const p = (m.args[1] || '').toLowerCase()
    if (!['on', 'off'].includes(p)) return m.balas(`Pengingat jadwalmu: *${u.jadwalIngat === false ? 'OFF' : 'ON'}*\nContoh: ${P}jadwal ingat off`)
    u.jadwalIngat = p === 'on'
    simpanDB()
    return m.balas(`⏰ Pengingat jadwal: *${p.toUpperCase()}*`)
  }

  if (sub === 'semua' || sub === 'minggu') {
    const daftar = urut(u)
    if (!daftar.length) return m.balas(`Jadwalmu masih kosong.\n\n${bantuan}`)
    const blok = []
    for (let h = 1; h <= 7; h++) {
      const isi = daftar.map((e, i) => ({ e, nomor: i + 1 })).filter((x) => x.e.hari === h)
      if (isi.length) blok.push(`*${HARI[h]}*\n${isi.map((x) => `${x.nomor}. ${fmt(x.e.menit)} — ${x.e.judul}`).join('\n')}`)
    }
    return m.balas(`📅 *JADWAL MINGGUAN*\n\n${blok.join('\n\n')}\n\n_Hapus: ${P}jadwal hapus <nomor>_`)
  }

  if (!sub || sub === 'hari') {
    if (!u.jadwal.length) return m.balas(bantuan)
    const w = wib()
    const hariIni = urut(u).filter((e) => e.hari === w.hari)
    const besok = urut(u).filter((e) => e.hari === (w.hari % 7) + 1)

    const status = (e) => {
      if (e.menit < w.menit) return '✅ sudah lewat'
      const s = e.menit - w.menit
      return s === 0 ? '▶️ sekarang' : `⏳ ${s >= 60 ? `${Math.floor(s / 60)}j ` : ''}${s % 60}m lagi`
    }
    const teksHariIni = hariIni.length ? hariIni.map((e) => `${fmt(e.menit)} — ${e.judul} (${status(e)})`).join('\n') : 'Tidak ada jadwal.'
    const teksBesok = besok.length ? besok.map((e) => `${fmt(e.menit)} — ${e.judul}`).join('\n') : 'Tidak ada jadwal.'
    return m.balas(`📅 *JADWAL*\n\n*Hari ini (${HARI[w.hari]})*\n${teksHariIni}\n\n*Besok (${HARI[(w.hari % 7) + 1]})*\n${teksBesok}\n\n_Semua: ${P}jadwal semua_`)
  }

  await m.balas(bantuan)
}

export default {
  name: 'jadwal',
  cat: 'tools',
  desc: 'Jadwal mingguan anime atau kegiatan dengan pengingat (.jadwal tambah senin 23:00 Frieren)',
  run: jadwal,
  onSemua: async (sock) => {
    sockTerakhir = sock
    return false
  },
}