import { config } from '../config.js'
import { db, simpanDB } from './db.js'

const kodeDariLink = (link = '') => link.match(/channel\/([A-Za-z0-9_-]+)/)?.[1]

let cache = null

// Cari ID saluran dari link undangan (hanya sekali, hasilnya disimpan)
export async function infoSaluran(sock) {
  if (!config.saluran) return null
  if (cache) return cache

  const simpan = db.settings.saluranInfo
  if (simpan?.link === config.saluran && simpan.jid) {
    cache = simpan
    return cache
  }

  const kode = kodeDariLink(config.saluran)
  if (!kode) return null
  try {
    const meta = await sock.newsletterMetadata('invite', kode)
    if (!meta?.id) throw new Error('ID saluran tidak ditemukan')
    cache = { link: config.saluran, jid: meta.id, nama: meta.name || config.namaBot }
    db.settings.saluranInfo = cache
    simpanDB()
    return cache
  } catch (e) {
    console.log(`✖ Gagal mengambil info saluran: ${e.message}`)
    return null
  }
}

// contextInfo yang membuat pesan tampil sebagai kiriman saluran, lengkap dengan tombol "Lihat saluran"
export async function contextSaluran(sock) {
  const s = await infoSaluran(sock)
  if (!s) return null
  return {
    isForwarded: true,
    forwardingScore: 1,
    forwardedNewsletterMessageInfo: {
      newsletterJid: s.jid,
      newsletterName: s.nama,
      serverMessageId: 100,
    },
  }
}