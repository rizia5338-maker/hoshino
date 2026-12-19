import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import fs from 'fs'
import path from 'path'
import { config } from '../config.js'
import { nomorDari } from './util.js'

const logger = pino({ level: 'silent' })
const folder = `${config.sessionDir}-jadibot`
const MAKS = Number(config.maxJadibot) || 10
const WAKTU_PAIRING = 120000
const JEDA_USER = 120000

const aktif = new Map()
const jedaUser = new Map()

const utama = () => globalThis.sockAktif
const rapikan = (x) => {
  let n = String(x || '').replace(/\D/g, '')
  if (n.startsWith('0')) n = '62' + n.slice(1)
  return n
}
const valid = (n) => /^[1-9]\d{9,14}$/.test(n)
const durasi = (ms) => {
  const m = Math.floor(ms / 60000)
  const j = Math.floor(m / 60)
  const h = Math.floor(j / 24)
  return h ? `${h}h ${j % 24}j` : j ? `${j}j ${m % 60}m` : `${m}m`
}

// ---------- Tampilan ----------
const kotak = (judul, baris) =>
  `╭━━━━〔 ✦ *${judul}* ✦ 〕━━━━╮\n┃\n${baris.map((b) => (b ? `┃ ${b}` : '┃')).join('\n')}\n┃\n╰━━━━━━━━━━━━━━━━━━━━━━╯`

const tampil = {
  bantuan: (p) =>
    kotak('J A D I B O T', [
      '🤖 Jadikan nomormu bot sendiri!',
      '',
      '➤ *Cara pakai*',
      `  ${p}jadibot 62xxxxxxxxxx`,
      '',
      '➤ *Contoh*',
      `  ${p}jadibot 6281234567890`,
      '',
      '➤ *Perintah lain*',
      `  ${p}stopjadibot  ⟶ matikan jadibot`,
      '',
      '✧ Gunakan nomor yang aktif di WhatsApp',
    ]),
  proses: (n) =>
    kotak('J A D I B O T', ['⏳ Menyiapkan kode pairing...', `📱 Nomor : +${n}`, '', '✧ Mohon tunggu sebentar']),
  kode: (kode, n) =>
    kotak('K O D E  P A I R I N G', [
      `📱 Nomor : +${n}`,
      '',
      `🔑 *${kode?.match(/.{1,4}/g)?.join('-') || kode}*`,
      '',
      '➤ *Cara menautkan*',
      '  1. Buka WhatsApp di HP nomor tsb',
      '  2. Perangkat tertaut ➜ Tautkan perangkat',
      '  3. Pilih _Tautkan dengan nomor telepon_',
      '  4. Masukkan kode di atas',
      '',
      '⏱ Berlaku ±2 menit',
      '🔒 Jangan bagikan kode ini ke siapa pun',
    ]),
  sukses: (n, p) =>
    kotak('B E R H A S I L', [
      '✅ Jadibot aktif!',
      `📱 Nomor : +${n}`,
      '',
      `➤ Ketik *${p}menu* untuk melihat fitur`,
      `➤ Ketik *${p}stopjadibot* untuk berhenti`,
      '',
      '✧ Terima kasih sudah memakai bot ini',
    ]),
  gagal: (alasan) => kotak('G A G A L', [`❌ ${alasan}`, '', '✧ Silakan coba lagi nanti']),
}

// ---------- Inti sesi ----------
async function sambung(nomor, cb = {}) {
  const { state, saveCreds } = await useMultiFileAuthState(path.join(folder, nomor))
  const { version } = await fetchLatestBaileysVersion()
  const perluPairing = !state.creds.registered

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    shouldSyncHistoryMessage: () => false,
  })

  const e = { sock, tersambung: false, dihentikan: false, timer: null, mulai: Date.now() }
  aktif.set(nomor, e)

  globalThis.pasangPesanBot?.(sock, { jadibot: true })
  sock.ev.on('creds.update', saveCreds)

  if (perluPairing) {
    e.timer = setTimeout(() => {
      if (!e.tersambung && !e.dihentikan) {
        cb.onGagal?.('Kode pairing kedaluwarsa.')
        hentikanJadibot(nomor, { keluar: false })
      }
    }, WAKTU_PAIRING)
  }

  let sudahMinta = false
  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (e.dihentikan) return

    if (qr && perluPairing && !sudahMinta) {
      sudahMinta = true
      try {
        const kode = await sock.requestPairingCode(nomor)
        await cb.onKode?.(kode)
      } catch (err) {
        sudahMinta = false
        cb.onGagal?.(`Gagal meminta kode: ${err.message}`)
        hentikanJadibot(nomor, { keluar: false })
      }
    }

    if (connection === 'open') {
      e.tersambung = true
      clearTimeout(e.timer)
      console.log(`${new Date().toLocaleTimeString('id-ID')} ✔ Jadibot +${nomor} terhubung`)
      if (perluPairing || cb.onSukses) {
        const fn = cb.onSukses
        cb.onSukses = null
        fn?.()
      }
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      clearTimeout(e.timer)

      if (code === DisconnectReason.loggedOut) {
        e.dihentikan = true
        aktif.delete(nomor)
        fs.rmSync(path.join(folder, nomor), { recursive: true, force: true })
        cb.onKeluar?.()
        return
      }
      if (!state.creds.registered && code !== DisconnectReason.restartRequired) {
        cb.onGagal?.('Pairing tidak berhasil.')
        hentikanJadibot(nomor, { keluar: false })
        return
      }
      if (code === DisconnectReason.connectionReplaced) {
        hentikanJadibot(nomor, { hapus: false, keluar: false })
        return
      }

      e.dihentikan = true
      aktif.delete(nomor)
      try {
        sock.ev.removeAllListeners()
      } catch {}
      setTimeout(() => sambung(nomor, cb).catch(() => {}), 3000)
    }
  })
}

