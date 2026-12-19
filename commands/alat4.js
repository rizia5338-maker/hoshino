import { getUser, simpanDB } from '../lib/db.js'
import { acak } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix
const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID')

// ======================= .acaktim =======================
const ikonTim = ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠', '⚫', '⚪', '🟤', '🔶']

const acakTim = async (s, m) => {
  const args = [...m.args]
  let jumlah = 2
  if (/^\d{1,2}$/.test(args[0] || '')) jumlah = parseInt(args.shift(), 10)
  const teks = args.join(' ').trim()

  const bantuan =
    `👥 *ACAK TIM*\n\n${P}acaktim <jumlah tim> <nama-nama>\n\nContoh:\n${P}acaktim 2 andi budi cici dodi\n${P}acaktim 3 Andi, Budi Santoso, Cici, Dodi, Eko, Fani\n\n` +
    `Nama dipisah spasi, atau koma kalau ada nama yang memakai spasi. Tim 2-10, nama maksimal 40.`
  if (!teks) return m.balas(bantuan)
  if (jumlah < 2 || jumlah > 10) return m.balas('Jumlah tim harus 2-10.\n\n' + bantuan)

  const nama = (/[,|]/.test(teks) ? teks.split(/[,|]/) : teks.split(/\s+/)).map((x) => x.trim()).filter(Boolean)
  if (nama.length < jumlah) return m.balas(`Nama kurang. Untuk ${jumlah} tim butuh minimal ${jumlah} nama (sekarang ${nama.length}).`)
  if (nama.length > 40) return m.balas('Maksimal 40 nama.')
  if (nama.some((n) => n.length > 25)) return m.balas('Tiap nama maksimal 25 karakter.')

  // Acak urutan (Fisher-Yates), lalu bagi bergiliran supaya jumlah tiap tim seimbang
  const acakan = [...nama]
  for (let i = acakan.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[acakan[i], acakan[j]] = [acakan[j], acakan[i]]
  }
  const tim = Array.from({ length: jumlah }, () => [])
  acakan.forEach((n, i) => tim[i % jumlah].push(n))

  const blok = tim.map((anggota, i) => `${ikonTim[i]} *Tim ${i + 1}* (${anggota.length})\n${anggota.map((n, k) => `${k + 1}. ${n}`).join('\n')}`)
  await m.balas(`👥 *ACAK TIM* — ${nama.length} orang, ${jumlah} tim\n\n${blok.join('\n\n')}\n\n_Acak ulang dengan perintah yang sama._`)
}

// ======================= .todo =======================
const MAKS_TODO = 30

const tampilTodo = (u) => {
  const d = u.todo || []
  if (!d.length) return null
  const selesai = d.filter((x) => x.selesai).length
  return `📝 *TO-DO ${u.nama || ''}*\n\n${d.map((x, i) => `${i + 1}. ${x.selesai ? '✅' : '⬜'} ${x.selesai ? `~${x.t}~` : x.t}`).join('\n')}\n\n📊 ${selesai}/${d.length} selesai`
}

const bantuanTodo =
  `📝 *TO-DO*\n\n` +
  `▸ ${P}todo <teks> — tambah tugas\n▸ ${P}todo list — lihat daftar\n` +
  `▸ ${P}todo selesai <nomor> — tandai selesai (ulangi untuk batal)\n▸ ${P}todo hapus <nomor>\n▸ ${P}todo bersih — hapus semua yang sudah selesai\n\n` +
  `Contoh: ${P}todo beli bensin`

