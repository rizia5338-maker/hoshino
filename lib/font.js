import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

const biasa = [
  path.join(root, 'media', 'font.ttf'),
  '/system/fonts/Roboto-Regular.ttf',
  '/system/fonts/NotoSans-Regular.ttf',
  '/system/fonts/DroidSans.ttf',
  '/data/data/com.termux/files/usr/share/fonts/TTF/DejaVuSans.ttf',
  '/data/data/com.termux/files/usr/share/fonts/dejavu/DejaVuSans.ttf',
]
const tebal = [
  path.join(root, 'media', 'font-bold.ttf'),
  '/system/fonts/Roboto-Bold.ttf',
  '/system/fonts/NotoSans-Bold.ttf',
  '/system/fonts/DroidSans-Bold.ttf',
]

export const cariFont = (bold = false) =>
  (bold ? [...tebal, ...biasa] : biasa).find((f) => fs.existsSync(f)) || null

// Pecah teks jadi beberapa baris, tiap baris maksimal `maks` huruf
export const bungkus = (teks, maks) => {
  const baris = []
  let sekarang = ''
  for (let kata of teks.split(/\s+/).filter(Boolean)) {
    while (kata.length > maks) {
      if (sekarang) {
        baris.push(sekarang)
        sekarang = ''
      }
      baris.push(kata.slice(0, maks))
      kata = kata.slice(maks)
    }
    if (!sekarang) sekarang = kata
    else if ((sekarang + ' ' + kata).length <= maks) sekarang += ' ' + kata
    else {
      baris.push(sekarang)
      sekarang = kata
    }
  }
  if (sekarang) baris.push(sekarang)
  return baris
}

// Amankan teks untuk dipakai di dalam filter ffmpeg
export const esc = (s) => s.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'")