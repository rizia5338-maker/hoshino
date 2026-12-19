import { getUser, simpanDB } from '../lib/db.js'
import { acak, rand } from '../lib/util.js'
import { aktif } from '../lib/vip.js'
import { levelDari } from '../lib/level.js'
import {
  rods, rodAktif, punyaRod, tambahRod, items, langka,
  pilihBerbobot, acakItem, tambahItem, BOBOT_GACHA_ITEM, BOBOT_ADVENTURE,
} from '../lib/rpg.js'

const angka = (n) => Number(n || 0).toLocaleString('id-ID')
const fmtItem = (id) => `${langka[items[id].r].e} ${items[id].nama}`

// ----- Mancing -----
const tangkapan = [
  { n: 'Sepatu Bekas', e: '👞', p: 0, w: 12 },
  { n: 'Ikan Teri', e: '🐟', p: 3, w: 30 },
  { n: 'Ikan Mas', e: '🐠', p: 8, w: 25 },
  { n: 'Ikan Lele', e: '🐟', p: 12, w: 15 },
  { n: 'Kepiting', e: '🦀', p: 20, w: 8 },
  { n: 'Gurita', e: '🐙', p: 35, w: 5 },
  { n: 'Hiu Kecil', e: '🦈', p: 70, w: 2 },
  { n: 'Peti Harta', e: '💎', p: 150, w: 1 },
]
const JEDA_MANCING = 300000 // 5 menit
const JEDA_MANCING_VIP = 180000 // 3 menit

// ----- Gacha -----
const HARGA_ROD = 150
const HARGA_ITEM = 60
const JEDA_GACHA = 5000
const MAKS_PUTAR = 10
const kolamRod = [
  { id: 'fiber', w: 45 },
  { id: 'karbon', w: 30 },
  { id: 'emas', w: 15 },
  { id: 'legend', w: 8 },
  { id: 'mythic', w: 2 },
]
const urutLangka = ['legend', 'epic', 'rare', 'uncommon', 'common']
const terakhirGacha = new Map()

// ----- Adventure -----
const JEDA_ADV = 15 * 60000
const JEDA_ADV_VIP = 8 * 60000
const lokasi = [
  { n: 'Hutan Bambu', e: '🎋' },
  { n: 'Gua Gelap', e: '🕳️' },
  { n: 'Pantai Karang', e: '🏖️' },
  { n: 'Gunung Berapi', e: '🌋' },
  { n: 'Reruntuhan Kuno', e: '🏛️' },
  { n: 'Gurun Pasir', e: '🏜️' },
  { n: 'Rawa Berkabut', e: '🌫️' },
]
const ceritaMenang = [
  'menemukan jalan rahasia',
  'mengalahkan monster kecil',
  'membantu penduduk setempat',
  'menemukan sisa perkemahan lama',
]
const ceritaGagal = [
  'dikejar kawanan monster dan menjatuhkan sebagian poin',
  'tersesat dan terpaksa menyewa pemandu',
  'jatuh ke jurang kecil dan membayar pengobatan',
]

// Baca jumlah putaran dari argumen: kosong = 1, selain itu harus 1-10
const bacaJumlah = (arg) => {
  if (arg === undefined) return 1
  if (!/^\d+$/.test(arg)) return null
  const n = parseInt(arg, 10)
  return n >= 1 && n <= MAKS_PUTAR ? n : null
}

// Cek jeda dan kecukupan poin untuk total biaya. Mengembalikan pesan penolakan atau null.
const cekGacha = (u, m, total) => {
  const tunggu = (terakhirGacha.get(m.sender) || 0) + JEDA_GACHA - Date.now()
  if (tunggu > 0) return `⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi.`
  if (u.poin < total) return `💸 Poinmu kurang ${angka(total - u.poin)} lagi.\nButuh ${angka(total)}, kamu punya ${angka(u.poin)}.`
  return null
}

const tampilTas = async (s, m) => {
  const u = getUser(m.sender, m.nama)
  const punya = punyaRod(u)
  const aktifRod = rodAktif(u)

  let t = `╭─〔 🎒 *TAS* 〕\n│ 👤 ${u.nama || m.nama}\n│ 💰 ${angka(u.poin)} poin\n│\n`
  t += `│ 🎣 *Joran dipakai:*\n│ ${aktifRod.e} ${aktifRod.nama} (luck ${aktifRod.luck}x, poin ${aktifRod.mult}x)\n│\n`
  t += `│ 📦 *Joran dimiliki:*\n`
  for (const id of punya) t += `│ ${rods[id].e} ${rods[id].nama} • ${id}${id === u.rod ? ' ✅' : ''}\n`

  const inv = Object.entries(u.inv || {}).filter(([id, n]) => n > 0 && items[id])
  t += `│\n│ 🧰 *Item:*\n`
  if (!inv.length) t += `│ (kosong, coba .adventure atau .gachaitem)\n`
  let total = 0
  for (const [id, n] of inv) {
    total += n * items[id].nilai
    t += `│ ${fmtItem(id)} x${n} • ${id} (${items[id].nilai}/buah)\n`
  }
  t += `╰──────────────\n`
  if (inv.length) t += `Nilai jual semua item: ${angka(total)} poin\n`
  t += `_.jual <kode> [jumlah|semua] • .jual semua • .pakairod <kode>_`
  await m.balas(t)
}

