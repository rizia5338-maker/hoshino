import { getUser, simpanDB, db } from '../../lib/db.js'
import { nomorDari } from '../../lib/util.js'
import { ambilTarget } from '../../lib/target.js'
import { config } from '../../config.js'
import { bintang, peran, peranDari, rarity, salinan, semuaNama, kolam, cariNama, partnerAktif, kekuatan, limitBreak, NILAI_DAUR, MAKS_LB } from '../../lib/karakter.js'

const P = config.prefix
const angka = (n) => Number(n || 0).toLocaleString('id-ID')
const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const hariWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })

// ======================= .duel =======================
const MAKS_TARUHAN = 100
const DETIK_TERIMA = 120
const JEDA_DUEL = 20000
const BONUS_BOT = 5 // hadiah menang tanpa taruhan, dibatasi 5 kali sehari per orang
const duels = new Map() // chat -> { a, b, taruhan, state, timer }
const terakhirDuel = new Map()

const tag = (p) => `@${nomorDari(p.jid)}`
const bersihkan = (chat) => {
  const r = duels.get(chat)
  if (r) {
    clearTimeout(r.timer)
    duels.delete(chat)
  }
}
const kuat = (p) => kekuatan(p.nama, p.n) * (p.peran === 'petarung' ? 1.2 : 1)
const label = (p) => `${bintang[p.r]} ${peran[p.peran].e} ${p.nama}`
const kirim = (sock, r, text) => sock.sendMessage(r.chat, { text, mentions: [r.a.jid, r.b.jid] }).catch(() => {})

const bonusBot = (u) => {
  const h = hariWIB()
  if (u.duelBonus?.tgl !== h) u.duelBonus = { tgl: h, n: 0 }
  if (u.duelBonus.n >= 5) return 0
  u.duelBonus.n++
  return BONUS_BOT
}

const adu = async (sock, m, r) => {
  const ua = getUser(r.a.jid, r.a.nama)
  const ub = getUser(m.sender, m.nama)
  const pa = partnerAktif(ua)
  const pb = partnerAktif(ub)
  bersihkan(r.chat)
  if (!pa || !pb) return m.balas(`Kedua pemain harus punya partner. Pasang dengan *${P}partner <nama>*.`)
  if (r.taruhan > 0 && (ua.poin < r.taruhan || ub.poin < r.taruhan)) return m.balas(`💸 Poin salah satu pemain kurang untuk taruhan ${r.taruhan}.`)

  const ka = kuat(pa) * (0.8 + Math.random() * 0.4)
  const kb = kuat(pb) * (0.8 + Math.random() * 0.4)
  const aMenang = ka >= kb
  const [menang, kalah, um, uk] = aMenang ? [r.a, { jid: m.sender, nama: m.nama }, ua, ub] : [{ jid: m.sender, nama: m.nama }, r.a, ub, ua]

  let hadiah
  if (r.taruhan > 0) {
    hadiah = Math.min(r.taruhan, uk.poin)
    uk.poin -= hadiah
    um.poin += hadiah
  } else {
    hadiah = bonusBot(um)
    um.poin += hadiah
  }
  simpanDB()

  await sock.sendMessage(r.chat, {
    text:
      `⚔️ *DUEL KARAKTER*\n\n${tag(r.a)}\n${label(pa)} → ${Math.round(ka)}\n\nvs\n\n${tag({ jid: m.sender })}\n${label(pb)} → ${Math.round(kb)}\n\n` +
      `🏆 Pemenang: ${tag(menang)}\n💰 ${r.taruhan > 0 ? `+${hadiah} poin dari ${tag(kalah)}` : hadiah ? `+${hadiah} poin hadiah` : 'Tanpa hadiah (batas hadiah harian tercapai)'}`,
    mentions: [r.a.jid, m.sender],
  })
}

