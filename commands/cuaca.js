import { config } from '../config.js'

const P = config.prefix || '.'
const KODE = {
  0: 'Cerah ☀️', 1: 'Cerah berawan 🌤️', 2: 'Berawan sebagian ⛅', 3: 'Berawan ☁️', 45: 'Berkabut 🌫️', 48: 'Berkabut 🌫️',
  51: 'Gerimis ringan 🌦️', 53: 'Gerimis 🌦️', 55: 'Gerimis lebat 🌦️', 61: 'Hujan ringan 🌧️', 63: 'Hujan 🌧️', 65: 'Hujan lebat 🌧️',
  80: 'Hujan lokal 🌧️', 81: 'Hujan lokal 🌧️', 82: 'Hujan lokal lebat 🌧️', 95: 'Badai petir ⛈️', 96: 'Badai petir ⛈️', 99: 'Badai petir ⛈️',
}
const ket = (c) => KODE[c] || 'Tidak diketahui'
const ambil = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}

export default {
  name: 'cuaca',
  cat: 'info',
  desc: `Cuaca dan prakiraan 3 hari (${P}cuaca Jakarta)`,
  run: async (sock, m) => {
    const kota = m.args.join(' ').trim()
    if (!kota) return m.balas(`🌦️ Contoh: *${P}cuaca Surabaya*`)
    try {
      const g = await ambil(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(kota)}&count=1&language=id`)
      const t = g.results?.[0]
      if (!t) return m.balas(`Kota *${kota}* tidak ditemukan.`)
      const w = await ambil(
        `https://api.open-meteo.com/v1/forecast?latitude=${t.latitude}&longitude=${t.longitude}` +
          '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
          '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3'
      )
      const c = w.current
      const hari = w.daily.time.map((d, i) => {
        const nama = new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long' })
        return `▸ ${nama}: ${ket(w.daily.weather_code[i])}, ${Math.round(w.daily.temperature_2m_min[i])}-${Math.round(w.daily.temperature_2m_max[i])}°C, hujan ${w.daily.precipitation_probability_max[i] ?? 0}%`
      })
      await m.balas(
        `🌦️ *CUACA ${t.name.toUpperCase()}*${t.admin1 ? `, ${t.admin1}` : ''}\n\n${ket(c.weather_code)}\n🌡️ ${Math.round(c.temperature_2m)}°C (terasa ${Math.round(c.apparent_temperature)}°C)\n💧 Kelembapan ${c.relative_humidity_2m}%\n💨 Angin ${Math.round(c.wind_speed_10m)} km/jam\n\n*Prakiraan*\n${hari.join('\n')}`
      )
    } catch (e) {
      await m.balas('⚠️ Gagal mengambil data cuaca: ' + e.message)
    }
  },
}
