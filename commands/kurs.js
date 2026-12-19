import { config } from '../config.js'

const P = config.prefix || '.'
let cache = { t: 0, rates: null }

async function ambilKurs() {
  if (cache.rates && Date.now() - cache.t < 30 * 60 * 1000) return cache.rates
  const r = await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  const j = await r.json()
  if (!j.rates) throw new Error('data kosong')
  cache = { t: Date.now(), rates: j.rates }
  return j.rates
}

const fmt = (n) => (n >= 100 ? Math.round(n) : Math.round(n * 10000) / 10000).toLocaleString('id-ID')

export default {
  name: 'kurs',
  cat: 'info',
  desc: `Kurs mata uang (${P}kurs 100 usd idr)`,
  run: async (sock, m) => {
    const a = m.args.map((x) => x.toLowerCase().replace(',', '.'))
    let jumlah = 1
    if (a.length && /^\d+(\.\d+)?$/.test(a[0])) jumlah = parseFloat(a.shift())
    const dari = (a[0] || '').toUpperCase()
    const ke = (a[1] || 'idr').toUpperCase()
    if (!/^[A-Z]{3}$/.test(dari)) return m.balas(`💱 Contoh: *${P}kurs 100 usd idr* atau *${P}kurs usd*`)
    try {
      const rates = await ambilKurs()
      if (!rates[dari] || !rates[ke]) return m.balas('Kode mata uang tidak dikenal. Contoh: usd, idr, eur, jpy, sgd, myr.')
      const hasil = (jumlah / rates[dari]) * rates[ke]
      await m.balas(`💱 *KURS*\n\n${fmt(jumlah)} ${dari} = *${fmt(hasil)} ${ke}*\n1 ${dari} = ${fmt(rates[ke] / rates[dari])} ${ke}\n\n_Kurs referensi, bisa beda dengan kurs bank._`)
    } catch (e) {
      await m.balas('⚠️ Gagal mengambil kurs: ' + e.message)
    }
  },
}
