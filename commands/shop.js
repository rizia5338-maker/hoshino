import { getUser, simpanDB } from '../lib/db.js'
import { aktif, sisa, formatSisa, tambahVip } from '../lib/vip.js'
import { rods, punyaRod, tambahRod, rodAktif } from '../lib/rpg.js'

const angka = (n) => Number(n || 0).toLocaleString('id-ID')

const barang = {
  trial: { nama: 'VIP Trial', hari: 1, harga: 50, sekali: true, ikon: '🎁' },
  vip3: { nama: 'VIP 3 Hari', hari: 3, harga: 250, ikon: '🥉' },
  vip7: { nama: 'VIP 7 Hari', hari: 7, harga: 500, ikon: '🥈' },
  vip30: { nama: 'VIP 30 Hari', hari: 30, harga: 1500, ikon: '🥇', label: '🔥 TERLARIS' },
  vip90: { nama: 'VIP 90 Hari', hari: 90, harga: 4000, ikon: '💎', label: '💸 PALING HEMAT' },
}

// Joran yang dijual di shop (Legenda dan Mythic hanya dari .gacharod)
const joranShop = ['fiber', 'karbon', 'emas']

const perHariDasar = barang.vip3.harga / barang.vip3.hari
const hemat = (b) => (b.sekali ? 0 : Math.round((1 - b.harga / b.hari / perHariDasar) * 100))

export default [
  {
    name: 'shop',
    cat: 'vip',
    desc: 'Toko VIP dan joran (.shop, lalu beli dengan .beli <kode>)',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      const punya = punyaRod(u)
      const rod = rodAktif(u)

      let t = `╭─〔 🛒 *SHOP* 〕\n`
      t += `│ 👤 ${u.nama || m.nama}\n`
      t += `│ 💰 Dompet : ${angka(u.poin)} poin\n`
      t += `│ 👑 Status : ${aktif(u) ? `VIP (sisa ${formatSisa(sisa(u))})` : 'Free'}\n`
      t += `│ 🎣 Joran  : ${rod.e} ${rod.nama}\n`
      t += `├──────────────\n`
      t += `│ 👑 *PAKET VIP*\n`

      for (const [kode, b] of Object.entries(barang)) {
        t += `│\n│ ${b.ikon} *${b.nama}*${b.label ? `  ${b.label}` : ''}\n`
        t += `│    💰 ${angka(b.harga)} poin • ${b.hari} hari\n`
        if (b.sekali) t += `│    ↳ sekali per akun\n`
        else if (hemat(b) > 0) t += `│    ↳ hemat ${hemat(b)}% per hari\n`
        t += `│    ➜ *.beli ${kode}*\n`
      }

      t += `│\n├──────────────\n`
      t += `│ 🎣 *JORAN MANCING*\n`
      for (const id of joranShop) {
        const r = rods[id]
        t += `│\n│ ${r.e} *${r.nama}*${punya.includes(id) ? ' ✅ dimiliki' : ''}\n`
        t += `│    💰 ${angka(r.harga)} poin\n`
        t += `│    🍀 Luck ${r.luck}x • 💎 Poin ${r.mult}x\n`
        if (!punya.includes(id)) t += `│    ➜ *.beli ${id}*\n`
      }
      t += `│\n│ 🔱🌈 Joran Legenda & Mythic hanya dari *.gacharod*\n`

      t += `│\n├──────────────\n`
      t += `│ ✨ *KEUNTUNGAN VIP*\n`
      t += `│ ▸ XP 2x dari tiap perintah\n`
      t += `│ ▸ .vipbonus 50-100 poin / 12 jam\n`
      t += `│ ▸ .mancing dan .adventure lebih cepat\n`
      t += `╰──────────────\n`
      t += `_Beli VIP saat masih aktif memperpanjang masanya._`
      await m.balas(t)
    },
  },
  {
    name: 'beli',
    cat: 'vip',
    desc: 'Beli barang di shop (.beli trial, .beli vip7, .beli fiber)',
    run: async (s, m) => {
      const kode = (m.args[0] || '').toLowerCase()
      const u = getUser(m.sender, m.nama)

      // ----- Beli joran -----
      if (joranShop.includes(kode)) {
        const r = rods[kode]
        if (punyaRod(u).includes(kode)) return m.balas(`Kamu sudah punya ${r.nama}. Pakai dengan .pakairod ${kode}`)
        if (u.poin < r.harga) {
          return m.balas(`💸 Poinmu kurang ${angka(r.harga - u.poin)} lagi.\nButuh ${angka(r.harga)}, kamu punya ${angka(u.poin)}.`)
        }
        u.poin -= r.harga
        tambahRod(u, kode)
        simpanDB()
        return m.balas(
          `╭─〔 🧾 *STRUK PEMBELIAN* 〕\n` +
            `│ ${r.e} ${r.nama}\n` +
            `│ 💰 Harga : ${angka(r.harga)} poin\n` +
            `│ 🍀 Luck ${r.luck}x • 💎 Poin ${r.mult}x\n` +
            `│ 💎 Poin  : ${angka(u.poin)}\n` +
            `╰──────────────\n` +
            (u.rod === kode ? 'Joran baru langsung dipakai. Coba *.mancing*!' : `Pakai dengan *.pakairod ${kode}*`)
        )
      }

      // ----- Beli VIP -----
      const b = barang[kode]
      if (!b) return m.balas(`Kode tidak ada. Lihat daftar di *.shop*\nKode: ${[...Object.keys(barang), ...joranShop].join(', ')}`)
      if (b.sekali && u.trialDipakai) return m.balas('Paket trial hanya bisa dibeli satu kali per akun.')
      if (u.poin < b.harga) {
        return m.balas(`💸 Poinmu kurang ${angka(b.harga - u.poin)} lagi.\nButuh ${angka(b.harga)}, kamu punya ${angka(u.poin)}.\n\nCari poin lewat .daily, .kerja, .mancing, .adventure, atau game.`)
      }
      u.poin -= b.harga
      if (b.sekali) u.trialDipakai = true
      tambahVip(u, b.hari)
      simpanDB()
      await m.balas(
        `╭─〔 🧾 *STRUK PEMBELIAN* 〕\n` +
          `│ ${b.ikon} ${b.nama}\n` +
          `│ 💰 Harga   : ${angka(b.harga)} poin\n` +
          `│ 👑 VIP sisa: ${formatSisa(sisa(u))}\n` +
          `│ 💎 Poin    : ${angka(u.poin)}\n` +
          `╰──────────────\n` +
          `Terima kasih! Coba *.vipbonus* untuk klaim bonus VIP.`
      )
    },
  },
]