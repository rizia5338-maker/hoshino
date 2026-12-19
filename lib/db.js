import fs from 'fs'
import { config } from '../config.js'

let data = {}
try {
  data = JSON.parse(fs.readFileSync(config.dbFile, 'utf8'))
} catch {}

export const db = data
db.users ||= {}
db.settings ||= { mode: 'public' }
db.settings.owners ||= []

// Nama bot hasil .setnama tersimpan di db dan dipakai lagi saat bot dinyalakan
if (db.settings.namaBot) config.namaBot = db.settings.namaBot

export const simpanDB = () => fs.writeFileSync(config.dbFile, JSON.stringify(db, null, 2))

export const getUser = (id, nama = '') => {
  if (!db.users[id]) db.users[id] = { nama, poin: 0, daftar: Date.now(), daily: 0 }
  if (nama) db.users[id].nama = nama
  return db.users[id]
}