const bantuanDuel =
  `⚔️ *DUEL KARAKTER*\n\n▸ ${P}duel @orang — tanpa taruhan\n▸ ${P}duel @orang 50 — taruhan 50 poin (maks ${MAKS_TARUHAN})\n▸ ${P}duel terima / ${P}duel tolak / ${P}duel batal\n\n` +
  `Memakai karakter partner masing-masing (${P}partner). Kekuatan dipengaruhi bintang, limit break, dan sedikit keberuntungan. Peran ⚔️ Petarung mendapat bonus.`

const duel = async (sock, m) => {
  if (!m.isGroup) return m.balas('Duel dimainkan di grup.')
  const sub = (m.args[0] || '').toLowerCase()
  const r = duels.get(m.chat)

  if (['terima', 'tolak', 'batal'].includes(sub)) {
    if (!r) return m.balas('Tidak ada tantangan duel di grup ini.')
    if (sub === 'batal') {
      if (!sama(r.a.ids, m.ids) && !m.isOwner) return m.balas('⛔ Hanya penantang atau owner yang bisa membatalkan.')
      bersihkan(m.chat)
      return m.balas('🛑 Tantangan duel dibatalkan.')
    }
    if (!sama(r.b.ids, m.ids)) return m.balas(`Tantangan ini untuk ${tag(r.b)}.`)
    if (sub === 'tolak') {
      bersihkan(m.chat)
      return kirim(sock, r, `❌ ${tag(r.b)} menolak tantangan ${tag(r.a)}.`)
    }
    return adu(sock, m, r)
  }

  if (r) return m.balas(`Masih ada tantangan: ${tag(r.a)} vs ${tag(r.b)}.`)

  const target = ambilTarget(m)
  if (!target) return m.balas(bantuanDuel)
  const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
  if (idBot.includes(target.nomor)) return m.balas('Aku tidak ikut duel. Tantang temanmu.')
  if (sama(m.ids, [target.nomor])) return m.balas('Tidak bisa menantang diri sendiri.')

  const terakhirArg = m.args[m.args.length - 1] || ''
  const taruhan = /^\d{1,3}$/.test(terakhirArg) ? parseInt(terakhirArg, 10) : 0
  if (taruhan > MAKS_TARUHAN) return m.balas(`Taruhan maksimal ${MAKS_TARUHAN} poin.`)

  const tunggu = (terakhirDuel.get(m.sender) || 0) + JEDA_DUEL - Date.now()
  if (!m.isOwner && tunggu > 0) return m.balas(`⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi.`)

  const ua = getUser(m.sender, m.nama)
  const pa = partnerAktif(ua)
  if (!pa) return m.balas(`Pasang partner dulu dengan *${P}partner <nama>*.`)
  if (taruhan > 0 && ua.poin < taruhan) return m.balas(`💸 Poinmu kurang. Butuh ${taruhan}, kamu punya ${ua.poin}.`)

  terakhirDuel.set(m.sender, Date.now())
  const baru = {
    chat: m.chat,
    taruhan,
    a: { jid: m.sender, ids: m.ids || [], nama: m.nama },
    b: { jid: target.jid, ids: [target.nomor] },
    timer: null,
  }
  baru.timer = setTimeout(() => {
    if (duels.get(m.chat) === baru) {
      duels.delete(m.chat)
      kirim(sock, baru, `⌛ Tantangan ${tag(baru.a)} ke ${tag(baru.b)} kedaluwarsa.`)
    }
  }, DETIK_TERIMA * 1000)
  duels.set(m.chat, baru)

  await kirim(
    sock,
    baru,
    `⚔️ *TANTANGAN DUEL*\n\n${tag(baru.a)} (${label(pa)}) menantang ${tag(baru.b)}!\n💰 Taruhan: ${taruhan} poin\n\n${tag(baru.b)} balas:\n▸ *${P}duel terima*\n▸ *${P}duel tolak*\n⏱️ ${DETIK_TERIMA} detik`
  )
}

