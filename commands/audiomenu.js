import fs from 'fs'
import path from 'path'
import { ffmpeg, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'
import { db, simpanDB } from '../lib/db.js'
import { dirMedia, fileMp3, fileM4a, audioAda, audioAktif, kirimAudioMenu } from '../lib/audiomenu.js'
import { config } from '../config.js'

const P = config.prefix
const MAKS_DETIK = 3600
const ok = (f) => fs.existsSync(f) && fs.statSync(f).size >= 1000

const status = () =>
  `🎵 *AUDIO MENU*\n\n` +
  `Status : ${audioAktif() ? 'ON ✅' : 'OFF ⛔'}\n` +
  `Audio  : ${audioAda() ? 'sudah ada' : 'belum ada'}\n\n` +
  `▸ Reply audio/voice note/video dengan *${P}audiomenu* untuk memasang\n` +
  `▸ ${P}audiomenu on / off\n▸ ${P}audiomenu tes\n▸ ${P}audiomenu hapus\n\n` +
  `_Audio dikirim setelah ${P}menu dan ${P}allmenu. Diambil maksimal ${MAKS_DETIK} detik pertama._`

export default {
  name: 'audiomenu',
  cat: 'owner',
  owner: true,
  desc: 'Atur audio yang diputar setelah .menu dan .allmenu (reply audio/video dengan .audiomenu)',
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()

    if (sub === 'on' || sub === 'off') {
      db.settings.audioMenu = sub === 'on'
      simpanDB()
      return m.balas(`✅ Audio menu *${sub.toUpperCase()}*${sub === 'on' && !audioAda() ? '\n\n⚠️ Belum ada audio. Reply audio dengan .audiomenu untuk memasang.' : ''}`)
    }

    if (sub === 'hapus') {
      if (!audioAda()) return m.balas('Belum ada audio menu.')
      for (const f of [fileMp3, fileM4a]) fs.rmSync(f, { force: true })
      return m.balas('🗑️ Audio menu dihapus.')
    }

    if (sub === 'tes') {
      if (!audioAda()) return m.balas('Belum ada audio menu. Reply audio dengan .audiomenu untuk memasang.')
      const berhasil = await kirimAudioMenu(sock, m, true)
      if (!berhasil) await m.balas('Gagal mengirim audio, lihat terminal bot.')
      return
    }

    // Pasang audio baru dari media yang di-reply
    const media = cariMedia(m, ['audio', 'video'])
    if (!media) return m.balas(status())

    await m.balas('⏳ Memproses audio...')
    const dir = buatDir()
    try {
      const masuk = path.join(dir, 'masuk.bin')
      fs.writeFileSync(masuk, await unduh(sock, media.target))

      const mp3 = path.join(dir, 'a.mp3')
      const m4a = path.join(dir, 'a.m4a')
      let hasil = mp3
      let tujuan = fileMp3
      try {
        await ffmpeg(['-y', '-t', String(MAKS_DETIK), '-i', masuk, '-vn', '-map', '0:a:0', '-c:a', 'libmp3lame', '-q:a', '4', mp3])
        if (!ok(mp3)) throw new Error('kosong')
      } catch {
        // Cadangan kalau encoder MP3 tidak ada di ffmpeg Termux
        await ffmpeg(['-y', '-t', String(MAKS_DETIK), '-i', masuk, '-vn', '-map', '0:a:0', '-c:a', 'aac', '-b:a', '128k', m4a])
        hasil = m4a
        tujuan = fileM4a
      }
      if (!ok(hasil)) return await m.balas('🔇 Media itu tidak punya suara yang bisa diambil.')

      fs.mkdirSync(dirMedia, { recursive: true })
      for (const f of [fileMp3, fileM4a]) fs.rmSync(f, { force: true })
      fs.copyFileSync(hasil, tujuan)
      db.settings.audioMenu = true
      simpanDB()

      await m.balas(`✅ Audio menu dipasang dan *ON*.\nSekarang diputar setelah ${P}menu dan ${P}allmenu.`)
      await kirimAudioMenu(sock, m, true)
    } catch (e) {
      await m.balas(`Gagal memasang audio: ${e.message}`.slice(0, 400))
    } finally {
      hapusDir(dir)
    }
  },
}