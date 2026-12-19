import { getUser, simpanDB } from '../lib/db.js'

const rupiah = (n) => n.toLocaleString('id-ID')

export default {
  name: 'bank',
  cat: 'database',
  desc: 'Simpan poin aman dari taruhan (.bank, .bank setor 50, .bank tarik 20, atau "semua")',
  run: async (s, m) => {
    const u = getUser(m.sender, m.nama)
    u.bank ||= 0
    const sub = (m.args[0] || '').toLowerCase()

    if (!sub) {
      return m.balas(
        `🏦 *BANK*\n\nDi dompet: ${rupiah(u.poin)} poin\nDi bank  : ${rupiah(u.bank)} poin\n\n` +
          `.bank setor <jumlah>\n.bank tarik <jumlah>\n_Poin di bank tidak ikut hilang saat taruhan._`
      )
    }
    if (!['setor', 'tarik'].includes(sub)) return m.balas('Contoh: .bank setor 50 atau .bank tarik 20')

    const sumber = sub === 'setor' ? u.poin : u.bank
    const jumlah = (m.args[1] || '').toLowerCase() === 'semua' ? sumber : parseInt(m.args[1], 10)
    if (!jumlah || jumlah < 1) return m.balas(`Contoh: .bank ${sub} 50 (atau .bank ${sub} semua)`)
    if (jumlah > sumber) return m.balas(sub === 'setor' ? `Poin di dompet hanya ${rupiah(u.poin)}.` : `Saldo bank hanya ${rupiah(u.bank)}.`)

    if (sub === 'setor') {
      u.poin -= jumlah
      u.bank += jumlah
    } else {
      u.bank -= jumlah
      u.poin += jumlah
    }
    simpanDB()
    await m.balas(`✅ ${sub === 'setor' ? 'Setor' : 'Tarik'} ${rupiah(jumlah)} poin\n\nDompet: ${rupiah(u.poin)}\nBank  : ${rupiah(u.bank)}`)
  },
}