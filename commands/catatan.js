import { getUser, simpanDB } from '../lib/db.js'

export default {
  name: 'catat',
  cat: 'tools',
  desc: 'Catatan pribadi (.catat beli bensin | .catat list | .catat hapus 1)',
  run: async (sock, m) => {
    const u = getUser(m.sender, m.nama)
    u.catatan ||= []
    const sub = (m.args[0] || '').toLowerCase()

    if (!m.args.length || sub === 'list') {
      if (!u.catatan.length) return m.balas('Belum ada catatan.\nContoh: .catat beli bensin')
      return m.balas('📝 *CATATANMU*\n\n' + u.catatan.map((c, i) => `${i + 1}. ${c}`).join('\n'))
    }

    if (sub === 'hapus') {
      if ((m.args[1] || '').toLowerCase() === 'semua') {
        u.catatan = []
        simpanDB()
        return m.balas('🗑️ Semua catatan dihapus.')
      }
      const n = parseInt(m.args[1], 10)
      if (!n || n < 1 || n > u.catatan.length) return m.balas('Contoh: .catat hapus 1 (atau .catat hapus semua)')
      const [dibuang] = u.catatan.splice(n - 1, 1)
      simpanDB()
      return m.balas(`🗑️ Dihapus: ${dibuang}`)
    }

    const isi = m.args.join(' ').trim()
    if (isi.length > 200) return m.balas('Catatan maksimal 200 karakter.')
    if (u.catatan.length >= 20) return m.balas('Catatan penuh (maks 20). Hapus dulu dengan .catat hapus <nomor>')
    u.catatan.push(isi)
    simpanDB()
    await m.balas(`✅ Dicatat (#${u.catatan.length}): ${isi}`)
  },
}