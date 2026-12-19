import { getUser, simpanDB } from '../lib/db.js'
import { config } from '../config.js'

const P = config.prefix
const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID')
const angka = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 0 })

// "150rb" = 150.000, "1,5jt" = 1.500.000, "150.000" = 150000
const uang = (s = '') => {
  const t = String(s).toLowerCase().match(/^([\d.,]+)(rb|k|ribu|jt|juta)?$/)
  if (!t) return NaN
  const dasar = t[2] ? parseFloat(t[1].replace(',', '.')) : parseFloat(t[1].replace(/\./g, '').replace(',', '.'))
  const kali = !t[2] ? 1 : ['rb', 'k', 'ribu'].includes(t[2]) ? 1e3 : 1e6
  return dasar * kali
}

const tglNota = () =>
  new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

// ======================= .nota =======================
const MAKS_ITEM = 20

// "figure 2x150rb", "ganti ban 2 x 150rb", "poster 20rb" -> { nama, qty, harga }
const bacaItem = (teks) => {
  const t = teks.trim().split(/\s+/)
  if (t.length < 2) return null
  let harga = t.pop()
  let qty = 1
  const gabung = harga.match(/^(\d+)[xX](.+)$/)
  if (gabung) {
    qty = parseInt(gabung[1], 10)
    harga = gabung[2]
  } else {
    const dep = (t[t.length - 1] || '').match(/^(\d+)[xX]$/)
    if (dep) {
      qty = parseInt(dep[1], 10)
      t.pop()
    } else if (/^[xX]$/.test(t[t.length - 1] || '') && /^\d+$/.test(t[t.length - 2] || '')) {
      t.pop()
      qty = parseInt(t.pop(), 10)
    }
  }
  const nama = t.join(' ').trim()
  const satuan = uang(harga)
  if (!nama || !(qty >= 1 && qty <= 9999) || !(satuan > 0 && satuan <= 1e10)) return null
  return { nama: nama.slice(0, 40), qty, satuan }
}

const bantuanNota =
  `🧾 *NOTA*\n\n${P}nota <pelanggan> | <item> | <item> | diskon <nilai>\n\nContoh:\n${P}nota Budi | figure 2x150rb | poster 20rb | diskon 10%\n${P}nota Sari | komik 85.000 | diskon 5rb\n\n` +
  `Item: nama, lalu jumlah x harga (atau harga saja). Harga boleh 150rb, 1,5jt, atau 150.000. Diskon boleh persen atau nominal. Maksimal ${MAKS_ITEM} item.`

const nota = async (s, m) => {
  const bagian = m.args.join(' ').split('|').map((x) => x.trim()).filter(Boolean)
  if (bagian.length < 2) return m.balas(bantuanNota)

  const pelanggan = bagian[0].slice(0, 30)
  const item = []
  let diskonTeks = null

  for (const b of bagian.slice(1)) {
    const d = b.match(/^diskon\s+(\S+)$/i)
    if (d) {
      diskonTeks = d[1]
      continue
    }
    const x = bacaItem(b)
    if (!x) return m.balas(`Item tidak terbaca: "${b}"\n\n${bantuanNota}`)
    item.push(x)
  }
  if (!item.length) return m.balas(`Belum ada item.\n\n${bantuanNota}`)
  if (item.length > MAKS_ITEM) return m.balas(`Maksimal ${MAKS_ITEM} item.`)

  const subtotal = item.reduce((a, x) => a + x.qty * x.satuan, 0)
  let potongan = 0
  let labelDiskon = ''
  if (diskonTeks) {
    if (diskonTeks.endsWith('%')) {
      const p = parseFloat(diskonTeks.replace('%', '').replace(',', '.'))
      if (!(p >= 0 && p <= 100)) return m.balas('Diskon persen harus 0-100.')
      potongan = (subtotal * p) / 100
      labelDiskon = `Diskon ${p}%`
    } else {
      const n = uang(diskonTeks)
      if (!(n >= 0)) return m.balas('Diskon tidak terbaca. Contoh: diskon 10% atau diskon 5rb')
      potongan = Math.min(n, subtotal)
      labelDiskon = 'Diskon'
    }
  }
  const total = Math.max(0, subtotal - potongan)

  const u = getUser(m.sender, m.nama)
  u.notaNo = (u.notaNo || 0) + 1
  simpanDB()

  const garis = '────────────────'
  const baris = item.map((x, i) => `${i + 1}. ${x.nama}\n    ${x.qty} x ${rupiah(x.satuan)} = ${rupiah(x.qty * x.satuan)}`)
  await m.balas(
    `🧾 *NOTA #${String(u.notaNo).padStart(4, '0')}*\n*${config.namaBot}*\n\n📅 ${tglNota()} WIB\n👤 ${pelanggan}\n${garis}\n${baris.join('\n')}\n${garis}\n` +
      `Subtotal : ${rupiah(subtotal)}\n` +
      (potongan > 0 ? `${labelDiskon} : -${rupiah(potongan)}\n` : '') +
      `💰 *TOTAL : ${rupiah(total)}*\n\nTerima kasih 🙏`
  )
}

