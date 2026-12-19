import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import fs from 'fs'
import { fileURLToPath } from 'url'

let FONT = 'sans-serif'
try {
  const dir = fileURLToPath(new URL('../fonts/', import.meta.url))
  const f = fs.readdirSync(dir).find((x) => /\.(ttf|otf)$/i.test(x))
  if (f) {
    GlobalFonts.registerFromPath(dir + f, 'MathFont')
    FONT = 'MathFont'
  }
} catch {}

const antara = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const acak = (arr) => arr[Math.floor(Math.random() * arr.length)]

function render(baris, level, ukuran) {
  const W = 1080, H = 1350
  const c = createCanvas(W, H)
  const g = c.getContext('2d')
  g.textBaseline = 'middle'

  g.fillStyle = '#202222'
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#262828'
  g.fillRect(0, 0, W, 150)

  g.fillStyle = '#e8e8e8'
  g.textAlign = 'left'
  g.font = `56px ${FONT}`
  g.fillText('<   Level ' + level, 50, 75)

  const n = baris.length
  g.textAlign = 'center'
  g.font = `${ukuran || (n >= 4 ? 92 : 110)}px ${FONT}`
  const awal = 230, akhir = 820, gap = (akhir - awal) / n
  baris.forEach((t, i) => g.fillText(t, W / 2, awal + gap * (i + 0.5)))

  g.fillStyle = '#2a2c2c'
  g.fillRect(40, 880, 440, 110)
  g.fillRect(500, 880, 140, 110)
  g.fillRect(660, 880, 380, 110)
  g.font = `52px ${FONT}`
  g.fillStyle = '#6f7272'
  g.textAlign = 'left'
  g.fillText('Answer', 70, 935)
  g.textAlign = 'center'
  g.fillStyle = '#e8e8e8'
  g.fillText('ENTER', 850, 935)

  '1234567890'.split('').forEach((t, i) => {
    const x = 40 + (i % 5) * 202
    const y = 1030 + Math.floor(i / 5) * 140
    g.fillStyle = '#2a2c2c'
    g.fillRect(x, y, 192, 120)
    g.fillStyle = '#e8e8e8'
    g.font = `48px ${FONT}`
    g.fillText(t, x + 96, y + 60)
  })
  return c.toBuffer('image/png')
}

// ---------- 9 jenis puzzle ----------
const JENIS = [
  // 1. jumlah, selisih, bagi
  () => {
    const B = antara(2, 30), k = antara(2, 9), A = B * k
    return { baris: [`A + B = ${A + B}`, `A - B = ${A - B}`, 'A / B = ?'], tanya: 'A / B', jawaban: k }
  },
  // 2. jumlah, selisih, kali
  () => {
    const A = antara(5, 30), B = antara(2, A - 1)
    return { baris: [`A + B = ${A + B}`, `A - B = ${A - B}`, 'A × B = ?'], tanya: 'A × B', jawaban: A * B }
  },
  // 3. cari salah satu variabel
  () => {
    const A = antara(5, 40), B = antara(2, A - 1)
    const v = acak(['A', 'B'])
    return { baris: [`A + B = ${A + B}`, `A - B = ${A - B}`, `${v} = ?`], tanya: v, jawaban: v === 'A' ? A : B }
  },
  // 4. A + A, A × B
  () => {
    const A = antara(2, 15), B = antara(2, 15)
    return { baris: [`A + A = ${A * 2}`, `A × B = ${A * B}`, 'B = ?'], tanya: 'B', jawaban: B }
  },
  // 5. tiga variabel, jumlah berpasangan
  () => {
    const A = antara(2, 20), B = antara(2, 20), C = antara(2, 20)
    return {
      baris: [`A + B = ${A + B}`, `B + C = ${B + C}`, `A + C = ${A + C}`, 'A + B + C = ?'],
      tanya: 'A + B + C', jawaban: A + B + C,
    }
  },
  // 6. kali dan bagi
  () => {
    const B = antara(2, 12), q = antara(2, 6), A = B * q
    return { baris: [`A × B = ${A * B}`, `A / B = ${q}`, 'A + B = ?'], tanya: 'A + B', jawaban: A + B }
  },
  // 7. kelipatan
  () => {
    const B = antara(2, 20), m = antara(2, 4), A = B * m
    return { baris: [`A = B × ${m}`, `A + B = ${A + B}`, 'B = ?'], tanya: 'B', jawaban: B }
  },
  // 8. tiga variabel bertingkat
  () => {
    const A = antara(2, 12), B = antara(2, 12), C = antara(2, 12)
    return {
      baris: [`A + A + A = ${3 * A}`, `A + B + B = ${A + 2 * B}`, `B + C = ${B + C}`, 'C = ?'],
      tanya: 'C', jawaban: C,
    }
  },
  // 9. kuadrat
  () => {
    const A = antara(2, 12), B = antara(1, 20)
    return { baris: [`A × A = ${A * A}`, `A + B = ${A + B}`, 'B = ?'], tanya: 'B', jawaban: B }
  },
]

export function soalPersamaan() {
  const d = acak(JENIS)()
  const level = antara(1, 20)
  return {
    tipe: 'Puzzle Gambar',
    teks: '🧠 Tantang dirimu dengan puzzle matematika!',
    tanya: d.tanya,
    jawaban: d.jawaban,
    hadiah: 25,
    gambar: async () => render(d.baris, level),
  }
}

// Ubah soal teks apa pun jadi foto bergaya puzzle
export function renderTeks(teks, level = antara(1, 20)) {
  const bersih = teks
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/[*_]/g, '')
    .replace(/•/g, '-')
    .trim()
  const m = createCanvas(10, 10).getContext('2d')
  let ukuran = 64
  let baris = []
  for (; ukuran >= 36; ukuran -= 4) {
    m.font = `${ukuran}px ${FONT}`
    baris = []
    for (const para of bersih.split('\n')) {
      if (!para.trim()) { baris.push(''); continue }
      let cur = ''
      for (const kata of para.trim().split(/\s+/)) {
        const coba = cur ? cur + ' ' + kata : kata
        if (m.measureText(coba).width > 940 && cur) { baris.push(cur); cur = kata }
        else cur = coba
      }
      baris.push(cur)
    }
    if (baris.length * ukuran * 1.35 <= 580) break
  }
  return render(baris, level, ukuran)
}

export { render, FONT }
