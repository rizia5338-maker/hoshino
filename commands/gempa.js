import { config } from '../config.js'

const P = config.prefix || '.'
const URL_GEMPA = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json'

export default {
  name: 'gempa',
  cat: 'info',
  desc: `Info gempa terkini dari BMKG (${P}gempa)`,
  run: async (sock, m) => {
    try {
      const r = await fetch(URL_GEMPA, { signal: AbortSignal.timeout(8000) })
      if (!r.ok) throw new Error('HTTP ' + r.status)
      const g = (await r.json()).Infogempa?.gempa
      if (!g) throw new Error('data kosong')
      const teks =
        `🌋 *GEMPA TERKINI* (BMKG)\n\n📅 ${g.Tanggal}, ${g.Jam}\n📍 ${g.Wilayah}\n📏 Magnitudo ${g.Magnitude}\n🌊 Kedalaman ${g.Kedalaman}\n🧭 ${g.Lintang}, ${g.Bujur}\n` +
        `${g.Potensi ? `\n⚠️ ${g.Potensi}` : ''}${g.Dirasakan ? `\n👥 Dirasakan: ${g.Dirasakan}` : ''}`
      if (g.Shakemap) {
        try {
          await sock.sendMessage(m.chat, { image: { url: `https://data.bmkg.go.id/DataMKG/TEWS/${g.Shakemap}` }, caption: teks }, { quoted: m.raw })
          return
        } catch {}
      }
      await m.balas(teks)
    } catch (e) {
      await m.balas('⚠️ Gagal mengambil data gempa: ' + e.message)
    }
  },
}
