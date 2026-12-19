;import { getUser, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { ambilTarget } from '../lib/target.js'

export default {
  name: 'transfer',
  cat: 'database',
  desc: 'Kirim poin (.transfer 628xxx 50, atau tag/reply orang lalu .transfer 50)',
  run: async (sock, m) => {
    const t = ambilTarget(m)
    const jumlah = parseInt(m.args[m.args.length - 1], 10)
    if (!t || !jumlah || jumlah < 1 || jumlah > 1000) {
      return m.balas('Contoh: .transfer 6281234567890 50\nAtau tag/reply orangnya: .transfer 50\n(jumlah 1-1000 poin)')
    }
    if (t.jid === m.sender || t.nomor === nomorDari(m.sender)) return m.balas('Tidak bisa transfer ke diri sendiri.')
    const u = getUser(m.sender, m.nama)
    if (u.poin < jumlah) return m.balas(`Poinmu kurang. Poin sekarang: ${u.poin}`)
    const p = getUser(t.jid)
    u.poin -= jumlah
    p.poin += jumlah
    simpanDB()
    await m.balas(`💸 Transfer berhasil!\n${jumlah} poin → ${t.nomor}\n\n💰 Poinmu sekarang: ${u.poin}`)
  },
}