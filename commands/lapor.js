import { db, simpanDB } from '../lib/db.js'
import { laporAktif, laporError, penerimaLaporan } from '../lib/lapor.js'
import { nomorDari } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix

export default {
  name: 'lapor',
  cat: 'owner',
  owner: true,
  desc: 'Atur laporan error otomatis ke owner (.lapor on, .lapor off, .lapor tes)',
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()

    if (sub === 'on' || sub === 'off') {
      db.settings.laporError = sub === 'on'
      simpanDB()
      return m.balas(`🐞 Laporan error otomatis: *${sub.toUpperCase()}*`)
    }

    if (sub === 'tes') {
      await laporError(sock, { jenis: 'tes', nama: 'lapor', m, e: new Error(`Ini hanya contoh laporan error (tes) #${Date.now() % 100000}`), tes: true })
      return m.balas('🧪 Laporan tes dikirim. Cek "Pesan ke diri sendiri" dan chat owner tambahan.')
    }

    const s = db.settings.statError
    const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
    const penerima = penerimaLaporan(sock).map((j) => nomorDari(j))
    await m.balas(
      `🐞 *LAPORAN ERROR*\n\nStatus: ${laporAktif() ? '✅ ON' : '⛔ OFF'}\nError hari ini: ${s?.tgl === hariIni ? s.n : 0}\nPenerima: ${penerima.join(', ') || '-'}\n\n` +
        `▸ ${P}lapor on / off\n▸ ${P}lapor tes\n\n_Error yang sama dilaporkan sekali per 10 menit, maksimal 8 laporan per jam._`
    )
  },
}