// lib/catur.js — mesin catur (berbasis chess.js) untuk .catur, puzzle, dan .turnamencatur
import { Chess } from 'chess.js'
import { fileURLToPath } from 'url'
import path from 'path'

const AWAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const buat = (fen) => new Chess(fen)
const bungkus = (c) => ({ w: c.turn() === 'w', fen: c.fen() })

export const dariFen = (fen) => bungkus(buat(fen))
export const posisiAwal = () => dariFen(AWAL)
export const semuaLangkah = (s) => buat(s.fen).moves({ verbose: true })
export const san = (s, mv) => mv.san
export const skak = (s) => buat(s.fen).inCheck()
export const kunciPosisi = (s) => s.fen.split(' ').slice(0, 4).join(' ')

export function lakukan(s, mv) {
  const c = buat(s.fen)
  c.move({ from: mv.from, to: mv.to, promotion: mv.promotion })
  return bungkus(c)
}

export function cekAkhir(s, ulang = 0) {
  const c = buat(s.fen)
  const sisaBelum = { selesai: false, hasil: null, alasan: null }
  if (c.isCheckmate()) return { selesai: true, hasil: s.w ? 'hitam' : 'putih', alasan: 'skakmat' }
  if (c.isStalemate()) return { selesai: true, hasil: 'seri', alasan: 'pat (stalemate)' }
  if (c.isInsufficientMaterial()) return { selesai: true, hasil: 'seri', alasan: 'materi tidak cukup' }
  if (ulang >= 3) return { selesai: true, hasil: 'seri', alasan: 'posisi berulang 3 kali' }
  if (c.isDrawByFiftyMoves()) return { selesai: true, hasil: 'seri', alasan: 'aturan 50 langkah' }
  return sisaBelum
}

// Terima: e4, Nf3, nf3, exd5, e2e4, e7e8q, O-O, 0-0-0, dll.
export function cariLangkah(s, teks) {
  const t = String(teks).replace(/\s+/g, '')
  const legal = semuaLangkah(s)
  const gagal = { galat: 'tidak sah' }

  // Rokade
  if (/^[o0]-?[o0](-?[o0])?$/i.test(t)) {
    const sisiRatu = /^[o0]-?[o0]-?[o0]$/i.test(t)
    const mv = legal.find((m) => m.flags.includes(sisiRatu ? 'q' : 'k'))
    return mv ? { langkah: mv } : gagal
  }

  let r = t.replace(/[+#!?x=]/gi, '')
  let promo = null
  const pm = r.match(/^(.*[1-8])([qrbn])$/i)
  if (pm) { r = pm[1]; promo = pm[2].toLowerCase() }

  const rl = r.toLowerCase()
  const first = r[0] || ''
  const varian = []
  if (/[KQRBN]/.test(first)) {
    varian.push({ piece: first.toLowerCase(), rest: rl.slice(1) })
  } else {
    if (/[kqrn]/.test(first)) varian.push({ piece: first, rest: rl.slice(1) })
    varian.push({ piece: 'p', rest: rl })
    if (first === 'b') varian.push({ piece: 'b', rest: rl.slice(1) })
  }

  for (const v of varian) {
    const mm = v.rest.match(/^([a-h])?([1-8])?([a-h][1-8])$/)
    if (!mm) continue
    const [, ff, fr, dest] = mm
    const cocok = legal.filter((m) =>
      m.piece === v.piece &&
      m.to === dest &&
      (!ff || m.from[0] === ff) &&
      (!fr || m.from[1] === fr) &&
      (v.piece !== 'p' || ff || fr || m.from[0] === dest[0]) &&
      (m.promotion ? (promo ? m.promotion === promo : m.promotion === 'q') : !promo)
    )
    if (cocok.length === 1) return { langkah: cocok[0] }
    if (cocok.length > 1) return { ambigu: cocok.map((m) => m.san) }
  }
  return gagal
}

export const teksLangkah = (arr = []) =>
  arr.map((x, i) => (i % 2 ? x : `${i / 2 + 1}. ${x}`)).join(' ')

// Papan teks (dipakai caption lama)
const LAMBANG = {
  wp: '♙', wn: '♘', wb: '♗', wr: '♖', wq: '♕', wk: '♔',
  bp: '♟', bn: '♞', bb: '♝', br: '♜', bq: '♛', bk: '♚'
}
export function gambar(s, huruf = false) {
  const baris = buat(s.fen).board().map((row, i) =>
    `${8 - i} ` + row.map((p) => {
      if (!p) return huruf ? '.' : '·'
      if (huruf) return p.color === 'w' ? p.type.toUpperCase() : p.type
      return LAMBANG[p.color + p.type]
    }).join(' ')
  )
  baris.push('  a b c d e f g h')
  return '```' + baris.join('\n') + '```'
}

// Papan gambar PNG (opsional, import canvas dimuat saat dipanggil saja)
let fontSiap = false
export async function gambarPNG(s, terakhir = null) {
  const { createCanvas, GlobalFonts } = await import('@napi-rs/canvas')
  if (!fontSiap) {
    const f = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fonts', 'DejaVuSans.ttf')
    try { GlobalFonts.registerFromPath(f, 'DejaVu Sans') } catch {}
    fontSiap = true
  }
  const SQ = 80, PAD = 28, S = SQ * 8 + PAD * 2
  const G = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
  const c = createCanvas(S, S)
  const x = c.getContext('2d')
  x.fillStyle = '#2b2b2b'
  x.fillRect(0, 0, S, S)
  buat(s.fen).board().forEach((row, r) => row.forEach((p, f) => {
    const nama = 'abcdefgh'[f] + (8 - r)
    x.fillStyle = terakhir && (nama === terakhir.from || nama === terakhir.to)
      ? '#cdd26a' : (r + f) % 2 ? '#b58863' : '#f0d9b5'
    x.fillRect(PAD + f * SQ, PAD + r * SQ, SQ, SQ)
    if (p) {
      x.font = `${SQ * 0.8}px "DejaVu Sans"`
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      const px = PAD + f * SQ + SQ / 2, py = PAD + r * SQ + SQ / 2 + 4
      x.lineWidth = 3
      x.strokeStyle = p.color === 'w' ? '#000' : '#fff'
      x.strokeText(G[p.type], px, py)
      x.fillStyle = p.color === 'w' ? '#fff' : '#000'
      x.fillText(G[p.type], px, py)
    }
  }))
  x.fillStyle = '#ddd'
  x.font = '16px "DejaVu Sans"'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  for (let i = 0; i < 8; i++) {
    x.fillText('abcdefgh'[i], PAD + i * SQ + SQ / 2, S - PAD / 2)
    x.fillText(String(8 - i), PAD / 2, PAD + i * SQ + SQ / 2)
  }
  return c.toBuffer('image/png')
}