const todo = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  u.todo ||= []
  const sub = (m.args[0] || '').toLowerCase()
  const sisa = m.args.slice(1).join(' ').trim()

  if (!sub || sub === 'list' || sub === 'daftar') {
    return m.balas(tampilTodo(u) || `Belum ada tugas.\n\n${bantuanTodo}`)
  }

  if (['selesai', 'done', 'cek'].includes(sub)) {
    const n = parseInt(m.args[1], 10)
    if (!n || n < 1 || n > u.todo.length) return m.balas(`Nomor tidak valid.\n\n${tampilTodo(u) || 'Daftar masih kosong.'}`)
    u.todo[n - 1].selesai = !u.todo[n - 1].selesai
    simpanDB()
    return m.balas(tampilTodo(u))
  }

  if (['hapus', 'del', 'delete'].includes(sub)) {
    const n = parseInt(m.args[1], 10)
    if (!n || n < 1 || n > u.todo.length) return m.balas(`Nomor tidak valid.\n\n${tampilTodo(u) || 'Daftar masih kosong.'}`)
    const [dibuang] = u.todo.splice(n - 1, 1)
    simpanDB()
    return m.balas(`🗑️ Dihapus: ${dibuang.t}\n\n${tampilTodo(u) || 'Daftar sekarang kosong.'}`)
  }

  if (sub === 'bersih') {
    const awal = u.todo.length
    u.todo = u.todo.filter((x) => !x.selesai)
    simpanDB()
    return m.balas(`🧹 ${awal - u.todo.length} tugas selesai dibersihkan.\n\n${tampilTodo(u) || 'Daftar sekarang kosong.'}`)
  }

  // Tambah tugas: "tambah <teks>", atau langsung teksnya
  const teks = ['tambah', 'add'].includes(sub) ? sisa : m.args.join(' ').trim()
  if (!teks) return m.balas(bantuanTodo)
  if (teks.length > 100) return m.balas('Tugas maksimal 100 karakter.')
  if (u.todo.length >= MAKS_TODO) return m.balas(`Daftar penuh (maks ${MAKS_TODO}). Hapus yang selesai dengan ${P}todo bersih`)
  u.todo.push({ t: teks, selesai: false })
  simpanDB()
  await m.balas(`✅ Ditambahkan (#${u.todo.length}): ${teks}`)
}

// ======================= .kas =======================
const MAKS_KAS = 500

// "50rb" = 50.000, "1,5jt" = 1.500.000, "50.000" = 50000
const uang = (s = '') => {
  const t = s.toLowerCase().match(/^([\d.,]+)(rb|k|ribu|jt|juta)?$/)
  if (!t) return NaN
  const dasar = t[2] ? parseFloat(t[1].replace(',', '.')) : parseFloat(t[1].replace(/\./g, '').replace(',', '.'))
  const kali = !t[2] ? 1 : ['rb', 'k', 'ribu'].includes(t[2]) ? 1e3 : 1e6
  return dasar * kali
}

const tgl = (t) => new Date(t).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' })
const bulanKey = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7)

const baris = (e, nomor) => `${nomor}. ${e.j === 'masuk' ? '➕' : '➖'} ${rupiah(e.n)} • ${e.ket || '-'} (${tgl(e.t)})`

const bantuanKas =
  `💵 *BUKU KAS*\n\n` +
  `▸ ${P}kas masuk <jumlah> [keterangan]\n▸ ${P}kas keluar <jumlah> [keterangan]\n▸ ${P}kas — saldo dan ringkasan\n▸ ${P}kas riwayat — 15 catatan terakhir\n▸ ${P}kas hapus <nomor> — nomor dari riwayat (1 = terbaru)\n\n` +
  `Contoh:\n${P}kas masuk 500rb gaji\n${P}kas keluar 25.000 makan siang\n\n_Catatanmu tersimpan per akun. Pakai di chat pribadi supaya tidak terlihat orang lain._`

