import fs from 'fs'
import path from 'path'
import { db, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { ambilTarget } from '../lib/target.js'
import { config } from '../config.js'

const P = config.prefix
const jeda = (ms) => new Promise((r) => setTimeout(r, ms))

// ======================= .bc (broadcast) =======================
const MAKS_BC = 100
let menunggu = null // { teks, target, jids, sampai }
let berjalan = null // { batal }

const penerimaUser = (sock) => {
  const diri = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
  const banned = db.settings.banned || []
  return Object.keys(db.users)
    .filter((id) => id.endsWith('@s.whatsapp.net') && !diri.includes(nomorDari(id)) && !banned.includes(nomorDari(id)))
    .slice(0, MAKS_BC)
}

const bantuanBc =
  `📢 *BROADCAST*\n\n▸ ${P}bc <pesan> — kirim ke semua yang pernah memakai bot\n▸ ${P}bc grup <pesan> — kirim ke semua grup bot\n▸ ${P}bc ya — konfirmasi pengiriman\n▸ ${P}bc stop — hentikan yang sedang berjalan\n\n` +
  `Maksimal ${MAKS_BC} penerima per kirim, jeda 4-8 detik per pesan. Mengirim pesan massal bisa membuat nomor dibatasi atau diblokir WhatsApp, jadi pakai seperlunya.`

const bc = async (sock, m) => {
  const sub = (m.args[0] || '').toLowerCase()

  if (sub === 'stop') {
    if (!berjalan) return m.balas('Tidak ada broadcast yang berjalan.')
    berjalan.batal = true
    return m.balas('🛑 Broadcast akan dihentikan setelah pesan yang sedang dikirim.')
  }

  if (sub === 'ya') {
    if (!menunggu || Date.now() > menunggu.sampai) {
      menunggu = null
      return m.balas('Tidak ada broadcast yang menunggu konfirmasi (batas waktu 2 menit).')
    }
    if (berjalan) return m.balas('Broadcast lain masih berjalan.')
    const rencana = menunggu
    menunggu = null
    const status = { batal: false }
    berjalan = status
    const lapor = m.isGroup ? m.pmJid || m.sender : m.chat

    await m.balas(`📢 Broadcast dimulai ke ${rencana.jids.length} ${rencana.target === 'grup' ? 'grup' : 'orang'}. Laporan dikirim setelah selesai.`)
    ;(async () => {
      let ok = 0
      let gagal = 0
      for (const jid of rencana.jids) {
        if (status.batal) break
        try {
          await sock.sendMessage(jid, { text: `📢 *Pengumuman ${config.namaBot}*\n\n${rencana.teks}` })
          ok++
        } catch {
          gagal++
        }
        await jeda(4000 + Math.floor(Math.random() * 4000))
      }
      berjalan = null
      await sock
        .sendMessage(lapor, { text: `📢 Broadcast ${status.batal ? 'dihentikan' : 'selesai'}\n✅ Terkirim: ${ok}\n❌ Gagal: ${gagal}\n⏭️ Belum dikirim: ${rencana.jids.length - ok - gagal}` })
        .catch(() => {})
    })()
    return
  }

  let target = 'user'
  const args = [...m.args]
  if (['grup', 'group'].includes(sub)) {
    target = 'grup'
    args.shift()
  }
  const teks = args.join(' ').trim()
  if (!teks) return m.balas(bantuanBc)
  if (teks.length > 1000) return m.balas('Pesan maksimal 1000 karakter.')
  if (berjalan) return m.balas('Broadcast lain masih berjalan. Hentikan dengan .bc stop')

  const jids = target === 'grup' ? Object.keys(await sock.groupFetchAllParticipating()).slice(0, MAKS_BC) : penerimaUser(sock)
  if (!jids.length) return m.balas(target === 'grup' ? 'Bot belum ada di grup mana pun.' : 'Belum ada penerima (belum ada yang pernah memakai bot).')

  menunggu = { teks, target, jids, sampai: Date.now() + 2 * 60 * 1000 }
  const menit = Math.ceil((jids.length * 6) / 60)
  await m.balas(
    `📢 *KONFIRMASI BROADCAST*\n\nTujuan : ${target === 'grup' ? 'semua grup' : 'semua pengguna'} (${jids.length})\nEstimasi: sekitar ${menit} menit\n\nPesan:\n${teks}\n\nKetik *${P}bc ya* dalam 2 menit untuk mengirim.`
  )
}

// ======================= .ban / .unban =======================
const banned = () => (db.settings.banned ||= [])

const ban = async (sock, m) => {
  const sub = (m.args[0] || '').toLowerCase()

  if (sub === 'list' || sub === 'daftar') {
    const d = banned()
    return m.balas(d.length ? `🚫 *DAFTAR BAN* (${d.length})\n\n${d.map((n, i) => `${i + 1}. ${n}`).join('\n')}\n\nBuka: ${P}ban hapus <nomor>` : 'Belum ada yang diban.')
  }

  const hapus = ['hapus', 'del', 'unban', 'buka'].includes(sub)
  const m2 = { ...m, args: hapus ? m.args.slice(1) : m.args } // supaya nomor/tag dibaca dari argumen setelah "hapus"
  const t = ambilTarget(m2)
  if (!t) return m.balas(`🚫 *BAN*\n\n▸ ${P}ban @orang / ${P}ban 628xxx — blokir memakai bot\n▸ ${P}ban hapus @orang — buka blokir\n▸ ${P}ban list — daftar`)

  if (hapus) {
    const i = banned().indexOf(t.nomor)
    if (i < 0) return m.balas('Orang itu tidak ada di daftar ban.')
    banned().splice(i, 1)
    simpanDB()
    return m.balas(`✅ *${t.nomor}* boleh memakai bot lagi.`)
  }

  const kebal = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid), ...config.ownerExtra, ...(db.settings.owners || [])]
  if (kebal.includes(t.nomor)) return m.balas('Owner dan bot tidak bisa diban.')
  if (banned().includes(t.nomor)) return m.balas('Orang itu sudah diban.')
  banned().push(t.nomor)
  simpanDB()
  await m.balas(`🚫 *${t.nomor}* diban dan tidak akan dibalas bot.\n_Kalau dia masih dibalas, ban juga ID lainnya: lihat .myid dari akunnya._`)
}

