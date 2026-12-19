
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { commands } from '../lib/loader.js'
import { config } from '../config.js'
import { db, getUser } from '../lib/db.js'
import { waktuAktif, namaMode } from '../lib/util.js'
import { statusVip } from '../lib/vip.js'

// Context saluran opsional
let contextSaluran = async () => null

try {
  ;({ contextSaluran } = await import('../lib/saluran.js'))
} catch {}

// Folder utama bot
const root = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
)

// 3 fitur populer + deskripsi
const POPULER = [
  {
    name: 'tebak',
    desc: 'Game tebak-tebakan'
  },
  {
    name: 'daily',
    desc: 'Klaim hadiah harian'
  },
  {
    name: 's',
    desc: 'Buat stiker WhatsApp'
  }
]

// Mengambil foto menu
const ambilFoto = () => {
  const kandidat = [
    'media/menu.jpg',
    'media/menu.jpeg',
    'media/menu.png',
    config.menuFoto
  ].filter(Boolean)

  for (const f of kandidat) {
    if (/^https?:\/\//i.test(f)) {
      return { url: f }
    }

    const lokasi = path.isAbsolute(f)
      ? f
      : path.join(root, f)

    try {
      const data = fs.readFileSync(lokasi)

      if (data.length > 500) return data
    } catch {}
  }

  return null
}

export default [

  // MENU UTAMA
  {
    name: 'menu',
    cat: 'info',
    desc: 'Menampilkan menu utama bot',

    run: async (sock, m) => {
      const p = config.prefix
      const u = getUser(m.sender, m.nama)

      let t = ''

      // Header dan status
      t += `╭───「 ✦ ${config.namaBot} 」\n`
      t += `│\n`
      t += `│ VIP    : ${statusVip(u)}\n`
      t += `│ Mode   : ${namaMode[db.settings.mode]}\n`
      t += `│ Aktif  : ${waktuAktif()}\n`
      t += `│\n`
      t += `╰────────────\n\n`

      // Fitur populer
      const daftar = POPULER
        .map(item => ({
          ...item,
          command: commands.get(item.name)
        }))
        .filter(item =>
          item.command && !item.command.hidden
        )

      if (daftar.length) {
        t += `╭───「 🔥 POPULER 」\n`
        t += `│\n`

        for (const item of daftar) {
          t += `│ ${p}${item.command.name}\n`
          t += `│   └ ${item.desc}\n`
        }

        t += `│\n`
        t += `╰────────────\n\n`
      }

      // Menu lainnya
      t += `╭───「 📚 MENU 」\n`
      t += `│\n`
      t += `│ ${p}allmenu\n`
      t += `│ ${p}shop\n`
      t += `│ ${p}help <perintah>\n`
      t += `│\n`
      t += `╰────────────`

      // Context saluran
      let ctx = null

      try {
        ctx = await contextSaluran(sock)
      } catch {}

      if (!ctx && config.saluran) {
        t += `\n\n📢 Saluran:\n${config.saluran}`
      }

      // Foto menu
      const foto = ambilFoto()

      try {
        if (foto) {
          await sock.sendMessage(m.chat, {
            image: foto,
            caption: t,
            ...(ctx && { contextInfo: ctx })
          })
        } else {
          await sock.sendMessage(m.chat, {
            text: t,
            ...(ctx && { contextInfo: ctx })
          })
        }
      } catch (e) {
        console.log(`✖ Gagal kirim menu: ${e.message}`)
        await m.balas(t)
      }
    },
  },

  // HELP
  {
    name: 'help',
    cat: 'info',
    desc: 'Detail perintah',

    run: async (sock, m) => {
      const nama = (m.args[0] || '')
        .toLowerCase()
        .replace(config.prefix, '')

      const c = commands.get(nama)

      if (!c) {
        return m.balas(
          `Contoh: ${config.prefix}help tebak\n` +
          `Gunakan ${config.prefix}allmenu untuk melihat fitur.`
        )
      }

      await m.balas(
        `╭───「 📖 DETAIL FITUR 」\n` +
        `│\n` +
        `│ ${config.prefix}${c.name}\n` +
        `│\n` +
        `╰────────────`
      )
    },
  },

  // PING
  {
    name: 'ping',
    cat: 'info',
    desc: 'Cek bot aktif',

    run: async (sock, m) => {
      await m.balas(
        `╭───「 🏓 PONG 」\n` +
        `│\n` +
        `│ Status : Online\n` +
        `│ Aktif  : ${waktuAktif()}\n` +
        `│\n` +
        `╰────────────`
      )
    },
  },

  // STATUS
  {
    name: 'status',
    cat: 'info',
    desc: 'Status bot',

    run: async (sock, m) => {
      const mem = (
        process.memoryUsage().rss / 1048576
      ).toFixed(0)

      await m.balas(
        `╭───「 📊 STATUS BOT 」\n` +
        `│\n` +
        `│ Mode   : ${namaMode[db.settings.mode]}\n` +
        `│ Aktif  : ${waktuAktif()}\n` +
        `│ Memori : ${mem} MB\n` +
        `│ Fitur  : ${commands.size}\n` +
        `│ Pemain : ${Object.keys(db.users).length}\n` +
        `│ Node   : ${process.version}\n` +
        `│\n` +
        `╰────────────`
      )
    },
  },

]
