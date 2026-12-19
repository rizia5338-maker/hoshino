// Mesin catur mini mandiri (tanpa dependensi): FEN, langkah sah, SAN/UCI.
// Indeks papan 0..63: 0 = a8, 7 = h8, 56 = a1, 63 = h1.

const FILES = 'abcdefgh'
export const nama = (i) => FILES[i & 7] + (8 - (i >> 3))
export const indeks = (n) => (8 - +n[1]) * 8 + FILES.indexOf(n[0])
const putih = (c) => c !== '.' && c === c.toUpperCase()

export function bacaFen(fen) {
  const [pos, giliran = 'w', rok = '-', ep = '-', half = '0', full = '1'] = fen.trim().split(/\s+/)
  const b = []
  for (const c of pos.replace(/\//g, '')) {
    if (/\d/.test(c)) for (let i = 0; i < +c; i++) b.push('.')
    else b.push(c)
  }
  return { b, w: giliran === 'w', rok: rok === '-' ? '' : rok, ep: ep === '-' ? -1 : indeks(ep), half: +half, full: +full }
}

export function jadiFen(s) {
  let out = ''
  for (let r = 0; r < 8; r++) {
    let k = 0
    for (let f = 0; f < 8; f++) {
      const c = s.b[r * 8 + f]
      if (c === '.') k++
      else { if (k) out += k; k = 0; out += c }
    }
    if (k) out += k
    if (r < 7) out += '/'
  }
  return `${out} ${s.w ? 'w' : 'b'} ${s.rok || '-'} ${s.ep < 0 ? '-' : nama(s.ep)} ${s.half} ${s.full}`
}

const KUDA = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
const LURUS = [[-1, 0], [1, 0], [0, -1], [0, 1]]
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]]

function diserang(b, sq, olehPutih) {
  const r = sq >> 3, f = sq & 7
  const ada = (rr, ff) => rr >= 0 && rr < 8 && ff >= 0 && ff < 8
  const pr = olehPutih ? r + 1 : r - 1 // pion penyerang ada di baris ini
  for (const df of [-1, 1]) if (ada(pr, f + df) && b[pr * 8 + f + df] === (olehPutih ? 'P' : 'p')) return true
  for (const [dr, df] of KUDA) if (ada(r + dr, f + df) && b[(r + dr) * 8 + f + df] === (olehPutih ? 'N' : 'n')) return true
  for (let dr = -1; dr <= 1; dr++) for (let df = -1; df <= 1; df++) if ((dr || df) && ada(r + dr, f + df) && b[(r + dr) * 8 + f + df] === (olehPutih ? 'K' : 'k')) return true
  for (const [arah, bidak] of [[LURUS, 'R'], [DIAG, 'B']]) {
    for (const [dr, df] of arah) {
      let rr = r + dr, ff = f + df
      while (ada(rr, ff)) {
        const c = b[rr * 8 + ff]
        if (c !== '.') {
          const u = c.toUpperCase()
          if (putih(c) === olehPutih && (u === bidak || u === 'Q')) return true
          break
        }
        rr += dr; ff += df
      }
    }
  }
  return false
}

const cariRaja = (b, w) => b.indexOf(w ? 'K' : 'k')
export const skak = (s) => diserang(s.b, cariRaja(s.b, s.w), !s.w)

function semu(s) {
  const { b, w } = s
  const out = []
  const tambah = (from, to, promo = '', flag = '') => out.push({ from, to, promo, flag })
  for (let i = 0; i < 64; i++) {
    const c = b[i]
    if (c === '.' || putih(c) !== w) continue
    const r = i >> 3, f = i & 7, u = c.toUpperCase()
    const ada = (rr, ff) => rr >= 0 && rr < 8 && ff >= 0 && ff < 8
    if (u === 'P') {
      const d = w ? -1 : 1, awal = w ? 6 : 1, akhir = w ? 0 : 7
      const maju = (to) => {
        if (to >> 3 === akhir) for (const p of 'qrbn') tambah(i, to, p)
        else tambah(i, to)
      }
      if (ada(r + d, f) && b[(r + d) * 8 + f] === '.') {
        maju((r + d) * 8 + f)
        if (r === awal && b[(r + 2 * d) * 8 + f] === '.') tambah(i, (r + 2 * d) * 8 + f, '', 'dua')
      }
      for (const df of [-1, 1]) {
        if (!ada(r + d, f + df)) continue
        const to = (r + d) * 8 + f + df
        if (b[to] !== '.' && putih(b[to]) !== w) maju(to)
        else if (to === s.ep) tambah(i, to, '', 'ep')
      }
    } else if (u === 'N' || u === 'K') {
      const arah = u === 'N' ? KUDA : [...LURUS, ...DIAG]
      for (const [dr, df] of arah) {
        if (!ada(r + dr, f + df)) continue
        const to = (r + dr) * 8 + f + df
        if (b[to] === '.' || putih(b[to]) !== w) tambah(i, to)
      }
      if (u === 'K' && !diserang(b, i, !w)) {
        const baris = w ? 56 : 0
        if (i === baris + 4) {
          const k = w ? 'K' : 'k', q = w ? 'Q' : 'q', rk = w ? 'R' : 'r'
          if (s.rok.includes(k) && b[baris + 7] === rk && b[baris + 5] === '.' && b[baris + 6] === '.' && !diserang(b, baris + 5, !w) && !diserang(b, baris + 6, !w)) tambah(i, baris + 6, '', 'rokK')
          if (s.rok.includes(q) && b[baris] === rk && b[baris + 1] === '.' && b[baris + 2] === '.' && b[baris + 3] === '.' && !diserang(b, baris + 3, !w) && !diserang(b, baris + 2, !w)) tambah(i, baris + 2, '', 'rokQ')
        }
      }
    } else {
      const arah = u === 'R' ? LURUS : u === 'B' ? DIAG : [...LURUS, ...DIAG]
      for (const [dr, df] of arah) {
        let rr = r + dr, ff = f + df
        while (ada(rr, ff)) {
          const to = rr * 8 + ff
          if (b[to] === '.') tambah(i, to)
          else { if (putih(b[to]) !== w) tambah(i, to); break }
          rr += dr; ff += df
        }
      }
    }
  }
  return out
}

