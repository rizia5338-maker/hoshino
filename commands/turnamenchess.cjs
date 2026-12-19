// turnamenchess.cjs  (install dulu: npm i chess.js)
const fs = require('fs')
const path = require('path')
const { Chess } = require('chess.js')

const DB = path.join(__dirname, 'turnamenchess.json')
let data = {}
try { data = JSON.parse(fs.readFileSync(DB, 'utf8')) } catch {}
const save = () => fs.writeFileSync(DB, JSON.stringify(data))

const tag = j => '@' + j.split('@')[0]

function papan(fen) {
  const rows = new Chess(fen).board().map((r, i) =>
    `${8 - i} ${r.map(p => !p ? '.' : p.color === 'w' ? p.type.toUpperCase() : p.type).join(' ')}`)
  return '```\n' + rows.join('\n') + '\n  a b c d e f g h\n```\nHuruf BESAR = putih, kecil = hitam'
}

const giliran = m => new Chess(m.fen).turn() === 'w' ? m.putih : m.hitam

const info = m => `${tag(m.putih)} (putih) vs ${tag(m.hitam)} (hitam)\n${papan(m.fen)}\nGiliran: ${tag(giliran(m))}`

function buatRonde(t, pemain) {
  t.ronde++
  t.match = []
  t.lolos = []
  const sisa = [...pemain]
  // jumlah ganjil: satu pemain langsung lolos (bye)
  if (sisa.length % 2) t.lolos.push(sisa.pop())
  while (sisa.length) {
    t.match.push({ putih: sisa.shift(), hitam: sisa.shift(), fen: new Chess().fen(), riwayat: [], selesai: false })
  }
  let out = `♟️ *RONDE ${t.ronde}*\n\n${t.match.map(info).join('\n\n')}`
  if (t.lolos.length) out += `\n\nBye: ${tag(t.lolos[0])}`
  return out + '\n\nJalan dengan: .langkah e2e4'
}

function menang(chat, t, m, pemenang) {
  m.selesai = true
  t.lolos.push(pemenang)
  let out = `✅ ${tag(pemenang)} lolos!`
  if (t.match.every(x => x.selesai)) {
    if (t.lolos.length === 1) {
      delete data[chat]
      return out + `\n\n🏆 *JUARA TURNAMEN: ${tag(pemenang)}* 🎉`
    }
    // pemain bye ada di urutan pertama, jadi tidak bye lagi
    out += '\n\n' + buatRonde(t, [...t.lolos])
  }
  return out
}

