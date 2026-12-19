import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import fs from 'fs'
import { config } from './config.js'
import { db } from './lib/db.js'
import { muatPerintah, commands, hooks, hooksSemua, hooksGrup, hooksPanggilan } from './lib/loader.js'
import { tanya, bersihkanNomor, nomorDari } from './lib/util.js'
import { tambahXP } from './lib/level.js'
import { catatStatus } from './lib/statusstore.js'
import { pasangFitur } from './lib/fitur-tambahan.js'
import { pasangAutoSW } from './lib/autosw.js'
import { daftarkanPerintahJadibot, muatUlangJadibot } from './lib/jadibot.js'

// Audio menu bersifat opsional: kalau lib/audiomenu.js belum ada, bot tetap jalan
let kirimAudioMenu = async () => {}
try {
  ;({ kirimAudioMenu } = await import('./lib/audiomenu.js'))
} catch {}

const logger = pino({ level: 'silent' })
const log = (icon, msg) => console.log(`${new Date().toLocaleTimeString('id-ID')} ${icon} ${msg}`)

// Owner utama tambahan dari config.owner (boleh satu nomor atau beberapa dipisah koma)
const ownerConfig = [].concat(config.owner || [])
  .flatMap((x) => String(x).split(','))
  .map((x) => x.replace(/[^0-9]/g, ''))
  .filter(Boolean)

let nomorBot = process.env.BOT_NUMBER ? bersihkanNomor(process.env.BOT_NUMBER) : null
const terakhir = new Map() // jeda perintah: sender -> waktu perintah terakhir
const dikirimBot = new Set() // ID pesan yang dikirim bot sendiri (supaya tidak terbaca ulang)

// Catat ID setiap pesan yang dikirim bot
function catatKirim(sock) {
  const kirimAsli = sock.sendMessage.bind(sock)
  sock.sendMessage = async (...a) => {
    const r = await kirimAsli(...a)
    if (r?.key?.id) {
      dikirimBot.add(r.key.id)
      if (dikirimBot.size > 1000) dikirimBot.delete(dikirimBot.values().next().value)
    }
    return r
  }
}

// ---------- Pesan masuk ----------
// Dipakai bot utama DAN jadibot. opsi.jadibot = true → pemilik nomor jadibot
// diperlakukan sebagai user biasa (tidak dapat hak owner bot utama).
function pasangPesan(sock, opsi = {}) {
  const jadibot = !!opsi.jadibot
  catatKirim(sock)

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const raw of messages) {
      try {
        if (!raw.message) continue
        const chat = raw.key.remoteJid
        if (chat === 'status@broadcast') {
          if (!jadibot) catatStatus(raw)
          continue
        }

        const msg = raw.message
            const pilihanMenu =
              msg.listResponseMessage?.singleSelectReply?.selectedRowId || ''

            const teks =
              msg.conversation ||
              msg.extendedTextMessage?.text ||
              msg.imageMessage?.caption ||
              msg.videoMessage?.caption ||
              (pilihanMenu.startsWith('svip:')
                ? `${config.prefix}svip ${pilihanMenu.slice(5).replaceAll(':', ' ')}`
                : '')
        if (!teks) continue

        const dariBot = !!raw.key.fromMe

        // Pesan dari nomor bot sendiri (diketik owner di HP)
        if (dariBot) {
          const id = raw.key.id || ''
          if (dikirimBot.has(id)) continue // balasan bot sendiri
          if (!teks.startsWith(config.prefix)) {
            // Tanpa titik hanya dianggap jawaban game: harus teks polos satu baris
            if (id.startsWith('3EB0') || id.startsWith('BAE5')) continue
            if (teks.includes('\n') || !/^[\p{L}\p{N}]/u.test(teks)) continue
          }
        }

        const sender = raw.key.participant || chat
        const idBotSendiri = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)

        // Semua ID yang mungkin dimiliki pengirim (nomor telepon & ID @lid)
        const idKandidat = dariBot
          ? idBotSendiri
          : [sender, raw.key.participantAlt, raw.key.remoteJidAlt].filter(Boolean).map(nomorDari).filter(Boolean)

        // JID nomor telepon pengirim (untuk kirim PM)
        const pmJid = dariBot
          ? `${idBotSendiri[0]}@s.whatsapp.net`
          : [raw.key.participantAlt, raw.key.remoteJidAlt, sender].find((j) => j && j.endsWith('@s.whatsapp.net')) || sender

        // Jadibot: nomor jadibot sendiri TIDAK otomatis jadi owner
        const daftarUtama = [...(jadibot ? [] : idBotSendiri), ...(config.ownerExtra || []), ...ownerConfig]
        const daftarOwner = [...daftarUtama, ...(db.settings.owners || [])]
        const isUtama = (!jadibot && dariBot) || idKandidat.some((i) => daftarUtama.includes(i))
        const isOwner = isUtama || idKandidat.some((i) => daftarOwner.includes(i))
        const isGroup = chat.endsWith('@g.us')

        // ----- Cek mode -----
        const mode = db.settings.mode
        if (!isOwner) {
          if (mode === 'private') continue
          if (mode === 'group' && !isGroup) continue
        }

        const m = {
          chat,
          raw,
          teks,
          args: [],
          ids: idKandidat,
          pmJid,
          sender: dariBot ? `${idBotSendiri[0]}@s.whatsapp.net` : sender,
          nama: dariBot && !jadibot ? 'Owner' : raw.pushName || 'Kak',
          isOwner,
          isUtama,
          isGroup,
          isJadibot: jadibot,
          balas: (t) => sock.sendMessage(chat, { text: t }, { quoted: raw }),
          react: (e) => sock.sendMessage(chat, { react: { text: e, key: raw.key } }).catch(() => {}),
        }

        // Hook untuk semua pesan (antispam, .nyerah game, ban). true = pesan sudah ditangani.
        let selesai = false
        for (const h of hooksSemua) {
          try {
            if (await h(sock, m)) {
              selesai = true
              break
            }
          } catch (e) {
            log('✖', `Error hook: ${e.message}`)
          }
        }
        if (selesai) continue

        // Pesan tanpa prefix → diteruskan ke fitur yang menunggu jawaban (game, catur, lanjutan obrolan AI)
        if (!teks.startsWith(config.prefix)) {
          for (const h of hooks) {
            if (await h(sock, m)) break
          }
          continue
        }

        const [nama, ...args] = teks.slice(config.prefix.length).trim().split(/\s+/)
        const cmd = commands.get(nama.toLowerCase())
        if (!cmd) continue
        if (cmd.owner && !isOwner) {
          await m.balas('⛔ Perintah ini hanya untuk owner.\nCek ID-mu dengan .myid')
          continue
        }

        // jeda 1,5 detik antar perintah (owner dikecualikan)
        const sekarang = Date.now()
        if (!isOwner && sekarang - (terakhir.get(m.sender) || 0) < 1500) continue
        terakhir.set(m.sender, sekarang)

        m.args = args
        await cmd.run(sock, m)
        if (cmd.name === 'menu' || cmd.name === 'allmenu') await kirimAudioMenu(sock, m).catch(() => {})
        await tambahXP(sock, m, cmd) // XP dari pemakaian fitur
      } catch (e) {
        log('✖', `Error perintah: ${e.message}`)
      }
    }
  })
}

