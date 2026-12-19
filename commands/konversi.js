import fs from 'fs'
import path from 'path'
import { ffmpeg, adaAudio, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'
import { config } from '../config.js'

const P = config.prefix
const ok = (f) => fs.existsSync(f) && fs.statSync(f).size >= 500

export default [
  {
    name: 'tomp3',
    cat: 'media',
    desc: 'Ubah video atau voice note jadi MP3 (reply medianya)',
    run: async (sock, m) => {
      const media = cariMedia(m, ['video', 'audio'])
      if (!media) return m.balas(`Reply video atau voice note dengan *${P}tomp3*`)

      await m.balas('⏳ Mengubah ke MP3...')
      const dir = buatDir()
      try {
        const masuk = path.join(dir, 'masuk.bin')
        fs.writeFileSync(masuk, await unduh(sock, media.target))
        if ((await adaAudio(masuk)) === false) return await m.balas('🔇 Media ini tidak punya suara.')

        const mp3 = path.join(dir, 'hasil.mp3')
        const m4a = path.join(dir, 'hasil.m4a')
        let file = mp3
        let mimetype = 'audio/mpeg'
        try {
          await ffmpeg(['-y', '-t', '600', '-i', masuk, '-vn', '-map', '0:a:0', '-c:a', 'libmp3lame', '-q:a', '4', mp3])
          if (!ok(mp3)) throw new Error('kosong')
        } catch {
          await ffmpeg(['-y', '-t', '600', '-i', masuk, '-vn', '-map', '0:a:0', '-c:a', 'aac', '-b:a', '128k', m4a])
          file = m4a
          mimetype = 'audio/mp4'
        }
        if (!ok(file)) return await m.balas('Hasil kosong, coba media lain.')
        await sock.sendMessage(m.chat, { audio: fs.readFileSync(file), mimetype }, { quoted: m.raw })
      } catch (e) {
        await m.balas(`Gagal mengubah: ${e.message}`.slice(0, 400))
      } finally {
        hapusDir(dir)
      }
    },
  },
  {
    name: 'tovn',
    cat: 'media',
    desc: 'Ubah audio/MP3 jadi voice note (reply audionya)',
    run: async (sock, m) => {
      const media = cariMedia(m, ['audio', 'video'])
      if (!media) return m.balas(`Reply audio atau MP3 dengan *${P}tovn*`)

      await m.balas('⏳ Mengubah ke voice note...')
      const dir = buatDir()
      try {
        const masuk = path.join(dir, 'masuk.bin')
        fs.writeFileSync(masuk, await unduh(sock, media.target))
        if ((await adaAudio(masuk)) === false) return await m.balas('🔇 Media ini tidak punya suara.')

        const ogg = path.join(dir, 'vn.ogg')
        await ffmpeg(['-y', '-t', '300', '-i', masuk, '-vn', '-map', '0:a:0', '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000', ogg])
        if (!ok(ogg)) throw new Error('hasil kosong')
        await sock.sendMessage(m.chat, { audio: fs.readFileSync(ogg), mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m.raw })
      } catch (e) {
        await m.balas(`Gagal mengubah: ${e.message}`.slice(0, 400))
      } finally {
        hapusDir(dir)
      }
    },
  },
]