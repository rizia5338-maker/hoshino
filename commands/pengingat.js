import { db, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix
const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const idSaya = (m) => (m.ids && m.ids.length ? m.ids : [nomorDari(m.sender)])

const bagianWIB = (t = Date.now()) => {
  const [y, mo, d] = new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).split('-').map(Number)
  return { y, mo, d }
}
const tglWIB = (t = Date.now()) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const waktuWIB = (t) =>
  new Date(t).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

// ======================= .alarm =======================
const MAKS_ALARM = 10
const MAKS_HARI = 365
const TERLAMBAT_MAKS = 2 * 60 * 60 * 1000 // alarm yang terlewat lebih dari 2 jam saat bot mati dibuang
const KUNCI_TIMER = '__hoshinoAlarmTimer'

let sockTersimpan = null
const ambilSock = () => globalThis.sockAktif || sockTersimpan

// WIB = UTC+7
const dariWIB = (y, mo, d, jam, mnt) => Date.UTC(y, mo - 1, d, jam - 7, mnt)
const jamRe = /^(\d{1,2})[:.](\d{2})$/
const jamValid = (j) => j && +j[1] <= 23 && +j[2] <= 59

const bacaWaktu = (args) => {
  const a0 = (args[0] || '').toLowerCase()
  const sekarang = Date.now()
  const hari = bagianWIB(sekarang)

  // Relatif: 30m, 2j, 1h (menit, jam, hari)
  const rel = a0.match(/^(\d{1,3})(m|j|h)$/)
  if (rel) {
    const n = Number(rel[1])
    const ms = rel[2] === 'm' ? n * 60000 : rel[2] === 'j' ? n * 3600000 : n * 86400000
    return { waktu: sekarang + ms, sisa: args.slice(1) }
  }

  // besok 08:00 / lusa 08:00
  if (a0 === 'besok' || a0 === 'lusa') {
    const j = (args[1] || '').match(jamRe)
    if (!jamValid(j)) return null
    const dt = new Date(Date.UTC(hari.y, hari.mo - 1, hari.d + (a0 === 'besok' ? 1 : 2)))
    return { waktu: dariWIB(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), +j[1], +j[2]), sisa: args.slice(2) }
  }

  // 07:30 (hari ini, atau besok kalau sudah lewat)
  const j0 = a0.match(jamRe)
  if (j0) {
    if (!jamValid(j0)) return null
    let w = dariWIB(hari.y, hari.mo, hari.d, +j0[1], +j0[2])
    if (w <= sekarang + 30000) w += 86400000
    return { waktu: w, sisa: args.slice(1) }
  }

  // 25-12-2026 09:00
  const tgl = a0.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  const j1 = (args[1] || '').match(jamRe)
  if (tgl && jamValid(j1)) {
    const [d, mo, y] = [+tgl[1], +tgl[2], +tgl[3]]
    const cek = new Date(Date.UTC(y, mo - 1, d))
    if (cek.getUTCFullYear() !== y || cek.getUTCMonth() !== mo - 1 || cek.getUTCDate() !== d) return null
    return { waktu: dariWIB(y, mo, d, +j1[1], +j1[2]), sisa: args.slice(2) }
  }
  return null
}

let sedangPeriksa = false
const periksa = async () => {
  if (sedangPeriksa) return
  const sock = ambilSock()
  const daftar = db.settings.alarm
  if (!sock || !daftar?.length) return
  sedangPeriksa = true
  try {
    const sekarang = Date.now()
    let berubah = false
    for (const a of [...daftar]) {
      if (a.waktu > sekarang) continue
      const telat = sekarang - a.waktu
      if (telat <= TERLAMBAT_MAKS) {
        try {
          await sock.sendMessage(a.chat, {
            text: `⏰ *ALARM*\n@${nomorDari(a.jid)} ${a.teks}${telat > 5 * 60 * 1000 ? '\n_(terlambat, bot sempat mati)_' : ''}`,
            mentions: [a.jid],
          })
        } catch {
          continue // gagal kirim (misalnya sedang terputus), dicoba lagi di putaran berikutnya
        }
      }
      daftar.splice(daftar.indexOf(a), 1)
      berubah = true
    }
    if (berubah) simpanDB()
  } finally {
    sedangPeriksa = false
  }
}

// Satu penjadwal saja, walau fitur dimuat ulang dengan .reload
if (globalThis[KUNCI_TIMER]) clearInterval(globalThis[KUNCI_TIMER])
globalThis[KUNCI_TIMER] = setInterval(() => periksa().catch(() => {}), 20000)

