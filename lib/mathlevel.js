import { createCanvas } from '@napi-rs/canvas'
import { render, FONT } from './mathfoto.js'

const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const seq = (t, jawaban) => ({ baris: [t.join(', ') + ', ?'], jawaban })
const PRIMA = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37]
const fakt = (n) => (n <= 1 ? 1 : n * fakt(n - 1))

const L = [
  // ===== 1-10: dasar =====
  /* 1 */ () => { const a = r(2, 25); return { baris: [`A + A = ${2 * a}`, 'A = ?'], tanya: 'A', jawaban: a } },
  /* 2 */ () => { const a = r(3, 30), b = r(2, 30); return { baris: [`A = ${a}`, `A + B = ${a + b}`, 'B = ?'], tanya: 'B', jawaban: b } },
  /* 3 */ () => { const a = r(2, 12); return { baris: [`A × A = ${a * a}`, 'A = ?'], tanya: 'A', jawaban: a } },
  /* 4 */ () => { const a = r(6, 40), b = r(2, a - 1); return { baris: [`A + B = ${a + b}`, `A - B = ${a - b}`, 'A = ?'], tanya: 'A', jawaban: a } },
  /* 5 */ () => { const a = r(6, 40), b = r(2, a - 1); return { baris: [`A + B = ${a + b}`, `A - B = ${a - b}`, 'B = ?'], tanya: 'B', jawaban: b } },
  /* 6 */ () => { const a = r(6, 30), b = r(2, a - 1); return { baris: [`A + B = ${a + b}`, `A - B = ${a - b}`, 'A × B = ?'], tanya: 'A × B', jawaban: a * b } },
  /* 7 */ () => { const b = r(2, 30), k = r(2, 9), a = b * k; return { baris: [`A + B = ${a + b}`, `A - B = ${a - b}`, 'A / B = ?'], tanya: 'A / B', jawaban: k } },
  /* 8 */ () => { const a = r(2, 15), b = r(2, 15); return { baris: [`A + A + A = ${3 * a}`, `A + B = ${a + b}`, 'B = ?'], tanya: 'B', jawaban: b } },
  /* 9 */ () => { const a = r(2, 20), b = r(2, 20), c = r(2, 20); return { baris: [`A + B = ${a + b}`, `B + C = ${b + c}`, `A + C = ${a + c}`, 'A + B + C = ?'], tanya: 'A + B + C', jawaban: a + b + c } },
  /* 10 */ () => { const a = r(2, 12), b = r(2, 12); return { baris: [`A × B = ${a * b}`, `A = ${a}`, 'B = ?'], tanya: 'B', jawaban: b } },

  // ===== 11-20: deret angka =====
  /* 11 */ () => { const a = r(1, 20), d = r(2, 9); return seq([0, 1, 2, 3, 4].map((i) => a + d * i), a + 5 * d) },
  /* 12 */ () => { const a = r(1, 4), q = r(2, 3); return seq([0, 1, 2, 3, 4].map((i) => a * q ** i), a * q ** 5) },
  /* 13 */ () => { const k = r(1, 8); return seq([0, 1, 2, 3, 4].map((i) => (k + i) ** 2), (k + 5) ** 2) },
  /* 14 */ () => { const k = r(1, 4); return seq([0, 1, 2, 3].map((i) => (k + i) ** 3), (k + 4) ** 3) },
  /* 15 */ () => { const t = [r(1, 5), r(1, 5)]; while (t.length < 7) t.push(t[t.length - 1] + t[t.length - 2]); const j = t.pop(); return seq(t, j) },
  /* 16 */ () => { const s = r(0, 5); return seq(PRIMA.slice(s, s + 5), PRIMA[s + 5]) },
  /* 17 */ () => { const a = r(1, 10); return seq([a, a + 1, a + 3, a + 6, a + 10], a + 15) },
  /* 18 */ () => { const x = r(1, 10), d = r(2, 5), y = r(20, 40), e = r(2, 6); return seq([x, y, x + d, y + e, x + 2 * d], y + 2 * e) },
  /* 19 */ () => { const T = (n) => (n * (n + 1)) / 2, n = r(1, 4); return seq([0, 1, 2, 3, 4].map((i) => T(n + i)), T(n + 5)) },
  /* 20 */ () => { const a = r(60, 99), d = r(3, 9); return seq([0, 1, 2, 3, 4].map((i) => a - d * i), a - 5 * d) },

  // ===== 21-30: sistem variabel =====
  /* 21 */ () => { const a = r(2, 20), b = r(2, 20), c = r(2, 20); return { baris: [`A = ${a}`, `B = ${b}`, `A + B + C = ${a + b + c}`, 'C = ?'], tanya: 'C', jawaban: c } },
  /* 22 */ () => { const a = r(2, 20), b = r(2, 20), c = r(2, 20); return { baris: [`A + B = ${a + b}`, `B + C = ${b + c}`, `A + C = ${a + c}`, 'A = ?'], tanya: 'A', jawaban: a } },
  /* 23 */ () => { const a = r(2, 15), b = r(2, 15); return { baris: [`A + A + B = ${2 * a + b}`, `A + B + B = ${a + 2 * b}`, 'A + B = ?'], tanya: 'A + B', jawaban: a + b } },
  /* 24 */ () => { const a = r(2, 9), b = r(2, 9), c = r(2, 9); return { baris: [`A × B = ${a * b}`, `B × C = ${b * c}`, `A = ${a}`, 'C = ?'], tanya: 'C', jawaban: c } },
  /* 25 */ () => { const a = r(4, 20), b = r(2, a - 1); return { baris: [`A + B = ${a + b}`, `A × B = ${a * b}`, 'A > B', 'A = ?'], tanya: 'A', jawaban: a } },
  /* 26 */ () => { const a = r(2, 12), b = r(1, 20); return { baris: [`A × A + B = ${a * a + b}`, `A = ${a}`, 'B = ?'], tanya: 'B', jawaban: b } },
  /* 27 */ () => { const a = r(2, 20), b = r(2, 20), c = r(2, 20); return { baris: [`A + B = ${a + b}`, `B + C = ${b + c}`, `C = ${c}`, 'A = ?'], tanya: 'A', jawaban: a } },
  /* 28 */ () => { const a = r(2, 15), b = r(2, 15); return { baris: [`A + A = ${2 * a}`, `B + B + B = ${3 * b}`, 'A + B = ?'], tanya: 'A + B', jawaban: a + b } },
  /* 29 */ () => { const b = r(2, 12), k = r(2, 6); return { baris: [`A / B = ${k}`, `A + B = ${(k + 1) * b}`, 'A = ?'], tanya: 'A', jawaban: k * b } },
  /* 30 */ () => { const a = r(2, 12), b = r(2, 12), c = r(2, 12), d = r(2, 12); return { baris: [`A + B + C = ${a + b + c}`, `B + C + D = ${b + c + d}`, `A = ${a}`, 'D = ?'], tanya: 'D', jawaban: d } },

  // ===== 31-40: hitungan & pola operasi =====
  /* 31 */ () => { const a = r(2, 9), b = r(2, 9), c = r(2, 6); return { baris: [`A = ${a}`, `B = ${b}`, `C = ${c}`, '(A + B) × C = ?'], jawaban: (a + b) * c } },
  /* 32 */ () => { const a = r(2, 9), b = r(2, 9), c = r(2, 20); return { baris: [`A = ${a}`, `B = ${b}`, `C = ${c}`, 'A × B + C = ?'], jawaban: a * b + c } },
  /* 33 */ () => { const a = r(2, 20), b = r(2, 9), c = r(2, 9); return { baris: [`${a} + ${b} × ${c} = ?`], jawaban: a + b * c } },
  /* 34 */ () => { const a = r(2, 9), b = r(2, 9), c = r(2, 6), d = r(1, 7); return { baris: [`(${a} + ${b}) × ${c} - ${d} = ?`], jawaban: (a + b) * c - d } },
  /* 35 */ () => { const a = r(5, 12), b = r(5, 12), c = r(2, 6), d = r(2, 6); return { baris: [`${a} × ${b} - ${c} × ${d} = ?`], jawaban: a * b - c * d } },
  /* 36 */ () => { const y = r(2, 9), q = r(2, 9), z = r(2, 9), w = r(2, 9); return { baris: [`${y * q} / ${y} + ${z} × ${w} = ?`], jawaban: q + z * w } },
  /* 37 */ () => { const [a, b, c, d] = [r(1, 6), r(1, 6), r(1, 6), r(1, 6)]; return { baris: [`Dasar: ${a} ${b} ${c} ${d}`, 'Tiap atasnya = jumlah', 'dua angka di bawahnya', 'Puncak = ?'], jawaban: a + 3 * b + 3 * c + d } },
  /* 38 */ () => { const a = r(2, 5), c = r(2, 5) + 3, e = r(6, 9); return { baris: [`${a} # ${a + 1} = ${2 * a + 1}`, `${c} # ${c + 1} = ${2 * c + 1}`, `${e} # ${e + 1} = ?`], jawaban: 2 * e + 1 } },
  /* 39 */ () => { const a = r(2, 4), c = r(5, 7), e = r(8, 11); return { baris: [`${a} # ${a + 1} = ${a * (a + 1)}`, `${c} # ${c + 1} = ${c * (c + 1)}`, `${e} # ${e + 1} = ?`], jawaban: e * (e + 1) } },
  /* 40 */ () => { const a = r(2, 3), b = a + 1, c = r(4, 5); return { baris: [`${a} # ${a + 1} = ${a * a + a + 1}`, `${b} # ${b + 1} = ${b * b + b + 1}`, `${c} # ${c + 1} = ?`], jawaban: c * c + c + 1 } },

  // ===== 41-50: tingkat sulit =====
  /* 41 */ () => { const b = r(2, 9); return { baris: ['A = B × 2', 'C = B × 3', `A + B + C = ${6 * b}`, 'C = ?'], tanya: 'C', jawaban: 3 * b } },
  /* 42 */ () => { const a = r(6, 25), b = r(2, a - 1); return { baris: [`A + B = ${a + b}`, `A - B = ${a - b}`, 'A × A - B × B = ?'], jawaban: a * a - b * b } },
  /* 43 */ () => { const b = r(2, 12), k = r(2, 6); return { baris: [`A / B = ${k}`, `A - B = ${(k - 1) * b}`, 'B = ?'], tanya: 'B', jawaban: b } },
  /* 44 */ () => { const c = r(2, 10), b = c + r(1, 8), a = b + r(1, 8); return { baris: [`A + B + C = ${a + b + c}`, `A - B = ${a - b}`, `B - C = ${b - c}`, 'C = ?'], tanya: 'C', jawaban: c } },
  /* 45 */ () => { let x = r(1, 5); const t = [x]; for (let i = 0; i < 3; i++) t.push((x = 2 * x + 1)); return seq(t, 2 * x + 1) },
  /* 46 */ () => { let x = r(2, 4); const t = [x]; for (let i = 0; i < 3; i++) t.push((x = 3 * x - 1)); return seq(t, 3 * x - 1) },
  /* 47 */ () => { const a = r(1, 10); return seq([a, a + 1, a + 5, a + 14], a + 30) },
  /* 48 */ () => (Math.random() < 0.5 ? seq([1, 2, 6, 24], 120) : seq([2, 6, 24, 120], 720)),
  /* 49 */ () => { const s = r(2, 5), f = (n) => `${n} # ${n + 1} = ${n * (n + 1) + n}`; return { baris: [f(s), f(s + 1), f(s + 2), `${s + 3} # ${s + 4} = ?`], jawaban: (s + 3) * (s + 4) + s + 3 } },
  /* 50 */ () => { const a = r(6, 20), b = r(2, a - 1); return { baris: [`A + B = ${a + b}`, `A × B = ${a * b}`, 'A > B', 'A - B = ?'], tanya: 'A - B', jawaban: a - b } },
]

function ukuranFit(baris) {
  const m = createCanvas(10, 10).getContext('2d')
  let u = baris.length <= 3 ? 110 : baris.length === 4 ? 92 : 80
  const lebar = (s) => { m.font = `${s}px ${FONT}`; return Math.max(...baris.map((t) => m.measureText(t).width)) }
  while (u > 40 && lebar(u) > 960) u -= 4
  return u
}

export const JUMLAH_LEVEL = L.length

export function soalLevel(nomor) {
  const idx = nomor ? nomor - 1 : r(0, L.length - 1)
  const d = L[idx]()
  const level = idx + 1
  return {
    tipe: `Level ${level}`,
    teks: d.baris.join('\n'),
    tanya: d.tanya,
    jawaban: d.jawaban,
    hadiah: 10 + Math.floor(level / 2),
    gambar: async () => render(d.baris, level, ukuranFit(d.baris)),
  }
}
