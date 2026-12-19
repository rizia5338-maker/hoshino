import { commands } from '../lib/loader.js'
import { config } from '../config.js'

const P = config.prefix || '.'

export default {
  name: 'gamemenu',
  cat: 'info',
  desc: 'Daftar semua game',
  run: async (sock, m) => {
    const semua = [...commands.values()].filter((c) => !c.hidden)
    const urut = (a, b) => a.name.localeCompare(b.name)
    const bagian = [
      ['🎮 GAME', semua.filter((c) => (['game', 'puzzle'].includes(c.cat) && !/catur/.test(c.name)) || c.name === 'impostor')],
      ['♟️ CATUR', semua.filter((c) => c.cat === 'catur' || /catur/.test(c.name))],
      ['🎒 RPG & PETUALANG', semua.filter((c) => c.cat === 'rpg')],
    ]
    const lihat = new Set()
    const blok = []
    let jumlah = 0
    for (const [judul, daftar] of bagian) {
      const unik = daftar.filter((c) => !lihat.has(c.name) && lihat.add(c.name)).sort(urut)
      if (!unik.length) continue
      jumlah += unik.length
      blok.push(`╭───「 ${judul} 」\n${unik.map((c) => `│  ✧ ${P}${c.name}`).join('\n')}\n╰──────────────────`)
    }
    if (!jumlah) return m.balas('Belum ada game.')
    await m.balas(`${blok.join('\n\n')}\n\n ${jumlah} perintah  •  ${P}help <perintah>\n Ekonomi: ${P}menuekonomi  •  Fitur seru lain: ${P}funmenu`)
  },
}