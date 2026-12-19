import { animePantun } from '../lib/data/anime.js'
import { acak } from '../lib/util.js'

const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID')
const angka = (s = '') => parseFloat(String(s).replace(/\./g, '').replace(',', '.'))

// ----- Zodiak -----
const batasZodiak = [
  [1, 20, 'Aquarius ♒'], [2, 19, 'Pisces ♓'], [3, 21, 'Aries ♈'], [4, 20, 'Taurus ♉'],
  [5, 21, 'Gemini ♊'], [6, 21, 'Cancer ♋'], [7, 23, 'Leo ♌'], [8, 23, 'Virgo ♍'],
  [9, 23, 'Libra ♎'], [10, 23, 'Scorpio ♏'], [11, 22, 'Sagitarius ♐'], [12, 22, 'Capricorn ♑'],
]
const cariZodiak = (bulan, hari) => {
  let hasil = 'Capricorn ♑'
  for (const [b, h, nama] of batasZodiak) {
    if (bulan > b || (bulan === b && hari >= h)) hasil = nama
  }
  return hasil
}

const pantun = [...animePantun,
  'Pergi ke pasar membeli ketupat,\nJangan lupa beli kelapa.\nKalau ingin hidup selamat,\nJangan lupa pakai helm di kepala. ⛑️',
  'Buah mangga buah kedondong,\nDimakan di bawah pohon rindang.\nKalau hati sedang bingung,\nIstirahat dulu biar tenang. 🌳',
  'Ke toko beli sepatu baru,\nPulangnya mampir beli kue.\nSemangat terus jangan ragu,\nSetiap usaha pasti ada hasilnya, ya! 💪',
  'Air tenang menghanyutkan,\nDi tepi telaga bunga melati.\nSabar dalam menjalani kehidupan,\nPasti ada hikmah di kemudian hari. 🌸',
  'Jalan-jalan ke kota Bogor,\nJangan lupa beli talas.\nKalau hari ini capek banget,\nBesok lagi coba lebih santai ya, bos. 😄',
  'Burung camar terbang tinggi,\nHinggap sebentar di dahan jati.\nJangan malu mencoba lagi,\nGagal itu bagian dari proses diri. 🕊️',
  'Beli es di siang hari,\nMinumnya segar sekali.\nTerima kasih sudah menemani,\nBot ini senang sekali. 🤖',
]

export default [
  {
    name: 'zodiak',
    cat: 'tools',
    desc: 'Cari zodiak dari tanggal lahir (.zodiak 17-08)',
    run: async (s, m) => {
      const t = (m.args[0] || '').match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.]\d{4})?$/)
      if (!t) return m.balas('Contoh: .zodiak 17-08\n(format tanggal-bulan, tahun boleh disertakan)')
      const hari = Number(t[1])
      const bulan = Number(t[2])
      const cek = new Date(2024, bulan - 1, hari)
      if (cek.getMonth() !== bulan - 1 || cek.getDate() !== hari) return m.balas('Tanggal tidak valid.')
      await m.balas(`🔮 Tanggal ${hari}-${bulan}\nZodiakmu: *${cariZodiak(bulan, hari)}*`)
    },
  },
  {
    name: 'pantun',
    cat: 'fun',
    desc: 'Pantun acak',
    run: async (s, m) => m.balas(`📜 *PANTUN*\n\n${acak(pantun)}`),
  },
  {
    name: 'cicilan',
    cat: 'tools',
    desc: 'Perkiraan cicilan (.cicilan 20000000 20 24 8) = harga, DP %, tenor bulan, bunga % per tahun',
    run: async (s, m) => {
      const harga = angka(m.args[0])
      const dp = angka(m.args[1])
      const tenor = parseInt(m.args[2], 10)
      const bunga = angka(m.args[3])
      if (isNaN(harga) || harga <= 0 || isNaN(dp) || dp < 0 || dp >= 100 || !tenor || tenor < 1 || tenor > 120 || isNaN(bunga) || bunga < 0 || bunga > 100) {
        return m.balas('Contoh: .cicilan 20000000 20 24 8\n(harga, DP %, tenor bulan, bunga % per tahun)\nBunga dihitung flat, hanya perkiraan.')
      }
      const bayarDP = (harga * dp) / 100
      const pokok = harga - bayarDP
      const totalBunga = (pokok * bunga * (tenor / 12)) / 100
      const perBulan = (pokok + totalBunga) / tenor
      await m.balas(
        `🧾 *PERKIRAAN CICILAN*\n\n` +
          `Harga      : ${rupiah(harga)}\n` +
          `DP ${dp}%    : ${rupiah(bayarDP)}\n` +
          `Pokok      : ${rupiah(pokok)}\n` +
          `Bunga flat : ${bunga}%/tahun, ${tenor} bulan\n\n` +
          `💰 *Cicilan: ${rupiah(perBulan)}/bulan*\n` +
          `Total bayar: ${rupiah(bayarDP + pokok + totalBunga)}\n\n` +
          `_Hanya perkiraan. Biaya admin, asuransi, dan metode bunga asli bisa berbeda._`
      )
    },
  },
]