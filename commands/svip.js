import fs from 'fs'
import path from 'path'
import { getUser, simpanDB } from '../lib/db.js'
import { aktif } from '../lib/vip.js'
import { cariMedia, unduh } from '../lib/media.js'

const folder = path.resolve('data/svip-favorite')
const MAKS_FAVORIT = 50
const pending = new Map()

fs.mkdirSync(folder, { recursive: true })

function kunci(m) {
  return `${m.chat}:${m.sender}`
}

function folderUser(sender) {
  const id = String(sender).replace(/[^a-zA-Z0-9_-]/g, '_')
  const lokasi = path.join(folder, id)
  fs.mkdirSync(lokasi, { recursive: true })
  return lokasi
}

function daftar(user) {
  user.svipFavorites ||= []
  return user.svipFavorites
}

async function menu(sock, m, buffer) {
  pending.set(kunci(m), buffer)

  await sock.sendMessage(m.chat, {
    text: 'Stiker berhasil dibaca. Mau diapakan stiker ini?',
    footer: 'Hoshino • Sticker Favorites',
    title: 'Kelola Stiker',
    buttonText: 'Pilih Menu',
    sections: [{
      title: 'Pilihan',
      rows: [
        {
          title: '⭐ Tambahkan ke Favorit',
          rowId: 'svip:add',
          description: 'Simpan stiker ke koleksi pribadi'
        },
        {
          title: '📂 Lihat Favorit Saya',
          rowId: 'svip:fav',
          description: 'Lihat dan kirim koleksi stiker'
        }
      ]
    }]
  }, { quoted: m.raw })
}

async function tambahFavorit(sock, m) {
  const user = getUser(m.sender, m.nama)

  if (!aktif(user)) {
    pending.delete(kunci(m))
    return m.balas('🔒 Fitur Tambah Favorit hanya tersedia untuk pengguna VIP.')
  }

  const buffer = pending.get(kunci(m))
  if (!buffer) {
    return m.balas('Stiker yang ingin disimpan tidak ditemukan. Balas stikernya dengan .svip lagi.')
  }

  const favorit = daftar(user)

  if (favorit.length >= MAKS_FAVORIT) {
    return m.balas(`Favorit kamu sudah penuh. Maksimal ${MAKS_FAVORIT} stiker.`)
  }

  const lokasi = folderUser(m.sender)
  const nama = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.webp`

  fs.writeFileSync(path.join(lokasi, nama), buffer)
  favorit.push(nama)
  simpanDB()
  pending.delete(kunci(m))

  return m.balas(`⭐ Stiker berhasil ditambahkan ke Favorit!\nKoleksi: ${favorit.length}/${MAKS_FAVORIT}`)
}

async function lihatFavorit(sock, m) {
  const user = getUser(m.sender, m.nama)
  const favorit = daftar(user)

  if (!favorit.length) {
    return m.balas('📂 Favorit kamu masih kosong.')
  }

  const rows = favorit.map((nama, i) => ({
    title: `⭐ Stiker ${i + 1}`,
    rowId: `svip:send:${i}`,
    description: 'Ketuk untuk mengirim stiker ini'
  }))

  await sock.sendMessage(m.chat, {
    text: `Koleksi Favorit kamu: ${favorit.length}/${MAKS_FAVORIT}`,
    footer: 'Hoshino • Sticker Favorites',
    title: 'Favorit Saya',
    buttonText: 'Pilih Stiker',
    sections: [{
      title: 'Koleksi Stiker',
      rows
    }]
  }, { quoted: m.raw })
}

async function kirimFavorit(sock, m, nomor) {
  const user = getUser(m.sender, m.nama)
  const favorit = daftar(user)
  const index = Number(nomor)

  if (!Number.isInteger(index) || index < 0 || index >= favorit.length) {
    return m.balas('Stiker favorit tidak ditemukan.')
  }

  const nama = path.basename(favorit[index])
  const file = path.join(folderUser(m.sender), nama)

  if (!fs.existsSync(file)) {
    return m.balas('File stiker ini sudah tidak ditemukan.')
  }

  await sock.sendMessage(m.chat, {
    sticker: fs.readFileSync(file)
  }, { quoted: m.raw })
}

export default {
  name: 'svip',
  cat: 'sticker',
  desc: 'Menu stiker favorit VIP',

  async run(sock, m) {
    const aksi = String(m.args?.[0] || '').toLowerCase()

    if (aksi === 'add') {
      return tambahFavorit(sock, m)
    }

    if (aksi === 'fav') {
      return lihatFavorit(sock, m)
    }

    if (aksi === 'send') {
      return kirimFavorit(sock, m, m.args?.[1])
    }

    const media = cariMedia(m, ['sticker'])

    if (!media) {
      return m.balas('Balas sebuah stiker dengan perintah .svip untuk membuka menu.')
    }

    try {
      const buffer = await unduh(sock, media.target)
      return menu(sock, m, buffer)
    } catch (e) {
      console.error('SVIP:', e)
      return m.balas('Gagal membaca stiker tersebut.')
    }
  }
}
