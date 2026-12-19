import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { cariMedia, unduh } from '../lib/media.js'
import { acak, nomorDari } from '../lib/util.js'
import { db, simpanDB } from '../lib/db.js'
import { config } from '../config.js'

const P = config.prefix
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'media', 'waifu')
const MAKS_PER_ORANG = 60
const MAKS_TOTAL = 500
const MAKS_UKURAN = 6 * 1024 * 1024
const JEDA_TAMBAH = 60000 // jeda menambah gambar per orang (owner dikecualikan)
const UA = 'HoshinoBot/1.0 (WhatsApp bot)'
const terakhirTambah = new Map()

const slug = (s = '') => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)
const tampil = (k) => k.replace(/-/g, ' ')
const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const idSaya = (m) => (m.ids && m.ids.length ? m.ids : [nomorDari(m.sender)])

// ---------- Penyimpanan ----------
// db.settings.waifu2 = { nomor, orang: [{ ids, nama, bersama?, karakter: { hoshino: [{ id, file }] } }] }
const gudang = () => {
  const w = (db.settings.waifu2 ||= { nomor: 0, orang: [] })

  // Pindahkan koleksi versi lama (satu daftar untuk semua) ke "koleksi bersama", sekali saja
  if (!w.migrasi) {
    const lama = db.settings.waifu
    if (lama?.daftar?.length) {
      const bersama = { bersama: true, ids: [], nama: 'Koleksi bersama', karakter: {} }
      for (const x of lama.daftar) {
        const k = slug(x.nama) || 'lama'
        ;(bersama.karakter[k] ||= []).push({ id: x.id, file: x.file })
      }
      w.orang.push(bersama)
      w.nomor = Math.max(w.nomor, lama.nomor || 0)
    }
    w.migrasi = true
    simpanDB()
  }

  // Buang catatan gambar yang filenya sudah dihapus manual
  let berubah = false
  for (const o of w.orang) {
    for (const [k, arr] of Object.entries(o.karakter)) {
      const ada = arr.filter((x) => fs.existsSync(path.join(dir, x.file)))
      if (ada.length !== arr.length) berubah = true
      if (ada.length) o.karakter[k] = ada
      else delete o.karakter[k]
    }
  }
  if (berubah) simpanDB()
  return w
}

const jumlah = (o) => Object.values(o.karakter).reduce((a, arr) => a + arr.length, 0)
const total = (w) => w.orang.reduce((a, o) => a + jumlah(o), 0)
const bersamaDari = (w) => w.orang.find((o) => o.bersama)
const orangDari = (w, m) => w.orang.find((o) => !o.bersama && sama(o.ids, idSaya(m)))
const urutKarakter = (o) => Object.entries(o.karakter).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
const barisKarakter = (o) => urutKarakter(o).map(([n, arr], i) => `${i + 1}. ${tampil(n)} — ${arr.length} gambar`).join('\n')

// Cari karakter berdasarkan nama, di koleksi pribadi dulu, lalu koleksi bersama
const cariKarakter = (sumber, cari) => {
  const k = slug(cari)
  if (!k) return null
  for (const o of sumber) if (o.karakter[k]) return { o, k }
  return null
}

// ---------- Sumber gambar online (hanya gambar aman) ----------
const alasan = (e) => e?.cause?.code || e?.message || 'gagal'

const ambilJson = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(10000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

const unduhGambar = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) })
  if (!r.ok) throw new Error(`gambar HTTP ${r.status}`)
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length < 500) throw new Error('gambar kosong')
  if (buf.length > 10 * 1024 * 1024) throw new Error('gambar terlalu besar')
  return buf
}

const nekosBest = async (kategori) => {
  const j = await ambilJson(`https://nekos.best/api/v2/${kategori}`)
  const url = j?.results?.[0]?.url
  if (!/^https:\/\//.test(url || '')) throw new Error('alamat gambar tidak ditemukan')
  return unduhGambar(url)
}

const waifuPics = async (kategori) => {
  const j = await ambilJson(`https://api.waifu.pics/sfw/${kategori}`)
  if (!/^https:\/\//.test(j?.url || '')) throw new Error('alamat gambar tidak ditemukan')
  return unduhGambar(j.url)
}

const SUMBER = {
  neko: [
    ['nekos.best', () => nekosBest('neko')],
    ['waifu.pics', () => waifuPics('neko')],
  ],
  waifu: [
    ['nekos.best', () => nekosBest('waifu')],
    ['waifu.pics', () => waifuPics('waifu')],
    ['nekos.best (neko)', () => nekosBest('neko')],
  ],
}

const dariInternet = async (kategori) => {
  const galat = []
  for (const [nama, ambil] of SUMBER[kategori]) {
    try {
      return { buf: await ambil() }
    } catch (e) {
      console.log(`✖ ${nama} (${kategori}): ${alasan(e)}`)
      galat.push(`${nama}: ${alasan(e)}`)
    }
  }
  return { galat }
}

const kirimGambar = async (sock, m, buf, caption) => {
  try {
    await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m.raw })
  } catch (e) {
    console.log(`✖ Gagal kirim gambar: ${e.message}`)
    await sock.sendMessage(m.chat, { document: buf, mimetype: 'image/jpeg', fileName: 'gambar.jpg', caption }, { quoted: m.raw })
  }
}