async function turnamenChess(sock, msg, text, prefix = '.') {
  if (!text || !text.startsWith(prefix)) return false
  const [cmd, ...args] = text.slice(prefix.length).trim().split(/\s+/)
  const c = (cmd || '').toLowerCase()
  if (!['turnamenchess', 'langkah', 'nyerah'].includes(c)) return false

  const chat = msg.key.remoteJid
  const user = msg.key.participant || chat
  const kirim = async teks => {
    const mentions = [...teks.matchAll(/@(\d+)/g)].map(x => {
      const semua = [user, ...(data[chat]?.pemain || [])]
      return semua.find(j => j.startsWith(x[1] + '@') || j.startsWith(x[1] + ':')) ||
        x[1] + (user.endsWith('@lid') ? '@lid' : '@s.whatsapp.net')
    })
    await sock.sendMessage(chat, { text: teks, mentions }, { quoted: msg })
    return true
  }

  if (!chat.endsWith('@g.us')) return kirim('Turnamen hanya bisa di grup.')
  let t = data[chat]

  if (c === 'turnamenchess') {
    const sub = (args[0] || '').toLowerCase()
    if (sub === 'buat') {
      if (t) return kirim('Sudah ada turnamen di grup ini.')
      data[chat] = { host: user, pemain: [user], ronde: 0, match: [], lolos: [] }
      save()
      return kirim(`♟️ Turnamen dibuat oleh ${tag(user)}\nGabung: ${prefix}turnamenchess ikut`)
    }
    if (sub === 'ikut') {
      if (!t) return kirim(`Belum ada turnamen. Ketik ${prefix}turnamenchess buat`)
      if (t.ronde) return kirim('Turnamen sudah dimulai.')
      if (t.pemain.includes(user)) return kirim('Kamu sudah terdaftar.')
      if (t.pemain.length >= 16) return kirim('Peserta penuh (16).')
      t.pemain.push(user)
      save()
      return kirim(`${tag(user)} bergabung. Total: ${t.pemain.length}`)
    }
    if (sub === 'mulai') {
      if (!t || t.ronde) return kirim('Tidak ada pendaftaran yang terbuka.')
      if (t.host !== user) return kirim('Hanya pembuat turnamen yang bisa memulai.')
      if (t.pemain.length < 2) return kirim('Minimal 2 peserta.')
      const acak = [...t.pemain]
      for (let i = acak.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[acak[i], acak[j]] = [acak[j], acak[i]]
      }
      const out = buatRonde(t, acak)
      save()
      return kirim(out)
    }
    if (sub === 'batal') {
      if (!t) return kirim('Tidak ada turnamen.')
      if (t.host !== user) return kirim('Hanya pembuat turnamen yang bisa membatalkan.')
      delete data[chat]
      save()
      return kirim('Turnamen dibatalkan.')
    }
    if (sub === 'papan') {
      const aktif = t?.match.filter(m => !m.selesai) || []
      return kirim(aktif.length ? aktif.map(info).join('\n\n') : 'Belum ada pertandingan.')
    }
    return kirim(['*TURNAMEN CHESS*', ...['buat', 'ikut', 'mulai', 'papan', 'batal'].map(s => `${prefix}turnamenchess ${s}`), `${prefix}langkah e2e4`, `${prefix}nyerah`].join('\n'))
  }

  const m = t?.match.find(x => !x.selesai && (x.putih === user || x.hitam === user))
  if (!m) return kirim('Kamu tidak punya pertandingan aktif.')
  const lawan = m.putih === user ? m.hitam : m.putih

  if (c === 'nyerah') {
    const out = `🏳️ ${tag(user)} menyerah.\n` + menang(chat, t, m, lawan)
    save()
    return kirim(out)
  }

  if (giliran(m) !== user) return kirim('Bukan giliranmu.')
  const input = args[0] || ''
  const game = new Chess()
  for (const l of m.riwayat) game.move(l) // agar aturan 3x pengulangan terbaca
  try {
    const k = input.toLowerCase().match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/)
    const hasil = game.move(k ? { from: k[1], to: k[2], promotion: k[3] || 'q' } : input)
    m.riwayat.push(hasil.san)
  } catch {
    return kirim('Langkah tidak sah. Contoh: .langkah e2e4 atau .langkah Nf3')
  }
  m.fen = game.fen()

  let out
  if (game.isCheckmate()) {
    out = `${papan(m.fen)}\nSkakmat!\n` + menang(chat, t, m, user)
  } else if (game.isDraw()) {
    ;[m.putih, m.hitam] = [m.hitam, m.putih]
    m.fen = new Chess().fen()
    m.riwayat = []
    out = `🤝 Remis! Main ulang dengan warna ditukar.\n\n${info(m)}`
  } else {
    out = (game.inCheck() ? '⚠️ Skak!\n' : '') + info(m)
  }
  save()
  return kirim(out)
}

// handler.cjs
const turnamenChess = require('./turnamenchess.cjs')

const PREFIX = '.'

const ambilTeks = msg => {
  let m = msg.message
  if (!m) return ''
  m = m.ephemeralMessage?.message || m
  return (m.conversation || m.extendedTextMessage?.text ||
    m.imageMessage?.caption || m.videoMessage?.caption || '').trim()
}

const MENU = `♟️ *MENU CHESS HOSHINO*

.turnamenchess buat - buat turnamen
.turnamenchess ikut - gabung
.turnamenchess mulai - mulai (pembuat)
.turnamenchess papan - lihat papan
.turnamenchess batal - batalkan (pembuat)
.langkah e2e4 - jalankan bidak
.nyerah - menyerah`

function pasangHandler(sock) {
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const msg of messages) {
      try {
        const text = ambilTeks(msg)
        if (!text.startsWith(PREFIX)) continue
        if (text.toLowerCase() === `${PREFIX}menuchess`) {
          await sock.sendMessage(msg.key.remoteJid, { text: MENU }, { quoted: msg })
          continue
        }
        await turnamenChess(sock, msg, text, PREFIX)
      } catch (err) {
        console.error('Error chess:', err)
      }
    }
  })
}

module.exports = pasangHandler
module.exports = turnamenChess