// ======================= .backup =======================
const backup = async (sock, m) => {
  const file = path.resolve(config.dbFile)
  if (!fs.existsSync(file)) return m.balas('File database tidak ditemukan.')

  const data = fs.readFileSync(file)
  const stempel = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).replace(/[: ]/g, '-').slice(0, 16)
  const tujuan = m.isGroup ? m.pmJid || m.sender : m.chat

  await sock.sendMessage(tujuan, {
    document: data,
    mimetype: 'application/json',
    fileName: `${config.namaBot.toLowerCase()}-db-${stempel}.json`,
    caption:
      `📦 *BACKUP DATABASE*\n\nUkuran: ${(data.length / 1024).toFixed(1)} KB\nPengguna: ${Object.keys(db.users).length}\n\n` +
      `Berisi data pengguna, jangan dibagikan. Folder session (login WhatsApp) sengaja tidak dikirim.\n_Pulihkan: ganti db.json dengan file ini lalu restart bot._`,
  })
  if (m.isGroup) await m.balas('📦 Backup dikirim ke PM-mu.')
}

export default [
  { name: 'bc', cat: 'owner', owner: true, desc: 'Broadcast ke semua pengguna atau grup (.bc pesan, lalu .bc ya)', run: bc },
  {
    name: 'ban',
    cat: 'owner',
    owner: true,
    desc: 'Larang seseorang memakai bot (.ban @orang, .ban hapus @orang, .ban list)',
    run: ban,

    // Pesan dari orang yang diban diabaikan sepenuhnya
    onSemua: async (sock, m) => {
      if (m.isOwner || !db.settings.banned?.length) return false
      return (m.ids || []).some((i) => db.settings.banned.includes(i))
    },
  },
  { name: 'unban', hidden: true, cat: 'owner', owner: true, desc: 'Sama seperti .ban hapus', run: (sock, m) => ban(sock, { ...m, args: ['hapus', ...m.args] }) },
  { name: 'backup', cat: 'owner', owner: true, desc: 'Kirim salinan db.json ke PM owner', run: backup },
]