// Dipakai lib/jadibot.js untuk memasang handler yang sama ke socket jadibot
globalThis.pasangPesanBot = pasangPesan

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState(config.sessionDir)
  const { version } = await fetchLatestBaileysVersion()
  log('●', `Versi WA: ${version.join('.')}`)

  const perluPairing = !state.creds.registered
  if (perluPairing && !nomorBot) {
    nomorBot = bersihkanNomor(await tanya('Masukkan nomor bot (contoh 6281234567890): '))
  }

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
  pasangFitur(sock)
  pasangAutoSW(sock)
  globalThis.sockAktif = sock

  sock.ev.on('creds.update', saveCreds)

  let sudahMinta = false

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update

    if (qr && perluPairing && !sudahMinta) {
      sudahMinta = true
      try {
        const kode = await sock.requestPairingCode(nomorBot)
        log('🔑', `Kode pairing: ${kode?.match(/.{1,4}/g)?.join('-') || kode}`)
        log('●', 'WhatsApp → Perangkat tertaut → Tautkan dengan nomor telepon.')
      } catch (e) {
        sudahMinta = false
        log('✖', `Gagal minta kode pairing: ${e.message}`)
      }
    }

    if (connection === 'connecting') log('●', 'Menghubungkan ke WhatsApp...')
    if (connection === 'open') {
      log('✔', `Terhubung sebagai ${nomorDari(sock.user?.id) || 'bot'} | Mode: ${db.settings.mode}`)
    }

    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      log('✖', `Koneksi terputus (kode ${code ?? 'tidak diketahui'})`)

      if (code === DisconnectReason.loggedOut) {
        log('✖', 'Sesi logout. Menghapus folder session...')
        fs.rmSync(config.sessionDir, { recursive: true, force: true })
        nomorBot = null
        setTimeout(start, 2000)
      } else if (code === DisconnectReason.connectionReplaced) {
        log('✖', 'Sesi dipakai di tempat lain. Hentikan proses bot yang ganda.')
        process.exit(1)
      } else {
        log('●', 'Mencoba menyambung ulang...')
        setTimeout(start, 3000)
      }
    }
  })

  // ---------- Anggota masuk/keluar grup (welcome, goodbye) ----------
  sock.ev.on('group-participants.update', async (ev) => {
    for (const h of hooksGrup) {
      try {
        await h(sock, ev)
      } catch (e) {
        log('✖', `Error event grup: ${e.message}`)
      }
    }
  })

  // ---------- Panggilan masuk (anticall) ----------
  sock.ev.on('call', async (calls) => {
    for (const h of hooksPanggilan) {
      try {
        await h(sock, calls)
      } catch (e) {
        log('✖', `Error panggilan: ${e.message}`)
      }
    }
  })

  // ---------- Pesan masuk ----------
  pasangPesan(sock)
}

process.on('unhandledRejection', (e) => log('✖', `Unhandled: ${e?.message || e}`))
process.on('uncaughtException', (e) => log('✖', `Exception: ${e?.message || e}`))

log('✦', `${config.namaBot} • WhatsApp Bot • Modular v2.0`)
const jumlah = await muatPerintah()
daftarkanPerintahJadibot(commands) // .jadibot, .stopjadibot, .listjadibot
log('●', `${jumlah} perintah dimuat`)

// Catatan: hapus baris ini kalau file aslimu sudah memanggil start() sendiri
await start()
muatUlangJadibot() // jalankan lagi jadibot yang sesinya tersimpan