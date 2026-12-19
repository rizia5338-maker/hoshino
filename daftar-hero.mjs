import fs from 'fs'
import { HERO } from './lib/tebakdata.js'
const teks = HERO.map((h, i) => `${String(i + 1).padStart(3, '0')}. ${h.n}  (${h.r})`).join('\n')
const out = process.env.HOME + '/storage/downloads/daftar-hero.txt'
fs.writeFileSync(out, teks + '\n')
console.log('Tersimpan:', out, `(${HERO.length} hero)`)
