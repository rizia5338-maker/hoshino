import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers } from '@whiskeysockets/baileys'
import pino from 'pino'
import fs from 'fs'

const NOMOR = '6283139644668' // ganti nomor bot, tanpa + atau spasi

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('session')
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: Browsers.ubuntu('Chrome'),
  })
  sock.ev.on('creds.update', saveCreds)

  const perlu = !sock.authState.creds.registered
  let minta = false

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr && perlu && !minta) {
      minta = true
      try {
        const kode = await sock.requestPairingCode(NOMOR)
        console.log('KODE PAIRING:', kode)
      } catch (e) {
        minta = false
        console.log('Gagal minta kode:', e.message)
      }
    }
    if (connection === 'open') console.log('TERHUBUNG!')
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      console.log('Terputus, kode:', code)
      if (code === DisconnectReason.loggedOut) {
        fs.rmSync('session', { recursive: true, force: true })
      }
      setTimeout(start, 3000)
    }
  })
}
start()