export default [
  {
    name: 'mancing',
    cat: 'rpg',
    desc: 'Memancing dapat poin. Joran bagus = lebih beruntung. Jeda 5 menit (VIP 3 menit, hasil 1,5x)',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      const vip = aktif(u)
      const rod = rodAktif(u)
      const tunggu = (u.mancing || 0) + (vip ? JEDA_MANCING_VIP : JEDA_MANCING) - Date.now()
      if (tunggu > 0) return m.balas(`🎣 Umpan belum siap. Coba lagi ${Math.ceil(tunggu / 1000)} detik lagi.`)

      u.mancing = Date.now()
      // Joran bagus: tangkapan langka lebih sering, sepatu bekas lebih jarang
      const daftar = tangkapan.map((x) => ({
        ...x,
        w: x.p >= 35 ? x.w * rod.luck : x.p === 0 ? x.w / rod.luck : x.w,
      }))
      const hasil = pilihBerbobot(daftar)
      const dapat = Math.round(hasil.p * rod.mult * (vip ? 1.5 : 1))
      u.poin += dapat
      simpanDB()
      await m.balas(
        `🎣 *MANCING* (${rod.e} ${rod.nama})\n\nKamu mendapat ${hasil.e} *${hasil.n}*\n` +
          (dapat > 0 ? `💰 +${dapat} poin${vip ? ' (bonus VIP)' : ''}` : '😅 Tidak dapat poin kali ini.') +
          `\n\nTotal: ${angka(u.poin)} poin`
      )
    },
  },
  {
    name: 'adventure',
    cat: 'rpg',
    desc: 'Menjelajah dapat poin dan item. Jeda 15 menit (VIP 8 menit), makin tinggi level makin untung',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      const vip = aktif(u)
      const tunggu = (u.adv || 0) + (vip ? JEDA_ADV_VIP : JEDA_ADV) - Date.now()
      if (tunggu > 0) {
        const mnt = Math.floor(tunggu / 60000)
        const dtk = Math.ceil((tunggu % 60000) / 1000)
        return m.balas(`😮‍💨 Kamu masih kelelahan. Petualangan berikutnya ${mnt} menit ${dtk} detik lagi.`)
      }
      u.adv = Date.now()

      const tempat = acak(lokasi)
      const bonusLv = 1 + Math.min(levelDari(u.xp || 0), 20) * 0.03
      const r = Math.random()
      let teks = `🗺️ *ADVENTURE*\n${tempat.e} ${tempat.n}\n\n`

      if (r < 0.15) {
        // Gagal
        const rugi = Math.min(u.poin, rand(5, 15))
        u.poin -= rugi
        teks += `😵 Kamu ${acak(ceritaGagal)}.\n💸 -${rugi} poin`
      } else {
        const harta = r > 0.85 // 15% menemukan harta
        const poin = Math.round(rand(15, 45) * bonusLv * (harta ? 2 : 1))
        u.poin += poin
        teks += harta
          ? `✨ Kamu menemukan *HARTA TERSEMBUNYI*!\n💰 +${angka(poin)} poin`
          : `✅ Kamu ${acak(ceritaMenang)}.\n💰 +${angka(poin)} poin`

        // Peluang item: 35% biasa, selalu dapat kalau menemukan harta
        if (harta || Math.random() < 0.35) {
          const id = acakItem(BOBOT_ADVENTURE)
          tambahItem(u, id)
          teks += `\n🎁 Item: ${fmtItem(id)} (${langka[items[id].r].nama})`
        }
      }
      simpanDB()
      await m.balas(`${teks}\n\n💎 Total: ${angka(u.poin)} poin\n_Bonus level: ${bonusLv.toFixed(2)}x_`)
    },
  },
  {
    name: 'gacharod',
    cat: 'rpg',
    desc: `Gacha joran ${HARGA_ROD} poin/putaran, bisa 1-10 sekaligus (.gacharod 10)`,
    run: async (s, m) => {
      const n = bacaJumlah(m.args[0])
      if (!n) return m.balas(`Jumlah putaran harus 1-${MAKS_PUTAR}.\nContoh: .gacharod 5 (biaya ${angka(HARGA_ROD * 5)} poin)`)

      const u = getUser(m.sender, m.nama)
      const total = HARGA_ROD * n
      const tolak = cekGacha(u, m, total)
      if (tolak) return m.balas(tolak)

      terakhirGacha.set(m.sender, Date.now())
      u.poin -= total

      const baris = []
      let baru = 0
      let kembali = 0
      for (let i = 1; i <= n; i++) {
        const id = pilihBerbobot(kolamRod).id
        const rod = rods[id]
        if (tambahRod(u, id)) {
          baru++
          baris.push(`${i}. ${rod.e} ${rod.nama} 🆕`)
        } else {
          u.poin += rod.dupe
          kembali += rod.dupe
          baris.push(`${i}. ${rod.e} ${rod.nama} ♻️ +${rod.dupe}`)
        }
      }
      simpanDB()

      const aktifRod = rodAktif(u)
      await m.balas(
        `🎰 *GACHA JORAN x${n}* (-${angka(total)} poin)\n\n${baris.join('\n')}\n\n` +
          `🆕 Joran baru: ${baru}\n♻️ Poin pengganti duplikat: +${angka(kembali)}\n` +
          `🎣 Dipakai: ${aktifRod.e} ${aktifRod.nama}\n💰 Total: ${angka(u.poin)} poin\n\n` +
          `_Ganti joran dengan .pakairod <kode>_`
      )
    },
  },
  {
    name: 'gachaitem',
    cat: 'rpg',
    desc: `Gacha item ${HARGA_ITEM} poin/putaran, bisa 1-10 sekaligus (.gachaitem 10)`,
    run: async (s, m) => {
      const n = bacaJumlah(m.args[0])
      if (!n) return m.balas(`Jumlah putaran harus 1-${MAKS_PUTAR}.\nContoh: .gachaitem 5 (biaya ${angka(HARGA_ITEM * 5)} poin)`)

      const u = getUser(m.sender, m.nama)
      const total = HARGA_ITEM * n
      const tolak = cekGacha(u, m, total)
      if (tolak) return m.balas(tolak)

      terakhirGacha.set(m.sender, Date.now())
      u.poin -= total

      // Kumpulkan hasil per item
      const hasil = {}
      for (let i = 0; i < n; i++) {
        const id = acakItem(BOBOT_GACHA_ITEM)
        tambahItem(u, id)
        hasil[id] = (hasil[id] || 0) + 1
      }
      simpanDB()

      // Tampilkan dari yang paling langka
      const urut = Object.entries(hasil).sort(
        (a, b) => urutLangka.indexOf(items[a[0]].r) - urutLangka.indexOf(items[b[0]].r)
      )
      let nilai = 0
      const baris = urut.map(([id, jml]) => {
        nilai += items[id].nilai * jml
        return `${fmtItem(id)} x${jml} • ${id} (${items[id].nilai}/buah)`
      })

      await m.balas(
        `🎁 *GACHA ITEM x${n}* (-${angka(total)} poin)\n\n${baris.join('\n')}\n\n` +
          `📦 Nilai jual semuanya: ${angka(nilai)} poin\n💰 Total: ${angka(u.poin)} poin\n\n` +
          `_Jual dengan .jual <kode> atau .jual semua_`
      )
    },
  },
  { name: 'tas', cat: 'rpg', desc: 'Lihat joran dan item milikmu', run: tampilTas },
  { name: 'inventori', cat: 'rpg', desc: 'Sama seperti .tas', run: tampilTas },
  {
    name: 'jual',
    cat: 'rpg',
    desc: 'Jual item (.jual kristal 2, .jual kristal semua, .jual semua)',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      u.inv ||= {}
      const kode = (m.args[0] || '').toLowerCase()

      if (kode === 'semua') {
        let total = 0
        let jumlah = 0
        for (const [id, n] of Object.entries(u.inv)) {
          if (!items[id] || n < 1) continue
          total += n * items[id].nilai
          jumlah += n
          u.inv[id] = 0
        }
        if (!jumlah) return m.balas('Tasmu tidak punya item untuk dijual.')
        u.poin += total
        simpanDB()
        return m.balas(`💰 Menjual ${jumlah} item dan dapat *${angka(total)} poin*\nTotal: ${angka(u.poin)} poin`)
      }

      const it = items[kode]
      if (!it) return m.balas('Contoh: .jual kristal 2\n.jual kristal semua\n.jual semua\nLihat kode item di *.tas*')
      const punya = u.inv[kode] || 0
      if (punya < 1) return m.balas(`Kamu tidak punya ${it.nama}.`)
      const jml = (m.args[1] || '').toLowerCase() === 'semua' ? punya : parseInt(m.args[1] || '1', 10)
      if (!jml || jml < 1) return m.balas('Jumlah tidak valid. Contoh: .jual kristal 2')
      if (jml > punya) return m.balas(`${it.nama} milikmu hanya ${punya}.`)

      u.inv[kode] -= jml
      const dapat = jml * it.nilai
      u.poin += dapat
      simpanDB()
      await m.balas(`💰 Menjual ${jml}x ${fmtItem(kode)}\n+${angka(dapat)} poin\nTotal: ${angka(u.poin)} poin`)
    },
  },
  {
    name: 'pakairod',
    cat: 'rpg',
    desc: 'Ganti joran yang dipakai (.pakairod fiber)',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      const punya = punyaRod(u)
      const id = (m.args[0] || '').toLowerCase()
      if (!rods[id] || !punya.includes(id)) {
        return m.balas(`Contoh: .pakairod fiber\nJoranmu: ${punya.join(', ')}\nLihat di *.tas*`)
      }
      u.rod = id
      simpanDB()
      await m.balas(`✅ Sekarang memakai ${rods[id].e} *${rods[id].nama}*\nLuck ${rods[id].luck}x • Poin ${rods[id].mult}x`)
    },
  },
]