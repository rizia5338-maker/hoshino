import { acak, hash } from '../lib/util.js'
import { quotes } from '../lib/data/quotes.js'
import { truth } from '../lib/data/truth.js'
import { dare } from '../lib/data/dare.js'

const kerang = [
  'Ya.', 'Tidak.', 'Mungkin.', 'Tentu saja!', 'Sepertinya tidak.',
  'Coba tanya lagi nanti.', 'Bagong.', 'Iya meren.', 'Jangan berharap terlalu banyak.',
]

const fakta = [
  'Madu hampir tidak pernah basi karena kadar airnya sangat rendah.',
  'Gurita punya tiga jantung dan darahnya berwarna biru.',
  'Satu hari di Venus lebih lama daripada satu tahunnya.',
  'Pisang secara botani termasuk buah beri, sedangkan stroberi bukan.',
  'Jantung udang berada di kepalanya.',
  'Sidik lidah tiap orang berbeda, mirip sidik jari.',
  'Hai'
] 

// Pemisah dua nama di .jodoh: "Riz suka Dia", "Andi & Sinta", dll.
const pemisah = /\s+(?:&|x|dan|sama|suka|\+)\s+/i

export default [
  { name: 'quotes', cat: 'fun', desc: 'Kata-kata penyemangat', run: async (s, m) => m.balas(`💬 ${acak(quotes)}`) },
  { name: 'fakta', cat: 'fun', desc: 'Fakta unik acak', run: async (s, m) => m.balas(`🧠 *Tahukah kamu?*\n${acak(fakta)}`) },
  {
    name: 'kerang',
    cat: 'fun',
    desc: 'Kerang ajaib (.kerang apakah gw pintar?)',
    run: async (s, m) => {
      if (!m.args.length) return m.balas('Contoh: .kerang apakah gw pintar?')
      await m.balas(`🐚 ${acak(kerang)}`)
    },
  },
  { name: 'truth', cat: 'fun', desc: 'Pertanyaan truth acak', run: async (s, m) => m.balas(`🫣 *TRUTH*\n${acak(truth)}`) },
  { name: 'dare', cat: 'fun', desc: 'Tantangan dare acak', run: async (s, m) => m.balas(`😈 *DARE*\n${acak(dare)}`) },
  {
    name: 'rate',
    cat: 'fun',
    desc: 'Beri nilai apa saja (.rate kopi)',
    run: async (s, m) => {
      const bahan = m.args.join(' ').trim()
      if (!bahan) return m.balas('Contoh: .rate kopi')
      await m.balas(`⭐ Nilai untuk *${bahan}*: ${hash(bahan) % 101}/100`)
    },
  },
  {
    name: 'jodoh',
    cat: 'fun',
    desc: 'Kecocokan dua nama (.jodoh Riz suka Dia)',
    run: async (s, m) => {
      const teks = m.args.join(' ').trim()
      let a, b
      const bagi = teks.split(pemisah)
      if (bagi.length >= 2) {
        a = bagi[0].trim()
        b = bagi.slice(1).join(' ').trim()
      } else if (m.args.length >= 2) {
        a = m.args[0]
        b = m.args.slice(1).join(' ')
      }
      if (!a || !b) return m.balas('Contoh: .jodoh Riz suka Dia\atau: .jodoh Andi Sinta')
      await m.balas(`💞 *${a}* + *${b}*\nKecocokan: ${hash([a, b].sort().join('+')) % 101}%`)
    },
  },
  {
    name: 'pilih',
    cat: 'fun',
    desc: 'Pilihkan satu (.pilih makan | tidur | main)',
    run: async (s, m) => {
      const opsi = m.args.join(' ').split('|').map((x) => x.trim()).filter(Boolean)
      if (opsi.length < 2) return m.balas('Contoh: .pilih makan | tidur | main')
      await m.balas(`🤔 Aku pilih: *${acak(opsi)}*`)
    },
  },
]