// ======================= .daur =======================
const daur = async (sock, m) => {
  const u = getUser(m.sender, m.nama)
  const k = u.summon?.koleksi || {}
  const arg = m.args.join(' ').trim()
  const surplus = (n) => Math.max(0, salinan(u, n) - (1 + MAKS_LB)) // salinan di atas batas limit break

  const bantuan =
    `♻️ *DAUR KARAKTER*\n\nJual salinan berlebih jadi poin: ⭐ ${NILAI_DAUR[1]}, ⭐⭐ ${NILAI_DAUR[2]}, ⭐⭐⭐ ${NILAI_DAUR[3]} per salinan.\n\n` +
    `▸ ${P}daur semua — jual kelebihan di atas limit break maksimal (${1 + MAKS_LB} salinan) untuk semua karakter\n▸ ${P}daur <nama> — kelebihan satu karakter\n▸ ${P}daur <nama> <jumlah> — jual jumlah tertentu (selalu menyisakan 1 salinan, tapi limit break bisa turun)`

  if (!arg) return m.balas(bantuan)

  if (arg.toLowerCase() === 'semua') {
    let total = 0
    let jml = 0
    for (const n of Object.keys(k)) {
      const s = surplus(n)
      if (s > 0) {
        k[n] -= s
        total += s * (NILAI_DAUR[rarity(n)] || 0)
        jml += s
      }
    }
    if (!jml) return m.balas(`Tidak ada kelebihan untuk didaur.\n_Kelebihan baru ada setelah salinan lebih dari ${1 + MAKS_LB}._`)
    u.poin += total
    simpanDB()
    return m.balas(`♻️ Mendaur ${jml} salinan.\n💰 +${angka(total)} poin\nSaldo: ${angka(u.poin)} poin`)
  }

  let jumlah = null
  const kata = arg.split(/\s+/)
  if (kata.length >= 2 && /^\d{1,3}$/.test(kata[kata.length - 1])) jumlah = parseInt(kata.pop(), 10)
  const pool = semuaNama.filter((n) => salinan(u, n) > 0)
  const { nama, ambigu } = cariNama(kata.join(' '), pool)
  if (!nama) return m.balas(ambigu.length ? `Maksudmu yang mana?\n${ambigu.map((x) => `• ${x}`).join('\n')}` : `Kamu tidak punya karakter "${kata.join(' ')}".`)

  const punya = salinan(u, nama)
  const jual = jumlah ?? surplus(nama)
  if (!jual) return m.balas(`*${nama}* hanya ${punya} salinan, belum ada kelebihan di atas ${1 + MAKS_LB}.\nUntuk tetap menjual: ${P}daur ${nama} <jumlah>`)
  if (jual < 1 || jual > punya - 1) return m.balas(`Kamu bisa menjual maksimal ${punya - 1} salinan *${nama}* (harus menyisakan 1).`)

  k[nama] -= jual
  const nilai = jual * (NILAI_DAUR[rarity(nama)] || 0)
  u.poin += nilai
  simpanDB()
  await m.balas(`♻️ Mendaur ${jual}× *${nama}*.\n💰 +${angka(nilai)} poin\nSisa: ${k[nama]} salinan (limit break ${limitBreak(k[nama])}/${MAKS_LB})`)
}

// ======================= .topkoleksi =======================
const BOBOT = { 1: 1, 2: 3, 3: 10 }
const skorKoleksi = (u) => {
  let s = 0
  for (const [n, c] of Object.entries(u.summon?.koleksi || {})) {
    const r = rarity(n)
    if (r && c > 0) s += BOBOT[r] * (1 + 0.2 * limitBreak(c))
  }
  return Math.round(s)
}

