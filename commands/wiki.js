import { config } from '../config.js'

const P = config.prefix || '.'
const ambil = async (url) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'HoshinoBot/2.0' }, signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}

export default {
  name: 'wiki',
  cat: 'info',
  desc: `Ringkasan Wikipedia Indonesia (${P}wiki Candi Borobudur)`,
  run: async (sock, m) => {
    const q = m.args.join(' ').trim()
    if (!q) return m.balas(`📖 Contoh: *${P}wiki Candi Borobudur*`)
    try {
      const cari = await ambil(`https://id.wikipedia.org/w/rest.php/v1/search/title?q=${encodeURIComponent(q)}&limit=1`)
      const hit = cari.pages?.[0]
      if (!hit) return m.balas(`Tidak ada artikel untuk *${q}*.`)
      const s = await ambil(`https://id.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.key)}`)
      const isi = (s.extract || '').slice(0, 700)
      if (!isi) return m.balas('Artikelnya kosong.')
      const teks = `📖 *${s.title}*\n\n${isi}${s.extract.length > 700 ? '…' : ''}\n\n🔗 ${s.content_urls?.desktop?.page || ''}`
      if (s.thumbnail?.source) {
        try {
          await sock.sendMessage(m.chat, { image: { url: s.thumbnail.source }, caption: teks }, { quoted: m.raw })
          return
        } catch {}
      }
      await m.balas(teks)
    } catch (e) {
      await m.balas('⚠️ Gagal mengambil data Wikipedia: ' + e.message)
    }
  },
}
