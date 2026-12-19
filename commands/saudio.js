import fs from 'fs'
import path from 'path'
import os from 'os'
import crypto from 'crypto'

import { sendSoundSticker } from 'wa-sound-sticker'
import { cariMedia, unduh } from '../lib/media.js'

const DURASI_MAKS = 10

export default {
  name: 'saudio',
  cat: 'media',
  desc: 'Ubah video menjadi Sound Sticker WhatsApp',

  run: async (sock, m) => {
    const media = cariMedia(m, ['video'])

    if (!media || media.tipe !== 'video') {
      return m.balas(
        'Kirim video dengan caption .saudio atau reply video dengan .saudio.'
      )
    }

    const id = crypto.randomBytes(8).toString('hex')
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hoshino-saudio-'))
    const file = path.join(dir, `${id}.mp4`)

    try {
      await m.react('⏳')

      const buffer = await unduh(sock, media.target)
      if (!buffer || !buffer.length) {
        throw new Error('Video gagal diunduh.')
      }

      fs.writeFileSync(file, buffer)

      const hasil = await sendSoundSticker(sock, m.chat, {
        filePath: file,
        useVideoAudio: true,
        maxDurationSec: DURASI_MAKS,
        emojis: ['🔊'],
        packName: 'Hoshino Sound Sticker',
        publisher: 'Hoshino Bot',
        fit: 'contain',
        quoted: m.raw,
      })

      if (!hasil.hasAudio) {
        throw new Error('Audio tidak berhasil dimasukkan ke stiker.')
      }

      await m.react('✅')
    } catch (e) {
      console.error('[SAUDIO]', e)

      await m.react('❌')
      await m.balas(
        `Gagal membuat Sound Sticker: ${e.message || 'Kesalahan tidak diketahui'}`
      )
    } finally {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  },
}
