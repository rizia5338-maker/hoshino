import { db, simpanDB } from '../lib/db.js'
import { muatPerintah } from '../lib/loader.js'
import { config } from '../config.js'
import { namaMode, nomorDari } from '../lib/util.js'
import { ambilTarget } from '../lib/target.js'

export default [
  {
    name: 'mode',
    cat: 'owner',
    owner: true,
    desc: 'Ganti mode bot (.mode public / private / group)',
    run: async (sock, m) => {
      const p = config.prefix
      const pilih = (m.args[0] || '').toLowerCase()
      if (!['public', 'private', 'group'].includes(pilih)) {
        return m.balas(
          `Mode sekarang: ${namaMode[db.settings.mode]}\n\n` +
            `${p}mode public — semua orang\n` +
            `${p}mode private — hanya owner\n` +
            `${p}mode group — hanya di grup`
        )
      }
      db.settings.mode = pilih
      simpanDB()
      await m.balas(`✅ Mode diganti ke ${namaMode[pilih]}`)
    },
  },
  {
    name: 'reload',
    cat: 'owner',
    owner: true,
    desc: 'Muat ulang semua fitur tanpa restart bot',
    run: async (sock, m) => {
      const jumlah = await muatPerintah()
      await m.balas(`♻️ ${jumlah} perintah dimuat ulang.`)
    },
  },
  {
    name: 'setnama',
    cat: 'owner',
    owner: true,
    desc: 'Ganti nama bot (.setnama Hoshino)',
    run: async (sock, m) => {
      const nama = m.args.join(' ').trim()
      if (!nama) return m.balas(`Nama sekarang: *${config.namaBot}*\nContoh: .setnama Hoshino`)
      if (nama.length > 30) return m.balas('Nama maksimal 30 karakter.')
      config.namaBot = nama
      db.settings.namaBot = nama
      simpanDB()
      await m.balas(`✅ Nama bot diganti jadi *${nama}*`)
    },
  },
  {
    name: 'addowner',
    cat: 'owner',
    owner: true,
    desc: 'Tambah owner (.addowner 628xxx, tag/reply orangnya, atau ID dari .myid)',
    run: async (sock, m) => {
      if (!m.isUtama) return m.balas('⛔ Hanya owner utama yang bisa menambah owner.')
      const t = ambilTarget(m)
      if (!t) return m.balas('Contoh: .addowner 6281234567890\nAtau tag/reply orangnya.\nKalau gagal dikenali, suruh dia ketik .myid lalu pakai angka ID-nya.')
      const utama = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid), ...config.ownerExtra]
      if (utama.includes(t.nomor)) return m.balas('Nomor itu sudah owner utama.')
      db.settings.owners ||= []
      if (db.settings.owners.includes(t.nomor)) return m.balas('Nomor itu sudah jadi owner.')
      db.settings.owners.push(t.nomor)
      simpanDB()
      await m.balas(`✅ *${t.nomor}* sekarang jadi owner.\nKalau dia masih ditolak, suruh ketik *.myid* dan tambahkan ID yang tertulis di sana.`)
    },
  },
  {
    name: 'delowner',
    cat: 'owner',
    owner: true,
    desc: 'Hapus owner tambahan (.delowner 628xxx)',
    run: async (sock, m) => {
      if (!m.isUtama) return m.balas('⛔ Hanya owner utama yang bisa menghapus owner.')
      const t = ambilTarget(m)
      if (!t) return m.balas('Contoh: .delowner 6281234567890\nAtau tag/reply orangnya.')
      db.settings.owners ||= []
      if (!db.settings.owners.includes(t.nomor)) return m.balas('Nomor itu bukan owner tambahan.')
      db.settings.owners = db.settings.owners.filter((n) => n !== t.nomor)
      simpanDB()
      await m.balas(`✅ *${t.nomor}* tidak lagi jadi owner.`)
    },
  },
  {
    name: 'listowner',
    cat: 'owner',
    owner: true,
    desc: 'Daftar owner bot',
    run: async (sock, m) => {
      const utama = [nomorDari(sock.user?.id), ...config.ownerExtra]
      const tambahan = db.settings.owners || []
      let t = '👑 *DAFTAR OWNER*\n\n*Utama:*\n' + utama.map((n) => `• ${n}`).join('\n')
      t += '\n\n*Tambahan:*\n' + (tambahan.length ? tambahan.map((n) => `• ${n}`).join('\n') : '-')
      await m.balas(t)
    },
  },
]