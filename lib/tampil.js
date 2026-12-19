// lib/tampil.js — pembungkus kotak untuk pesan game
const GARIS = '├┄┄┄┄┄┄┄┄┄┄┄┄┄┄'

// Ubah apa pun (string / array bertingkat) menjadi daftar baris
const jadiBaris = (x) =>
  (Array.isArray(x) ? x.flat(Infinity) : [x])
    .filter((v) => v !== null && v !== undefined && v !== false)
    .flatMap((v) => String(v).split('\n'))

/**
 * kotak(judul, bagian, footer)
 * - bagian: array bagian, tiap bagian = array baris (atau string). Antar bagian diberi garis.
 *   Kalau bagian berupa daftar string biasa (tanpa array di dalamnya), dianggap satu bagian.
 * - '' = baris kosong
 */
export const kotak = (judul, bagian = [], footer = '') => {
  const daftar = Array.isArray(bagian) ? bagian : [bagian]
  const bertingkat = daftar.some((x) => Array.isArray(x))
  const seksi = (bertingkat ? daftar : [daftar]).map(jadiBaris).filter((s) => s.some((l) => l.trim() !== ''))

  const isi = []
  seksi.forEach((s, i) => {
    if (i) isi.push(GARIS)
    for (const b of s) isi.push(b === '' ? '│' : `│ ${b}`)
  })

  return [`╭─❮ ${judul} ❯`, ...isi, footer ? `╰─ ${footer}` : '╰──────────────'].join('\n')
}
