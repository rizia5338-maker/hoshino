import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import { execFile } from 'child_process'
import { unduh } from '../lib/media.js'
import { db, simpanDB } from '../lib/db.js'
import { commands, muatPerintah } from '../lib/loader.js'
import { config } from '../config.js'

const P = config.prefix || '.'
const dir = path.dirname(fileURLToPath(import.meta.url)) // folder commands
const MAKS_KODE = 200 * 1024
const NAMA_RE = /^[a-z0-9_-]{1,30}$/
const RESERVASI = ['lanjut', 'batal']
let menunggu = null // { nama, kode, risiko, sampai, oleh }

const RISIKO = [
  [/child_process|execSync|spawnSync|\bexec\s*\(|\bspawn\s*\(/, 'menjalankan perintah sistem'],
  [/\beval\s*\(|new\s+Function\s*\(/, 'menjalankan kode dinamis'],
  [/rmSync|rmdirSync|unlinkSync|fs\.rm\b|fs\.unlink|writeFileSync|appendFileSync|fs\.promises/, 'menghapus atau menulis file'],
  [/\bsession\b|creds\.json|process\.env|\.env\b/, 'mengakses sesi login, .env, atau variabel rahasia'],
  [/process\.exit|process\.kill/, 'mematikan bot'],
  [/https?:\/\/|fetch\s*\(|axios|node-fetch|\bhttp\.request|\bnet\.|WebSocket/, 'terhubung ke internet'],
]

const buka = (msg) => {
  let x = msg
  for (let i = 0; i < 4 && x; i++) {
    const n = x.ephemeralMessage?.message || x.viewOnceMessage?.message || x.documentWithCaptionMessage?.message
    if (!n) break
    x = n
  }
  return x
}

const bersihkanPagar = (k) => {
  const t = k.trim()
  const x = t.match(/^```[a-z]*\n([\s\S]*?)\n?```$/i)
  return x ? x[1] : k
}

const namaDariKode = (kode) => [...new Set([...kode.matchAll(/\bname\s*:\s*(['"`])([a-z0-9_-]{1,30})\1/g)].map((x) => x[2]))]

const cekSintaks = (kode) =>
  new Promise((res) => {
    const tmp = path.join(os.tmpdir(), `plugin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.mjs`)
    fs.writeFileSync(tmp, kode)
    execFile(process.execPath, ['--check', tmp], { timeout: 15000 }, (e, so, se) => {
      fs.rmSync(tmp, { force: true })
      if (!e) return res(null)
      res(String(se || e.message).split('\n').filter(Boolean).slice(0, 4).join('\n').replaceAll(tmp, 'kode'))
    })
  })

const bantuan =
  `🔌 *ADDPLUGIN*\n\nMemasang fitur baru lewat WhatsApp (khusus owner utama).\n\n` +
  `▸ ${P}addplugin <nama> lalu kode di baris berikutnya\n▸ Reply pesan berisi kode dengan ${P}addplugin <nama>\n▸ Reply file .js (dokumen) dengan ${P}addplugin <nama>\n` +
  `▸ ${P}listplugin — daftar plugin\n▸ ${P}delplugin <nama> — hapus plugin\n\nNama plugin: huruf kecil, angka, - atau _ (maks 30). Plugin disimpan di commands/plugin-<nama>.js.\n\n` +
  `⚠️ Kode plugin berjalan dengan akses penuh ke bot dan key-mu. Pasang hanya kode yang kamu tulis sendiri atau sudah kamu baca sampai habis.`

// Ambil kode dari pesan ini, pesan yang di-reply, atau dokumen yang di-reply
const ambilKode = async (sock, m, sisaTeks) => {
  if (sisaTeks.trim()) return { kode: bersihkanPagar(sisaTeks.replace(/^\s*\n/, '')) }

  const msg = buka(m.raw.message)
  const ctx = msg?.extendedTextMessage?.contextInfo
  const q = buka(ctx?.quotedMessage)
  if (!q) return { galat: 'Tidak ada kode. Tulis kodenya di bawah perintah, atau balas pesan/file yang berisi kode.' }

  const doc = q.documentMessage
  if (doc) {
    const nm = String(doc.fileName || '').toLowerCase()
    const mt = String(doc.mimetype || '')
    if (!/\.(js|mjs|txt)$/.test(nm) && !/javascript|text\/plain/.test(mt)) return { galat: 'File harus berekstensi .js, .mjs, atau .txt.' }
    if (Number(doc.fileLength || 0) > MAKS_KODE) return { galat: `File terlalu besar (maks ${MAKS_KODE / 1024} KB).` }
    const buf = await unduh(sock, { key: m.raw.key, message: ctx.quotedMessage })
    return { kode: bersihkanPagar(buf.toString('utf8')) }
  }

  const teks = q.conversation || q.extendedTextMessage?.text
  if (teks) return { kode: bersihkanPagar(teks) }
  return { galat: 'Pesan yang kamu balas tidak berisi teks atau file kode.' }
}

const pasang = async (m, r) => {
  const file = path.join(dir, `plugin-${r.nama}.js`)
  const sebelum = new Set(commands.keys())
  const lama = db.settings.plugins?.[r.nama]
  const cadangan = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null

  if (cadangan !== null) fs.writeFileSync(`${file}.bak`, cadangan)
  fs.writeFileSync(file, r.kode)
  await muatPerintah()

  const baru = [...commands.keys()].filter((k) => !sebelum.has(k))
  const lamaMasih = (lama?.names || []).filter((n) => commands.has(n))
  if (!baru.length && !lamaMasih.length) {
    if (cadangan !== null) fs.writeFileSync(file, cadangan)
    else fs.rmSync(file, { force: true })
    await muatPerintah()
    return m.balas(
      `❌ Plugin *${r.nama}* gagal dimuat (tidak ada perintah yang terdaftar), jadi dikembalikan seperti semula.\n` +
        `Biasanya karena salah impor (pakai '../lib/...', bukan './lib/...') atau tidak ada "export default".\nLihat terminal bot untuk baris "✖ Gagal memuat".`
    )
  }

  const semua = [...new Set([...baru, ...lamaMasih])]
  ;(db.settings.plugins ||= {})[r.nama] = { names: semua, t: Date.now() }
  simpanDB()
  console.log(`🔌 Plugin dipasang: ${r.nama} (${semua.join(', ')})`)
  await m.balas(`✅ Plugin *${r.nama}* ${lama ? 'diperbarui' : 'terpasang'}.\n🧩 Perintah: ${semua.map((n) => P + n).join(' ')}\n📦 Total perintah bot: ${commands.size}\n_Hapus: ${P}delplugin ${r.nama}_`)
}

const addplugin = async (sock, m) => {
  if (!m.isUtama) return m.balas('⛔ Hanya owner utama (nomor bot atau OWNER di .env) yang bisa memasang plugin, karena kodenya berjalan dengan akses penuh ke bot.')

  const cocok = (m.teks || '').match(/^\S+\s+(\S+)([\s\S]*)$/)
  if (!cocok) return m.balas(bantuan)
  const nama = cocok[1].toLowerCase()

  if (nama === 'batal') {
    menunggu = null
    return m.balas('🛑 Pemasangan plugin dibatalkan.')
  }
  if (nama === 'lanjut') {
    if (!menunggu || Date.now() > menunggu.sampai) {
      menunggu = null
      return m.balas('Tidak ada plugin yang menunggu konfirmasi (batas waktu 2 menit).')
    }
    const r = menunggu
    menunggu = null
    return pasang(m, r)
  }

  if (!NAMA_RE.test(nama) || RESERVASI.includes(nama)) return m.balas(`Nama plugin tidak valid. Pakai huruf kecil, angka, - atau _ (maks 30).\n\n${bantuan}`)

  let hasil
  try {
    hasil = await ambilKode(sock, m, cocok[2])
  } catch (e) {
    return m.balas(`Gagal mengambil kode: ${e.message}`.slice(0, 300))
  }
  if (hasil.galat) return m.balas(`${hasil.galat}\n\n${bantuan}`)

  const kode = hasil.kode
  if (kode.length < 20) return m.balas('Kodenya terlalu pendek.')
  if (kode.length > MAKS_KODE) return m.balas(`Kode terlalu besar (maks ${MAKS_KODE / 1024} KB).`)

  const galat = await cekSintaks(kode)
  if (galat) return m.balas(`❌ Kode punya kesalahan penulisan, jadi tidak dipasang:\n\n${galat}\n\n_Kalau kamu mengetik kodenya di WhatsApp, kirim sebagai file .js supaya tanda kutipnya tidak berubah._`.slice(0, 900))

  const nm = namaDariKode(kode)
  if (!nm.length) return m.balas(`Tidak ditemukan nama perintah. Kodenya harus berisi seperti name: 'contoh'.`)
  const milikSendiri = new Set(db.settings.plugins?.[nama]?.names || [])
  const bentrok = nm.filter((n) => commands.has(n) && !milikSendiri.has(n))
  if (bentrok.length) return m.balas(`❌ Nama perintah sudah dipakai fitur lain: ${bentrok.map((n) => P + n).join(', ')}.\nGanti nama perintahnya di dalam kode.`)

  const risiko = RISIKO.filter(([re]) => re.test(kode)).map(([, ket]) => ket)
  const rencana = { nama, kode, risiko, sampai: Date.now() + 2 * 60 * 1000, oleh: m.sender }

  if (risiko.length) {
    menunggu = rencana
    return m.balas(
      `⚠️ *Kode ini memakai hal sensitif:*\n${risiko.map((x) => `• ${x}`).join('\n')}\n\nPerintah yang akan didaftarkan: ${nm.map((n) => P + n).join(' ')}\n\n` +
        `Pasang hanya kalau kamu sudah membaca seluruh kodenya dan yakin aman.\nKetik *${P}addplugin lanjut* dalam 2 menit untuk memasang, atau *${P}addplugin batal*.`
    )
  }
  await pasang(m, rencana)
}

const listplugin = async (sock, m) => {
  if (!m.isUtama) return m.balas('⛔ Hanya owner utama.')
  const file = fs.readdirSync(dir).filter((f) => /^plugin-[a-z0-9_-]+\.js$/.test(f))
  if (!file.length) return m.balas(`Belum ada plugin terpasang.\nPasang dengan ${P}addplugin <nama>`)
  const baris = file.map((f) => {
    const nama = f.slice(7, -3)
    const info = db.settings.plugins?.[nama]
    const ukuran = (fs.statSync(path.join(dir, f)).size / 1024).toFixed(1)
    return `• *${nama}* (${ukuran} KB)${info?.names?.length ? ` → ${info.names.map((n) => P + n).join(' ')}` : ''}`
  })
  await m.balas(`🔌 *PLUGIN TERPASANG* (${file.length})\n\n${baris.join('\n')}\n\n_Hapus: ${P}delplugin <nama>_`)
}

const delplugin = async (sock, m) => {
  if (!m.isUtama) return m.balas('⛔ Hanya owner utama.')
  const nama = (m.args[0] || '').toLowerCase()
  const file = path.join(dir, `plugin-${nama}.js`)
  if (!NAMA_RE.test(nama) || !fs.existsSync(file)) return m.balas(`Plugin tidak ditemukan. Lihat daftar: ${P}listplugin`)
  fs.renameSync(file, `${file}.bak`)
  delete db.settings.plugins?.[nama]
  simpanDB()
  await muatPerintah()
  console.log(`🔌 Plugin dihapus: ${nama}`)
  await m.balas(`🗑️ Plugin *${nama}* dihapus (cadangannya disimpan sebagai plugin-${nama}.js.bak).\n📦 Total perintah bot: ${commands.size}`)
}

export default [
  { name: 'addplugin', cat: 'owner', owner: true, desc: 'Pasang fitur baru dari kode lewat WhatsApp (khusus owner utama)', run: addplugin },
  { name: 'listplugin', cat: 'owner', owner: true, desc: 'Daftar plugin yang terpasang', run: listplugin },
  { name: 'delplugin', cat: 'owner', owner: true, desc: 'Hapus plugin (.delplugin nama)', run: delplugin },
]