;const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']

const kata = (n) => {
  n = Math.floor(n)
  if (n < 12) return satuan[n]
  if (n < 20) return kata(n - 10) + ' belas'
  if (n < 100) return kata(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + kata(n % 10) : '')
  if (n < 200) return 'seratus' + (n > 100 ? ' ' + kata(n - 100) : '')
  if (n < 1000) return kata(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + kata(n % 100) : '')
  if (n < 2000) return 'seribu' + (n > 1000 ? ' ' + kata(n - 1000) : '')
  if (n < 1e6) return kata(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + kata(n % 1000) : '')
  if (n < 1e9) return kata(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + kata(n % 1e6) : '')
  if (n < 1e12) return kata(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + kata(n % 1e9) : '')
  return kata(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + kata(n % 1e12) : '')
}

const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID')

// "150.000" atau "150000" -> 150000, "12,5" -> 12.5
const angka = (s = '') => parseFloat(String(s).replace(/\./g, '').replace(',', '.'))

const grup = {
  panjang: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mil: 1609.344, inci: 0.0254, kaki: 0.3048 },
  berat: { kg: 1, g: 0.001, ton: 1000, lb: 0.45359237, oz: 0.028349523125 },
  volume: { l: 1, ml: 0.001, galon: 3.785411784 },
}

export default [
  {
    name: 'terbilang',
    cat: 'tools',
    desc: 'Angka jadi tulisan (.terbilang 1500000)',
    run: async (s, m) => {
      const n = angka(m.args[0])
      if (isNaN(n) || n < 0 || n >= 1e15) return m.balas('Contoh: .terbilang 1500000\n(angka bulat 0 sampai 999 triliun)')
      const hasil = n === 0 ? 'nol' : kata(n)
      await m.balas(`🔢 ${Math.floor(n).toLocaleString('id-ID')}\n\n*${hasil} rupiah*`)
    },
  },
  {
    name: 'diskon',
    cat: 'tools',
    desc: 'Hitung diskon & PPN (.diskon 150000 20) atau (.diskon 150000 20 11)',
    run: async (s, m) => {
      const harga = angka(m.args[0])
      const persen = angka(m.args[1])
      const ppn = m.args[2] !== undefined ? angka(m.args[2]) : 0
      if (isNaN(harga) || isNaN(persen) || harga <= 0 || persen < 0 || persen > 100 || isNaN(ppn) || ppn < 0 || ppn > 100) {
        return m.balas('Contoh: .diskon 150000 20\nDengan PPN 11%: .diskon 150000 20 11\n(harga, persen diskon, persen PPN opsional)')
      }
      const potongan = (harga * persen) / 100
      const setelah = harga - potongan
      const pajak = (setelah * ppn) / 100
      let t =
        `🏷️ *HITUNG DISKON*\n\n` +
        `Harga awal : ${rupiah(harga)}\n` +
        `Diskon ${persen}% : -${rupiah(potongan)}\n` +
        `Setelah diskon: ${rupiah(setelah)}\n`
      if (ppn > 0) t += `PPN ${ppn}% : +${rupiah(pajak)}\n`
      t += `\n💰 *Bayar: ${rupiah(setelah + pajak)}*`
      await m.balas(t)
    },
  },
  {
    name: 'konversi',
    cat: 'tools',
    desc: 'Konversi satuan (.konversi 10 km mil), panjang/berat/volume',
    run: async (s, m) => {
      const n = angka(m.args[0])
      const dari = (m.args[1] || '').toLowerCase()
      const ke = (m.args[2] || '').toLowerCase()
      const g = Object.values(grup).find((x) => x[dari] && x[ke])
      if (isNaN(n) || !g) {
        return m.balas(
          'Contoh: .konversi 10 km mil\n\n' +
            `Panjang: ${Object.keys(grup.panjang).join(', ')}\n` +
            `Berat: ${Object.keys(grup.berat).join(', ')}\n` +
            `Volume: ${Object.keys(grup.volume).join(', ')}\n\n` +
            'Kedua satuan harus dalam kelompok yang sama.'
        )
      }
      const hasil = (n * g[dari]) / g[ke]
      await m.balas(`📐 ${n} ${dari} = *${Number(hasil.toFixed(4))} ${ke}*`)
    },
  },
]