const bantuanAlarm =
  `⏰ *ALARM*\n\n▸ ${P}alarm 07:30 bangun pagi\n▸ ${P}alarm besok 08:00 rapat\n▸ ${P}alarm 25-12-2026 09:00 libur\n▸ ${P}alarm 2j beli bensin (m = menit, j = jam, h = hari)\n` +
  `▸ ${P}alarm list — alarm milikmu\n▸ ${P}alarm hapus <nomor>\n\nWaktu memakai WIB. Alarm tersimpan walau bot di-restart (maks ${MAKS_ALARM} per orang, maksimal ${MAKS_HARI} hari ke depan).`

const alarm = async (sock, m) => {
  sockTersimpan = sock
  const sub = (m.args[0] || '').toLowerCase()
  const semua = (db.settings.alarm ||= [])
  const milik = semua.filter((a) => sama(a.ids, idSaya(m))).sort((a, b) => a.waktu - b.waktu)

  if (!m.args.length) return m.balas(bantuanAlarm)

  if (sub === 'list' || sub === 'daftar') {
    if (!milik.length) return m.balas(`Belum ada alarm.\n\n${bantuanAlarm}`)
    return m.balas(`⏰ *ALARM-MU*\n\n${milik.map((a, i) => `${i + 1}. ${a.teks}\n    ${waktuWIB(a.waktu)} WIB`).join('\n')}\n\nHapus: ${P}alarm hapus <nomor>`)
  }

  if (['hapus', 'del', 'batal'].includes(sub)) {
    const a = milik[parseInt(m.args[1], 10) - 1]
    if (!a) return m.balas(`Nomor tidak valid. Lihat nomornya di ${P}alarm list`)
    semua.splice(semua.indexOf(a), 1)
    simpanDB()
    return m.balas(`🗑️ Alarm dihapus: ${a.teks}`)
  }

  const w = bacaWaktu(m.args)
  if (!w) return m.balas(`Format waktu tidak dikenali.\n\n${bantuanAlarm}`)
  const teks = w.sisa.join(' ').trim()
  if (!teks) return m.balas(`Isi alarm kosong. Contoh: ${P}alarm 07:30 bangun pagi`)
  if (teks.length > 150) return m.balas('Isi alarm maksimal 150 karakter.')
  if (w.waktu <= Date.now() + 10000) return m.balas('Waktunya sudah lewat atau terlalu dekat.')
  if (w.waktu - Date.now() > MAKS_HARI * 86400000) return m.balas(`Maksimal ${MAKS_HARI} hari ke depan.`)
  if (milik.length >= MAKS_ALARM) return m.balas(`Alarmmu penuh (maks ${MAKS_ALARM}). Hapus dulu dengan ${P}alarm hapus <nomor>`)

  semua.push({ chat: m.chat, jid: m.sender, ids: idSaya(m), nama: m.nama, waktu: w.waktu, teks })
  simpanDB()
  await m.balas(`✅ Alarm dibuat\n\n⏰ ${waktuWIB(w.waktu)} WIB\n📝 ${teks}\n\n_Tersimpan walau bot di-restart. Dikirim ke chat ini._`)
}

// ======================= .ultah =======================
const kabisat = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
// 29 Februari dirayakan 28 Februari pada tahun biasa
const perayaan = (d, mo, y) => (d === 29 && mo === 2 && !kabisat(y) ? { d: 28, mo } : { d, mo })

const hariLagi = (u) => {
  const h = bagianWIB()
  const hariIni = Date.UTC(h.y, h.mo - 1, h.d)
  const hitung = (th) => {
    const p = perayaan(u.d, u.m, th)
    return Date.UTC(th, p.mo - 1, p.d)
  }
  let t = hitung(h.y)
  if (t < hariIni) t = hitung(h.y + 1)
  return Math.round((t - hariIni) / 86400000)
}

const bantuanUltah =
  `🎂 *ULANG TAHUN*\n\n▸ ${P}ultah set 17-08 — simpan tanggal ulang tahunmu (tahun boleh ditambah: 17-08-2005)\n▸ ${P}ultah — lihat punyamu\n▸ ${P}ultah list — ulang tahun terdekat di grup (yang sudah menyimpan)\n▸ ${P}ultah hapus\n\n` +
  `Bot akan mengucapkan selamat saat kamu mengirim pesan pertama di hari ulang tahunmu. Hanya yang sudah mengatur tanggalnya yang tampil.`

