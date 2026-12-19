import { execFile } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

const LINK_YT = /^(https?:\/\/)?((www|m|music)\.)?(youtube\.com|youtu\.be)\//i
const sibuk = new Set() // satu unduhan per chat supaya HP tidak kewalahan

const jalankan = (cmd, args) =>
  new Promise((res, rej) => {
    execFile(cmd, args, { timeout: 300000, maxBuffer: 20 * 1024 * 1024 }, (e, so, se) => {
      if (e) {
        if (e.code === 'ENOENT') return rej(new Error(`${cmd} belum terpasang. Jalankan: pkg install yt-dlp ffmpeg`))
        const baris = (se || e.message).trim().split('\n').filter(Boolean)
        return rej(new Error((baris[baris.length - 1] || 'gagal').replace(/^ERROR:\s*/, '')))
      }
      res(so)
    })
  })

// Unduh dengan yt-dlp. Mengembalikan { judul, file, dir }
const unduhYT = async (url, mode) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-'))
  const batas = mode === 'mp3' ? 900 : 600 // detik
  const format =
    mode === 'mp3'
      ? ['-f', 'ba/b', '-x', '--audio-format', 'mp3', '--audio-quality', '5']
      : ['-f', 'bv*[height<=480]+ba/b[height<=480]/b', '--merge-output-format', 'mp4']

  const out = await jalankan('yt-dlp', [
    '--no-playlist',
    '--no-simulate',
    '--print', '%(title)s',
    '--restrict-filenames',
    '--max-filesize', mode === 'mp3' ? '40M' : '60M',
    '--match-filter', `duration<=${batas}`,
    '-o', path.join(dir, 'hasil.%(ext)s'),
    ...format,
    url,
  ])

  const nama = fs.readdirSync(dir).find((f) => f.startsWith('hasil.') && !/\.(part|ytdl|temp)$/.test(f))
  if (!nama) {
    fs.rmSync(dir, { recursive: true, force: true })
    throw new Error(`Video melebihi batas (${batas / 60} menit atau ukuran file) atau tidak bisa diunduh.`)
  }
  return { judul: out.trim().split('\n')[0] || 'media', file: path.join(dir, nama), dir }
}

const perintahYT = (mode) => async (sock, m) => {
  const url = m.args[0]
  if (!url || !LINK_YT.test(url)) return m.balas(`Contoh: .yt${mode} https://youtu.be/xxxx`)
  if (sibuk.has(m.chat)) return m.balas('⏳ Masih ada unduhan yang berjalan di chat ini, tunggu selesai ya.')
  sibuk.add(m.chat)
  await m.balas(mode === 'mp3' ? '⏳ Mengunduh audio...' : '⏳ Mengunduh video...')

  let hasil
  try {
    hasil = await unduhYT(url, mode)
    const ukuran = fs.statSync(hasil.file).size
    if (ukuran > 64 * 1024 * 1024) throw new Error('File terlalu besar untuk dikirim lewat WhatsApp.')
    const data = fs.readFileSync(hasil.file)
    if (mode === 'mp3') {
      await sock.sendMessage(m.chat, { audio: data, mimetype: 'audio/mpeg', fileName: `${hasil.judul}.mp3` }, { quoted: m.raw })
    } else {
      await sock.sendMessage(m.chat, { video: data, caption: hasil.judul }, { quoted: m.raw })
    }
  } catch (e) {
    let saran = ''
    if (/sign in|bot|cookies/i.test(e.message)) saran = '\n\nYouTube meminta verifikasi. Coba update: pip install -U yt-dlp'
    else if (/unable|extract|nsig|signature|HTTP Error 4/i.test(e.message)) saran = '\n\nBiasanya yt-dlp sudah usang. Update: pkg upgrade yt-dlp atau pip install -U yt-dlp'
    await m.balas(`Gagal mengunduh: ${e.message}${saran}`.slice(0, 500))
  } finally {
    sibuk.delete(m.chat)
    if (hasil?.dir) fs.rmSync(hasil.dir, { recursive: true, force: true })
  }
}

export default [
  {
    name: 'tiktok',
    cat: 'media',
    desc: 'Unduh video TikTok (.tiktok linknya)',
    run: async (sock, m) => {
      const q = m.args[0]
      if (!q) return m.balas('Contoh: .tiktok https://vt.tiktok.com/xxxx')
      await m.balas('⏳ Mengunduh...')
      try {
        const response = await fetch('https://www.tikwm.com/api/?url=' + encodeURIComponent(q))
        const data = await response.json()
        if (!data.data?.play) return m.balas('Gagal mengunduh. Cek linknya.')
        await sock.sendMessage(
          m.chat,
          { video: { url: data.data.play }, caption: data.data.title || '' },
          { quoted: m.raw }
        )
      } catch (e) {
        await m.balas(`Gagal mengunduh: ${e.message}`)
      }
    },
  },
  { name: 'ytmp3', cat: 'media', desc: 'Unduh audio YouTube (.ytmp3 linknya), maks 15 menit', run: perintahYT('mp3') },
  { name: 'ytmp4', cat: 'media', desc: 'Unduh video YouTube (.ytmp4 linknya), maks 10 menit, kualitas 480p', run: perintahYT('mp4') },
]