import { getUser, simpanDB } from '../../lib/db.js'
import { acak, rand } from '../../lib/util.js'

const cekTaruhan = async (m, teks) => {
  const taruhan = parseInt(teks, 10)
  if (!taruhan || taruhan < 1 || taruhan > 100) {
    await m.balas('Taruhan harus 1-100 poin.')
    return null
  }
  const u = getUser(m.sender, m.nama)
  if (u.poin < taruhan) {
    await m.balas(`Poinmu kurang. Poin sekarang: ${u.poin}`)
    return null
  }
  return taruhan
}

export default [
  {
    name: 'dadu',
    cat: 'game',
    desc: 'Lempar dadu',
    run: async (sock, m) => m.balas(`🎲 Dadumu: *${rand(1, 6)}*`),
  },
  {
    name: 'slot',
    cat: 'game',
    desc: 'Taruhan poin (.slot 10), taruhan 1-100',
    run: async (sock, m) => {
      const taruhan = await cekTaruhan(m, m.args[0])
      if (!taruhan) return
      const u = getUser(m.sender, m.nama)
      const ikon = ['🍒', '🍋', '🍇', '🔔', '7️⃣']
      const r = [acak(ikon), acak(ikon), acak(ikon)]
      const beda = new Set(r).size
      let hasil
      if (beda === 1) {
        u.poin += taruhan * 4
        hasil = `🎉 JACKPOT! +${taruhan * 4} poin`
      } else if (beda === 2) {
        u.poin += taruhan
        hasil = `Lumayan! +${taruhan} poin`
      } else {
        u.poin -= taruhan
        hasil = `Zonk 😝 -${taruhan} poin`
      }
      simpanDB()
      await m.balas(`🎰 [ ${r.join(' | ')} ]\n\n${hasil}\n💰 Total: ${u.poin}`)
    },
  },
  {
    name: 'koin',
    cat: 'game',
    desc: 'Lempar koin (.koin kepala 10), taruhan 1-100',
    run: async (sock, m) => {
      const tebak = (m.args[0] || '').toLowerCase()
      if (!['kepala', 'ekor'].includes(tebak)) return m.balas('Contoh: .koin kepala 10')
      const taruhan = await cekTaruhan(m, m.args[1])
      if (!taruhan) return
      const u = getUser(m.sender, m.nama)
      const hasil = acak(['kepala', 'ekor'])
      const menang = hasil === tebak
      u.poin += menang ? taruhan : -taruhan
      simpanDB()
      await m.balas(
        `🪙 Hasil: *${hasil}*\n\n${menang ? `Benar! +${taruhan} poin 🎉` : `Salah 😝 -${taruhan} poin`}\n💰 Total: ${u.poin}`
      )
    },
  },
]