const ultah = async (sock, m) => {
  const sub = (m.args[0] || '').toLowerCase()
  const { getUser } = await import('../lib/db.js')
  const u = getUser(m.sender, m.nama)

  if (sub === 'set') {
    const t = (m.args[1] || '').match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}))?$/)
    if (!t) return m.balas(`Contoh: ${P}ultah set 17-08 atau ${P}ultah set 17-08-2005`)
    const [d, mo] = [+t[1], +t[2]]
    const y = t[3] ? +t[3] : null
    const cek = new Date(Date.UTC(2024, mo - 1, d)) // 2024 kabisat, supaya 29 Februari sah
    if (cek.getUTCMonth() !== mo - 1 || cek.getUTCDate() !== d) return m.balas('Tanggal tidak valid.')
    if (y && (y < 1900 || y > bagianWIB().y)) return m.balas('Tahun tidak valid.')
    u.ultah = { d, m: mo, ...(y && { y }) }
    delete u.ultahSapa
    simpanDB()
    return m.balas(`🎂 Tersimpan: *${d} ${namaBulan[mo - 1]}${y ? ` ${y}` : ''}*\nSebentar lagi: ${hariLagi(u.ultah)} hari.`)
  }

  if (sub === 'hapus') {
    if (!u.ultah) return m.balas('Kamu belum menyimpan ulang tahun.')
    delete u.ultah
    delete u.ultahSapa
    simpanDB()
    return m.balas('🗑️ Ulang tahunmu dihapus.')
  }

  if (sub === 'list' || sub === 'daftar') {
    if (!m.isGroup) return m.balas('Daftar ulang tahun hanya di grup. Di sini cukup ketik .ultah untuk melihat punyamu.')
    const meta = await sock.groupMetadata(m.chat)
    const idAnggota = new Set()
    for (const p of meta.participants) for (const x of [p.id, p.lid, p.phoneNumber]) if (x) idAnggota.add(nomorDari(x))

    const daftar = Object.entries(db.users)
      .filter(([id, x]) => x.ultah && idAnggota.has(nomorDari(id)))
      .map(([id, x]) => ({ nama: x.nama || nomorDari(id), x: x.ultah, sisa: hariLagi(x.ultah) }))
      .sort((a, b) => a.sisa - b.sisa)
      .slice(0, 8)
    if (!daftar.length) return m.balas(`Belum ada anggota grup yang menyimpan ulang tahun.\nSimpan punyamu: ${P}ultah set 17-08`)
    return m.balas(
      `🎂 *ULANG TAHUN TERDEKAT*\n\n${daftar
        .map((e) => `• ${e.nama} — ${e.x.d} ${namaBulan[e.x.m - 1]} (${e.sisa === 0 ? 'HARI INI 🎉' : e.sisa === 1 ? 'besok' : `${e.sisa} hari lagi`})`)
        .join('\n')}`
    )
  }

  if (!sub) {
    if (!u.ultah) return m.balas(bantuanUltah)
    const s = hariLagi(u.ultah)
    return m.balas(`🎂 Ulang tahunmu: *${u.ultah.d} ${namaBulan[u.ultah.m - 1]}${u.ultah.y ? ` ${u.ultah.y}` : ''}*\n${s === 0 ? 'Itu hari ini! 🎉' : `${s} hari lagi.`}`)
  }

  await m.balas(bantuanUltah)
}

export default [
  {
    name: 'alarm',
    cat: 'tools',
    desc: 'Pengingat yang tersimpan walau bot restart (.alarm 07:30 bangun, .alarm besok 08:00 rapat, .alarm list)',
    run: alarm,
    onSemua: async (sock) => {
      sockTersimpan = sock
      return false
    },
  },
  {
    name: 'ultah',
    cat: 'fun',
    desc: 'Simpan ulang tahunmu, bot mengucapkan selamat otomatis (.ultah set 17-08, .ultah list)',
    run: ultah,

    // Ucapan selamat sekali sehari, saat pemilik ulang tahun mengirim pesan
    onSemua: async (sock, m) => {
      const u = db.users[m.sender]
      if (!u?.ultah) return false
      const hari = tglWIB()
      if (u.ultahSapa === hari) return false
      const h = bagianWIB()
      const p = perayaan(u.ultah.d, u.ultah.m, h.y)
      if (p.d !== h.d || p.mo !== h.mo) return false

      u.ultahSapa = hari
      simpanDB()
      const umur = u.ultah.y ? ` yang ke-${h.y - u.ultah.y}` : ''
      await sock
        .sendMessage(m.chat, { text: `🎂 Selamat ulang tahun${umur}, @${nomorDari(m.sender)}! 🎉\nSemoga sehat dan bahagia selalu.`, mentions: [m.sender] })
        .catch(() => {})
      return false
    },
  },
]