import { config } from '../config.js'

const P = config.prefix || '.'

export default {
  name: 'jadwalsholat',
  cat: 'info',
  desc: `Jadwal sholat hari ini (${P}jadwalsholat Jakarta)`,
  run: async (sock, m) => {
    const kota = m.args.join(' ').trim()
    if (!kota) return m.balas(`🕌 Contoh: *${P}jadwalsholat Surabaya*`)
    try {
      const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(kota)}&country=Indonesia&method=20`
      const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
      if (!r.ok) throw new Error('kota tidak ditemukan')
      const d = (await r.json()).data
      const t = d.timings
      const j = (x) => String(x).slice(0, 5)
      await m.balas(
        `🕌 *JADWAL SHOLAT ${kota.toUpperCase()}*\n📅 ${d.date.readable} • ${d.date.hijri.day} ${d.date.hijri.month.en} ${d.date.hijri.year} H\n\n` +
          `Imsak     ${j(t.Imsak)}\nSubuh     ${j(t.Fajr)}\nTerbit    ${j(t.Sunrise)}\nDzuhur    ${j(t.Dhuhr)}\nAshar     ${j(t.Asr)}\nMaghrib   ${j(t.Maghrib)}\nIsya      ${j(t.Isha)}\n\n_Waktu setempat, metode Kemenag RI_`
      )
    } catch (e) {
      await m.balas('⚠️ Gagal mengambil jadwal: ' + e.message)
    }
  },
}
