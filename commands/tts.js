import { spawn } from 'child_process'
import { config } from '../config.js'

const BAHASA = { id: 'id', en: 'en', ja: 'ja', ko: 'ko', ar: 'ar', ms: 'ms', es: 'es', fr: 'fr', de: 'de', hi: 'hi', ru: 'ru', zh: 'cmn' }
const SUARA = { pria: '+m3', wanita: '+f3', anak: '+f5', bisik: '+whisper' }
const KECEPATAN = { cepat: 190, lambat: 100 }
const NADA = { tinggi: 75, rendah: 25 }
const MAKS = 300 // batas huruf per suara

const teksBalasan = (m) => {
  const q = m.raw?.message?.extendedTextMessage?.contextInfo?.quotedMessage
  return q?.conversation || q?.extendedTextMessage?.text || ''
}

// Jalankan program luar tanpa shell (aman dari injeksi), kembalikan stdout
const jalankan = (cmd, args, masuk) =>
  new Promise((ok, gagal) => {
    const p = spawn(cmd, args)
    const out = []
    const err = []
    const batas = setTimeout(() => p.kill(), 20000)
    p.stdout.on('data', (d) => out.push(d))
    p.stderr.on('data', (d) => err.push(d))
    p.stdin.on('error', () => {})
    p.on('error', (e) => {
      clearTimeout(batas)
      gagal(e)
    })
    p.on('close', (kode) => {
      clearTimeout(batas)
      if (kode === 0) ok(Buffer.concat(out))
      else gagal(new Error(Buffer.concat(err).toString().trim().slice(-200) || `keluar dengan kode ${kode}`))
    })
    p.stdin.end(masuk)
  })

async function buatWav(bahasa, teks, opsi) {
  const args = ['-v', bahasa + opsi.varian, '-s', String(opsi.kecepatan), '-p', String(opsi.nada), '--stdout', '--', teks]
  for (const bin of ['espeak-ng', 'espeak']) {
    try {
      return await jalankan(bin, args)
    } catch (e) {
      if (e.code !== 'ENOENT') throw e
    }
  }
  throw new Error('espeak belum terpasang (jalankan: pkg install espeak ffmpeg)')
}

const FFMPEG = ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0']

const bantuan = () =>
  `🔊 *TEXT TO SPEECH*\n\nContoh:\n• ${config.prefix}tts halo semua\n• ${config.prefix}tts -wanita halo semua\n• ${config.prefix}tts en -pria -cepat good morning\n• Balas sebuah pesan lalu ketik ${config.prefix}tts\n\nBahasa: ${Object.keys(BAHASA).join(', ')}\nSuara: -${Object.keys(SUARA).join(' -')}\nKecepatan: -${Object.keys(KECEPATAN).join(' -')}\nNada: -${Object.keys(NADA).join(' -')}`

const perintah = async (sock, m) => {
  const args = [...m.args]
  let bahasa = 'id'
  let bahasaDipilih = false
  const opsi = { varian: '', kecepatan: 140, nada: 50 }

  while (args[0]) {
    const t = args[0].toLowerCase()
    if (!bahasaDipilih && BAHASA[t]) {
      bahasa = BAHASA[t]
      bahasaDipilih = true
    } else if (t.startsWith('-')) {
      const k = t.slice(1)
      if (SUARA[k] !== undefined) opsi.varian = SUARA[k]
      else if (KECEPATAN[k]) opsi.kecepatan = KECEPATAN[k]
      else if (NADA[k]) opsi.nada = NADA[k]
      else return m.balas(`⚠️ Opsi *${args[0]}* tidak dikenal.\n\n${bantuan()}`)
    } else break
    args.shift()
  }

  const teks = (args.join(' ').trim() || teksBalasan(m).trim()).replace(/\s+/g, ' ')
  if (!teks) return m.balas(bantuan())
  if (teks.length > MAKS) return m.balas(`⚠️ Teks terlalu panjang (${teks.length}/${MAKS} huruf). Pendekkan dulu.`)

  try {
    const wav = await buatWav(bahasa, teks, opsi)
    try {
      // Voice note (opus). Kalau ffmpeg tidak punya libopus, jatuh ke mp3 biasa.
      const ogg = await jalankan('ffmpeg', [...FFMPEG, '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', '-ac', '1', '-f', 'ogg', 'pipe:1'], wav)
      await sock.sendMessage(m.chat, { audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: m.raw })
    } catch (e) {
      if (e.code === 'ENOENT') throw new Error('ffmpeg belum terpasang (jalankan: pkg install espeak ffmpeg)')
      const mp3 = await jalankan('ffmpeg', [...FFMPEG, '-f', 'mp3', 'pipe:1'], wav)
      await sock.sendMessage(m.chat, { audio: mp3, mimetype: 'audio/mpeg', ptt: false }, { quoted: m.raw })
    }
  } catch (e) {
    return m.balas('⚠️ Gagal membuat suara: ' + e.message)
  }
}

export default [
  { name: 'tts', cat: 'media', desc: `Ubah teks jadi suara, offline (${config.prefix}tts -wanita <teks>)`, run: perintah },
  { name: 'suara', cat: 'media', desc: 'Alias tts', run: perintah },
]
