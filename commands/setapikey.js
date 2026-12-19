import { config } from '../config.js'
import { getKey, setKey, hapusKey, topeng } from '../lib/apikey.js'

const NAMA = ['editimg', 'removebg']
const digit = (s) => String(s || '').replace(/\D/g, '')

function daftarOwner() {
  const o = config.owner ?? config.owners ?? config.ownerNumber ?? config.nomorOwner ?? []
  return (Array.isArray(o) ? o : [o]).map((x) => digit(String(x).split('@')[0])).filter(Boolean)
}

export default {
  name: 'setapikey',
  run: async (sock, m) => {
    const pengirim = digit(String(m.sender).split('@')[0].split(':')[0])
    if (!daftarOwner().includes(pengirim))
      return m.balas('⛔ Hanya owner yang boleh memakai perintah ini.')
    if (!String(m.chat).endsWith('@s.whatsapp.net'))
      return m.balas('⚠️ Pakai di *chat pribadi* dengan bot, jangan di grup.')

    const a0 = (m.args[0] || '').trim().toLowerCase()
    const status = NAMA.map((n) => `• ${n}: ${getKey(n) ? topeng(getKey(n)) : 'belum diset'}`).join('\n')

    if (!a0 || a0 === 'cek')
      return m.balas(
        '*API key*\n\n' + status + '\n\n' +
        '.setapikey <key> : simpan untuk editimg\n' +
        '.setapikey removebg <key>\n' +
        '.setapikey hapus [editimg|removebg]'
      )

    if (a0 === 'hapus') {
      const n = (m.args[1] || 'editimg').toLowerCase()
      if (!NAMA.includes(n)) return m.balas('Pilih: ' + NAMA.join(', '))
      hapusKey(n)
      return m.balas(`🗑️ Key ${n} dihapus.`)
    }

    let nama = 'editimg', key = (m.args[0] || '').trim()
    if (NAMA.includes(a0)) { nama = a0; key = (m.args[1] || '').trim() }

    if (key.length < 8 || /\s/.test(key))
      return m.balas('Key tidak valid. Pastikan disalin utuh, tanpa spasi.')

    setKey(nama, key)
    await m.react?.('✅')
    return m.balas(`✅ Key ${nama} disimpan: ${topeng(key)}\n\n⚠️ Hapus pesan yang berisi key tadi (Hapus untuk semua orang).`)
  },
}
