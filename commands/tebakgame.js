import { config } from '../config.js'
import { db, simpanDB } from '../lib/db.js'
import { HERO, FF, BENDERA } from '../lib/tebakdata.js'
import fs from 'fs'
import { stikerSalah } from '../lib/stikersalah.js'
import sharp from 'sharp'

const WAKTU = 60 * 1000
const sesi = new Map()
const p = () => config.prefix || '.'
const acak = (a) => a[Math.floor(Math.random() * a.length)]
const DIR_GAMBAR = new URL('../media/tebak/', import.meta.url).pathname

const norm = (t) =>
  String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 0; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

function cocok(jawaban, kunci) {
  const j = norm(jawaban)
  if (!j) return false
  return kunci.some((k) => {
    const n = norm(k)
    if (!n) return false
    if (j === n) return true
    const tol = n.length >= 9 ? 2 : n.length >= 5 ? 1 : 0
    return tol > 0 && Math.abs(j.length - n.length) <= tol && lev(j, n) <= tol
  })
}

const bendera = (kode) => String.fromCodePoint(...[...kode].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))

const kotak = (judul, baris) =>
  `╭━━〔 ✦ *${judul}* ✦ 〕━━╮\n┃\n${baris.map((b) => (b ? `┃ ${b}` : '┃')).join('\n')}\n┃\n╰━━━━━━━━━━━━━━━━━━╯`

// ---------- gambar ----------
function cariFile(folder, nama) {
  const dir = DIR_GAMBAR + folder + '/'
  try {
    const n = norm(nama)
    const f = fs.readdirSync(dir).find((x) => /\.(jpe?g|png|webp)$/i.test(x) && norm(x.replace(/\.[^.]+$/, '')) === n)
    return f ? dir + f : null
  } catch { return null }
}

async function renderGambar(s) {
  let buf
  if (s.file) buf = fs.readFileSync(s.file)
  else {
    const r = await fetch(s.url, { signal: AbortSignal.timeout(10000) })
    if (!r.ok) throw new Error('unduh gambar gagal ' + r.status)
    buf = Buffer.from(await r.arrayBuffer())
  }
  let img = await sharp(buf).rotate().resize(720, 720, { fit: 'inside', withoutEnlargement: true }).toBuffer()
  const blok = s.samar?.[s.shown - 1] || 0
  if (blok > 0) {
    const { width: w, height: h } = await sharp(img).metadata()
    const kecil = await sharp(img).resize(Math.max(2, Math.round(w / blok)), Math.max(2, Math.round(h / blok))).toBuffer()
    img = await sharp(kecil).resize(w, h, { kernel: 'nearest' }).toBuffer()
  }
  return sharp(img).jpeg({ quality: 88 }).toBuffer()
}

// ---------- jenis game ----------
const GAME = {
  heroml: {
    judul: 'TEBAK HERO ML',
    hadiah: 25,
    buat() {
      const h = acak(HERO)
      return {
        pertanyaan: '⚔️ Hero Mobile Legends apakah ini?',
        kunci: [h.n, ...h.a],
        jawab: h.n,
        clue: [h.c[0], `Role: ${h.r}`, h.c[1], h.c[2]].filter(Boolean),
        file: cariFile('heroml', h.n),
        samar: h.c.length >= 3 ? [30, 18, 10, 0] : [30, 12, 0],
      }
    },
  },
  ff: {
    judul: 'TEBAK KARAKTER FF',
    hadiah: 25,
    buat() {
      const c = acak(FF)
      return {
        pertanyaan: '🔥 Karakter Free Fire apakah ini?',
        kunci: [c.n, ...c.a],
        jawab: c.n,
        clue: [c.e, `Tipe kemampuan: ${c.t}`, c.x, `Nama kemampuan: ${c.k}`],
        file: cariFile('ff', c.n),
        samar: [30, 18, 10, 0],
      }
    },
  },
  bendera: {
    judul: 'TEBAK BENDERA',
    hadiah: 20,
    buat() {
      const [kode, nama, alias, benua] = acak(BENDERA)
      const huruf = nama.replace(/\s/g, '')
      return {
        pertanyaan: `🏳️ Bendera negara apakah ini?\n\n${bendera(kode)}`,
        kunci: [nama, ...alias],
        jawab: nama,
        url: `https://flagcdn.com/w640/${kode.toLowerCase()}.png`,
        clue: [`Benua: ${benua}`, `Jumlah huruf: ${huruf.length}`, `Diawali huruf: ${huruf[0].toUpperCase()}`],
      }
    },
  },
}

function akhiri(chat) {
  const s = sesi.get(chat)
  if (s) clearTimeout(s.timer)
  sesi.delete(chat)
}

const hadiahSaatIni = (s) => Math.max(5, s.hadiah - 5 * (s.shown - 1))