export function main(s, mv) {
  const b = s.b.slice()
  const c = b[mv.from]
  const u = c.toUpperCase()
  const tangkap = b[mv.to] !== '.' || mv.flag === 'ep'
  b[mv.to] = mv.promo ? (s.w ? mv.promo.toUpperCase() : mv.promo) : c
  b[mv.from] = '.'
  if (mv.flag === 'ep') b[mv.to + (s.w ? 8 : -8)] = '.'
  if (mv.flag === 'rokK') { b[mv.to - 1] = b[mv.to + 1]; b[mv.to + 1] = '.' }
  if (mv.flag === 'rokQ') { b[mv.to + 1] = b[mv.to - 2]; b[mv.to - 2] = '.' }
  let rok = s.rok
  const cabut = (x) => { rok = rok.replace(x, '') }
  if (u === 'K') s.w ? (cabut('K'), cabut('Q')) : (cabut('k'), cabut('q'))
  for (const [sq, x] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (mv.from === sq || mv.to === sq) cabut(x)
  return {
    b, w: !s.w, rok,
    ep: mv.flag === 'dua' ? (mv.from + mv.to) / 2 : -1,
    half: u === 'P' || tangkap ? 0 : s.half + 1,
    full: s.full + (s.w ? 0 : 1),
  }
}

export function langkahSah(s) {
  return semu(s).filter((mv) => {
    const n = main(s, mv)
    return !diserang(n.b, cariRaja(n.b, s.w), !s.w)
  })
}

export const uci = (mv) => nama(mv.from) + nama(mv.to) + mv.promo

// UCI cocok dengan langkah? (juga menerima rokade gaya "raja makan benteng": e1h1 / e1a1)
export function cocokUci(mv, u) {
  if (uci(mv) === u) return true
  if (mv.flag === 'rokK') return nama(mv.from) + nama(mv.from + 3) === u
  if (mv.flag === 'rokQ') return nama(mv.from) + nama(mv.from - 4) === u
  return false
}
export const cariUci = (s, u) => langkahSah(s).find((m) => cocokUci(m, u)) || null

export function akhir(s) {
  const l = langkahSah(s)
  if (!l.length) return skak(s) ? 'skakmat' : 'remis'
  return ''
}

export function san(s, mv) {
  const c = s.b[mv.from], u = c.toUpperCase()
  let t
  if (mv.flag === 'rokK') t = 'O-O'
  else if (mv.flag === 'rokQ') t = 'O-O-O'
  else {
    const tangkap = s.b[mv.to] !== '.' || mv.flag === 'ep'
    if (u === 'P') t = (tangkap ? FILES[mv.from & 7] + 'x' : '') + nama(mv.to) + (mv.promo ? '=' + mv.promo.toUpperCase() : '')
    else {
      const lain = langkahSah(s).filter((x) => x.from !== mv.from && x.to === mv.to && s.b[x.from] === c)
      let d = ''
      if (lain.length) {
        if (!lain.some((x) => (x.from & 7) === (mv.from & 7))) d = FILES[mv.from & 7]
        else if (!lain.some((x) => x.from >> 3 === mv.from >> 3)) d = String(8 - (mv.from >> 3))
        else d = nama(mv.from)
      }
      t = u + d + (tangkap ? 'x' : '') + nama(mv.to)
    }
  }
  const n = main(s, mv)
  const a = akhir(n)
  return t + (a === 'skakmat' ? '#' : skak(n) ? '+' : '')
}

// Terima UCI (e2e4, e7e8q) atau SAN (Qh5, exd5, O-O, e8=Q). Hasil: langkah sah atau null.
export function cariLangkah(s, teks) {
  const sah = langkahSah(s)
  let t = String(teks).trim().replace(/[\s!?]/g, '')
  if (/^[a-h][1-8][a-h][1-8][qrbnQRBN]?$/.test(t)) {
    const p = t.slice(4).toLowerCase()
    return sah.find((m) => nama(m.from) + nama(m.to) === t.slice(0, 4) && m.promo === p) || null
  }
  const bersih = (x) => x.replace(/[x+#=:-]/g, '').replace(/0/g, 'O')
  t = t.replace(/0/g, 'O').replace(/^o-o-o$/i, 'O-O-O').replace(/^o-o$/i, 'O-O')
  const pas = sah.map((m) => ({ m, k: bersih(san(s, m)) }))
  const kunci = bersih(t)
  const h = pas.filter((x) => x.k === kunci)
  if (h.length === 1) return h[0].m
  const k2 = pas.filter((x) => x.k.toLowerCase() === kunci.toLowerCase())
  if (k2.length === 1) return k2[0].m
  return null
}

// Ulang PGN (daftar SAN) dari posisi awal -> state. Dipakai untuk puzzle dari API Lichess.
export const FEN_AWAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
export function mainkanPgn(pgn, fen = FEN_AWAL) {
  let s = bacaFen(fen)
  const tokens = pgn
    .replace(/\{[^}]*\}/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .split(/\s+/)
    .filter((x) => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x))
  let terakhir = ''
  for (const t of tokens) {
    const mv = cariLangkah(s, t)
    if (!mv) return null
    terakhir = uci(mv)
    s = main(s, mv)
  }
  return { ...s, terakhir, plies: tokens.length }
}