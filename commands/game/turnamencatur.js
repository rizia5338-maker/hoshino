import { ambilTarget } from '../../lib/target.js'
import { getUser, simpanDB } from '../../lib/db.js'
import { nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'
import { mulaiGame, cariGame, semuaGame, akhiri, paksaMenyerah, statCatur } from '../../lib/caturgame.js'

const P = config.prefix || '.'
const MIN_PEMAIN = 4
const MAKS_BAWAAN = 16
const BATAS_LANGKAH = 4 * 60 * 1000 // waktu per langkah di turnamen
const BATAS_DAFTAR = 15 * 60 * 1000 // pendaftaran dibatalkan otomatis kalau tidak dimulai
const JEDA_TURNAMEN = 30 * 60 * 1000 // jarak antar turnamen di satu grup (owner dikecualikan)

// Disimpan di globalThis supaya turnamen yang berjalan tidak hilang saat .reload
const turnamen = (globalThis.__caturTurnamen ||= new Map()) // chat -> T
const jedaBuat = (globalThis.__caturJedaTurnamen ||= new Map()) // chat -> waktu turnamen terakhir selesai

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const tag = (p) => `@${nomorDari(p.jid)}`

const kirimT = (sock, T, text, mentions = T.pemain.map((p) => p.jid)) => sock.sendMessage(T.chat, { text, mentions }).catch(() => {})

// Urutan bagan standar: unggulan 1 bertemu unggulan terendah, dan seterusnya
const urutanBagan = (n) => {
  let a = [1]
  for (let s = 2; s <= n; s *= 2) a = a.flatMap((x) => [x, s + 1 - x])
  return a
}

const namaRonde = (T) => {
  const n = T.slot.length
  return n === 2 ? 'FINAL' : n === 4 ? 'SEMIFINAL' : n === 8 ? 'PEREMPAT FINAL' : `BABAK ${T.ronde}`
}

const barisSelesai = (pt) => (pt.a && pt.b ? `${pt.a.nama} vs ${pt.b.nama} → ✅ ${pt.menang.nama}` : `${pt.menang.nama} (bebas / bye)`)

const teksBagan = (T) => {
  const bagian = []
  T.riwayat.forEach((ronde, i) => bagian.push(`*Babak ${i + 1}*\n${ronde.map(barisSelesai).join('\n')}`))
  if (T.state === 'main') {
    const baris = T.pertandingan.map((pt) => (pt.menang ? barisSelesai(pt) : `${pt.a.nama} vs ${pt.b.nama} → ♟️ sedang bermain${pt.seri ? ' (ulang)' : ''}`))
    bagian.push(`*${namaRonde(T)}* (sedang berjalan)\n${baris.join('\n')}`)
  }
  return bagian.join('\n\n') || 'Belum ada pertandingan.'
}

const teksStatus = (T) => {
  if (T.state === 'daftar') {
    return (
      `🏆 *TURNAMEN CATUR — PENDAFTARAN*\n\nPanitia: ${T.host.nama}\nPemain (${T.pemain.length}/${T.maks}):\n${T.pemain.map((p, i) => `${i + 1}. ${p.nama} (Elo ${statCatur(getUser(p.jid, p.nama)).elo})`).join('\n')}\n\n` +
      `▸ ${P}turnamencatur daftar — ikut serta\n▸ ${P}turnamencatur mulai — mulai (panitia, minimal ${MIN_PEMAIN} pemain)`
    )
  }
  return `🏆 *TURNAMEN CATUR*\n\n${teksBagan(T)}`
}

const bantuan =
  `🏆 *TURNAMEN CATUR*\n\nTurnamen sistem gugur di grup. Pertandingan dimainkan langsung di WhatsApp lewat bot.\n\n` +
  `▸ ${P}turnamencatur buat [maks pemain] — buka pendaftaran (${MIN_PEMAIN}-${MAKS_BAWAAN} pemain)\n▸ ${P}turnamencatur daftar / keluar\n▸ ${P}turnamencatur mulai — panitia memulai\n` +
  `▸ ${P}turnamencatur bagan — lihat bagan dan hasil\n▸ ${P}turnamencatur gugur @orang — panitia menggugurkan pemain yang tidak aktif\n▸ ${P}turnamencatur batal\n\n` +
  `*Aturan:* unggulan diurutkan dari Elo. Satu babak dimainkan bersamaan, ${BATAS_LANGKAH / 60000} menit per langkah (waktu habis = kalah). ` +
  `Seri berarti main ulang dengan warna ditukar, seri lagi berarti diundi.\n` +
  `*Hadiah:* juara 1 dan 2 mendapat poin dari bot (makin banyak pemain makin besar).\nCara melangkah: ketik langkah tanpa titik (e2e4, Nf3, O-O). Panduan: ${P}catur bantuan`

async function jalankanGame(sock, T, pt, putih, hitam, ulang = false) {
  try {
    await mulaiGame(sock, {
      chat: T.chat,
      putih,
      hitam,
      batas: BATAS_LANGKAH,
      jenis: 'turnamen',
      label: `${namaRonde(T)} #${pt.no}${ulang ? ' (ulang)' : ''}`,
      selesai: (h) => hasilPertandingan(sock, T, pt, h),
    })
  } catch (e) {
    console.log(`✖ turnamen catur: gagal memulai game: ${e.message}`)
  }
}

async function mulaiRonde(sock, T) {
  T.ronde++
  T.pertandingan = []
  for (let i = 0; i < T.slot.length; i += 2) {
    const a = T.slot[i]
    const b = T.slot[i + 1]
    const pt = { a, b, menang: null, kalah: null, seri: 0, no: i / 2 + 1 }
    if (a && !b) pt.menang = a
    else if (b && !a) pt.menang = b
    T.pertandingan.push(pt)
  }

  const baris = T.pertandingan.map((pt) => (pt.a && pt.b ? `• ${tag(pt.a)} ⚔️ ${tag(pt.b)}` : `• ${tag(pt.menang)} — bebas (bye), langsung lolos`))
  await kirimT(sock, T, `🏆 *${namaRonde(T)}*\n\n${baris.join('\n')}\n\nPertandingan dimainkan satu per satu sesuai urutan. Ketik langkahmu saat giliranmu.\n⏱️ ${BATAS_LANGKAH / 60000} menit per langkah.`)

  // Permainan santai yang masih berjalan dihentikan supaya tidak bentrok dengan turnamen
  for (const pt of T.pertandingan) {
    if (!pt.a || !pt.b) continue
    for (const p of [pt.a, pt.b]) {
      const g = cariGame(T.chat, p.ids)
      if (g && g.jenis !== 'turnamen') await akhiri(sock, g, 'seri', 'dihentikan karena turnamen dimulai')
    }
  }
  await mulaiBerikut(sock, T)
  await cekRonde(sock, T)
}

// Mulai pertandingan berikutnya yang belum jalan (satu per satu)
async function mulaiBerikut(sock, T) {
  const pt = T.pertandingan.find((x) => x.a && x.b && !x.menang && !x.mulai)
  if (!pt) return
  pt.mulai = true
  if (T.pertandingan.filter((x) => x.a && x.b).length > 1) {
    await kirimT(sock, T, `▶️ Pertandingan ${pt.no}: ${tag(pt.a)} ⚔️ ${tag(pt.b)} dimulai sekarang!`, [pt.a.jid, pt.b.jid])
  }
  await jalankanGame(sock, T, pt, pt.a, pt.b)
}

async function hasilPertandingan(sock, T, pt, h) {
  if (turnamen.get(T.chat) !== T || T.state !== 'main' || pt.menang) return

  let menang = null
  if (h.hasil === 'putih') menang = pt.a.jid === h.g.putih.jid ? pt.a : pt.b
  else if (h.hasil === 'hitam') menang = pt.a.jid === h.g.hitam.jid ? pt.a : pt.b

  if (!menang) {
    pt.seri++
    if (pt.seri === 1) {
      await kirimT(sock, T, `🤝 ${tag(pt.a)} vs ${tag(pt.b)} berakhir seri. Pertandingan diulang dengan warna ditukar!`, [pt.a.jid, pt.b.jid])
      await jalankanGame(sock, T, pt, h.g.hitam, h.g.putih, true)
      return
    }
    menang = Math.random() < 0.5 ? pt.a : pt.b
    await kirimT(sock, T, `🎲 Seri dua kali. Pemenang ditentukan lewat undian: ${tag(menang)}!`, [pt.a.jid, pt.b.jid])
  }

  pt.menang = menang
  pt.kalah = menang === pt.a ? pt.b : pt.a
  await kirimT(sock, T, `✅ ${tag(menang)} mengalahkan ${tag(pt.kalah)} dan melaju!`, [pt.a.jid, pt.b.jid])
  await mulaiBerikut(sock, T)
  await cekRonde(sock, T)
}

async function cekRonde(sock, T) {
  if (turnamen.get(T.chat) !== T || T.state !== 'main') return
  if (!T.pertandingan.every((pt) => pt.menang)) return

  T.riwayat.push(T.pertandingan)
  const pemenang = T.pertandingan.map((pt) => pt.menang)
  if (pemenang.length === 1) return selesaiTurnamen(sock, T, pemenang[0], T.pertandingan[0].kalah)

  T.slot = pemenang
  await mulaiRonde(sock, T)
}

async function selesaiTurnamen(sock, T, juara, runner) {
  T.state = 'selesai'
  turnamen.delete(T.chat)
  jedaBuat.set(T.chat, Date.now())

  const pool = Math.min(300, 40 + 15 * T.pemain.length)
  const h1 = Math.round(pool * 0.7)
  const h2 = pool - h1
  getUser(juara.jid, juara.nama).poin += h1
  if (runner) getUser(runner.jid, runner.nama).poin += h2
  simpanDB()

  await kirimT(
    sock,
    T,
    `🏆 *TURNAMEN CATUR SELESAI!*\n\n🥇 Juara 1: ${tag(juara)} (+${h1} poin)\n${runner ? `🥈 Juara 2: ${tag(runner)} (+${h2} poin)\n` : ''}\n` +
      `${T.pemain.length} pemain, ${T.ronde} babak.\n\n${teksBagan(T)}\n\n🎉 Selamat! Peringkat Elo ada di ${P}topcatur`,
    [juara.jid, ...(runner ? [runner.jid] : [])]
  )
}

const turnamencatur = async (sock, m) => {
  if (!m.isGroup) return m.balas('Turnamen catur dimainkan di grup.')
  const sub = (m.args[0] || '').toLowerCase()
  const ids = m.ids || []
  const T = turnamen.get(m.chat)
  const panitia = () => m.isOwner || sama(T.host.ids, ids)

  if (!sub) return m.balas(T ? teksStatus(T) : bantuan)
  if (sub === 'bantuan') return m.balas(bantuan)
  if (sub === 'info' || sub === 'status' || sub === 'bagan') return m.balas(T ? teksStatus(T) : 'Tidak ada turnamen di grup ini.')

  if (sub === 'buat') {
    if (T) return m.balas(`Sudah ada turnamen di grup ini.\n\n${teksStatus(T)}`)
    const sisa = (jedaBuat.get(m.chat) || 0) + JEDA_TURNAMEN - Date.now()
    if (!m.isOwner && sisa > 0) return m.balas(`⏳ Turnamen berikutnya bisa dibuat ${Math.ceil(sisa / 60000)} menit lagi.`)
    const maks = m.args[1] ? parseInt(m.args[1], 10) : MAKS_BAWAAN
    if (!(maks >= MIN_PEMAIN && maks <= MAKS_BAWAAN)) return m.balas(`Jumlah pemain maksimal harus ${MIN_PEMAIN}-${MAKS_BAWAAN}.`)
    if (cariGame(m.chat, ids)) return m.balas('Selesaikan permainanmu dulu sebelum membuka turnamen.')

    const baru = {
      chat: m.chat,
      host: { jid: m.sender, ids, nama: m.nama },
      maks,
      pemain: [{ jid: m.sender, ids, nama: m.nama }],
      state: 'daftar',
      ronde: 0,
      slot: [],
      pertandingan: [],
      riwayat: [],
      timer: null,
    }
    baru.timer = setTimeout(() => {
      if (turnamen.get(m.chat) === baru && baru.state === 'daftar') {
        turnamen.delete(m.chat)
        sock.sendMessage(m.chat, { text: '⌛ Pendaftaran turnamen catur dibatalkan karena tidak dimulai dalam 15 menit.' }).catch(() => {})
      }
    }, BATAS_DAFTAR)
    turnamen.set(m.chat, baru)
    return sock.sendMessage(m.chat, {
      text:
        `🏆 *TURNAMEN CATUR DIBUKA!*\n\nPanitia: ${tag(baru.host)}\nSistem gugur, maksimal ${maks} pemain, minimal ${MIN_PEMAIN}.\n\n` +
        `▸ Ikut: *${P}turnamencatur daftar*\n▸ Panitia memulai: *${P}turnamencatur mulai*\n\nPendaftaran ditutup otomatis dalam 15 menit. Aturan lengkap: ${P}turnamencatur bantuan`,
      mentions: [baru.host.jid],
    })
  }

  if (!T) return m.balas(`Tidak ada turnamen di grup ini. Buka dengan *${P}turnamencatur buat*`)

  if (sub === 'daftar') {
    if (T.state !== 'daftar') return m.balas('Pendaftaran sudah ditutup, turnamen sedang berjalan.')
    if (T.pemain.some((p) => sama(p.ids, ids))) return m.balas('Kamu sudah terdaftar.')
    if (T.pemain.length >= T.maks) return m.balas('Turnamen sudah penuh.')
    if (cariGame(m.chat, ids)) return m.balas('Selesaikan permainanmu dulu.')
    T.pemain.push({ jid: m.sender, ids, nama: m.nama })
    return m.balas(`✅ ${m.nama} terdaftar (${T.pemain.length}/${T.maks}).`)
  }

  if (sub === 'keluar') {
    if (T.state !== 'daftar') return m.balas('Turnamen sudah berjalan. Minta panitia memakai gugur kalau perlu.')
    const i = T.pemain.findIndex((p) => sama(p.ids, ids))
    if (i < 0) return m.balas('Kamu belum terdaftar.')
    T.pemain.splice(i, 1)
    return m.balas(`👋 ${m.nama} keluar dari turnamen (${T.pemain.length}/${T.maks}).`)
  }

  if (sub === 'mulai') {
    if (!panitia()) return m.balas('⛔ Hanya panitia atau owner yang bisa memulai.')
    if (T.state !== 'daftar') return m.balas('Turnamen sudah berjalan.')
    if (T.pemain.length < MIN_PEMAIN) return m.balas(`Pemain kurang. Butuh minimal ${MIN_PEMAIN}, baru ${T.pemain.length}.`)
    clearTimeout(T.timer)
    for (const p of T.pemain) p.elo = statCatur(getUser(p.jid, p.nama)).elo

    const unggulan = [...T.pemain].sort((a, b) => b.elo - a.elo)
    let ukuran = 2
    while (ukuran < unggulan.length) ukuran *= 2
    T.slot = urutanBagan(ukuran).map((s) => unggulan[s - 1] || null)
    T.state = 'main'
    await kirimT(
      sock,
      T,
      `🏁 *TURNAMEN DIMULAI!* ${T.pemain.length} pemain\n\n*Unggulan (berdasarkan Elo):*\n${unggulan.map((p, i) => `${i + 1}. ${p.nama} (${p.elo})`).join('\n')}\n\n${unggulan.length < ukuran ? `Pemain unggulan teratas mendapat bye (langsung lolos) di babak pertama.\n` : ''}Semoga beruntung!`
    )
    return mulaiRonde(sock, T)
  }

  if (sub === 'batal') {
    if (!panitia()) return m.balas('⛔ Hanya panitia atau owner yang bisa membatalkan.')
    clearTimeout(T.timer)
    const sedangMain = T.state === 'main'
    T.state = 'batal'
    turnamen.delete(m.chat)
    if (sedangMain) for (const g of semuaGame().filter((x) => x.chat === m.chat && x.jenis === 'turnamen')) await akhiri(sock, g, 'seri', 'turnamen dibatalkan')
    return m.balas('🛑 Turnamen catur dibatalkan.')
  }

  if (sub === 'gugur') {
    if (!panitia()) return m.balas('⛔ Hanya panitia atau owner yang bisa menggugurkan pemain.')
    const target = ambilTarget({ ...m, args: m.args.slice(1) })
    if (!target) return m.balas(`Contoh: ${P}turnamencatur gugur @orang`)
    const p = T.pemain.find((x) => x.ids.includes(target.nomor))
    if (!p) return m.balas('Orang itu bukan peserta turnamen.')

    if (T.state === 'daftar') {
      T.pemain.splice(T.pemain.indexOf(p), 1)
      return m.balas(`🚫 ${p.nama} dikeluarkan dari pendaftaran.`)
    }
    const pt = T.pertandingan.find((x) => !x.menang && (x.a === p || x.b === p))
    if (!pt) return m.balas('Pemain itu sudah gugur atau sedang tidak bertanding.')
    await sock.sendMessage(m.chat, { text: `🚫 ${tag(p)} digugurkan oleh panitia.`, mentions: [p.jid] }).catch(() => {})
    if (!(await paksaMenyerah(sock, m.chat, p.ids))) {
      pt.menang = pt.a === p ? pt.b : pt.a
      pt.kalah = p
      await cekRonde(sock, T)
    }
    return
  }

  await m.balas(bantuan)
}

export default {
  name: 'turnamencatur',
  cat: 'game',
  desc: 'Turnamen catur sistem gugur di grup (.turnamencatur buat, daftar, mulai, bagan)',
  run: turnamencatur,
}