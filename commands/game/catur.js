import { ambilTarget } from '../../lib/target.js'
import { getUser } from '../../lib/db.js'
import { nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'
import { mulaiGame, tangani, cariGame, menyerah, tawarSeri, tolakSeri, papan, putarPapan, statCatur } from '../../lib/caturgame.js'
import { denganWaktu } from '../../lib/waktucatur.js'

const P = config.prefix || '.'
const MAKS_TARUHAN = 100
const DETIK_TERIMA = 120
const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const tag = (p) => `@${nomorDari(p.jid)}`

// Disimpan di globalThis supaya tantangan tidak hilang saat .reload
const tantangan = (globalThis.__caturTantangan ||= new Map()) // id -> { chat, dari, target, taruhan, timer }
let no = 0

const bantuan =
  `♟️ *CATUR*\n\nMain catur lawan temanmu di grup, langsung di WhatsApp.\n\n` +
  `▸ ${P}catur @teman — tantang main\n▸ ${P}catur @teman 50 — dengan taruhan 50 poin (maks ${MAKS_TARUHAN})\n▸ ${P}catur terima / ${P}catur tolak\n` +
  `▸ ${P}catur papan — lihat papan lagi (${P}catur putar untuk memutar papan)\n▸ ${P}catur seri — tawarkan atau terima seri\n▸ ${P}catur menyerah\n\n` +
  `*Cara melangkah:* ketik langkahmu langsung saat giliranmu, tanpa titik.\nContoh: *e2e4*, *Nf3*, *exd5*, *O-O*, *e8=Q*\n\n` +
  `Waktu 5 menit per langkah, kalau habis kamu kalah. Hasilnya mengubah peringkat Elo (${P}topcatur). Skakmat, pat, 50 langkah, dan posisi berulang dinilai otomatis.\n` +
  `Pertandingan resmi bertingkat: ${P}turnamencatur`

const catur = async (sock, m) => {
  if (!m.isGroup) return m.balas('Catur dimainkan di grup, supaya lawanmu bisa ditag.')
  const sub = (m.args[0] || '').toLowerCase()
  const ids = m.ids || []

  if (!m.args.length || sub === 'bantuan') return m.balas(bantuan)
  if (sub === 'menyerah') return menyerah(sock, m)
  if (sub === 'seri') return tawarSeri(sock, m)
  if (sub === 'papan') return papan(sock, m)
  if (sub === 'huruf') return papan(sock, m, true)
  if (sub === 'putar') return putarPapan(sock, m)

  if (sub === 'tolak') {
    if (await tolakSeri(sock, m)) return
    const t = [...tantangan.entries()].find(([, x]) => x.chat === m.chat && sama(x.target.ids, ids))
    if (!t) return m.balas('Tidak ada tantangan atau tawaran seri untukmu.')
    clearTimeout(t[1].timer)
    tantangan.delete(t[0])
    return sock.sendMessage(m.chat, { text: `❌ ${tag(t[1].target)} menolak tantangan ${tag(t[1].dari)}.`, mentions: [t[1].target.jid, t[1].dari.jid] })
  }

  if (sub === 'batal') {
    const t = [...tantangan.entries()].find(([, x]) => x.chat === m.chat && sama(x.dari.ids, ids))
    if (!t) return m.balas('Kamu tidak punya tantangan yang menunggu.')
    clearTimeout(t[1].timer)
    tantangan.delete(t[0])
    return m.balas('🛑 Tantanganmu dibatalkan.')
  }

  if (sub === 'terima') {
    const t = [...tantangan.entries()].find(([, x]) => x.chat === m.chat && sama(x.target.ids, ids))
    if (!t) return m.balas('Tidak ada tantangan untukmu.')
    const [id, x] = t
    if (cariGame(m.chat, ids)) return m.balas('Kamu sedang dalam permainan lain. Selesaikan dulu.')
    if (cariGame(m.chat, x.dari.ids)) return m.balas('Penantangmu sedang bermain dengan orang lain.')

    const ua = getUser(x.dari.jid, x.dari.nama)
    const ub = getUser(m.sender, m.nama)
    if (x.taruhan > 0 && (ua.poin < x.taruhan || ub.poin < x.taruhan)) return m.balas(`💸 Poin salah satu pemain kurang untuk taruhan ${x.taruhan}.`)

    clearTimeout(x.timer)
    tantangan.delete(id)
    const lawan = { jid: m.sender, ids, nama: m.nama }
    const [putih, hitam] = Math.random() < 0.5 ? [x.dari, lawan] : [lawan, x.dari]
    return mulaiGame(sock, { chat: m.chat, putih, hitam, taruhan: x.taruhan, jenis: 'santai' })
  }

  // Menantang
  const target = ambilTarget(m)
  if (!target) return m.balas(bantuan)
  const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
  if (idBot.includes(target.nomor)) return m.balas('Aku belum bisa melawan manusia. Tantang temanmu ya.')
  if (sama(ids, [target.nomor])) return m.balas('Tidak bisa menantang diri sendiri.')

  const angka = m.args.find((a) => /^\d{1,3}$/.test(a))
  const taruhan = angka ? parseInt(angka, 10) : 0
  if (taruhan > MAKS_TARUHAN) return m.balas(`Taruhan maksimal ${MAKS_TARUHAN} poin.`)

  if (cariGame(m.chat, ids)) return m.balas('Kamu sedang dalam permainan. Selesaikan atau menyerah dulu.')
  if (cariGame(m.chat, [target.nomor])) return m.balas('Temanmu sedang bermain dengan orang lain.')
  if ([...tantangan.values()].some((x) => x.chat === m.chat && sama(x.dari.ids, ids))) return m.balas(`Kamu masih punya tantangan yang menunggu. Batalkan dengan ${P}catur batal`)

  const ua = getUser(m.sender, m.nama)
  if (taruhan > 0 && ua.poin < taruhan) return m.balas(`💸 Poinmu kurang. Butuh ${taruhan}, kamu punya ${ua.poin}.`)

  const id = ++no
  const x = {
    chat: m.chat,
    dari: { jid: m.sender, ids, nama: m.nama },
    target: { jid: target.jid, ids: [target.nomor] },
    taruhan,
    timer: null,
  }
  x.timer = setTimeout(() => {
    if (tantangan.get(id) === x) {
      tantangan.delete(id)
      sock.sendMessage(m.chat, { text: `⌛ Tantangan ${tag(x.dari)} ke ${tag(x.target)} kedaluwarsa.`, mentions: [x.dari.jid, x.target.jid] }).catch(() => {})
    }
  }, DETIK_TERIMA * 1000)
  tantangan.set(id, x)

  const elo = statCatur(ua).elo
  await sock.sendMessage(m.chat, {
    text:
      `♟️ *TANTANGAN CATUR*\n\n${tag(x.dari)} (Elo ${elo}) menantang ${tag(x.target)}!\n💰 Taruhan: ${taruhan} poin\n\n` +
      `${tag(x.target)} balas:\n▸ *${P}catur terima*\n▸ *${P}catur tolak*\n⏱️ ${DETIK_TERIMA} detik. Warna dibagi acak.`,
    mentions: [x.dari.jid, x.target.jid],
  })
}

const __asli = {
  name: 'catur',
  cat: 'game',
  desc: 'Main catur lawan teman di grup (.catur @teman, lalu ketik langkah seperti e2e4 atau Nf3)',
  run: catur,

  // Langkah pemain diketik tanpa titik
  onMessage: async (sock, m) => tangani(sock, m),
}

export default denganWaktu(__asli)
