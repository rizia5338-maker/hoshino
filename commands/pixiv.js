import { acak } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix
const JEDA = 10000 // jeda per orang supaya tidak dibatasi Pixiv
const MAKS_UKURAN = 8 * 1024 * 1024
const terakhir = new Map()

const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'
const HEADERS = { 'user-agent': UA, referer: 'https://www.pixiv.net/', 'accept-language': 'en-US,en;q=0.9' }
const terlarang = /\b(r-?18g?|nsfw|hentai|lewd|porn|bokep)\b/i
const alasan = (e) => e?.cause?.code || e?.message || 'gagal'

const ambilJson = async (url) => {
  const r = await fetch(url, { headers: { ...HEADERS, accept: 'application/json' }, signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const j = await r.json()
  if (j?.error) throw new Error(j.message || 'Pixiv menolak permintaan')
  return j
}

// Hanya karya aman: xRestrict 0 dan sanity level maksimal 2; animasi (ugoira) dilewati
const aman = (d) => d?.id && d.xRestrict === 0 && (d.sl === undefined || d.sl <= 2) && d.illustType !== 2

const cari = async (q) => {
  const enc = encodeURIComponent(q)
  for (const p of [1 + Math.floor(Math.random() * 3), 1]) {
    const j = await ambilJson(
      `https://www.pixiv.net/ajax/search/artworks/${enc}?word=${enc}&order=date_d&mode=safe&p=${p}&s_mode=s_tag&type=all&lang=en`
    )
    const hasil = (j?.body?.illustManga?.data || []).filter(aman)
    if (hasil.length) return hasil
  }
  return []
}

const infoKarya = async (id) => {
  const j = await ambilJson(`https://www.pixiv.net/ajax/illust/${id}?lang=en`)
  const b = j?.body
  if (!b) throw new Error('karya tidak ditemukan')
  return b
}

const urlGambar = async (id) => {
  const j = await ambilJson(`https://www.pixiv.net/ajax/illust/${id}/pages?lang=en`)
  const u = j?.body?.[0]?.urls
  const url = u?.regular || u?.original
  if (!/^https:\/\//.test(url || '')) throw new Error('alamat gambar tidak ditemukan')
  return url
}

const unduh = async (url) => {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(30000) })
  if (!r.ok) throw new Error(`gambar HTTP ${r.status}`)
  if (!(r.headers.get('content-type') || '').startsWith('image/')) throw new Error('balasan bukan gambar')
  const buf = Buffer.from(await r.arrayBuffer())
  if (buf.length < 500) throw new Error('gambar kosong')
  if (buf.length > MAKS_UKURAN) throw new Error('gambar terlalu besar')
  return buf
}

const bantuan =
  `🎨 *PIXIV*\n\n` +
  `▸ ${P}pixiv <tag> — cari karya (contoh: ${P}pixiv landscape)\n` +
  `▸ ${P}pixiv <id> — tampilkan karya tertentu (angka di link artworks)\n\n` +
  `Hanya karya aman untuk semua umur.`

export default {
  name: 'pixiv',
  cat: 'media',
  desc: 'Cari gambar di Pixiv, hanya yang aman (.pixiv landscape atau .pixiv 149562235)',
  run: async (sock, m) => {
    const q = m.args.join(' ').trim()
    if (!q) return m.balas(bantuan)
    if (q.length > 50) return m.balas('Kata kunci maksimal 50 karakter.')
    if (terlarang.test(q)) return m.balas('🚫 Fitur ini hanya menampilkan karya aman untuk semua umur.')

    const tunggu = (terakhir.get(m.sender) || 0) + JEDA - Date.now()
    if (!m.isOwner && tunggu > 0) return m.balas(`⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi.`)
    terakhir.set(m.sender, Date.now())

    try {
      let id
      let judul
      let seniman
      let halaman = 1
      let tag = []

      if (/^\d{5,12}$/.test(q)) {
        // Karya tertentu: pastikan aman dulu
        const b = await infoKarya(q)
        if (b.xRestrict !== 0 || (b.sl !== undefined && b.sl > 2)) {
          return m.balas('🚫 Karya itu bukan untuk semua umur, jadi tidak ditampilkan.')
        }
        id = b.id || q
        judul = b.title
        seniman = b.userName
        halaman = b.pageCount || 1
        tag = (b.tags?.tags || []).map((t) => t.tag).slice(0, 4)
      } else {
        const hasil = await cari(q)
        if (!hasil.length) return m.balas(`Tidak ada karya aman untuk "${q}".\nCoba tag lain, biasanya dalam bahasa Inggris atau Jepang.`)
        const d = acak(hasil)
        id = d.id
        judul = d.title
        seniman = d.userName
        halaman = d.pageCount || 1
        tag = (d.tags || []).slice(0, 4)
      }

      const buf = await unduh(await urlGambar(id))
      const caption =
        `🎨 *${judul || 'Tanpa judul'}*\n👤 ${seniman || '-'}\n` +
        (tag.length ? `🏷️ ${tag.join(', ')}\n` : '') +
        (halaman > 1 ? `📄 ${halaman} halaman (ini halaman pertama)\n` : '') +
        `🔗 https://www.pixiv.net/artworks/${id}\n\n_Hak cipta milik senimannya._`
      await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m.raw })
    } catch (e) {
      console.log(`✖ pixiv: ${alasan(e)}`)
      await m.balas(
        `Gagal mengambil dari Pixiv: ${alasan(e)}\n\n` +
          `Kemungkinan situsnya tidak terjangkau dari jaringanmu atau Pixiv memblokir permintaan bot. Coba:\n` +
          `1. Ganti Wi-Fi atau data seluler\n2. Setelan HP → cari "DNS pribadi" → isi dns.google\n3. Coba lagi beberapa menit lagi`.slice(0, 500)
      )
    }
  },
}