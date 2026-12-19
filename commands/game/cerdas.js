import { acak } from '../../lib/util.js'
import { soal } from '../../lib/data/tebakan.js'
import { cocok } from '../../lib/jawab.js'
import { mesinRonde } from '../../lib/ronde.js'

// Soal tambahan opsional
let soal2 = []
try {
  soal2 = (await import('../../lib/data/tebakan2.js')).soal2
} catch {}

export default mesinRonde({
  nama: 'cerdas',
  desc: 'Cerdas cermat rame-rame, 1-10 ronde (.cerdas 5). Tercepat +5 poin, juara +20',
  ikon: '🧠',
  judul: 'CERDAS CERMAT',
  detik: 30,
  poinRonde: 5,
  bonus: 20,
  ambilSoal: () => acak([...soal, ...soal2]),
  teksSoal: (s) => s.q,
  jawaban: (s) => s.a,
  cocok: (teks, s) => cocok(teks, [s.a]),
  maksPanjang: 25,
})