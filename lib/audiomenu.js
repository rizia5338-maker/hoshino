import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { db } from './db.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
export const dirMedia = path.join(root, 'media')
export const fileMp3 = path.join(dirMedia, 'menu-audio.mp3')
export const fileM4a = path.join(dirMedia, 'menu-audio.m4a')

export const audioAda = () => [fileMp3, fileM4a].find((f) => fs.existsSync(f)) || null
export const audioAktif = () => db.settings.audioMenu !== false

// Kirim audio menu. paksa = true mengabaikan saklar on/off (dipakai oleh .audiomenu tes)
export async function kirimAudioMenu(sock, m, paksa = false) {
  if (!paksa && !audioAktif()) return false
  const f = audioAda()
  if (!f) return false
  try {
    await sock.sendMessage(
      m.chat,
      { audio: fs.readFileSync(f), mimetype: f.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg' },
      { quoted: m.raw }
    )
    return true
  } catch (e) {
    console.log(`✖ Gagal kirim audio menu: ${e.message}`)
    return false
  }
}