const topkoleksi = async (sock, m) => {
  const daftar = Object.values(db.users)
    .map((u) => ({ nama: u.nama || 'Tanpa nama', skor: skorKoleksi(u), tiga: kolam[3].filter((n) => salinan(u, n) > 0).length, jml: semuaNama.filter((n) => salinan(u, n) > 0).length, partner: partnerAktif(u)?.nama }))
    .filter((x) => x.skor > 0)
    .sort((a, b) => b.skor - a.skor)
    .slice(0, 10)
  if (!daftar.length) return m.balas(`Belum ada yang punya karakter. Mulai dengan *${P}summon*.`)
  const medali = ['🥇', '🥈', '🥉']
  await m.balas(
    `🏆 *PERINGKAT KOLEKSI*\n\n${daftar.map((x, i) => `${medali[i] || `${i + 1}.`} ${x.nama} — ${x.skor} poin\n    ${x.jml}/${semuaNama.length} karakter • ⭐⭐⭐ ${x.tiga}/${kolam[3].length}${x.partner ? ` • partner ${x.partner}` : ''}`).join('\n')}\n\n_Skor: ⭐ 1, ⭐⭐ 3, ⭐⭐⭐ 10, +20% per limit break._`
  )
}

// ======================= .kadokarakter =======================
const MAKS_KADO = 3
const kado = async (sock, m) => {
  const bantuan = `🎁 *KADO KARAKTER*\n\n${P}kadokarakter <nama> @orang\nContoh: ${P}kadokarakter naruto @budi\n\nHanya salinan ganda yang bisa dihadiahkan (kamu harus menyisakan 1). Maksimal ${MAKS_KADO} kado per hari.`
  const angkaTarget = m.args.filter((a) => /^\d{8,15}$/.test(a)).slice(-1)
  const target = ambilTarget({ ...m, args: angkaTarget })
  const nama = m.args.filter((a) => !a.startsWith('@') && !/^\d{8,15}$/.test(a)).join(' ').trim()
  if (!target || !nama) return m.balas(bantuan)

  const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
  if (idBot.includes(target.nomor)) return m.balas('Aku tidak membutuhkan kado. Berikan ke temanmu.')
  if (sama(m.ids, [target.nomor])) return m.balas('Tidak bisa memberi kado ke diri sendiri.')

  const u = getUser(m.sender, m.nama)
  const pool = semuaNama.filter((n) => salinan(u, n) > 1)
  if (!pool.length) return m.balas('Kamu belum punya salinan ganda untuk dihadiahkan.')
  const hasil = cariNama(nama, pool)
  if (!hasil.nama) return m.balas(hasil.ambigu.length ? `Maksudmu yang mana?\n${hasil.ambigu.map((x) => `• ${x}`).join('\n')}` : `Karakter "${nama}" tidak punya salinan ganda.`)

  const h = hariWIB()
  if (u.kadoHari?.tgl !== h) u.kadoHari = { tgl: h, n: 0 }
  if (u.kadoHari.n >= MAKS_KADO) return m.balas(`Batas ${MAKS_KADO} kado hari ini sudah tercapai. Coba lagi besok.`)

  const penerima = getUser(target.jid)
  const s = (penerima.summon ||= { pity: 0, total: 0, koleksi: {} })
  u.summon.koleksi[hasil.nama] -= 1
  s.koleksi[hasil.nama] = (s.koleksi[hasil.nama] || 0) + 1
  u.kadoHari.n++
  simpanDB()

  await sock.sendMessage(m.chat, { text: `🎁 ${bintang[rarity(hasil.nama)]} *${hasil.nama}* dihadiahkan ke @${nomorDari(target.jid)}!\n_${u.nama || m.nama} sudah memberi ${u.kadoHari.n}/${MAKS_KADO} kado hari ini._`, mentions: [target.jid] }, { quoted: m.raw })
}

export default [
  { name: 'duel', cat: 'game', desc: 'Duel karakter partner melawan temanmu (.duel @orang 50, lalu .duel terima)', run: duel },
  { name: 'daur', cat: 'game', desc: 'Jual salinan karakter berlebih jadi poin (.daur semua, .daur naruto 2)', run: daur },
  { name: 'topkoleksi', cat: 'game', desc: 'Peringkat koleksi karakter', run: topkoleksi },
  { name: 'kadokarakter', cat: 'game', desc: 'Hadiahkan salinan ganda ke teman (.kadokarakter naruto @budi)', run: kado },
]