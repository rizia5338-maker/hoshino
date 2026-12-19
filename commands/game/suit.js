import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'

export default {
  name: 'suit',
  cat: 'game',
  desc: 'Suit lawan bot (.suit batu), menang +5 poin',
  run: async (sock, m) => {
    const pilihan = ['batu', 'gunting', 'kertas']
    const kamu = (m.args[0] || '').toLowerCase()
    if (!pilihan.includes(kamu)) return m.balas('Contoh: .suit batu')
    const bot = acak(pilihan)
    const kalahDari = { batu: 'gunting', gunting: 'kertas', kertas: 'batu' }
    let hasil = 'Seri 🤝'
    if (kalahDari[kamu] === bot) {
      hasil = 'Kamu menang! 🎉 +5 poin'
      getUser(m.sender, m.nama).poin += 5
      simpanDB()
    } else if (kalahDari[bot] === kamu) hasil = 'Kamu kalah 😝'
    await m.balas(`Kamu: ${kamu}\nBot: ${bot}\n\n${hasil}`)
  },
}