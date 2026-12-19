// Autoread + Welcome/Goodbye + Antilink (mandiri, tidak butuh folder commands)
import { db, simpanDB } from './db.js'
import { config } from '../config.js'

const P = config.prefix || '.'
const MAKS_PERINGATAN = 3
const peringatan = new Map() // `${grup}|${nomor}` -> jumlah

const nomor = (jid = '') => String(jid).split('@')[0].split(':')[0]
const pengaturan = () => (db.fitur ||= { autoread: config.autoread ?? false, grup: {} })
const grupSet = (id) => (pengaturan().grup[id] ||= { welcome: false, antilink: false })
const idDari = (p) => (typeof p === 'string' ? p : p?.id || p?.jid || '')

const ambilTeks = (msg = {}) =>
  msg.conversation ||
  msg.extendedTextMessage?.text ||
  msg.imageMessage?.caption ||
  msg.videoMessage?.caption ||
  ''

const daftarOwner = () => []
  .concat(config.owner || config.owners || [])
  .map((x) => nomor(String(x)))
  .filter(Boolean)

// Cocokkan JID peserta grup dengan jid tertentu (menangani format LID dan nomor biasa)
const samaJid = (p, jid) => {
  const n = nomor(jid)
  return [p.id, p.jid, p.lid, p.phoneNumber].some((x) => x && nomor(x) === n)
}

async function infoAdmin(sock, chat, jid) {
  const meta = await sock.groupMetadata(chat)
  const p = meta.participants.find((x) => samaJid(x, jid))
  return { meta, admin: !!(p && (p.admin === 'admin' || p.admin === 'superadmin')) }
}

async function botAdmin(sock, meta) {
  const ids = [sock.user?.id, sock.user?.lid].filter(Boolean)
  return meta.participants.some(
    (p) => (p.admin === 'admin' || p.admin === 'superadmin') && ids.some((i) => samaJid(p, i))
  )
}

async function tangani(sock, m) {
  const isi = m.message?.ephemeralMessage?.message || m.message
  if (!isi || m.key.remoteJid === 'status@broadcast') return

  const chat = m.key.remoteJid
  const grup = chat.endsWith('@g.us')
  const pengirim = m.key.fromMe ? sock.user.id : m.key.participant || chat
  const teks = ambilTeks(isi).trim()
  const bal = (text, mentions = []) => sock.sendMessage(chat, { text, mentions }, { quoted: m })

  // ---------- Autoread ----------
  if (pengaturan().autoread && !m.key.fromMe) sock.readMessages([m.key]).catch(() => {})

  // ---------- Perintah ----------
  if (teks.startsWith(P)) {
    const [cmd, arg = ''] = teks.slice(P.length).split(/\s+/)
    const nilai = arg.toLowerCase()
    const onoff = nilai === 'on' ? true : nilai === 'off' ? false : null
    const status = (b) => (b ? '✅ aktif' : '❌ nonaktif')

    if (cmd.toLowerCase() === 'autoread') {
      const owner = m.key.fromMe || daftarOwner().includes(nomor(pengirim))
      if (!owner) return bal('❌ Hanya owner yang bisa mengatur autoread.')
      if (onoff === null) return bal(`📖 Autoread: ${status(pengaturan().autoread)}\nGunakan *${P}autoread on* atau *${P}autoread off*`)
      pengaturan().autoread = onoff
      simpanDB()
      return bal(`📖 Autoread sekarang ${status(onoff)}.`)
    }

    if (['welcome', 'antilink'].includes(cmd.toLowerCase())) {
      const fitur = cmd.toLowerCase()
      if (!grup) return bal('❌ Perintah ini hanya untuk grup.')
      const { admin } = await infoAdmin(sock, chat, pengirim)
      const owner = m.key.fromMe || daftarOwner().includes(nomor(pengirim))
      if (!admin && !owner) return bal('❌ Hanya admin grup yang bisa mengatur ini.')
      const gs = grupSet(chat)
      if (onoff === null) return bal(`${fitur === 'welcome' ? '👋 Welcome/Goodbye' : '🔗 Antilink'}: ${status(gs[fitur])}\nGunakan *${P}${fitur} on* atau *${P}${fitur} off*`)
      gs[fitur] = onoff
      simpanDB()
      let tambahan = ''
      if (fitur === 'antilink' && onoff) {
        const meta = await sock.groupMetadata(chat)
        if (!(await botAdmin(sock, meta))) tambahan = '\n\n⚠️ Bot belum jadi admin, jadi belum bisa menghapus pesan atau mengeluarkan anggota.'
      }
      return bal(`${fitur === 'welcome' ? '👋 Welcome/Goodbye' : '🔗 Antilink'} sekarang ${status(onoff)}.${tambahan}`)
    }
  }

  // ---------- Antilink ----------
  if (grup && !m.key.fromMe && grupSet(chat).antilink && /chat\.whatsapp\.com\/[A-Za-z0-9]{10,}/i.test(teks)) {
    const { meta, admin } = await infoAdmin(sock, chat, pengirim)
    if (admin) return // admin boleh kirim link
    if (!(await botAdmin(sock, meta))) return

    await sock.sendMessage(chat, { delete: m.key }).catch(() => {})
    const kunci = `${chat}|${nomor(pengirim)}`
    const n = (peringatan.get(kunci) || 0) + 1
    peringatan.set(kunci, n)

    if (n >= MAKS_PERINGATAN) {
      peringatan.delete(kunci)
      await sock.sendMessage(chat, {
        text: `🚫 @${nomor(pengirim)} dikeluarkan karena mengirim link grup ${MAKS_PERINGATAN}x.`,
        mentions: [pengirim],
      })
      await sock.groupParticipantsUpdate(chat, [pengirim], 'remove').catch(() => {})
    } else {
      await sock.sendMessage(chat, {
        text: `⚠️ @${nomor(pengirim)} dilarang mengirim link grup di sini.\nPeringatan ${n}/${MAKS_PERINGATAN}.`,
        mentions: [pengirim],
      })
    }
  }
}

// ---------- Welcome / Goodbye ----------
async function sapa(sock, { id, participants, action }) {
  if (!['add', 'remove'].includes(action)) return
  if (!grupSet(id).welcome) return
  const meta = await sock.groupMetadata(id).catch(() => null)
  const namaGrup = meta?.subject || 'grup ini'

  for (const p of participants) {
    const jid = idDari(p)
    if (!jid) continue
    const teks =
      action === 'add'
        ? `👋 Selamat datang @${nomor(jid)} di *${namaGrup}*!\nJangan lupa baca deskripsi grup ya.${meta ? `\n👥 Anggota: ${meta.participants.length}` : ''}`
        : `👋 Selamat tinggal @${nomor(jid)}, sampai jumpa lagi!`
    try {
      const foto = await sock.profilePictureUrl(jid, 'image')
      await sock.sendMessage(id, { image: { url: foto }, caption: teks, mentions: [jid] })
    } catch {
      await sock.sendMessage(id, { text: teks, mentions: [jid] }).catch(() => {})
    }
  }
}

export function pasangFitur(sock) {
  if (sock.__fiturTambahan) return // jangan dobel di socket yang sama
  sock.__fiturTambahan = true

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const m of messages) {
      try {
        await tangani(sock, m)
      } catch (e) {
        console.log(`✖ fitur-tambahan: ${e.message}`)
      }
    }
  })

  sock.ev.on('group-participants.update', async (u) => {
    try {
      await sapa(sock, u)
    } catch (e) {
      console.log(`✖ welcome: ${e.message}`)
    }
  })
}
