import { downloadMediaMessage } from '@whiskeysockets/baileys'
import sharp from 'sharp'
import fs from 'fs'
import { config } from '../config.js'
import { HERO, FF } from '../lib/tebakdata.js'

const DIR = new URL('../media/tebak/', import.meta.url).pathname
const JENIS = { heroml: HERO, ff: FF }
const digit = (s) => String(s || '').replace(/\D/g, '')
const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '')
const p = () => config.prefix || '.'

function boleh(sock, m) {
  const o = config.owner ?? config.owners ?? config.ownerNumber ?? config.nomorOwner ?? []
  const owner = (Array.isArray(o) ? o : [o]).map((x) => digit(String(x).split('@')[0])).filter(Boolean)
  const bot = digit(String(sock.user?.id || '').split(':')[0])
  const pengirim = digit(String(m.sender).split('@')[0].split(':')[0])
  return owner.includes(pengirim) || pengirim === bot
}

const ada = (folder, nama) => {
  try {
    return fs.readdirSync(DIR + folder).some((f) => norm(f.replace(/\.[^.]+$/, '')) === norm(nama))
  } catch { return false }
}

async function addtebak(sock, m) {
  if (!boleh(sock, m)) return m.balas('⛔ Hanya owner yang boleh menambah gambar tebak.')

  const jenis = (m.args[0] || '').toLowerCase()
  const data = JENIS[jenis]
  if (!data)
    return m.balas(
      `*Tambah gambar tebak*\n\nKirim/balas gambar lalu ketik:\n${p()}addtebak heroml Layla\n${p()}addtebak ff Alok\n\n` +
      `Lihat yang belum punya gambar:\n${p()}addtebak heroml cek\n${p()}addtebak ff cek`
    )

  const nama = m.args.slice(1).join(' ').trim()

  if (!nama || nama.toLowerCase() === 'cek') {
    const belum = data.filter((d) => !ada(jenis, d.n)).map((d) => d.n)
    return m.balas(
      `🖼️ *${jenis}*: ${data.length - belum.length}/${data.length} sudah punya gambar\n\n` +
      (belum.length ? `Belum ada:\n${belum.join(', ')}` : 'Semua sudah lengkap! 🎉')
    )
  }

  const item = data.find((d) => norm(d.n) === norm(nama) || d.a.some((a) => norm(a) === norm(nama)))
  if (!item) return m.balas(`Nama "${nama}" tidak ada di data.\nCek daftar: ${p()}addtebak ${jenis} cek`)

  const ctx = m.raw.message?.extendedTextMessage?.contextInfo
  let target = null
  if (m.raw.message?.imageMessage) target = m.raw
  else if (ctx?.quotedMessage?.imageMessage)
    target = { key: { remoteJid: m.chat, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage }
  if (!target) return m.balas('Kirim atau balas gambarnya dulu.')

  await m.react?.('⏳')
  try {
    const buf = await downloadMediaMessage(target, 'buffer', {})
    const jpg = await sharp(buf).rotate().resize(720, 720, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer()
    fs.mkdirSync(DIR + jenis, { recursive: true })
    const aman = item.n.replace(/[^\p{L}\p{N} ._-]/gu, '')
    fs.writeFileSync(`${DIR}${jenis}/${aman}.jpg`, jpg)
    await m.react?.('✅')
    await m.balas(`✅ Gambar *${item.n}* disimpan.\nMain: ${p()}${jenis === 'ff' ? 'tebakkarakterff' : 'tebakheroml'}`)
  } catch (e) {
    await m.react?.('❌')
    await m.balas('Gagal: ' + String(e.message || e).slice(0, 200))
  }
}

export default [{ name: 'addtebak', cat: 'owner', desc: 'Tambah gambar untuk game tebak', run: addtebak }]
