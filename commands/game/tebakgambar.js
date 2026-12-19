import { config } from '../../config.js'
import { nomorDari } from '../../lib/util.js'

const SUMBER = 'https://raw.githubusercontent.com/BochilTeam/database/master/games/tebakgambar.json'
const WAKTU = 60000 // 60 detik per soal
const sesi = new Map() // "<nomorBot>:<chat>" -> { jawaban, deskripsi, timer, hint }
let cache = null

const kunci = (sock, chat) => `${nomorDari(sock.user?.id) || 'bot'}:${chat}`
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')

async function ambilSoal() {
  if (!cache) {
    const res = await fetch(SUMBER, { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    cache = await res.json()
  }
  return cache[Math.floor(Math.random() * cache.length)]
}

// Selisih huruf (untuk deteksi "dikit lagi")
function jarak(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

// Petunjuk: tampilkan huruf pertama tiap kata, sisanya _
const petunjuk = (j) =>
  j
    .split(' ')
    .map((k) => k[0] + ' ' + '_ '.repeat(k.length - 1).trim())
    .join('   ')

const kotak = (judul, baris) =>
  `╭━━━━〔 ✦ *${judul}* ✦ 〕━━━━╮\n┃\n${baris.map((b) => (b ? `┃ ${b}` : '┃')).join('\n')}\n┃\n╰━━━━━━━━━━━━━━━━━━━━━━╯`

function akhiri(k) {
  const s = sesi.get(k)
  if (s) clearTimeout(s.timer)
  sesi.delete(k)
}

async function perintah(sock, m) {
  const p = config.prefix
  const k = kunci(sock, m.chat)
  const aksi = (m.args[0] || '').toLowerCase()
  const s = sesi.get(k)

  if (aksi === 'nyerah') {
    if (!s) return m.balas(kotak('TEBAK GAMBAR', ['📭 Tidak ada soal yang sedang berjalan.']))
    akhiri(k)
    return m.balas(kotak('MENYERAH', ['🏳️ Soal dilewati.', '', `✅ Jawaban : *${s.jawaban}*`, '', `✧ Main lagi? Ketik ${p}tebakgambar`]))
  }

  if (aksi === 'hint') {
    if (!s) return m.balas(kotak('TEBAK GAMBAR', ['📭 Tidak ada soal yang sedang berjalan.']))
    return m.balas(kotak('PETUNJUK', [`💡 ${petunjuk(s.jawaban)}`, '', `📝 ${s.deskripsi || '-'}`]))
  }

  if (s) return m.balas(kotak('TEBAK GAMBAR', ['⚠️ Masih ada soal yang belum terjawab di chat ini!', '', `➤ ${p}tebakgambar hint`, `➤ ${p}tebakgambar nyerah`]))

  let soal
  try {
    soal = await ambilSoal()
  } catch (e) {
    return m.balas(kotak('GAGAL', [`❌ Tidak bisa mengambil soal: ${e.message}`, '', '✧ Coba lagi nanti']))
  }

  const timer = setTimeout(() => {
    if (sesi.get(k)?.timer !== timer) return
    sesi.delete(k)
    sock
      .sendMessage(m.chat, { text: kotak('WAKTU HABIS', ['⏰ Tidak ada yang menjawab.', '', `✅ Jawaban : *${soal.jawaban}*`, '', `✧ Main lagi? Ketik ${p}tebakgambar`]) })
      .catch(() => {})
  }, WAKTU)
  sesi.set(k, { jawaban: soal.jawaban, deskripsi: soal.deskripsi, timer })

  try {
    await sock.sendMessage(
      m.chat,
      {
        image: await siapkanGambar(soal.img),
        caption: kotak('TEBAK GAMBAR', [
          '🖼️ Tebak maksud gambar di atas!',
          '',
          `⏱ Waktu  : ${WAKTU / 1000} detik`,
          `🔤 Kata   : ${soal.jawaban.split(' ').length} kata`,
          '',
          `➤ Ketik jawabanmu langsung`,
          `➤ ${p}tebakgambar hint`,
          `➤ ${p}tebakgambar nyerah`,
        ]),
      },
      { quoted: m.raw }
    )
  } catch (e) {
    akhiri(k)
    await m.balas(kotak('GAGAL', ['❌ Gambar tidak bisa dikirim.', '', '✧ Coba lagi nanti']))
  }
}

// Hook untuk pesan tanpa prefix: true = pesan sudah ditangani
async function hookJawaban(sock, m) {
  const k = kunci(sock, m.chat)
  const s = sesi.get(k)
  if (!s) return false

  const tebakan = norm(m.teks)
  const benar = norm(s.jawaban)
  if (!tebakan) return false

  if (tebakan === benar) {
    akhiri(k)
    m.react('🎉')
    await m.balas(kotak('BENAR!', [`🎉 Selamat *${m.nama}*!`, '', `✅ Jawaban : *${s.jawaban}*`, '', `✧ Lanjut? Ketik ${config.prefix}tebakgambar`]))
    return true
  }
  if (benar.length >= 5 && jarak(tebakan, benar) <= 2) {
    m.react('🔥')
    await m.balas('🔥 Dikit lagi!')
    return true
  }
  return false // jawaban salah: biarkan hook lain tetap memproses pesan
}

export default [
  {
    name: 'tebakgambar',
    cat: 'game',
    desc: `Tebak maksud gambar (${config.prefix}tebakgambar)`,
    run: perintah,
    onMessage: hookJawaban,
  },
  {
    name: 'tg',
    cat: 'game',
    desc: 'Alias tebakgambar',
    run: perintah,
  },
]

// Unduh gambar soal, perbesar (min. lebar 1024) dan pertajam supaya lebih jelas
async function siapkanGambar(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const asli = Buffer.from(await res.arrayBuffer())
  try {
    const { default: sharp } = await import('sharp')
    return await sharp(asli)
      .resize({ width: 1024, kernel: 'lanczos3', withoutReduction: true })
      .sharpen({ sigma: 1 })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .toBuffer()
  } catch {
    return asli // sharp tidak tersedia: kirim gambar apa adanya
  }
}
