import fs from 'fs'
import path from 'path'
import { ffmpeg, adaAudio, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'
import { config } from '../config.js'

const P = config.prefix
const MAKS_DETIK = 60
const ok = (f) => fs.existsSync(f) && fs.statSync(f).size >= 1000

// "25" = 25 detik, "1:05" = 65 detik, "0:01:05" = 65 detik
const waktu = (s = '') => {
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(s)) return null
  return s.split(':').reduce((jumlah, x) => jumlah * 60 + Number(x), 0)
}

export default {
  name: 'potong',
  cat: 'media',
  desc: `Potong video/audio (.potong 0:10 0:25), reply medianya, maks ${MAKS_DETIK} detik`,
  run: async (sock, m) => {
    const mulai = waktu(m.args[0])
    const akhir = waktu(m.args[1])
    if (mulai === null || akhir === null) {
      return m.balas(`Reply video atau audio dengan:\n*${P}potong <mulai> <selesai>*\n\nContoh:\n${P}potong 0:10 0:25\n${P}potong 5 20`)
    }
    if (akhir <= mulai) return m.balas('Waktu selesai harus lebih besar dari waktu mulai.')
    const durasi = akhir - mulai
    if (durasi > MAKS_DETIK) return m.balas(`Potongan maksimal ${MAKS_DETIK} detik. Permintaanmu ${Math.round(durasi)} detik.`)

    const media = cariMedia(m, ['video', 'audio'])
    if (!media) return m.balas(`Reply video atau audio dengan *${P}potong 0:10 0:25*`)

    await m.balas('✂️ Memotong...')
    const dir = buatDir()
    try {
      const masuk = path.join(dir, 'masuk.bin')
      fs.writeFileSync(masuk, await unduh(sock, media.target))
      const dasar = ['-y', '-ss', String(mulai), '-t', String(durasi), '-i', masuk]

      if (media.tipe === 'video') {
        const keluar = path.join(dir, 'potong.mp4')
        try {
          await ffmpeg([...dasar, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', keluar])
        } catch {
          await ffmpeg([...dasar, '-c:v', 'mpeg4', '-q:v', '6', '-c:a', 'aac', '-b:a', '96k', keluar])
        }
        if (!ok(keluar)) return await m.balas('Hasil kosong. Pastikan waktu mulai tidak melebihi durasi video.')
        return await sock.sendMessage(m.chat, { video: fs.readFileSync(keluar), caption: `✂️ ${m.args[0]} - ${m.args[1]}` }, { quoted: m.raw })
      }

      if ((await adaAudio(masuk)) === false) return await m.balas('🔇 Media ini tidak punya suara.')
      const mp3 = path.join(dir, 'potong.mp3')
      const m4a = path.join(dir, 'potong.m4a')
      let file = mp3
      let mimetype = 'audio/mpeg'
      try {
        await ffmpeg([...dasar, '-vn', '-c:a', 'libmp3lame', '-q:a', '4', mp3])
        if (!ok(mp3)) throw new Error('kosong')
      } catch {
        await ffmpeg([...dasar, '-vn', '-c:a', 'aac', '-b:a', '128k', m4a])
        file = m4a
        mimetype = 'audio/mp4'
      }
      if (!ok(file)) return await m.balas('Hasil kosong. Pastikan waktu mulai tidak melebihi durasi audio.')
      await sock.sendMessage(m.chat, { audio: fs.readFileSync(file), mimetype }, { quoted: m.raw })
    } catch (e) {
      await m.balas(`Gagal memotong: ${e.message}`.slice(0, 400))
    } finally {
      hapusDir(dir)
    }
  },
}