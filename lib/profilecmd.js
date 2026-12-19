import sharp from 'sharp'
import fs from 'fs'
import { db } from './db.js'
import { buatKartu } from './kartuprofil.js'

const FILE_LATAR = new URL('../media/profilebg.jpg', import.meta.url).pathname

export async function profilecard(sock, m) {
  await m.react?.('⏳')
  try {
    const ctx = m.raw.message?.extendedTextMessage?.contextInfo
    const jid = ctx?.mentionedJid?.[0] || ctx?.participant || m.sender
    const nomor = String(jid).split('@')[0].split(':')[0]
    const u = db.users?.[jid] || {}
    const diriSendiri = jid === m.sender

    const poin = Number(u.poin) || 0
    const level = Math.floor(Math.sqrt(poin / 50)) + 1
    const dasar = 50 * (level - 1) ** 2
    const next = 50 * level ** 2
    const persen = Math.min(100, Math.round(((poin - dasar) / (next - dasar)) * 100))

    const urut = Object.entries(db.users || {}).sort((a, b) => (b[1]?.poin || 0) - (a[1]?.poin || 0))
    const rank = urut.findIndex(([k]) => k === jid) + 1

    let avatar = null
    try {
      const url = await sock.profilePictureUrl(jid, 'image')
      avatar = Buffer.from(await (await fetch(url)).arrayBuffer())
    } catch {}

    let bio = u.bio || ''
    try {
      const r = await sock.fetchStatus(jid)
      bio = (Array.isArray(r) ? r[0]?.status?.status : r?.status) || bio
    } catch {}

    // latar: file sendiri, atau foto profil yang diburamkan
    let latar = null
    try {
      if (fs.existsSync(FILE_LATAR)) latar = await sharp(FILE_LATAR).resize(1145, 1145, { fit: 'cover' }).jpeg().toBuffer()
      else if (avatar) latar = await sharp(avatar).resize(1145, 1145, { fit: 'cover' }).blur(30).jpeg().toBuffer()
    } catch {}

    const tgl = u.joinedAt || u.daftar || u.regTime
    const gabung = Number(tgl) > 1e9
      ? new Date(Number(tgl)).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      : '-'

    const NAMA_PENGGANTI = 'Rizzz'
    const namaAsli = (diriSendiri ? m.nama : u.nama) || nomor
    const namaTampil = /^owner$/i.test(String(namaAsli).trim()) ? NAMA_PENGGANTI : namaAsli

    const png = await buatKartu({
      nama: namaTampil,
      nomor,
      bio: bio || 'Belum ada bio',
      tentang: u.about || u.tentang || 'Pengguna setia Hoshino Bot.',
      avatar, latar,
      level, poin, xpNext: next, persen,
      online: diriSendiri,
      verified: !!(u.premium || u.vip),
      chat: Number(u.chat ?? u.totalChat ?? u.pesan) || 0,
      reaksi: Number(u.reaksi) || 0,
      grup: u.grup ?? '-',
      gabung,
      badge: {
        bintang: poin >= 100,
        mahkota: rank > 0 && rank <= 3,
        berlian: poin >= 1000,
        hati: poin >= 500,
        vip: !!(u.premium || u.vip),
      },
      namaBot: 'Hoshino Bot',
    })

    const jpg = await sharp(png).jpeg({ quality: 92 }).toBuffer()
    await sock.sendMessage(m.chat, { image: jpg, caption: `👤 Kartu profil${rank ? ` • Rank #${rank}` : ''}` }, { quoted: m.raw })
    await m.react?.('✅')
  } catch (e) {
    await m.react?.('❌')
    await m.balas('Gagal: ' + String(e.message || e).slice(0, 250))
  }
}
