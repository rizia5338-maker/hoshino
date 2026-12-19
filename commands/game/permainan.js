import { getUser, simpanDB } from '../../lib/db.js'
import { tambahVip } from '../../lib/vip.js'
import { levelDari, pangkat, xpUntuk } from '../../lib/level.js'
import { pilihBerbobot } from '../../lib/rpg.js'

const angka = (n) => Number(n || 0).toLocaleString('id-ID')

// ----- Gacha poin -----
const HARGA_GACHA = 30
const MAKS_PUTAR = 10
const hadiahGacha = [
  { n: 'Zonk', e: '💨', p: 0, w: 40 },
  { n: '10 poin', e: '🪙', p: 10, w: 25 },
  { n: '20 poin', e: '🪙', p: 20, w: 15 },
  { n: '40 poin', e: '💰', p: 40, w: 10 },
  { n: '80 poin', e: '💰', p: 80, w: 5 },
  { n: '200 poin', e: '💎', p: 200, w: 3 },
  { n: '500 poin', e: '🏆', p: 500, w: 1.9 },
  { n: 'VIP 1 Hari', e: '👑', vip: 1, w: 0.1 },
]
const JEDA_GACHA = 5000
const terakhirGacha = new Map()

const bacaJumlah = (arg) => {
  if (arg === undefined) return 1
  if (!/^\d+$/.test(arg)) return null
  const n = parseInt(arg, 10)
  return n >= 1 && n <= MAKS_PUTAR ? n : null
}

export default [
  {
    name: 'gacha',
    cat: 'game',
    desc: `Gacha poin ${HARGA_GACHA} poin/putaran, bisa 1-10 sekaligus (.gacha 10). Hadiah sampai 500 poin atau VIP`,
    run: async (s, m) => {
      const n = bacaJumlah(m.args[0])
      if (!n) return m.balas(`Jumlah putaran harus 1-${MAKS_PUTAR}.\nContoh: .gacha 5 (biaya ${angka(HARGA_GACHA * 5)} poin)`)

      const u = getUser(m.sender, m.nama)
      const total = HARGA_GACHA * n
      const tunggu = (terakhirGacha.get(m.sender) || 0) + JEDA_GACHA - Date.now()
      if (tunggu > 0) return m.balas(`⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi.`)
      if (u.poin < total) return m.balas(`💸 Poinmu kurang ${angka(total - u.poin)} lagi.\nButuh ${angka(total)}, kamu punya ${angka(u.poin)}.`)

      terakhirGacha.set(m.sender, Date.now())
      u.poin -= total

      let menangPoin = 0
      let hariVip = 0
      const baris = []
      for (let i = 1; i <= n; i++) {
        const h = pilihBerbobot(hadiahGacha)
        if (h.vip) {
          tambahVip(u, h.vip)
          hariVip += h.vip
          baris.push(`${i}. ${h.e} ${h.n} 🎉`)
        } else {
          u.poin += h.p
          menangPoin += h.p
          baris.push(`${i}. ${h.e} ${h.n}`)
        }
      }
      simpanDB()

      const selisih = menangPoin - total
      let t = `🎰 *GACHA POIN x${n}* (-${angka(total)} poin)\n\n${baris.join('\n')}\n\n`
      t += `🏆 Hadiah poin: +${angka(menangPoin)}\n`
      if (hariVip) t += `👑 VIP bertambah ${hariVip} hari\n`
      t += `${selisih >= 0 ? '📈 Untung' : '📉 Rugi'}: ${selisih >= 0 ? '+' : ''}${angka(selisih)} poin\n`
      t += `💰 Total: ${angka(u.poin)} poin`
      await m.balas(t)
    },
  },
  {
    name: 'pangkat',
    cat: 'database',
    desc: 'Daftar pangkat dan syarat level',
    run: async (s, m) => {
      const u = getUser(m.sender, m.nama)
      const lv = levelDari(u.xp || 0)
      const tingkat = [0, 3, 6, 10, 15, 20, 30]
      let t = `🏅 *DAFTAR PANGKAT*\n\n`
      tingkat.forEach((l, i) => {
        const akhir = tingkat[i + 1]
        const aktifSekarang = lv >= l && (akhir === undefined || lv < akhir)
        t += `${aktifSekarang ? '➤' : '▫️'} ${pangkat(l)}\n    Level ${l}${akhir ? `-${akhir - 1}` : '+'} • ${angka(xpUntuk(l))} XP\n`
      })
      t += `\nLevelmu: *${lv}* (${pangkat(lv)})`
      await m.balas(t)
    },
  },
]