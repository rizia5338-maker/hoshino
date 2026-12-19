import { commands } from '../lib/loader.js'
import { config } from '../config.js'

const P = config.prefix || '.'

// [nama perintah, kode menu, judul]
const DAFTAR = [
  ['menuai', 'ai', '🤖 AI & ASISTEN'],
  ['menugame', 'game', '🎮 GAME'],
  ['menuekonomi', 'ekonomi', '💰 EKONOMI'],
  ['menurpg', 'rpg', '🎒 RPG & PETUALANG'],
  ['menufun', 'fun', '🎉 FUN'],
  ['menuanime', 'anime', '🎌 ANIME & JEPANG'],
  ['menutools', 'tools', '🛠️ ALAT'],
  ['menumedia', 'media', '📥 DOWNLOAD & MEDIA'],
  ['menugrup', 'group', '👥 GRUP'],
  ['menuvip', 'vip', '👑 VIP SHOP'],
  ['menuinfo', 'info', '📌 INFO'],
]

// Nama lain untuk menu yang sama (tidak ikut tampil di .kategori)
const ALIAS = [
  ['funmenu', 'fun', '🎉 FUN'],
  ['aimenu', 'ai', '🤖 AI & ASISTEN'],
  ['ekonomimenu', 'ekonomi', '💰 EKONOMI'],
]

// Perintah yang dipindah ke menu tertentu berdasarkan namanya (paling diutamakan)
const NAMA_KE_MENU = {
  // AI
  ai: 'ai', hoshino: 'ai', grok: 'ai', terjemah: 'ai', rangkum: 'ai',
  // Game
  impostor: 'game',
  // Anime & Jepang
  kana: 'anime', jepang: 'anime', neko: 'anime', waifu: 'anime',
  addwaifu: 'anime', delwaifu: 'anime', cekotaku: 'anime',
}

// Kategori bawaan command -> menu
const KATEGORI_KE_MENU = {
  game: 'game', puzzle: 'game', catur: 'game',
  ekonomi: 'ekonomi', database: 'ekonomi', bank: 'ekonomi', usaha: 'ekonomi', transfer: 'ekonomi',
  rpg: 'rpg',
  fun: 'fun', hiburan: 'fun',
  anime: 'anime',
  tools: 'tools', utilitas: 'tools', alat: 'tools',
  media: 'media', download: 'media',
  group: 'group', grup: 'group',
  vip: 'vip', shop: 'vip',
  info: 'info',
  ai: 'ai',
}

// Kategori yang sengaja tidak ditampilkan di .menulain
const SEMBUNYI = new Set(['owner'])

const menuDari = (c) => c.menu || NAMA_KE_MENU[c.name] || KATEGORI_KE_MENU[c.cat] || null

const urut = (a, b) => a.name.localeCompare(b.name)

const kelompok = (kode) => {
  const lihat = new Set()
  return [...commands.values()]
    .filter((c) => {
      if (c.hidden || menuDari(c) !== kode || lihat.has(c.name)) return false
      lihat.add(c.name)
      return true
    })
    .sort(urut)
}

const kelompokLain = () => {
  const hasil = {}
  for (const c of commands.values()) {
    if (c.hidden || SEMBUNYI.has(c.cat) || menuDari(c)) continue
    const k = c.cat || 'lainnya'
    hasil[k] = hasil[k] || []
    if (!hasil[k].some((x) => x.name === c.name)) hasil[k].push(c)
  }
  for (const k of Object.keys(hasil)) hasil[k].sort(urut)
  return hasil
}

// ── Tampilan ──────────────────────────────
const garis = '──────────────────'
const kotak = (judul, daftar) =>
  `╭───「 ${judul} 」\n${daftar.map((c) => `│  ✧ ${P}${c.name}`).join('\n')}\n╰${garis}\n ${daftar.length} perintah  •  ${P}help <perintah>`

const buatMenu = ([nama, kode, judul]) => ({
  name: nama,
  hidden: true,
  cat: 'info',
  desc: `Menu ${judul}`,
  run: async (sock, m) => {
    const daftar = kelompok(kode)
    if (!daftar.length) return m.balas(`╭───「 ${judul} 」\n│  Belum ada perintah.\n╰${garis}`)
    await m.balas(kotak(judul, daftar))
  },
})

export default [
  ...DAFTAR.map(buatMenu),
  ...ALIAS.map(buatMenu),
  {
    name: 'menulain',
    hidden: true,
    cat: 'info',
    desc: 'Perintah yang belum punya menu sendiri',
    run: async (sock, m) => {
      const lain = Object.entries(kelompokLain())
      if (!lain.length) return m.balas('Semua perintah sudah punya menu.')
      const teks = lain
        .map(([k, d]) => `╭───「 📦 ${k.toUpperCase()} 」\n${d.map((c) => `│  ✧ ${P}${c.name}`).join('\n')}\n╰${garis}`)
        .join('\n\n')
      await m.balas(teks)
    },
  },
  {
    name: 'kategori',
    cat: 'info',
    desc: 'Daftar menu per kategori',
    run: async (sock, m) => {
      const baris = DAFTAR.map(([nama, kode, judul]) => `│  ✧ ${P}${nama} — ${judul} (${kelompok(kode).length})`)
      const jumlahLain = Object.values(kelompokLain()).reduce((a, d) => a + d.length, 0)
      if (jumlahLain) baris.push(`│  ✧ ${P}menulain — 📦 Lain-lain (${jumlahLain})`)
      await m.balas(`╭───「 🗂️ MENU KATEGORI 」\n${baris.join('\n')}\n╰${garis}\n Semua fitur sekaligus: ${P}allmenu`)
    },
  },
]