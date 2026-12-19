async function cariPinterest(query) {
  const payload = { options: { query, scope: 'pins' }, context: {} }
  const url =
    'https://www.pinterest.com/resource/BaseSearchResource/get/?source_url=' +
    encodeURIComponent(`/search/pins/?q=${query}`) +
    '&data=' +
    encodeURIComponent(JSON.stringify(payload))
  const response = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0', 'x-pinterest-pws-handler': 'www/search/[scope].js' },
  })
  const data = await response.json()
  return (data.resource_response?.data?.results || [])
    .map((item) => item.images?.orig?.url)
    .filter(Boolean)
}

export default {
  name: 'pinterest',
  cat: 'media',
  desc: 'Cari gambar Pinterest (.pinterest kucing lucu), kirim 3 gambar',
  run: async (sock, m) => {
    const q = m.args.join(' ').trim()
    if (!q) return m.balas('Contoh: .pinterest kucing lucu')
    await m.balas('🔎 Mencari gambar...')
    try {
      const hasil = await cariPinterest(q)
      if (!hasil.length) return m.balas('Tidak ada hasil untuk pencarian itu.')
      const pilih = [...hasil].sort(() => Math.random() - 0.5).slice(0, 3)
      for (const url of pilih) {
        await sock.sendMessage(m.chat, { image: { url } }, { quoted: m.raw })
      }
    } catch (e) {
      await m.balas(`Gagal mencari: ${e.message}`)
    }
  },
}