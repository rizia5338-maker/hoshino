import { rand } from '../../lib/util.js'
import { config } from '../../config.js'

const P = config.prefix
const re = /^(\d{0,2})d(\d{1,4})([+-]\d{1,4})?$/i

const bantuan =
  `🎲 *ROLL DADU*\n\n▸ ${P}roll 2d6 — dua dadu bersisi 6\n▸ ${P}roll d20 — satu dadu d20\n▸ ${P}roll 2d6+3 — dengan modifier\n▸ ${P}roll d20 adv — advantage (lempar dua kali, ambil yang tertinggi)\n` +
  `▸ ${P}roll d20 dis — disadvantage (ambil yang terendah)\n▸ ${P}roll 4d6 1d20+5 — beberapa lemparan sekaligus (maks 4)\n\nMaksimal 20 dadu dan 1000 sisi per lemparan.`

const sekali = (n, sisi, mod) => {
  const d = Array.from({ length: n }, () => rand(1, sisi))
  return { d, total: d.reduce((a, b) => a + b, 0) + mod }
}
const modTeks = (mod) => (mod ? ` ${mod > 0 ? '+' : '-'} ${Math.abs(mod)}` : '')

const roll = async (s, m) => {
  let mode = null
  const ekspresi = []
  for (const a of m.args.map((x) => x.toLowerCase())) {
    if (a === 'adv' || a === 'dis') mode = a
    else ekspresi.push(a)
  }
  if (!ekspresi.length) return m.balas(bantuan)
  if (ekspresi.length > 4) return m.balas('Maksimal 4 lemparan sekaligus.')

  const baris = []
  for (const e of ekspresi) {
    const t = e.match(re)
    if (!t) return m.balas(`Format "${e}" tidak dikenali.\n\n${bantuan}`)
    const n = t[1] ? parseInt(t[1], 10) : 1
    const sisi = parseInt(t[2], 10)
    const mod = t[3] ? parseInt(t[3], 10) : 0
    if (n < 1 || n > 20 || sisi < 2 || sisi > 1000) return m.balas('Jumlah dadu 1-20 dan sisi 2-1000.')

    let hasil = sekali(n, sisi, mod)
    let teks
    if (mode) {
      const b = sekali(n, sisi, mod)
      const pilih = mode === 'adv' ? (hasil.total >= b.total ? hasil : b) : hasil.total <= b.total ? hasil : b
      teks = `[${hasil.d.join(', ')}]${modTeks(mod)} = ${hasil.total} | [${b.d.join(', ')}]${modTeks(mod)} = ${b.total} → *${pilih.total}* (${mode === 'adv' ? 'advantage' : 'disadvantage'})`
      hasil = pilih
    } else {
      teks = `[${hasil.d.join(', ')}]${modTeks(mod)} = *${hasil.total}*`
    }

    if (n === 1 && sisi === 20) {
      if (hasil.d[0] === 20) teks += ' 💥 NATURAL 20!'
      else if (hasil.d[0] === 1) teks += ' 💀 Natural 1...'
    }
    baris.push(`${e.toUpperCase()}: ${teks}`)
  }

  await m.balas(`🎲 *ROLL* — ${m.nama}\n\n${baris.join('\n')}`)
}

export default { name: 'roll', cat: 'game', desc: 'Lempar dadu RPG (.roll 2d6+3, .roll d20 adv, .roll 4d6 1d20)', run: roll }