const kirimKoleksi = async (sock, m, o, k, idx) => {
  const arr = o.karakter[k]
  const buf = fs.readFileSync(path.join(dir, arr[idx].file))
  await kirimGambar(sock, m, buf, `💖 *${tampil(k)}*\n${idx + 1}/${arr.length}${o.bersama ? ' • koleksi bersama' : ''}`)
}

const pesanGagal = (galat) =>
  `Gagal mengambil gambar dari internet.\n\n${galat.map((g) => `• ${g}`).join('\n')}\n\n` +
  `Kemungkinan situsnya tidak terjangkau dari jaringanmu (diblokir atau masalah DNS). Coba:\n` +
  `1. Ganti Wi-Fi atau data seluler\n2. Setelan HP → cari "DNS pribadi" → isi dns.google\n3. Tambah gambar sendiri: reply foto dengan *${P}addwaifu <nama>*`

export default [
  {
    name: 'neko',
    cat: 'fun',
    desc: 'Gambar neko acak',
    run: async (sock, m) => {
      const h = await dariInternet('neko')
      if (h.buf) return kirimGambar(sock, m, h.buf, '🐱 Neko')

      // Sumber online gagal: pakai koleksi kalau ada
      const w = gudang()
      const ada = [orangDari(w, m), bersamaDari(w)].filter((o) => o && jumlah(o) > 0)
      if (ada.length) {
        await m.balas('ℹ️ Sumber online tidak terjangkau, mengirim dari koleksi.')
        const [k, arr] = acak(urutKarakter(ada[0]))
        return kirimKoleksi(sock, m, ada[0], k, Math.floor(Math.random() * arr.length))
      }
      await m.balas(pesanGagal(h.galat))
    },
  },
  {
    name: 'waifu',
    cat: 'fun',
    desc: 'Koleksi waifu per karakter (.waifu untuk daftar, .waifu hoshino untuk melihat, .waifu hoshino 2)',
    run: async (sock, m) => {
      const w = gudang()
      const sumber = [orangDari(w, m), bersamaDari(w)].filter((o) => o && jumlah(o) > 0)

      const args = [...m.args]
      let nomorGambar = null
      if (args.length >= 2 && /^\d{1,3}$/.test(args[args.length - 1])) nomorGambar = parseInt(args.pop(), 10)
      const cari = args.join(' ').trim()

      // Tanpa nama: tampilkan daftar karakter
      if (!cari) {
        if (!sumber.length) {
          const h = await dariInternet('waifu')
          if (h.buf) return kirimGambar(sock, m, h.buf, `💖 Waifu\n_Koleksimu masih kosong. Tambah: reply foto dengan ${P}addwaifu <nama>_`)
          return m.balas(pesanGagal(h.galat))
        }
        const blok = sumber.map((o) => `${o.bersama ? '📚 *KOLEKSI BERSAMA*' : '💖 *KOLEKSI WAIFU-MU*'} (${jumlah(o)} gambar)\n${barisKarakter(o)}`)
        const contoh = tampil(urutKarakter(sumber[0])[0][0])
        return m.balas(`${blok.join('\n\n')}\n\n▸ Lihat: *${P}waifu ${contoh}*\n▸ Gambar tertentu: *${P}waifu ${contoh} 2*\n▸ Tambah: reply foto dengan *${P}addwaifu <nama>*`)
      }

      if (!sumber.length) {
        return m.balas(`Koleksimu masih kosong.\nTambah dengan membalas sebuah foto: *${P}addwaifu ${tampil(slug(cari)) || 'hoshino'}*`)
      }

      let pilihan
      if (cari.toLowerCase() === 'acak') {
        const [k] = acak(urutKarakter(sumber[0]))
        pilihan = { o: sumber[0], k }
      } else {
        pilihan = cariKarakter(sumber, cari)
      }

      if (!pilihan) {
        return m.balas(`Karakter "${cari}" tidak ada.\n\n${sumber.map((o) => `${o.bersama ? '📚 Koleksi bersama' : '💖 Koleksimu'}:\n${barisKarakter(o)}`).join('\n\n')}`)
      }

      const arr = pilihan.o.karakter[pilihan.k]
      const idx = nomorGambar ? nomorGambar - 1 : Math.floor(Math.random() * arr.length)
      if (!arr[idx]) return m.balas(`Karakter ini hanya punya ${arr.length} gambar.`)
      try {
        await kirimKoleksi(sock, m, pilihan.o, pilihan.k, idx)
      } catch (e) {
        console.log(`✖ waifu: ${e.message}`)
        await m.balas(`Gagal mengirim gambar: ${e.message}`.slice(0, 300))
      }
    },
  },
  {
    name: 'addwaifu',
    cat: 'fun',
    desc: 'Tambah foto ke koleksi pribadimu: reply foto dengan .addwaifu <nama karakter>',
    run: async (sock, m) => {
      const k = slug(m.args.join(' '))
      const media = cariMedia(m, ['image'])

      if (!k) {
        return m.balas(
          `📸 *ADDWAIFU*\n\nKirim sebuah foto, lalu *reply foto itu* dengan:\n*${P}addwaifu <nama karakter>*\n\nContoh: ${P}addwaifu hoshino\n\n` +
            `Koleksimu terpisah dari orang lain dan dikelompokkan per nama.\nLihat: *${P}waifu* • Hapus: *${P}delwaifu <nama> <nomor>*`
        )
      }
      if (!media) return m.balas(`Reply sebuah *foto* dengan *${P}addwaifu ${tampil(k)}*, atau kirim foto dengan caption itu.`)

      const tunggu = (terakhirTambah.get(m.sender) || 0) + JEDA_TAMBAH - Date.now()
      if (!m.isOwner && tunggu > 0) return m.balas(`⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi sebelum menambah gambar.`)

      const w = gudang()
      if (total(w) >= MAKS_TOTAL) return m.balas('Penyimpanan koleksi bot penuh. Minta owner membersihkan.')

      let o = orangDari(w, m)
      if (!o) {
        o = { ids: [...idSaya(m)], nama: m.nama, karakter: {} }
        w.orang.push(o)
      } else {
        for (const id of idSaya(m)) if (!o.ids.includes(id)) o.ids.push(id)
        o.nama = m.nama
      }
      if (!m.isOwner && jumlah(o) >= MAKS_PER_ORANG) return m.balas(`Koleksimu penuh (maks ${MAKS_PER_ORANG} gambar). Hapus sebagian dengan ${P}delwaifu.`)

      try {
        const data = await unduh(sock, media.target)
        if (data.length > MAKS_UKURAN) return m.balas('Gambar terlalu besar (maks 6 MB).')

        fs.mkdirSync(dir, { recursive: true })
        const file = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${k}.jpg`
        fs.writeFileSync(path.join(dir, file), data)
        const id = ++w.nomor
        ;(o.karakter[k] ||= []).push({ id, file })
        simpanDB()
        terakhirTambah.set(m.sender, Date.now())

        // Konfirmasi: fotonya dikirim balik lengkap dengan nama
        const caption = `✅ *Disimpan ke koleksimu*\n💖 Nama: *${tampil(k)}*\n🖼️ Gambar ke-${o.karakter[k].length}\n📚 Total koleksimu: ${jumlah(o)} gambar\n\nLihat: *${P}waifu ${tampil(k)}*`
        try {
          await sock.sendMessage(m.chat, { image: data, caption }, { quoted: m.raw })
        } catch {
          await m.balas(caption)
        }
      } catch (e) {
        console.log(`✖ addwaifu: ${e.message}`)
        await m.balas(`Gagal menyimpan: ${e.message}`.slice(0, 300))
      }
    },
  },
  {
    name: 'delwaifu',
    cat: 'fun',
    desc: 'Hapus gambar dari koleksimu (.delwaifu hoshino 2, atau .delwaifu hoshino semua)',
    run: async (sock, m) => {
      const w = gudang()
      const args = [...m.args]
      let o
      if (m.isOwner && (args[0] || '').toLowerCase() === 'bersama') {
        args.shift()
        o = bersamaDari(w)
      } else {
        o = orangDari(w, m)
      }
      if (!o || !jumlah(o)) return m.balas('Koleksimu masih kosong.')

      let nomor = null
      let semua = false
      const akhir = (args[args.length - 1] || '').toLowerCase()
      if (args.length >= 2 && /^\d{1,3}$/.test(akhir)) nomor = parseInt(args.pop(), 10)
      else if (args.length >= 2 && akhir === 'semua') {
        args.pop()
        semua = true
      }

      const k = slug(args.join(' '))
      if (!k || !o.karakter[k]) return m.balas(`Karakter tidak ditemukan.\n\n${barisKarakter(o)}`)
      if (!nomor && !semua) return m.balas(`Mau hapus yang mana?\n▸ ${P}delwaifu ${tampil(k)} 2 — gambar ke-2\n▸ ${P}delwaifu ${tampil(k)} semua — seluruh karakter ini (${o.karakter[k].length} gambar)`)

      const arr = o.karakter[k]
      if (semua) {
        for (const x of arr) fs.rmSync(path.join(dir, x.file), { force: true })
        delete o.karakter[k]
        simpanDB()
        return m.balas(`🗑️ Karakter *${tampil(k)}* dihapus (${arr.length} gambar).`)
      }

      const x = arr[nomor - 1]
      if (!x) return m.balas(`Karakter ini hanya punya ${arr.length} gambar.`)
      fs.rmSync(path.join(dir, x.file), { force: true })
      arr.splice(nomor - 1, 1)
      if (!arr.length) delete o.karakter[k]
      simpanDB()
      await m.balas(`🗑️ Gambar ke-${nomor} dari *${tampil(k)}* dihapus.\n📚 Sisa koleksi: ${jumlah(o)} gambar.`)
    },
  },
]