// ======================= .nabung =======================
const MAKS_RIWAYAT = 20

const bantuanNabung =
  `🐷 *NABUNG*\n\n▸ ${P}nabung target 5jt beli figure — atur target (menghapus progres lama)\n▸ ${P}nabung 200rb — tambah tabungan\n▸ ${P}nabung tarik 50rb — ambil sebagian\n▸ ${P}nabung — lihat progres\n▸ ${P}nabung riwayat — catatan terakhir\n▸ ${P}nabung hapus — hapus target\n\n` +
  `_Catatan tersimpan per akun. Ini hanya pencatat, bukan rekening sungguhan._`

const bar = (persen) => {
  const penuh = Math.max(0, Math.min(10, Math.round(persen / 10)))
  return '█'.repeat(penuh) + '░'.repeat(10 - penuh)
}

const tampilNabung = (t) => {
  const persen = (t.terkumpul / t.target) * 100
  const sisa = Math.max(0, t.target - t.terkumpul)
  let teks = `🐷 *TABUNGAN${t.nama ? `: ${t.nama.toUpperCase()}` : ''}*\n\nTarget   : ${rupiah(t.target)}\nTerkumpul: ${rupiah(t.terkumpul)}\n${bar(persen)} ${angka(persen)}%\n`
  if (sisa === 0) return teks + '\n🎉 Target tercapai! Selamat!'
  teks += `Kurang   : ${rupiah(sisa)}\n`

  const hari = Math.max(1, (Date.now() - t.mulai) / 86400000)
  const laju = t.terkumpul / hari
  if (laju > 0 && hari >= 1) {
    const perlu = Math.ceil(sisa / laju)
    const kapan = new Date(Date.now() + perlu * 86400000).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' })
    teks += `\n📈 Rata-rata ${rupiah(laju)}/hari → perkiraan tercapai sekitar ${kapan} (${angka(perlu)} hari lagi)`
  }
  return teks
}

const nabung = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  const sub = (m.args[0] || '').toLowerCase()

  if (sub === 'target') {
    const n = uang(m.args[1])
    if (!(n > 0 && n <= 1e12)) return m.balas(`Contoh: ${P}nabung target 5jt beli figure`)
    u.nabung = { target: n, nama: m.args.slice(2).join(' ').trim().slice(0, 30), terkumpul: 0, mulai: Date.now(), riwayat: [] }
    simpanDB()
    return m.balas(`🐷 Target dibuat: *${rupiah(n)}*${u.nabung.nama ? ` untuk ${u.nabung.nama}` : ''}.\nMulai menabung dengan ${P}nabung 100rb`)
  }

  if (!sub) return m.balas(u.nabung ? tampilNabung(u.nabung) : bantuanNabung)

  if (sub === 'hapus') {
    if (!u.nabung) return m.balas('Belum ada target tabungan.')
    delete u.nabung
    simpanDB()
    return m.balas('🗑️ Target tabungan dihapus.')
  }

  if (!u.nabung) return m.balas(`Atur target dulu.\n\n${bantuanNabung}`)
  const t = u.nabung

  if (sub === 'riwayat') {
    if (!t.riwayat.length) return m.balas('Belum ada catatan.')
    const baris = [...t.riwayat].reverse().slice(0, 10).map((r) => {
      const tgl = new Date(r.t).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' })
      return `${r.n >= 0 ? '➕' : '➖'} ${rupiah(Math.abs(r.n))} (${tgl})`
    })
    return m.balas(`🐷 *RIWAYAT TABUNGAN*\n\n${baris.join('\n')}`)
  }

  const tarik = sub === 'tarik'
  const nilai = uang(tarik ? m.args[1] : m.args[0])
  if (!(nilai > 0 && nilai <= 1e12)) return m.balas(bantuanNabung)
  if (tarik && nilai > t.terkumpul) return m.balas(`Tabunganmu hanya ${rupiah(t.terkumpul)}.`)

  const n = tarik ? -nilai : nilai
  t.terkumpul += n
  t.riwayat.push({ t: Date.now(), n })
  if (t.riwayat.length > MAKS_RIWAYAT) t.riwayat.splice(0, t.riwayat.length - MAKS_RIWAYAT)
  simpanDB()
  await m.balas(`${tarik ? '➖ Diambil' : '➕ Ditabung'} ${rupiah(nilai)}\n\n${tampilNabung(t)}`)
}

export default [
  { name: 'nota', cat: 'tools', desc: 'Buat nota (.nota Budi | figure 2x150rb | poster 20rb | diskon 10%)', run: nota },
  { name: 'nabung', cat: 'tools', desc: 'Pelacak tabungan (.nabung target 5jt beli figure, .nabung 200rb)', run: nabung },
]