export async function hentikanJadibot(nomor, { hapus = true, keluar = true } = {}) {
  const e = aktif.get(nomor)
  if (e) {
    e.dihentikan = true
    clearTimeout(e.timer)
    try {
      if (keluar && e.tersambung) await e.sock.logout()
      else e.sock.end(undefined)
    } catch {
      try {
        e.sock.end(undefined)
      } catch {}
    }
    try {
      e.sock.ev.removeAllListeners()
    } catch {}
    aktif.delete(nomor)
  }
  if (hapus) fs.rmSync(path.join(folder, nomor), { recursive: true, force: true })
  return !!e
}

export async function muatUlangJadibot() {
  if (!fs.existsSync(folder)) return
  const daftar = fs
    .readdirSync(folder)
    .filter((n) => valid(n) && fs.existsSync(path.join(folder, n, 'creds.json')))
  for (const nomor of daftar) {
    if (aktif.has(nomor)) continue
    sambung(nomor).catch((err) => console.log(`✖ Jadibot +${nomor} gagal dimuat: ${err.message}`))
    await new Promise((r) => setTimeout(r, 3000))
  }
  if (daftar.length) console.log(`${new Date().toLocaleTimeString('id-ID')} ● ${daftar.length} jadibot dimuat ulang`)
}

// ---------- Perintah ----------
async function perintahJadibot(sock, m) {
  const p = config.prefix
  if (m.isJadibot) return m.balas(tampil.gagal('Fitur ini hanya bisa dipakai di bot utama.'))
  if (!m.args[0]) return m.balas(tampil.bantuan(p))

  const nomor = rapikan(m.args[0])
  if (!valid(nomor)) return m.balas(tampil.gagal(`Nomor tidak valid.\nContoh: ${p}jadibot 6281234567890`))
  if (nomor === nomorDari(utama()?.user?.id)) return m.balas(tampil.gagal('Itu nomor bot utama.'))
  if (aktif.has(nomor)) return m.balas(tampil.gagal(`+${nomor} sudah menjadi jadibot.\nKetik ${p}stopjadibot untuk mematikan.`))
  if (aktif.size >= MAKS) return m.balas(tampil.gagal(`Slot jadibot penuh (${MAKS}).`))

  const sisa = JEDA_USER - (Date.now() - (jedaUser.get(m.sender) || 0))
  if (!m.isOwner && sisa > 0) return m.balas(tampil.gagal(`Tunggu ${Math.ceil(sisa / 1000)} detik sebelum meminta lagi.`))
  jedaUser.set(m.sender, Date.now())

  const kirim = (teks) => utama()?.sendMessage(m.pmJid, { text: teks }).catch(() => {})
  m.react('⏳')
  await m.balas(tampil.proses(nomor))

  try {
    await sambung(nomor, {
      onKode: async (kode) => {
        await kirim(tampil.kode(kode, nomor))
        if (m.isGroup) await m.balas('📩 Kode pairing sudah dikirim ke chat pribadimu.')
        m.react('🔑')
      },
      onSukses: () => {
        kirim(tampil.sukses(nomor, p))
        m.react('✅')
      },
      onGagal: (alasan) => {
        kirim(tampil.gagal(alasan))
        m.react('❌')
      },
      onKeluar: () => kirim(tampil.gagal(`Perangkat tertaut dilepas. Jadibot +${nomor} dimatikan.`)),
    })
  } catch (err) {
    await hentikanJadibot(nomor, { keluar: false })
    await m.balas(tampil.gagal(`Terjadi kesalahan: ${err.message}`))
  }
}

async function perintahStop(sock, m) {
  if (m.isJadibot) return m.balas(tampil.gagal('Gunakan perintah ini dari bot utama.'))
  const nomor = rapikan(m.args[0]) || nomorDari(m.pmJid)
  const miliknya = [...(m.ids || []), nomorDari(m.pmJid)].includes(nomor)
  if (!m.isOwner && !miliknya) return m.balas(tampil.gagal('Kamu hanya bisa mematikan jadibot nomormu sendiri.'))
  const ada = await hentikanJadibot(nomor)
  await m.balas(
    ada
      ? kotak('J A D I B O T', [`🛑 Jadibot +${nomor} dimatikan.`, '', '✧ Sesi sudah dihapus'])
      : tampil.gagal(`Tidak ada jadibot aktif untuk +${nomor}.`)
  )
}

async function perintahList(sock, m) {
  if (!aktif.size) return m.balas(kotak('L I S T  J A D I B O T', ['📭 Belum ada jadibot aktif.']))
  const baris = [...aktif].map(
    ([n, e], i) => `${i + 1}. +${n}\n   ${e.tersambung ? '🟢 online' : '🟡 menunggu'} • ${durasi(Date.now() - e.mulai)}`
  )
  await m.balas(kotak('L I S T  J A D I B O T', [`👥 Aktif : ${aktif.size}/${MAKS}`, '', ...baris]))
}

export function daftarkanPerintahJadibot(commands) {
  commands.set('jadibot', { name: 'jadibot', owner: false, run: perintahJadibot })
  commands.set('stopjadibot', { name: 'stopjadibot', owner: false, run: perintahStop })
  commands.set('listjadibot', { name: 'listjadibot', owner: true, run: perintahList })
}