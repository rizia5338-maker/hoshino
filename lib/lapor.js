import { db } from './db.js'
import { nomorDari } from './util.js'
import { config } from '../config.js'

const JEDA_SAMA = 10 * 60 * 1000 // error yang sama dilaporkan ulang paling cepat tiap 10 menit
const MAKS_PER_JAM = 8
const sudah = new Map() // kunci -> { t, n }
const jamKirim = [] // waktu laporan terkirim (untuk batas per jam)

// Gangguan jaringan biasa tidak perlu dilaporkan
const BISING = /connection closed|connection failure|timed out|stream errored|socket|ECONN|ENOTFOUND|EAI_AGAIN|fetch failed|rate-overlimit/i

export const laporAktif = () => db.settings.laporError !== false

const hariWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

export const penerimaLaporan = (sock) => {
  const set = new Set()
  const diri = nomorDari(sock?.user?.id)
  if (diri) set.add(`${diri}@s.whatsapp.net`)
  for (const n of [...config.ownerExtra, ...(db.settings.owners || [])]) {
    if (/^\d{8,15}$/.test(String(n))) set.add(`${n}@s.whatsapp.net`)
  }
  return [...set]
}

const ringkasStack = (e) => {
  const baris = String(e?.stack || '').split('\n').slice(1)
  const proyek = process.cwd()
  const milik = baris.filter((b) => b.includes(proyek) && !b.includes('node_modules')).slice(0, 3)
  return (milik.length ? milik : baris.slice(0, 2))
    .map((b) => b.trim().replaceAll('file://', '').replaceAll(proyek, '.').replace(/^at /, ''))
    .join('\n')
}

const hitungError = () => {
  const s = (db.settings.statError ||= { tgl: '', n: 0 })
  const h = hariWIB()
  if (s.tgl !== h) {
    s.tgl = h
    s.n = 0
  }
  s.n++
}

export async function laporError(sock, { jenis, nama, m, e, tes = false }) {
  try {
    if (jenis === 'sistem' && BISING.test(String(e?.message || e))) return
    if (!tes) hitungError()
    if (!laporAktif() && !tes) return
    const s = sock?.sendMessage ? sock : globalThis.sockAktif
    if (!s?.sendMessage) return

    const pesan = String(e?.message || e).slice(0, 300)
    const kunci = `${jenis}|${nama}|${pesan}`
    const sekarang = Date.now()
    const lama = sudah.get(kunci)
    if (!tes && lama && sekarang - lama.t < JEDA_SAMA) {
      lama.n++
      return
    }

    while (jamKirim.length && sekarang - jamKirim[0] > 3600000) jamKirim.shift()
    if (!tes && jamKirim.length >= MAKS_PER_JAM) return
    jamKirim.push(sekarang)

    sudah.set(kunci, { t: sekarang, n: 0 })
    if (sudah.size > 200) sudah.delete(sudah.keys().next().value)

    const ulang = lama?.n || 0
    const stack = ringkasStack(e)
    const teks =
      `🐞 *LAPORAN ERROR*${tes ? ' (TES)' : ''}\n\n` +
      `🕒 ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour12: false })} WIB\n` +
      `📌 ${jenis}: ${nama}\n` +
      (m?.sender ? `👤 ${m.nama || '-'} (${nomorDari(m.sender)})\n💬 ${m.isGroup ? 'Grup' : 'Chat pribadi'}\n` : '') +
      (m?.teks ? `📝 "${String(m.teks).slice(0, 100)}"\n` : '') +
      `\n❌ ${pesan}\n` +
      (stack ? `\n📄 Lokasi:\n${stack}\n` : '') +
      (ulang ? `\n🔁 Error yang sama muncul ${ulang}x lagi sejak laporan terakhir.` : '')

    for (const jid of penerimaLaporan(s)) await s.sendMessage(jid, { text: teks }).catch(() => {})
  } catch {
    // laporan tidak boleh sampai menimbulkan error baru
  }
}

// Error di luar perintah (timer, event, dan sebagainya)
if (!globalThis.__laporPasang) {
  globalThis.__laporPasang = true
  const sistem = (jenis) => (e) => console.log('✖ ' + jenis + ':', (e && e.stack) || e) || laporError(globalThis.sockAktif, { jenis: 'sistem', nama: jenis, m: null, e })
  process.on('uncaughtException', sistem('uncaughtException'))
  process.on('unhandledRejection', sistem('unhandledRejection'))
}