import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'
import { db, simpanDB } from '../lib/db.js'
import { acak, nomorDari } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix
const MAKS_TEKS = 700
const MAKS_GAMBAR = 10 * 1024 * 1024
const MAKS_VIDEO = 20 * 1024 * 1024
const JEDA_UMUM = 5 * 60 * 1000 // jeda per orang kalau .upsw dibuka untuk umum
const MAKS_PENERIMA = 1000
const warnaLatar = ['#128C7E', '#075E54', '#34B7F1', '#7E57C2', '#E91E63', '#FF7043', '#26A69A', '#5C6BC0', '#8E24AA', '#00897B']
const terakhir = new Map()

const publik = () => db.settings.upswPublik === true

// Penerima status: nomor bot sendiri dan semua orang yang pernah memakai bot.
// ID berbentuk @lid dilewati karena tidak bisa dipakai sebagai alamat penerima status.
const penerima = (sock, m) => {
  const set = new Set()
  const diri = nomorDari(sock.user?.id)
  if (diri) set.add(`${diri}@s.whatsapp.net`)
  if (m.pmJid?.endsWith('@s.whatsapp.net')) set.add(m.pmJid)
  for (const id of Object.keys(db.users)) {
    if (id.endsWith('@s.whatsapp.net')) set.add(id)
  }
  return [...set].slice(0, MAKS_PENERIMA)
}

// Potong video jadi maksimal 30 detik tanpa mengubah kualitas. Kalau gagal, pakai video aslinya.
const rapikanVideo = async (data) => {
  const dir = buatDir()
  try {
    const masuk = path.join(dir, 'masuk.mp4')
    const keluar = path.join(dir, 'status.mp4')
    fs.writeFileSync(masuk, data)
    await ffmpeg(['-y', '-t', '30', '-i', masuk, '-c', 'copy', '-movflags', '+faststart', keluar])
    if (fs.existsSync(keluar) && fs.statSync(keluar).size > 1000) return fs.readFileSync(keluar)
  } catch {
    // ffmpeg tidak ada atau gagal: kirim apa adanya
  } finally {
    hapusDir(dir)
  }
  return data
}

const bantuan =
  `📲 *UPLOAD STATUS*\n\n` +
  `▸ ${P}upsw <teks> — status teks (latar warna acak)\n` +
  `▸ ${P}upsw #ff5733 <teks> — status teks dengan warna pilihan\n` +
  `▸ Kirim gambar/video dengan caption ${P}upsw <keterangan>\n` +
  `▸ Atau reply gambar/video dengan ${P}upsw <keterangan>\n` +
  `▸ ${P}upsw info — jumlah penerima dan mode\n` +
  `▸ ${P}upsw publik on/off — buka atau tutup untuk umum (owner)\n\n` +
  `Status hanya terlihat oleh orang yang pernah memakai bot, menyimpan nomor bot, dan mengizinkan melihat status. Video dipotong maksimal 30 detik.`

export default {
  name: 'upsw',
  cat: 'tools',
  desc: 'Upload status WhatsApp dari nomor bot, di grup atau PM (.upsw teks, atau kirim/reply gambar/video)',
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()

    // ----- Pengaturan -----
    if (sub === 'publik') {
      if (!m.isOwner) return m.balas('⛔ Hanya owner yang bisa mengatur ini.')
      const p = (m.args[1] || '').toLowerCase()
      if (!['on', 'off'].includes(p)) return m.balas(`Status .upsw untuk umum: *${publik() ? 'ON' : 'OFF'}*\nContoh: ${P}upsw publik on`)
      db.settings.upswPublik = p === 'on'
      simpanDB()
      return m.balas(`✅ .upsw untuk umum: *${p.toUpperCase()}*${p === 'on' ? '\n\n⚠️ Siapa pun kini bisa memposting ke status nomor bot (jeda 5 menit per orang).' : ''}`)
    }

    if (sub === 'info') {
      return m.balas(
        `📲 *INFO UPSW*\n\n👥 Penerima: ${penerima(sock, m).length} nomor\n🔓 Untuk umum: ${publik() ? 'ON' : 'OFF (hanya owner)'}\n\n` +
          `_Penerima adalah orang yang pernah memakai bot. Mereka hanya melihat statusnya kalau menyimpan nomor bot dan mengizinkan._`
      )
    }

    // ----- Izin dan jeda -----
    if (!m.isOwner) {
      if (!publik()) return m.balas('⛔ Hanya owner yang bisa memposting status.')
      const tunggu = (terakhir.get(m.sender) || 0) + JEDA_UMUM - Date.now()
      if (tunggu > 0) return m.balas(`⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi sebelum memposting status.`)
    }

    // ----- Baca isi perintah -----
    const args = [...m.args]
    let warna = null
    if (/^#[0-9a-f]{6}$/i.test(args[0] || '')) warna = args.shift()
    const teks = args.join(' ').trim()
    if (teks.length > MAKS_TEKS) return m.balas(`Teks maksimal ${MAKS_TEKS} karakter.`)

    const media = cariMedia(m, ['video', 'image'])
    if (!media && !teks) return m.balas(bantuan)

    const daftar = penerima(sock, m)
    if (!daftar.length) return m.balas('Belum ada penerima status.')

    try {
      let isi
      const opsi = { statusJidList: daftar, broadcast: true }

      if (media) {
        const data = await unduh(sock, media.target)
        if (media.tipe === 'image') {
          if (data.length > MAKS_GAMBAR) return m.balas('Gambar terlalu besar (maks 10 MB).')
          isi = { image: data, ...(teks && { caption: teks }) }
        } else {
          if (data.length > MAKS_VIDEO) return m.balas('Video terlalu besar (maks 20 MB).')
          isi = { video: await rapikanVideo(data), ...(teks && { caption: teks }) }
        }
      } else {
        isi = { text: teks }
        opsi.backgroundColor = warna || acak(warnaLatar)
        opsi.font = Math.floor(Math.random() * 5)
      }

      await sock.sendMessage('status@broadcast', isi, opsi)
      if (!m.isOwner) terakhir.set(m.sender, Date.now())

      await m.balas(
        `✅ Status terkirim${media ? ` (${media.tipe === 'image' ? 'gambar' : 'video'})` : ''}.\n👥 Dikirim ke ${daftar.length} nomor.\n\n` +
          `_Hanya terlihat oleh yang menyimpan nomor bot dan mengizinkan melihat status. Cek di tab Pembaruan di HP bot._`
      )
    } catch (e) {
      console.log(`✖ upsw: ${e.message}`)
      await m.balas(`Gagal memposting status: ${e.message}`.slice(0, 300) + '\n\n_Kalau terus gagal, update Baileys: npm i @whiskeysockets/baileys@latest_')
    }
  },
}