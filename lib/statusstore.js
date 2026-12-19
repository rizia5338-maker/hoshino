import { nomorDari } from './util.js'

const MAKS = 400
const UMUR = 24 * 60 * 60 * 1000 // status WhatsApp hilang setelah 24 jam
const daftar = [] // { raw, isi, jenis, ids, nama, t }

const bukaBungkus = (msg) => {
  let x = msg
  for (let i = 0; i < 3 && x; i++) {
    const n = x.ephemeralMessage?.message || x.viewOnceMessage?.message || x.viewOnceMessageV2?.message
    if (!n) break
    x = n
  }
  return x
}

const jenisIsi = (msg = {}) => ['imageMessage', 'videoMessage', 'audioMessage', 'extendedTextMessage', 'conversation'].find((k) => msg[k]) || null

const bersihkan = () => {
  const batas = Date.now() - UMUR
  while (daftar.length && (daftar[0].t < batas || daftar.length > MAKS)) daftar.shift()
}

// Dipanggil dari index.js untuk setiap pesan di status@broadcast.
// Hanya pesan dan kuncinya yang disimpan sementara, media baru diunduh saat .colong dipakai.
export function catatStatus(raw) {
  try {
    if (!raw?.message || raw.key?.fromMe) return
    const pengirim = raw.key.participant || raw.participant
    if (!pengirim) return
    const isi = bukaBungkus(raw.message)
    const jenis = jenisIsi(isi)
    if (!jenis) return
    const ids = [pengirim, raw.key.participantAlt].filter(Boolean).map(nomorDari).filter(Boolean)
    daftar.push({ raw, isi, jenis, ids, nama: raw.pushName || '', t: Date.now() })
    bersihkan()
  } catch {
    // diabaikan: status yang tidak bisa dibaca tidak disimpan
  }
}

// Daftar pengirim status yang tersimpan, yang terbaru di atas
export const daftarPengirim = () => {
  bersihkan()
  const peta = new Map()
  for (const s of daftar) {
    const k = s.ids[0]
    const e = peta.get(k) || { ids: s.ids, nama: s.nama, n: 0, terakhir: 0 }
    e.n++
    e.terakhir = Math.max(e.terakhir, s.t)
    if (s.nama) e.nama = s.nama
    peta.set(k, e)
  }
  return [...peta.values()].sort((a, b) => b.terakhir - a.terakhir)
}

// Status milik salah satu ID, yang terbaru di atas
export const statusDari = (ids) => {
  bersihkan()
  return daftar.filter((s) => s.ids.some((i) => ids.includes(i))).sort((a, b) => b.t - a.t)
}