const kas = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  u.kas ||= []
  const sub = (m.args[0] || '').toLowerCase()

  if (sub === 'masuk' || sub === 'keluar') {
    const n = uang(m.args[1])
    if (!(n > 0) || n > 1e12) return m.balas(`Jumlah tidak valid.\nContoh: ${P}kas ${sub} 50rb ${sub === 'masuk' ? 'gaji' : 'makan'}`)
    const ket = m.args.slice(2).join(' ').trim().slice(0, 40)
    u.kas.push({ t: Date.now(), j: sub, n, ket })
    if (u.kas.length > MAKS_KAS) u.kas.splice(0, u.kas.length - MAKS_KAS)
    simpanDB()
    const saldo = u.kas.reduce((a, e) => a + (e.j === 'masuk' ? e.n : -e.n), 0)
    return m.balas(`${sub === 'masuk' ? '➕ Pemasukan' : '➖ Pengeluaran'} dicatat: *${rupiah(n)}*${ket ? ` (${ket})` : ''}\n💰 Saldo: *${rupiah(saldo)}*`)
  }

  if (sub === 'riwayat' || sub === 'list') {
    if (!u.kas.length) return m.balas(`Belum ada catatan.\n\n${bantuanKas}`)
    const terbaru = [...u.kas].reverse().slice(0, 15)
    return m.balas(`💵 *RIWAYAT KAS*\n\n${terbaru.map((e, i) => baris(e, i + 1)).join('\n')}\n\n_Hapus: ${P}kas hapus <nomor>_`)
  }

  if (sub === 'hapus') {
    if (m.args[1] === 'semua') {
      u.kas = []
      simpanDB()
      return m.balas('🗑️ Semua catatan kas dihapus.')
    }
    const n = parseInt(m.args[1], 10)
    const idx = u.kas.length - n
    if (!n || n < 1 || idx < 0) return m.balas(`Nomor tidak valid. Lihat nomor di ${P}kas riwayat (1 = terbaru).`)
    const [dibuang] = u.kas.splice(idx, 1)
    simpanDB()
    return m.balas(`🗑️ Dihapus: ${dibuang.j === 'masuk' ? '➕' : '➖'} ${rupiah(dibuang.n)} (${dibuang.ket || '-'})`)
  }

  if (sub) return m.balas(bantuanKas)

  // Ringkasan
  if (!u.kas.length) return m.balas(bantuanKas)
  const sum = (arr, j) => arr.filter((e) => e.j === j).reduce((a, e) => a + e.n, 0)
  const bulanIni = u.kas.filter((e) => bulanKey(e.t) === bulanKey(Date.now()))
  const saldo = sum(u.kas, 'masuk') - sum(u.kas, 'keluar')
  const terbaru = [...u.kas].reverse().slice(0, 5)
  await m.balas(
    `💵 *BUKU KAS ${u.nama || ''}*\n\n💰 Saldo: *${rupiah(saldo)}*\n\n` +
      `📅 *Bulan ini*\n➕ Masuk  : ${rupiah(sum(bulanIni, 'masuk'))}\n➖ Keluar : ${rupiah(sum(bulanIni, 'keluar'))}\n\n` +
      `🧾 *5 terakhir*\n${terbaru.map((e, i) => baris(e, i + 1)).join('\n')}\n\n_Lengkap: ${P}kas riwayat_`
  )
}

// ======================= .alay =======================
const peta = {
  a: ['4', 'A', '@'],
  i: ['1', '!', 'I'],
  e: ['3', 'E'],
  o: ['0', 'O'],
  s: ['5', 'z', 'S'],
  g: ['9', 'G'],
  t: ['7', 'T'],
  b: ['8', 'B'],
  l: ['1', 'L'],
}

const alay = async (s, m) => {
  let teks = m.args.join(' ').trim()
  if (!teks) {
    const q = m.raw.message?.extendedTextMessage?.contextInfo?.quotedMessage
    teks = (q?.conversation || q?.extendedTextMessage?.text || '').trim()
  }
  if (!teks) return m.balas(`Contoh: *${P}alay aku sayang kamu*\nAtau reply pesan teks dengan ${P}alay`)
  if (teks.length > 200) return m.balas('Teks maksimal 200 karakter.')

  const hasil = [...teks]
    .map((c) => {
      const k = c.toLowerCase()
      if (peta[k] && Math.random() < 0.7) return acak(peta[k])
      if (/[a-z]/i.test(c)) return Math.random() < 0.5 ? c.toUpperCase() : c.toLowerCase()
      return c
    })
    .join('')
  await m.balas(`😜 ${hasil}`)
}

export default [
  { name: 'acaktim', cat: 'tools', desc: 'Bagi nama jadi beberapa tim acak (.acaktim 2 andi budi cici dodi)', run: acakTim },
  { name: 'todo', cat: 'tools', desc: 'Daftar tugas pribadi (.todo beli bensin, .todo list, .todo selesai 1)', run: todo },
  { name: 'kas', cat: 'tools', desc: 'Buku kas pribadi (.kas masuk 50rb gaji, .kas keluar 20rb makan, .kas)', run: kas },
  { name: 'alay', cat: 'fun', desc: 'Ubah teks jadi gaya alay (.alay aku sayang kamu)', run: alay },
]