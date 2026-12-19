import { config } from '../config.js'
import { db, simpanDB } from '../lib/db.js'
import { soalPersamaan, renderTeks } from '../lib/mathfoto.js'
import { soalLevel } from '../lib/mathlevel.js'
import { readFileSync as _rf, existsSync as _ex } from 'fs'
const STIKER_SALAH = new URL('../media/dongo.webp', import.meta.url).pathname

const WAKTU = 90000 // 90 detik per soal
const sesi = new Map() // chat -> { jawaban, hadiah, timer }

const rand = (n) => Math.floor(Math.random() * n) // 0..n-1
const antara = (a, b) => a + rand(b - a + 1)
const acak = (arr) => arr[rand(arr.length)]
const kocok = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1])

// ---------- 1. Pola barisan ----------
function soalPola() {
  let deret
  const jenis = rand(5)
  if (jenis === 0) {
    const a = antara(1, 20), d = antara(2, 9)
    deret = Array.from({ length: 6 }, (_, i) => a + d * i)
  } else if (jenis === 1) {
    const a = antara(1, 4), r = antara(2, 3)
    deret = Array.from({ length: 6 }, (_, i) => a * r ** i)
  } else if (jenis === 2) {
    const k = antara(1, 9)
    deret = Array.from({ length: 6 }, (_, i) => (k + i) ** 2)
  } else if (jenis === 3) {
    deret = [antara(1, 5), antara(1, 5)]
    while (deret.length < 7) deret.push(deret[deret.length - 1] + deret[deret.length - 2])
  } else {
    const a = antara(1, 4), b = antara(5, 9)
    deret = [antara(1, 10)]
    while (deret.length < 7) deret.push(deret[deret.length - 1] + (deret.length % 2 ? a : b))
  }
  const jawaban = deret.pop()
  return { tipe: 'Pola Angka', teks: `🔢 Lanjutkan pola ini:\n\n*${deret.join(', ')}, ?*`, jawaban, hadiah: 10 }
}

// ---------- 2. Siapakah aku (bilangan dua digit) ----------
function soalBilangan() {
  const n = antara(10, 99)
  const d1 = Math.floor(n / 10), d2 = n % 10
  const clue = [
    [`jumlah kedua digitku adalah ${d1 + d2}`, (x) => Math.floor(x / 10) + (x % 10) === d1 + d2],
    [`selisih kedua digitku adalah ${Math.abs(d1 - d2)}`, (x) => Math.abs(Math.floor(x / 10) - (x % 10)) === Math.abs(d1 - d2)],
    [n % 2 ? 'aku bilangan ganjil' : 'aku bilangan genap', (x) => x % 2 === n % 2],
    [n > 50 ? 'aku lebih besar dari 50' : 'aku tidak lebih besar dari 50', (x) => (x > 50) === n > 50],
    ...[3, 4, 5, 7, 9].filter((k) => n % k === 0).map((k) => [`aku habis dibagi ${k}`, (x) => x % k === 0]),
  ]
  const terpilih = []
  let kandidat = Array.from({ length: 90 }, (_, i) => i + 10)
  for (const [teks, uji] of kocok(clue)) {
    terpilih.push(teks)
    kandidat = kandidat.filter(uji)
    if (kandidat.length === 1 && terpilih.length >= 2) break
  }
  if (kandidat.length !== 1) {
    terpilih.push(`digit puluhanku adalah ${d1}`)
    kandidat = kandidat.filter((x) => Math.floor(x / 10) === d1)
  }
  return { tipe: 'Siapakah Aku?', teks: `🕵️ Aku bilangan dua digit.\n${terpilih.map((c) => `• ${c.charAt(0).toUpperCase()}${c.slice(1)}`).join('\n')}\n\nSiapakah aku?`, jawaban: kandidat[0], hadiah: 15 }
}

