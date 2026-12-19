import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { db, simpanDB } from './db.js'
import { laporError } from './lapor.js'
import { partnerAktif, peran } from './karakter.js'
import { pasangStikerTunggu, stikerPerintah } from './stikertunggu.js'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'commands')

export const commands = new Map() // nama -> perintah
export const hooks = [] // onMessage: pesan tanpa prefix (jawaban game, antilink, catur)
export const hooksSemua = [] // onSemua: setiap pesan sebelum diproses (antispam, .nyerah)
export const hooksGrup = [] // onGrup: anggota masuk/keluar grup (welcome, goodbye)
export const hooksPanggilan = [] // onPanggilan: panggilan masuk (anticall)

// Simpan hitungan pemakaian perintah tiap 5 menit
if (!globalThis.__flushStat) globalThis.__flushStat = setInterval(() => simpanDB(), 5 * 60 * 1000)

const hitung = (nama) => {
  const s = (db.settings.statCmd ||= {})
  s[nama] = (s[nama] || 0) + 1
}

// ----- Bonus karakter partner -----
const BONUS_POIN = { daily: 'pekerja', kerja: 'pekerja', vipbonus: 'pekerja', mancing: 'hoki', adventure: 'hoki' }
const terakhirXp = new Map()

const terapkanBonus = async (sock, m, nama, kategori, poinAwal) => {
  try {
    const u = db.users[m?.sender]
    if (!u) return
    const p = partnerAktif(u)
    if (!p) return

    // Bonus poin untuk perintah yang cocok dengan peran partner
    if (BONUS_POIN[nama] && p.peran === BONUS_POIN[nama]) {
      const delta = (u.poin || 0) - poinAwal
      const extra = delta > 0 ? Math.floor(delta * p.persen) : 0
      if (extra > 0) {
        u.poin += extra
        simpanDB()
        await sock.sendMessage(m.chat, { text: `🎴 Bonus karakter *${p.nama}* (${peran[p.peran].e}): +${extra} poin` }).catch(() => {})
      }
    }

    // Bonus XP, dengan jeda 8 detik per orang supaya tidak bisa dipakai nge-spam
    if (p.peran === 'cendekia' && kategori !== 'owner' && Date.now() - (terakhirXp.get(m.sender) || 0) >= 8000) {
      terakhirXp.set(m.sender, Date.now())
      u.xp = (u.xp || 0) + Math.max(1, Math.round(10 * p.persen))
    }
  } catch {
    // bonus tidak boleh sampai mengganggu perintah
  }
}

// Bungkus fungsi perintah: catat pemakaian, terapkan bonus, dan kalau error, lapor ke owner lalu lempar lagi
const bungkus = (fn, jenis, nama, { hitungPanggil = false, pakaiM = true, kategori = '' } = {}) =>
  async function (sock, arg, ...sisa) {
    if (sock) globalThis.sockAktif = sock
    if (hitungPanggil) hitung(nama)
    if (hitungPanggil) await stikerPerintah(sock, arg, nama)
    const poinAwal = hitungPanggil ? db.users[arg?.sender]?.poin ?? 0 : 0
    try {
      const hasil = await fn(sock, pasangStikerTunggu(sock, arg), ...sisa)
      if (hitungPanggil) await terapkanBonus(sock, arg, nama, kategori, poinAwal)
      return hasil
    } catch (e) {
      laporError(sock, { jenis, nama, m: pakaiM ? arg : null, e })
      throw e
    }
  }

function kumpulkan(d) {
  let hasil = []
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) hasil = hasil.concat(kumpulkan(p))
    else if (e.name.endsWith('.js')) hasil.push(p)
  }
  return hasil
}

export async function muatPerintah() {
  commands.clear()
  hooks.length = 0
  hooksSemua.length = 0
  hooksGrup.length = 0
  hooksPanggilan.length = 0
  for (const file of kumpulkan(dir)) {
    try {
      const mod = await import(pathToFileURL(file).href + '?v=' + Date.now())
      for (const c of [].concat(mod.default)) {
        if (!c?.name) continue
        if (c.run) c.run = bungkus(c.run, 'perintah', c.name, { hitungPanggil: true, kategori: c.cat })
        if (c.onMessage) {
          c.onMessage = bungkus(c.onMessage, 'jawaban', c.name)
          hooks.push(c.onMessage)
        }
        if (c.onSemua) {
          c.onSemua = bungkus(c.onSemua, 'pemeriksa', c.name)
          hooksSemua.push(c.onSemua)
        }
        if (c.onGrup) {
          c.onGrup = bungkus(c.onGrup, 'event grup', c.name, { pakaiM: false })
          hooksGrup.push(c.onGrup)
        }
        if (c.onPanggilan) {
          c.onPanggilan = bungkus(c.onPanggilan, 'panggilan', c.name, { pakaiM: false })
          hooksPanggilan.push(c.onPanggilan)
        }
        commands.set(c.name, c)
      }
    } catch (e) {
      console.log(`✖ Gagal memuat ${path.relative(dir, file)}: ${e.message}`)
    }
  }
  return commands.size
}