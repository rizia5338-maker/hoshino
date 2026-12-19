import { downloadMediaMessage } from '@whiskeysockets/baileys'
import { execFile } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import pino from 'pino'

export const ffmpeg = (args) =>
  new Promise((res, rej) => {
    execFile('ffmpeg', args, { timeout: 90000 }, (e, so, se) => {
      if (!e) return res()
      if (e.code === 'ENOENT') return rej(new Error('ffmpeg belum terpasang. Jalankan: pkg install ffmpeg'))
      rej(new Error((se || e.message).trim().split('\n').slice(-2).join(' ')))
    })
  })

// true = ada suara, false = tidak ada suara, null = tidak bisa dicek (ffprobe tidak ada)
export const adaAudio = (file) =>
  new Promise((res) => {
    execFile(
      'ffprobe',
      ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file],
      { timeout: 30000 },
      (e, so) => (e ? res(null) : res(so.trim().length > 0))
    )
  })

export const buatDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bot-'))
export const hapusDir = (d) => fs.rmSync(d, { recursive: true, force: true })

const kunci = { image: 'imageMessage', video: 'videoMessage', audio: 'audioMessage', sticker: 'stickerMessage' }

// Buka pembungkus pesan (sekali lihat, pesan sementara, dokumen berketerangan)
const buka = (msg) => {
  let x = msg
  for (let i = 0; i < 4 && x; i++) {
    const n =
      x.ephemeralMessage?.message ||
      x.viewOnceMessage?.message ||
      x.viewOnceMessageV2?.message ||
      x.viewOnceMessageV2Extension?.message ||
      x.documentWithCaptionMessage?.message
    if (!n) break
    x = n
  }
  return x
}

// Cari media di pesan ini atau di pesan yang di-reply. Hasil: { tipe, target, gif } atau null
export const cariMedia = (m, tipeBoleh) => {
  const msg = buka(m.raw.message) || {}
  const quoted = buka(msg.extendedTextMessage?.contextInfo?.quotedMessage)
  for (const tipe of tipeBoleh) {
    if (msg[kunci[tipe]]) return { tipe, target: m.raw, gif: !!msg[kunci[tipe]].gifPlayback }
    if (quoted?.[kunci[tipe]]) {
      return { tipe, target: { key: m.raw.key, message: quoted }, gif: !!quoted[kunci[tipe]].gifPlayback }
    }
  }
  return null
}

export const unduh = (sock, target) =>
  downloadMediaMessage(target, 'buffer', {}, { logger: pino({ level: 'silent' }), reuploadRequest: sock.updateMediaMessage })