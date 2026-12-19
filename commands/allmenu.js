
import { commands } from '../lib/loader.js'
import { config } from '../config.js'
import { contextSaluran } from '../lib/saluran.js'

export default {
  name: 'allmenu',
  cat: 'info',
  desc: 'Menampilkan semua fitur bot',

  run: async (sock, m) => {
    const prefix = config.prefix
    const kategori = config.kategori

    // Header menu
    let text = `
╭━━━〔 ✦ ${config.namaBot} ✦ 〕━━━╮
│
│  Halo, ${m.nama || 'Pengguna'}!
│  Senang melihatmu kembali.
│
│  Total: ${commands.size} perintah
│
╰━━━━━━━━━━━━━━━━━━━━╯
`

    // Daftar kategori
    for (const [kode, judul] of Object.entries(kategori)) {

      // Pemeriksaan akses kategori
      if (kode === 'ai' && !config.ai.aktif) continue
      if (kode === 'owner' && !m.isOwner) continue

      // Mengambil command berdasarkan kategori
      const daftar = [...commands.values()].filter(
        (cmd) => cmd.cat === kode && !cmd.hidden
      )

      if (!daftar.length) continue

      // Tampilan kategori
      text += `
╭───「 ${judul} 」
`

      for (const cmd of daftar) {
        text += `│  ✧ ${prefix}${cmd.name}\n`
      }

      text += `╰──────────────────\n`
    }

    // Panduan penggunaan
    text += `
╭───「 PANDUAN 」
│
│  ${prefix}help <perintah>
│  Lihat penjelasan command.
│
╰──────────────────
`

    // Context saluran
    const ctx = await contextSaluran(sock)

    if (!ctx && config.saluran) {
      text += `
📢 *Saluran Resmi*
${config.saluran}
`
    }

    // Mengirim menu
    try {
      await sock.sendMessage(m.chat, {
        text,
        ...(ctx && { contextInfo: ctx })
      })

    } catch (error) {
      console.log(`✖ Gagal mengirim allmenu: ${error.message}`)

      await m.balas(text)
    }
  },
}
