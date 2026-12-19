import { acak } from '../../lib/util.js'
import { kalimat } from '../../lib/data/kalimat.js'
import { mesinRonde } from '../../lib/ronde.js'

const norm = (t) => t.toLowerCase().replace(/\s+/g, ' ').trim()

export default mesinRonde({
  nama: 'balapketik',
  desc: 'Lomba ketik kalimat paling cepat, 1-10 ronde (.balapketik 5). Tercepat +5 poin, juara +20',
  ikon: '⌨️',
  judul: 'BALAP KETIK',
  detik: 40,
  poinRonde: 5,
  bonus: 20,
  ambilSoal: () => acak(kalimat),
  teksSoal: (s) => `Ketik kalimat ini persis (huruf kecil, tanpa tanda baca):\n\n\`${s}\``,
  jawaban: (s) => s,
  cocok: (teks, s) => norm(teks) === s,
  maksPanjang: 150,
  reaksiSaja: true, // lomba ketik: salah cukup diberi reaksi ❌ supaya chat tidak ramai
})