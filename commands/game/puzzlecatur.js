import { db, getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { statCatur } from '../../lib/caturgame.js'
import { config } from '../../config.js'
import * as GT from '../../lib/gametimer.js'
import * as C from '../../lib/caturmini.js'
import { papanPng } from '../../lib/caturimg.js'
import { gambarPNG } from '../../lib/papanlichess.js'
import { BANK } from '../../lib/puzzledata.js'

const P = config.prefix || '.'
const PESAN_SALAH = GT.PESAN_SALAH || '❌ Bot salah'
const PAKAI_LICHESS = true // ambil puzzle asli dari lichess.org (butuh internet); gagal -> bank lokal
const DETIK = 120 // waktu per langkah yang harus dijawab
const kirim = (sock, chat, text) => sock.sendMessage(chat, { text }).catch(() => {})

const TEMA = {
  mateIn1: 'Skakmat 1 langkah', mateIn2: 'Skakmat 2 langkah', mateIn3: 'Skakmat 3 langkah', mateIn4: 'Skakmat 4 langkah', mateIn5: 'Skakmat 5 langkah',
  fork: 'Garpu', pin: 'Pin', skewer: 'Skewer', sacrifice: 'Pengorbanan', discoveredAttack: 'Serangan terbuka', deflection: 'Pengalihan',
  attraction: 'Penarikan', backRankMate: 'Skakmat baris belakang', smotheredMate: 'Skakmat terhimpit', hangingPiece: 'Bidak menggantung',
  trappedPiece: 'Bidak terjebak', quietMove: 'Langkah tenang', endgame: 'Akhir permainan', middlegame: 'Tengah permainan', opening: 'Pembukaan',
  advantage: 'Unggul', crushing: 'Menghancurkan', short: 'Pendek', long: 'Panjang', veryLong: 'Sangat panjang',
}

const games = (globalThis.__caturPuzzleV2 ||= new Map()) // chat -> sesi
const terakhirDipakai = (globalThis.__caturPuzzleRecent ||= [])

const hadiahDari = (rating) => (rating < 1200 ? 10 : rating < 1600 ? 20 : rating < 2000 ? 30 : 40)
const tingkat = (rating) => (rating < 1200 ? 'Mudah' : rating < 1600 ? 'Sedang' : rating < 2000 ? 'Sulit' : 'Sangat sulit')

function selesai(chat) {
  const g = games.get(chat)
  if (g) {
    g.timers.forEach(clearTimeout)
    games.delete(chat)
  }
  return g
}

// ---------- sumber puzzle ----------
async function dariLichess() {
  const res = await fetch('https://lichess.org/api/puzzle/next', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const j = await res.json()
  let s = C.mainkanPgn(j.game.pgn)
  if (!s) throw new Error('PGN tidak terbaca')
  let sol = j.puzzle.solution.slice()
  // jaga-jaga bila PGN belum memuat langkah lawan yang memulai puzzle
  if (s.plies === j.puzzle.initialPly) {
    const mv = C.cariUci(s, sol[0])
    if (!mv) throw new Error('solusi tidak cocok')
    s = { ...C.main(s, mv), terakhir: sol[0] }
    sol = sol.slice(1)
  }
  if (!C.cariUci(s, sol[0])) throw new Error('solusi tidak cocok')
  const rating = j.puzzle.rating || 1500
  return { id: j.puzzle.id, fen: C.jadiFen(s), last: s.terakhir, sol, rating, tema: j.puzzle.themes || [], sumber: 'Lichess' }
}

function dariBank() {
  let kandidat = BANK.map((x, i) => [i, x]).filter(([i]) => !terakhirDipakai.includes(i))
  if (!kandidat.length) { terakhirDipakai.length = 0; kandidat = BANK.map((x, i) => [i, x]) }
  const [i, baris] = acak(kandidat)
  terakhirDipakai.push(i)
  if (terakhirDipakai.length > 40) terakhirDipakai.shift()
  const [fen, last, sol] = baris.split('|')
  const langkah = sol.split(' ')
  const n = (langkah.length + 1) / 2
  const rating = n === 1 ? 800 + Math.floor(Math.random() * 300) : n === 2 ? 1250 + Math.floor(Math.random() * 350) : 1650 + Math.floor(Math.random() * 350)
  return { id: 'L' + (i + 1), fen, last, sol: langkah, rating, tema: ['mateIn' + n], sumber: 'Bank' }
}

async function ambilPuzzle() {
  if (PAKAI_LICHESS) {
    try { return await dariLichess() } catch (e) { console.error('[puzzlecatur] lichess gagal:', e.message) }
  }
  return dariBank()
}

// ---------- tampilan ----------
const sorotan = (last) => (last && last.length >= 4 ? [last.slice(0, 2), last.slice(2, 4)] : [])

function teksPapan(fen) {
  const ikon = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
  return fen.split(' ')[0].split('/').map((r, i) => (8 - i) + ' ' + [...r].map((c) => (/\d/.test(c) ? '·'.repeat(+c) : ikon[c])).join(' ')).join('\n') + '\n  a b c d e f g h'
}

async function kirimPapan(sock, m, fen, last, caption, hitam = false) {
  try {
    const st = C.bacaFen(fen)
    const merah = C.skak(st) ? C.nama(st.b.indexOf(st.w ? 'K' : 'k')) : undefined // raja yang sedang skak
    let gbr
    try {
      const [dari, ke] = sorotan(last)
      gbr = await gambarPNG({ w: fen.split(' ')[1] === 'w', fen }, dari ? { from: dari, to: ke } : null, hitam)
    } catch (e) {
      console.error('[puzzlecatur] gaya lichess gagal, pakai renderer lama:', e.message)
      gbr = papanPng(fen, { tandai: sorotan(last), skak: merah, balik: hitam })
    }
    await sock.sendMessage(m.chat, { image: gbr, caption }, { quoted: m.raw })
  } catch (e) {
    console.error('[puzzlecatur] gambar gagal:', e.message)
    await m.balas(`${teksPapan(fen)}\n\n${caption}`)
  }
}

function solusiSan(g) {
  let s = C.bacaFen(g.fen)
  const out = []
  for (const u of g.sol) {
    const mv = C.cariUci(s, u)
    if (!mv) break
    out.push((s.w ? `${s.full}. ` : out.length === 0 ? `${s.full}... ` : '') + C.san(s, mv))
    s = C.main(s, mv)
  }
  return out.join(' ')
}

const temaTeks = (g) => g.tema.map((t) => TEMA[t]).filter(Boolean).slice(0, 3).join(' • ')

function jadwal(sock, chat, g) {
  g.timers.forEach(clearTimeout)
  g.timers = [
    setTimeout(() => {
      if (games.get(chat) === g) kirim(sock, chat, '⏳ Sisa 30 detik!')
    }, (DETIK - 30) * 1000),
    setTimeout(() => {
      if (games.get(chat) !== g) return
      selesai(chat)
      kirim(sock, chat, `⏰ Waktu habis! Solusinya: *${solusiSan(g)}*`)
    }, DETIK * 1000),
  ]
}

const puzzlecatur = {
  name: 'puzzlecatur',
  cat: 'game',
  desc: 'Puzzle catur ala Lichess: temukan langkah terbaik, hadiah poin',

  run: async (sock, m) => {
    if (games.has(m.chat)) return m.balas(`Masih ada puzzle yang belum selesai. Ketik ${P}nyerah untuk menyerah.`)
    games.set(m.chat, { memuat: true, timers: [] }) // kunci sementara selama mengambil puzzle
    let pz
    try {
      pz = await ambilPuzzle()
    } catch (e) {
      selesai(m.chat)
      throw e
    }
    const s = C.bacaFen(pz.fen)
    const g = { ...pz, s, hitam: !s.w, idx: 0, hadiah: hadiahDari(pz.rating), timers: [], sibuk: false }
    games.set(m.chat, g)

    const langkahPemain = Math.ceil(g.sol.length / 2)
    const caption =
      `🧩 *PUZZLE CATUR* #${g.id}\n\n${s.w ? '⚪ Putih' : '⚫ Hitam'} jalan — temukan langkah terbaik!\n` +
      `⭐ Rating ${g.rating} (${tingkat(g.rating)}) • ${g.sumber}\n` +
      (temaTeks(g) ? `🏷️ ${temaTeks(g)}\n` : '') +
      `🎯 ${langkahPemain} langkah • 💰 ${g.hadiah} poin • ⏱️ ${DETIK} detik\n` +
      `_Balas dengan langkahmu: Qh5, Nf3, O-O atau e2e4_`
    try {
      await kirimPapan(sock, m, pz.fen, pz.last, caption, !s.w)
    } catch (e) {
      selesai(m.chat)
      throw e
    }
    jadwal(sock, m.chat, g)
  },

  // .nyerah
  onSemua: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g || g.memuat || m.teks.toLowerCase().trim() !== P + 'nyerah') return false
    selesai(m.chat)
    await m.balas(`🏳️ Solusinya: *${solusiSan(g)}*`)
    return true
  },

  onMessage: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g || g.memuat || g.sibuk) return false
    const t = m.teks.replace(/\s+/g, '')
    const rokade = /^[o0]-[o0](-[o0])?$/i.test(t)
    if (t.length < 2 || t.length > 9 || !/^[a-hkqrbnox0-9=+#-]+$/i.test(t) || (!rokade && !/[1-8]/.test(t))) return false

    const mv = C.cariLangkah(g.s, t)
    if (!mv) {
      console.log('[puzzlecatur] bukan langkah sah:', t, '| FEN:', C.jadiFen(g.s))
      return false // bukan langkah sah, abaikan
    }

    const benar = C.cocokUci(mv, g.sol[g.idx])
    const s2 = C.main(g.s, mv)
    const mateAlternatif = !benar && g.idx === g.sol.length - 1 && C.akhir(s2) === 'skakmat' // seperti Lichess: mate lain juga diterima
    if (!benar && !mateAlternatif) {
      await sock.sendMessage(m.chat, { react: { text: '❌', key: m.raw.key } }).catch(() => {})
      await m.balas(PESAN_SALAH)
      return true
    }

    g.sibuk = true
    try {
      const sanPemain = C.san(g.s, mv)
      // puzzle selesai?
      if (g.idx >= g.sol.length - 1) {
        selesai(m.chat)
        const u = getUser(m.sender, m.nama)
        u.poin += g.hadiah
        simpanDB()
        await kirimPapan(
          sock, m, C.jadiFen(s2), C.uci(mv),
          `✅ *Puzzle selesai!* Benar, *${m.nama}*!\n*${sanPemain}* — ${C.akhir(s2) === 'skakmat' ? 'skakmat' : 'langkah terbaik'}\n+${g.hadiah} poin\n💰 Total: ${u.poin}`,
          g.hitam
        )
        return true
      }
      // langkah benar, lawan membalas otomatis
      const balas = C.cariUci(s2, g.sol[g.idx + 1])
      const s3 = C.main(s2, balas)
      const sanBalas = C.san(s2, balas)
      g.s = s3
      g.idx += 2
      jadwal(sock, m.chat, g)
      await kirimPapan(
        sock, m, C.jadiFen(s3), C.uci(balas),
        `👍 *${sanPemain}* benar! Lawan membalas *${sanBalas}*.\n${s3.w ? '⚪ Putih' : '⚫ Hitam'} jalan — lanjutkan!`,
        g.hitam
      )
      return true
    } catch (e) {
      console.error('[puzzlecatur] onMessage error:', e)
      await m.balas('⚠️ Puzzle error: ' + e.message).catch(() => {})
      return true
    } finally {
      g.sibuk = false
    }
  },
}