// ---------- 3. Aljabar sederhana ----------
function soalAljabar() {
  const x = antara(3, 25)
  let nilai = x
  const langkah = []
  const pertama = acak(['kali', 'tambah'])
  if (pertama === 'kali') { const a = antara(2, 9); nilai *= a; langkah.push(`dikali ${a}`) }
  else { const b = antara(2, 20); nilai += b; langkah.push(`ditambah ${b}`) }
  const kedua = acak(['tambah', 'kurang', 'kali'])
  if (kedua === 'kali') { const a = antara(2, 4); nilai *= a; langkah.push(`dikali ${a}`) }
  else if (kedua === 'tambah') { const b = antara(2, 20); nilai += b; langkah.push(`ditambah ${b}`) }
  else { const b = antara(1, nilai - 1); nilai -= b; langkah.push(`dikurangi ${b}`) }
  return { tipe: 'Siapakah Aku?', teks: `🧮 Aku ${langkah[0]}, lalu ${langkah[1]}, hasilnya *${nilai}*.\n\nBerapakah aku?`, jawaban: x, hadiah: 10 }
}

// ---------- 4. Teka-teki klasik ----------
const KLASIK = [
  { q: 'Seorang peternak punya 17 domba. Semua kecuali 9 mati. Berapa domba yang masih hidup?', a: 9 },
  { q: '5 mesin membuat 5 barang dalam 5 menit. Berapa menit yang dibutuhkan 100 mesin untuk membuat 100 barang?', a: 5 },
  { q: 'Teratai di kolam menggandakan luasnya tiap hari. Butuh 48 hari untuk menutupi seluruh kolam. Berapa hari sampai kolam tertutup setengahnya?', a: 47 },
  { q: 'Tongkat dan bola harganya total Rp11.000. Tongkat lebih mahal Rp10.000 dari bola. Berapa rupiah harga bola?', a: 500 },
  { q: 'Kamu ikut lomba lari lalu menyalip orang yang ada di posisi ke-2. Sekarang kamu di posisi berapa?', a: 2 },
  { q: 'Dua ayah dan dua anak masing-masing makan satu apel, tapi apelnya hanya 3. Berapa jumlah orang minimal yang mungkin?', a: 3 },
  { q: 'Jam berdentang 6 kali dalam 5 detik. Berapa detik yang dibutuhkan untuk berdentang 12 kali?', a: 11 },
  { q: 'Siput memanjat dinding setinggi 10 meter. Siang naik 3 meter, malam turun 2 meter. Pada hari ke berapa ia sampai di puncak?', a: 8 },
]
function soalKlasik() {
  const s = acak(KLASIK)
  return { tipe: 'Teka-teki Klasik', teks: `🧩 ${s.q}`, jawaban: s.a, hadiah: 20 }
}

const GENERATOR = [soalLevel, soalLevel, soalLevel, soalLevel, soalLevel, soalLevel, soalPersamaan, soalPola, soalBilangan, soalAljabar, soalKlasik]
export const buatSoal = () => acak(GENERATOR)()

// ---------- permainan ----------
const kotak = (judul, baris) => `╭━━〔 ✦ *${judul}* ✦ 〕━━╮\n┃\n${baris.map((b) => (b ? `┃ ${b}` : '┃')).join('\n')}\n┃\n╰━━━━━━━━━━━━━━━━━━╯`

function akhiri(k) {
  const s = sesi.get(k)
  if (s) clearTimeout(s.timer)
  sesi.delete(k)
}

