// Papan gaya Lichess yang membaca posisi langsung dari FEN (tahan FEN "aneh").
import { Chess } from 'chess.js'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const SQ = 90
const PAD = 44
const TERANG = '#f0d9b5'
const GELAP = '#b58863'
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
let mod = null
const bidak = new Map()

async function siapkan() {
  if (mod) return mod
  const m = await import('@napi-rs/canvas')
  try { m.GlobalFonts.registerFromPath(path.join(ROOT, 'fonts', 'DejaVuSans.ttf'), 'DejaVu Sans') } catch {}
  for (const w of ['w', 'b']) {
    for (const t of 'PNBRQK') {
      const f = path.join(ROOT, 'pieces', 'cburnett', `${w}${t}.svg`)
      try {
        let svg = fs.readFileSync(f, 'utf8')
        const asli = (svg.match(/<svg[^>]*?\swidth="([\d.]+)/) || [])[1] || '45'
        if (!/viewBox/.test(svg)) svg = svg.replace('<svg', `<svg viewBox="0 0 ${asli} ${asli}"`)
        svg = svg
          .replace(/(<svg[^>]*?\s)width="[^"]*"/, `$1width="${SQ}"`)
          .replace(/(<svg[^>]*?\s)height="[^"]*"/, `$1height="${SQ}"`)
        bidak.set(w + t, await m.loadImage(Buffer.from(svg)))
      } catch (e) {
        console.log(`✖ papanlichess: bidak ${w}${t} tidak termuat (${e.message})`)
      }
    }
  }
  mod = m
  return m
}

function bacaFen(fen) {
  return fen.split(' ')[0].split('/').map((row) => {
    const out = []
    for (const ch of row) {
      if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) out.push(null)
      else out.push({ color: ch === ch.toUpperCase() ? 'w' : 'b', type: ch.toLowerCase() })
    }
    return out
  })
}

export async function gambarPNG(s, terakhir = null, balik = false) {
  const { createCanvas } = await siapkan()
  const S = SQ * 8 + PAD * 2
  const cv = createCanvas(S, S)
  const x = cv.getContext('2d')
  const papan = bacaFen(s.fen)
  const giliran = s.fen.split(' ')[1] === 'b' ? 'b' : 'w'

  x.fillStyle = '#161512'
  x.fillRect(0, 0, S, S)

  // raja yang sedang skak (opsional: kalau chess.js menolak FEN, bagian ini dilewati)
  let skakDi = null
  try {
    if (new Chess(s.fen).inCheck()) {
      papan.forEach((row, r) => row.forEach((p, f) => {
        if (p && p.type === 'k' && p.color === giliran) skakDi = 'abcdefgh'[f] + (8 - r)
      }))
    }
  } catch {}

  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const rr = balik ? 7 - r : r
      const ff = balik ? 7 - f : f
      const nama = 'abcdefgh'[ff] + (8 - rr)
      const px = PAD + f * SQ
      const py = PAD + r * SQ

      x.fillStyle = (rr + ff) % 2 === 0 ? TERANG : GELAP
      x.fillRect(px, py, SQ, SQ)

      if (terakhir && (nama === terakhir.from || nama === terakhir.to)) {
        x.fillStyle = 'rgba(155, 199, 0, 0.41)'
        x.fillRect(px, py, SQ, SQ)
      }
      if (nama === skakDi) {
        const g = x.createRadialGradient(px + SQ / 2, py + SQ / 2, 0, px + SQ / 2, py + SQ / 2, SQ * 0.7)
        g.addColorStop(0, 'rgba(255, 0, 0, 1)')
        g.addColorStop(0.25, 'rgba(231, 0, 0, 1)')
        g.addColorStop(0.89, 'rgba(169, 0, 0, 0)')
        x.fillStyle = g
        x.fillRect(px, py, SQ, SQ)
      }

      const p = papan[rr][ff]
      if (p) {
        const img = bidak.get(p.color + p.type.toUpperCase())
        if (img) x.drawImage(img, px, py, SQ, SQ)
        else {
          x.font = `${SQ * 0.8}px "DejaVu Sans"`
          x.textAlign = 'center'
          x.textBaseline = 'middle'
          x.lineWidth = 3
          x.strokeStyle = p.color === 'w' ? '#000' : '#fff'
          x.strokeText(GLYPH[p.type], px + SQ / 2, py + SQ / 2 + 4)
          x.fillStyle = p.color === 'w' ? '#fff' : '#000'
          x.fillText(GLYPH[p.type], px + SQ / 2, py + SQ / 2 + 4)
        }
      }
    }
  }

  x.fillStyle = '#bababa'
  x.font = 'bold 20px "DejaVu Sans", sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  for (let i = 0; i < 8; i++) {
    x.fillText('abcdefgh'[balik ? 7 - i : i], PAD + i * SQ + SQ / 2, S - PAD / 2)
    x.fillText(String(balik ? i + 1 : 8 - i), PAD / 2, PAD + i * SQ + SQ / 2)
  }
  return cv.toBuffer('image/png')
}
