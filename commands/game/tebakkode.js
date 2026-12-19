import { getUser, simpanDB } from '../../lib/db.js'
import { config } from '../../config.js'
import { kotak } from '../../lib/tampil.js'

const P = config.prefix || '.'
const PANJANG = 4
const MAKS_TEBAK = 10
const DETIK = 300
const kirim = (sock, chat, text) => sock.sendMessage(chat, { text }).catch(() => {})

// Disimpan di globalThis supaya permainan tidak hilang saat .reload
const games = (globalThis.__tebakKode ||= new Map()) // chat -> { kode, riwayat, timers }

// Kode rahasia: 4 angka berbeda (0-9)
const buatKode = () => {
  const d = '0123456789'.split('')
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[d[i], d[j]] = [d[j], d[i]]
  }
  return d.slice(0, PANJANG).join('')
}

// tepat = angka benar di tempat benar, geser = angka benar tapi tempatnya salah
const nilai = (kode, tebak) => {
  let tepat = 0
  let geser = 0
  for (let i = 0; i < PANJANG; i++) {
    if (tebak[i] === kode[i]) tepat++
    else if (kode.includes(tebak[i])) geser++
  }
  return { tepat, geser }
}

// Mengembalikan daftar baris (untuk dimasukkan ke kotak)
const tampilRiwayat = (g) =>
  g.riwayat.length
    ? g.riwayat.map((r, i) => `${i + 1}. ${r.tebak} → 🎯${r.tepat} 🔄${r.geser} (${r.nama})`)
    : ['Belum ada tebakan.']

const sisa = (g) => `🎟️ Sisa tebakan: ${MAKS_TEBAK - g.riwayat.length}`

const selesai = (chat) => {
  const g = games.get(chat)
  if (g) {
    g.timers.forEach(clearTimeout)
    games.delete(chat)
  }
  return g
}

const hadiah = (jumlahTebakan) => Math.max(15, 60 - 5 * (jumlahTebakan - 1))

export default {
  name: 'tebakkode',
  cat: 'game',
  desc: `Tebak kode rahasia ${PANJANG} angka berbeda (bulls and cows), ${MAKS_TEBAK} kesempatan bersama-sama`,

  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    const g0 = games.get(m.chat)

    if (g0) {
      if (sub === 'menyerah') {
        const g = selesai(m.chat)
        return m.balas(
          kotak('🏳️ MENYERAH', [[`🔑 Kodenya: ${g.kode}`], tampilRiwayat(g)], `main lagi: ${P}tebakkode`)
        )
      }
      return m.balas(
        kotak('🔐 TEBAK KODE', [
          tampilRiwayat(g0),
          [sisa(g0)],
        ], `4 angka berbeda, contoh 1234 · menyerah: ${P}nyerah`)
      )
    }

    const g = { kode: buatKode(), riwayat: [], timers: [] }
    games.set(m.chat, g)
    try {
      await m.balas(
        kotak('🔐 TEBAK KODE', [
          [`Kode rahasia: ${PANJANG} angka berbeda (0-9)`, 'Ketik tebakan langsung, contoh: 1234'],
          ['🎯 angka benar, tempat benar', '🔄 angka benar, tempat salah'],
          [`🎟️ ${MAKS_TEBAK} tebakan bersama · ⏱️ ${DETIK / 60} menit`, `🎁 Hadiah sampai ${hadiah(1)} poin`],
        ], `menyerah: ${P}nyerah`)
      )
    } catch (e) {
      selesai(m.chat)
      throw e
    }

    g.timers.push(
      setTimeout(() => {
        if (games.get(m.chat) !== g) return
        selesai(m.chat)
        kirim(
          sock,
          m.chat,
          kotak('⏰ WAKTU HABIS', [[`🔑 Kodenya: ${g.kode}`], tampilRiwayat(g)], `coba lagi: ${P}tebakkode`)
        )
      }, DETIK * 1000)
    )
  },

  // .nyerah
  onSemua: async (sock, m) => {
    if (!games.has(m.chat) || m.teks.toLowerCase().trim() !== P + 'nyerah') return false
    const g = selesai(m.chat)
    await m.balas(
      kotak('🏳️ MENYERAH', [[`🔑 Kodenya: ${g.kode}`], tampilRiwayat(g)], `main lagi: ${P}tebakkode`)
    )
    return true
  },

  onMessage: async (sock, m) => {
    const g = games.get(m.chat)
    if (!g) return false
    const t = m.teks.trim()
    if (!/^\d{4}$/.test(t)) return false

    // Angka harus berbeda semua. Kalau tidak, cukup diberi tanda (bisa saja itu bukan tebakan, misalnya tahun)
    if (new Set(t).size !== PANJANG) {
      await m.react('⚠️')
      return false
    }
    if (g.riwayat.some((r) => r.tebak === t)) {
      await m.react('🔁')
      return true
    }

    const { tepat, geser } = nilai(g.kode, t)
    g.riwayat.push({ tebak: t, tepat, geser, nama: m.nama })

    if (tepat === PANJANG) {
      selesai(m.chat)
      const poin = hadiah(g.riwayat.length)
      const u = getUser(m.sender, m.nama)
      u.poin += poin
      simpanDB()
      await m.balas(
        kotak('🎉 BENAR!', [
          [`👤 ${m.nama}`, `🔑 Kode: ${g.kode}`, `🎯 Ditebak dalam ${g.riwayat.length} kali`],
          [`🎁 +${poin} poin`, `💰 Total ${u.poin}`],
          tampilRiwayat(g),
        ], `main lagi: ${P}tebakkode`)
      )
      return true
    }

    if (g.riwayat.length >= MAKS_TEBAK) {
      selesai(m.chat)
      await m.balas(
        kotak('❌ KESEMPATAN HABIS', [[`🔑 Kodenya: ${g.kode}`], tampilRiwayat(g)], `coba lagi: ${P}tebakkode`)
      )
      return true
    }

    await m.balas(
      kotak('🔐 TEBAK KODE', [
        tampilRiwayat(g),
        [sisa(g)],
      ], 'terus tebak, 4 angka berbeda')
    )
    return true
  },
}