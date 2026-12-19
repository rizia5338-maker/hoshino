import fs from 'fs'
import path from 'path'
import { ffmpeg, adaAudio, buatDir, hapusDir, cariMedia, unduh } from '../lib/media.js'
import { config } from '../config.js'

const P = config.prefix

// f = filter ffmpeg
const efek = {
  chipmunk: { nama: 'Chipmunk 🐿️', f: 'aresample=44100,asetrate=44100*1.6,aresample=44100,atempo=0.625' },
  berat: { nama: 'Suara Berat 👹', f: 'aresample=44100,asetrate=44100*0.75,aresample=44100,atempo=1.3333' },
  robot: {
    nama: 'Robot 🤖',
    f: "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75",
  },
  nightcore: { nama: 'Nightcore ⚡', f: 'aresample=44100,asetrate=44100*1.25,aresample=44100' },
  echo: { nama: 'Echo 🏔️', f: 'aecho=0.8:0.88:60|600:0.4|0.3' },
  bass: { nama: 'Bass Boost 🔊', f: 'bass=g=18,volume=0.8' },
  telepon: { nama: 'Telepon Lama ☎️', f: 'highpass=f=400,lowpass=f=3000,volume=1.5' },
  balik: { nama: 'Diputar Terbalik 🔄', f: 'areverse' },
}

const bantuan =
  `╭─〔 🎙️ UBAH SUARA 〕\n` +
  `│ Reply voice note / audio / video\n` +
  `│ dengan *${P}ubahsuara <efek>*\n│\n` +
  Object.entries(efek).map(([k, e]) => `│ ▸ ${k} — ${e.nama}`).join('\n') +
  `\n│\n│ Contoh: *${P}ubahsuara chipmunk*\n│ Maks 2 menit.\n╰──────────────`

const ubah = async (sock, m) => {
  const pilih = (m.args[0] || '').toLowerCase()
  const e = efek[pilih]
  if (!e) return m.balas(bantuan)

  const media = cariMedia(m, ['audio', 'video'])
  if (!media) return m.balas(`Reply voice note, audio, atau video dengan *${P}ubahsuara ${pilih}*`)
  if (media.gif) return m.balas('🔇 GIF tidak punya suara.')

  await m.balas(`⏳ Mengubah suara jadi ${e.nama}...`)
  const dir = buatDir()
  try {
    const masuk = path.join(dir, 'masuk.bin')
    fs.writeFileSync(masuk, await unduh(sock, media.target))
    if ((await adaAudio(masuk)) === false) return await m.balas('🔇 Media ini tidak punya suara.')

    const ogg = path.join(dir, 'hasil.ogg')
    const mp3 = path.join(dir, 'hasil.mp3')
    const dasar = ['-y', '-t', '120', '-i', masuk, '-vn', '-map', '0:a:0', '-af', e.f]

    try {
      // Utama: voice note (opus)
      await ffmpeg([...dasar, '-c:a', 'libopus', '-b:a', '48k', '-ac', '1', '-ar', '48000', ogg])
      if (!fs.existsSync(ogg) || fs.statSync(ogg).size < 500) throw new Error('hasil kosong')
      await sock.sendMessage(
        m.chat,
        { audio: fs.readFileSync(ogg), mimetype: 'audio/ogg; codecs=opus', ptt: true },
        { quoted: m.raw }
      )
    } catch {
      // Cadangan: MP3 biasa
      await ffmpeg([...dasar, '-c:a', 'libmp3lame', '-q:a', '4', mp3])
      if (!fs.existsSync(mp3) || fs.statSync(mp3).size < 500) throw new Error('hasil kosong')
      await sock.sendMessage(m.chat, { audio: fs.readFileSync(mp3), mimetype: 'audio/mpeg' }, { quoted: m.raw })
    }
  } catch (err) {
    await m.balas(`Gagal mengubah suara: ${err.message}`.slice(0, 400))
  } finally {
    hapusDir(dir)
  }
}

export default [
  {
    name: 'ubahsuara',
    cat: 'media',
    desc: 'Ubah suara (reply voice note/audio/video): chipmunk, berat, robot, nightcore, echo, bass, telepon, balik',
    run: ubah,
  },
  { name: 'vc', hidden: true, cat: 'media', desc: 'Sama seperti .ubahsuara', run: ubah },
]