const gelar = (elo) => (elo < 900 ? 'Pemula' : elo < 1050 ? 'Amatir' : elo < 1200 ? 'Pemain Klub' : elo < 1400 ? 'Ahli' : 'Master')

const topcatur = {
  name: 'topcatur',
  cat: 'game',
  desc: 'Peringkat Elo pemain catur (.topcatur)',
  run: async (sock, m) => {
    const daftar = Object.entries(db.users)
      .filter(([, u]) => u.catur && u.catur.m + u.catur.k + u.catur.s > 0)
      .map(([id, u]) => ({ id, nama: u.nama || 'Tanpa nama', ...u.catur }))
      .sort((a, b) => b.elo - a.elo)

    if (!daftar.length) return m.balas(`Belum ada permainan catur yang tercatat.\nMulai dengan *${P}catur @teman* atau *${P}turnamencatur buat*`)

    const medali = ['🥇', '🥈', '🥉']
    const baris = daftar.slice(0, 10).map((x, i) => `${medali[i] || `${i + 1}.`} ${x.nama} — Elo *${x.elo}* (${gelar(x.elo)})\n    M ${x.m} • K ${x.k} • S ${x.s}`)

    const sayaNo = daftar.findIndex((x) => x.id === m.sender)
    const saya = sayaNo >= 0 ? daftar[sayaNo] : null
    const miliku = saya
      ? `\n📌 Kamu: peringkat ${sayaNo + 1}/${daftar.length} • Elo ${saya.elo} (${gelar(saya.elo)})`
      : `\n📌 Kamu belum punya peringkat. Elo awal ${statCatur(getUser(m.sender, m.nama)).elo}.`

    await m.balas(`♟️ *PERINGKAT CATUR*\n\n${baris.join('\n')}${miliku}\n\n_M = menang, K = kalah, S = seri_`)
  },
}

export default [puzzlecatur, topcatur]