const perintah = async (sock, m) => {
  const p = config.prefix
  const aksi = (m.args[0] || '').toLowerCase()
  const s = sesi.get(m.chat)

  if (aksi === 'nyerah' || aksi === 'stop') {
    if (!s) return m.balas(kotak('MATH RIDDLE', ['📭 Tidak ada soal yang sedang berjalan.']))
    akhiri(m.chat)
    return m.balas(kotak('MENYERAH', ['🏳️ Soal dilewati.', '', `✅ Jawaban : *${s.jawaban}*`, '', `✧ Main lagi? Ketik ${p}mathriddle`]))
  }
  if (aksi === 'hint') {
    if (!s) return m.balas(kotak('MATH RIDDLE', ['📭 Tidak ada soal yang sedang berjalan.']))
    const j = String(s.jawaban)
    return m.balas(kotak('PETUNJUK', [`💡 Jawabannya ${j.length} digit, diawali angka *${j[0]}*`]))
  }
  if (s) return m.balas(kotak('MATH RIDDLE', ['⚠️ Masih ada soal yang belum terjawab di chat ini!', '', `➤ ${p}mathriddle hint`, `➤ ${p}mathriddle nyerah`]))

  const soal = buatSoal()
  const timer = setTimeout(() => {
    if (sesi.get(m.chat)?.timer !== timer) return
    sesi.delete(m.chat)
    sock.sendMessage(m.chat, { text: kotak('WAKTU HABIS', ['⏰ Tidak ada yang menjawab.', '', `✅ Jawaban : *${soal.jawaban}*`, '', `✧ Main lagi? Ketik ${p}mathriddle`]) }).catch(() => {})
  }, WAKTU)
  sesi.set(m.chat, { jawaban: soal.jawaban, hadiah: soal.hadiah, timer })

  if (!soal.gambar) soal.gambar = async () => renderTeks(soal.teks)
  if (soal.gambar) {
    const cap = '🧩 *MATH RIDDLE*\n' + (soal.tanya ? 'Berapa nilai *' + soal.tanya + '* ?' : 'Jawab teka-teki di foto ini!') + '\n\n⏱ ' + WAKTU / 1000 + ' detik  •  💰 ' + soal.hadiah + ' poin\n_Balas dengan angka  •  ' + p + 'mathriddle hint_'
    try {
      return await sock.sendMessage(m.chat, { image: await soal.gambar(), caption: cap })
    } catch (e) {
      console.error('mathriddle gambar gagal:', e.message)
      return m.balas(cap)
    }
  }
  await m.balas(kotak(`MATH RIDDLE • ${soal.tipe}`, [...soal.teks.split('\n'), '', `⏱ Waktu : ${WAKTU / 1000} detik  •  💰 ${soal.hadiah} poin`, '', '➤ Ketik jawabanmu berupa angka', `➤ ${p}mathriddle hint`, `➤ ${p}mathriddle nyerah`]))
}

async function hookJawaban(sock, m) {
  const s = sesi.get(m.chat)
  if (!s) return false
  const t = String(m.teks || '').toLowerCase().replace(/\s/g, '').replace(/^rp/, '').replace(/\./g, '')
  if (!/^-?\d{1,9}$/.test(t)) return false
  if (Number(t) !== s.jawaban) {
    const now = Date.now()
    if (now - (s.stikerTs || 0) > 3000) {
      s.stikerTs = now
      try {
        if (_ex(STIKER_SALAH)) await sock.sendMessage(m.chat, { sticker: _rf(STIKER_SALAH) }, { quoted: m.raw })
      } catch (e) {
        console.error('stiker salah gagal:', e.message)
      }
    }
    return false // biarkan fitur lain tetap memproses pesan
  }

  akhiri(m.chat)
  let bonus = ''
  try {
    const u = db.users?.[m.sender]
    if (u) {
      u.poin = (u.poin || 0) + s.hadiah
      simpanDB()
      bonus = `\n💰 +${s.hadiah} poin`
    }
  } catch {
    // hadiah tidak boleh mengganggu game
  }
  m.react?.('🎉')
  await m.balas(kotak('BENAR!', [`🎉 Selamat *${m.nama}*!`, '', `✅ Jawaban : *${s.jawaban}*${bonus}`, '', `✧ Lanjut? Ketik ${config.prefix}mathriddle`]))
  return true
}

export default [
  {
    name: 'mathriddle',
    cat: 'game',
    desc: `Teka-teki matematika: pola angka, siapakah aku, dan teka-teki klasik (${config.prefix}mathriddle)`,
    run: perintah,
    onMessage: hookJawaban,
  },
  { name: 'mathridlle', cat: 'game', desc: 'Alias mathriddle', run: perintah },
]