function teksSoal(s) {
  const baris = [...s.pertanyaan.split('\n'), '', '📜 *Petunjuk:*']
  s.clue.slice(0, s.shown).forEach((c, i) => baris.push(`${i + 1}. ${c}`))
  baris.push('', `⏱ ${WAKTU / 1000} detik  •  💰 ${hadiahSaatIni(s)} poin`)
  baris.push('', '➤ Ketik jawabanmu langsung (tanpa prefix)')
  if (s.shown < s.clue.length) baris.push(`➤ ${p()}${s.cmd} hint  (buka petunjuk, -5 poin)`)
  baris.push(`➤ ${p()}${s.cmd} nyerah`)
  return kotak(s.judul, baris)
}

async function kirimSoal(sock, m, s) {
  const teks = teksSoal(s)
  if (s.file || s.url) {
    try {
      return await sock.sendMessage(m.chat, { image: await renderGambar(s), caption: teks }, { quoted: m.raw })
    } catch (e) {
      console.error('tebak gambar gagal:', e.message)
    }
  }
  return m.balas(teks)
}

const mulai = (kode, cmd) => async (sock, m) => {
  const g = GAME[kode]
  const aksi = (m.args[0] || '').toLowerCase()
  const s = sesi.get(m.chat)

  if (aksi === 'nyerah' || aksi === 'stop') {
    if (!s) return m.balas(kotak(g.judul, ['📭 Tidak ada soal yang sedang berjalan.']))
    akhiri(m.chat)
    return m.balas(kotak('MENYERAH', ['🏳️ Soal dilewati.', '', `✅ Jawaban : *${s.jawab}*`, '', `✧ Main lagi? Ketik ${p()}${s.cmd}`]))
  }

  if (aksi === 'hint' || aksi === 'petunjuk') {
    if (!s) return m.balas(kotak(g.judul, ['📭 Tidak ada soal yang sedang berjalan.']))
    if (s.shown >= s.clue.length) return m.balas('Semua petunjuk sudah dibuka.')
    s.shown++
    return kirimSoal(sock, m, s)
  }

  if (s)
    return m.balas(kotak(g.judul, ['⚠️ Masih ada soal yang belum terjawab di chat ini!', '', `➤ ${p()}${s.cmd} hint`, `➤ ${p()}${s.cmd} nyerah`]))

  const baru = { ...g.buat(), judul: g.judul, hadiah: g.hadiah, cmd, shown: 1 }
  baru.timer = setTimeout(() => {
    if (sesi.get(m.chat) !== baru) return
    sesi.delete(m.chat)
    sock.sendMessage(m.chat, {
      text: kotak('WAKTU HABIS', ['⏰ Tidak ada yang menjawab.', '', `✅ Jawaban : *${baru.jawab}*`, '', `✧ Main lagi? Ketik ${p()}${cmd}`]),
    }).catch(() => {})
  }, WAKTU)
  sesi.set(m.chat, baru)
  await kirimSoal(sock, m, baru)
}

async function hookJawaban(sock, m) {
  const s = sesi.get(m.chat)
  if (!s) return false
  const t = String(m.teks || '').trim()
  if (!t || t.length > 40 || t.startsWith(p())) return false
  if (!cocok(t, s.kunci)) {
    await stikerSalah(sock, m)
    return false
  }

  const hadiah = hadiahSaatIni(s)
  akhiri(m.chat)
  let bonus = ''
  try {
    const u = db.users?.[m.sender]
    if (u) {
      u.poin = (u.poin || 0) + hadiah
      simpanDB()
      bonus = `\n💰 +${hadiah} poin`
    }
  } catch {}
  m.react?.('🎉')
  await m.balas(kotak('BENAR!', [`🎉 Selamat *${m.nama || 'kamu'}*!`, '', `✅ Jawaban : *${s.jawab}*${bonus}`, '', `✧ Lanjut? Ketik ${p()}${s.cmd}`]))
  return true
}

export default [
  {
    name: 'tebakheroml', cat: 'game',
    desc: 'Tebak hero Mobile Legends dari petunjuk',
    run: mulai('heroml', 'tebakheroml'),
    onMessage: hookJawaban,
  },
  { name: 'tebakml', cat: 'game', desc: 'Alias tebakheroml', run: mulai('heroml', 'tebakheroml') },
  { name: 'tebakkarakterff', cat: 'game', desc: 'Tebak karakter Free Fire dari kemampuannya', run: mulai('ff', 'tebakkarakterff') },
  { name: 'tebakff', cat: 'game', desc: 'Alias tebakkarakterff', run: mulai('ff', 'tebakkarakterff') },
  { name: 'tebakbendera', cat: 'game', desc: 'Tebak negara dari gambar bendera', run: mulai('bendera', 'tebakbendera') },
]
