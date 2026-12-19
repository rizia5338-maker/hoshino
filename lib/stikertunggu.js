// Kirim stiker acak setiap kali bot membalas dengan pesan "tunggu"
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { db } from './db.js'

export const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'media', 'tunggu')
const POLA = /tunggu|sebentar|memproses|menganalisis|⏳/i
const JEDA = 6000 // ms antar stiker per chat, supaya tidak spam
const terakhir = new Map()

export const daftar = () => {
  try { return fs.readdirSync(DIR).filter((f) => f.endsWith('.webp')).sort() } catch { return [] }
}
export const aktif = () => db.settings?.stikerTunggu !== false

export function pasangStikerTunggu(sock, m) {
  if (!m || typeof m.balas !== 'function') return m
  return new Proxy(m, {
    get(t, k) {
      if (k === 'balas') {
        return async (teks, ...r) => {
          try {
            if (typeof teks === 'string' && modeStiker() === 'tunggu' && POLA.test(teks) && aktif() && Date.now() - (terakhir.get(t.chat) || 0) > JEDA) {
              const f = daftar()
              if (f.length) {
                terakhir.set(t.chat, Date.now())
                const buf = fs.readFileSync(path.join(DIR, f[Math.floor(Math.random() * f.length)]))
                await sock.sendMessage(t.chat, { sticker: buf }, { quoted: t.raw })
              }
            }
          } catch {}
          return t.balas(teks, ...r)
        }
      }
      const v = t[k]
      return typeof v === 'function' ? v.bind(t) : v
    },
  })
}

export const modeStiker = () => db.settings?.stikerMode || 'semua'
const cd = new Map()

// Dipanggil loader setiap kali ada perintah dipakai
export async function stikerPerintah(sock, m, nama) {
  try {
    if (!m || !aktif() || modeStiker() !== 'semua' || nama === 'stikertunggu') return
    if (Date.now() - (cd.get(m.sender) || 0) < 10000) return
    const f = daftar()
    if (!f.length) return
    cd.set(m.sender, Date.now())
    const buf = fs.readFileSync(path.join(DIR, f[Math.floor(Math.random() * f.length)]))
    try {
      const { reaksiStiker } = await import('./stikerreaksi.js')
      await reaksiStiker(sock, m.raw.key, buf)
    } catch (e) {
      console.log('✖ reaksi stiker gagal, kirim stiker biasa: ' + e.message)
      await sock.sendMessage(m.chat, { sticker: buf }, { quoted: m.raw })
    }
  } catch {}
}
