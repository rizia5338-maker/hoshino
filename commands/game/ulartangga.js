import { getUser, simpanDB } from '../../lib/db.js'
import { nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'
import { tambahGambar } from '../../lib/gambargame.js'

const P = config.prefix || '.'
const TANGGA = { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 }
const ULAR = { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78 }
const MIN_PEMAIN = 2
const MAKS_PEMAIN = 6
const DETIK_GILIRAN = 90 // kalau tidak melempar, dadu dilempar otomatis
const BATAS_ABSEN = 3 // tiga kali dilempar otomatis berturut-turut = dianggap pergi
const BATAS_DAFTAR = 10 * 60 * 1000
const IKON = ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠']

// Disimpan di globalThis supaya permainan tidak hilang saat .reload
const games = (globalThis.__ularTangga ||= new Map()) // chat -> G

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const tag = (p) => `@${nomorDari(p.jid)}`
const kirim = (sock, G, text) => sock.sendMessage(G.chat, { text, mentions: G.pemain.map((p) => p.jid) }).catch(() => {})
const bar = (pos) => '▓'.repeat(Math.round(pos / 10)) + '░'.repeat(10 - Math.round(pos / 10))

const posisi = (G) => G.pemain.map((p, i) => `${IKON[p.warna]} ${p.nama} ${bar(p.pos)} ${p.pos}/100`).join('\n')

const bantuan =
  `🐍 *ULAR TANGGA*\n\nGame untuk ${MIN_PEMAIN}-${MAKS_PEMAIN} pemain di grup. Sampai dulu ke kotak 100 yang menang!\n\n` +
  `▸ ${P}ulartangga buat — buka permainan\n▸ ${P}ulartangga gabung / keluar\n▸ ${P}ulartangga mulai — pembuka memulai\n▸ *lempar* — ketik saat giliranmu (atau ${P}ulartangga lempar)\n` +
  `▸ ${P}ulartangga status — posisi semua pemain\n▸ ${P}ulartangga batal\n\n` +
  `*Aturan:* melempar 6 dapat giliran lagi. Harus tepat di kotak 100 (kalau lebih, tetap di tempat). ` +
  `Ada ${Object.keys(TANGGA).length} tangga 🪜 dan ${Object.keys(ULAR).length} ular 🐍 di papan. Kalau ${DETIK_GILIRAN} detik tidak melempar, dadu dilempar otomatis; ` +
  `${BATAS_ABSEN} kali berturut-turut otomatis berarti dianggap pergi.\n💰 Hadiah untuk pemenang dari bot (makin banyak pemain makin besar).`

const hapusTimer = (G) => {
  clearTimeout(G.timer)
  clearTimeout(G.timerDaftar)
}

function akhiriGame(G) {
  hapusTimer(G)
  if (games.get(G.chat) === G) games.delete(G.chat)
}

function jadwalkan(sock, G) {
  clearTimeout(G.timer)
  const pemain = G.pemain[G.giliran]
  G.timer = setTimeout(() => {
    if (games.get(G.chat) === G && G.state === 'main' && G.pemain[G.giliran] === pemain) lempar(sock, G, true)
  }, DETIK_GILIRAN * 1000)
}

// Satu lemparan dadu oleh pemain yang sedang giliran
async function lempar(sock, G, otomatis = false) {
  clearTimeout(G.timer)
  const p = G.pemain[G.giliran]
  const dadu = 1 + Math.floor(Math.random() * 6)
  let teks = `🎲 ${tag(p)} ${otomatis ? '(otomatis) ' : ''}melempar dadu: *${dadu}*`

  let pos = p.pos + dadu
  if (pos > 100) {
    teks += `\n🚫 Harus pas di 100, tetap di kotak ${p.pos}`
    pos = p.pos
  } else {
    teks += `\n📍 ${p.pos} → ${pos}`
    if (TANGGA[pos]) {
      teks += `\n🪜 Naik tangga! ${pos} → ${TANGGA[pos]}`
      pos = TANGGA[pos]
    } else if (ULAR[pos]) {
      teks += `\n🐍 Digigit ular! ${pos} → ${ULAR[pos]}`
      pos = ULAR[pos]
    }
  }
  p.pos = pos
  p.absen = otomatis ? p.absen + 1 : 0

  // ----- Menang -----
  if (pos === 100) {
    const hadiah = Math.min(80, 20 + 10 * G.jumlahAwal)
    getUser(p.jid, p.nama).poin += hadiah
    simpanDB()
    akhiriGame(G)
    const urut = [...G.pemain].sort((a, b) => b.pos - a.pos)
    await kirim(sock, G, `${teks}\n\n🏆 *${tag(p)} SAMPAI DI KOTAK 100 DAN MENANG!*\n💰 +${hadiah} poin\n\n*Hasil akhir*\n${urut.map((x) => `${IKON[x.warna]} ${x.nama} — kotak ${x.pos}`).join('\n')}`)
    return
  }

  // ----- Dianggap pergi -----
  let dikeluarkan = null
  if (p.absen >= BATAS_ABSEN) {
    dikeluarkan = p
    G.pemain.splice(G.giliran, 1)
    teks += `\n\n💤 ${tag(p)} tidak aktif ${BATAS_ABSEN} giliran berturut-turut dan dianggap pergi.`
    if (G.giliran >= G.pemain.length) G.giliran = 0
    if (G.pemain.length === 1) {
      akhiriGame(G)
      await sock.sendMessage(G.chat, { text: `${teks}\n\n🏁 Tinggal ${tag(G.pemain[0])}, jadi permainan berakhir. Tidak ada hadiah karena menang tanpa lawan.`, mentions: [p.jid, G.pemain[0].jid] }).catch(() => {})
      return
    }
  } else if (dadu === 6) {
    teks += '\n🎉 Dapat angka 6, lempar lagi!'
  } else {
    G.giliran = (G.giliran + 1) % G.pemain.length
  }

  const berikut = G.pemain[G.giliran]
  jadwalkan(sock, G)
  await sock
    .sendMessage(G.chat, {
      text: `${teks}\n\n${posisi(G)}\n\n➡️ Giliran ${tag(berikut)} — ketik *lempar* (${DETIK_GILIRAN} detik)`,
      mentions: [...G.pemain.map((x) => x.jid), ...(dikeluarkan ? [dikeluarkan.jid] : [])],
    })
    .catch(() => {})
}

const baruPemain = (m, warna) => ({ jid: m.sender, ids: m.ids || [], nama: m.nama, pos: 0, warna, absen: 0 })

const ulartangga = async (sock, m) => {
  if (!m.isGroup) return m.balas('Ular tangga dimainkan di grup.')
  const sub = (m.args[0] || '').toLowerCase()
  const ids = m.ids || []
  const G = games.get(m.chat)
  const pembuka = () => m.isOwner || sama(G.host.ids, ids)

  if (!sub || sub === 'bantuan') return m.balas(G ? `${bantuan}\n\n${G.state === 'daftar' ? `*Pendaftar:* ${G.pemain.map((p) => p.nama).join(', ')}` : posisi(G)}` : bantuan)

  if (sub === 'buat') {
    if (G) return m.balas('Sudah ada permainan ular tangga di grup ini.')
    const baru = { chat: m.chat, host: { jid: m.sender, ids, nama: m.nama }, pemain: [baruPemain(m, 0)], state: 'daftar', giliran: 0, jumlahAwal: 0, timer: null, timerDaftar: null }
    baru.timerDaftar = setTimeout(() => {
      if (games.get(m.chat) === baru && baru.state === 'daftar') {
        games.delete(m.chat)
        sock.sendMessage(m.chat, { text: '⌛ Pendaftaran ular tangga dibatalkan karena tidak dimulai dalam 10 menit.' }).catch(() => {})
      }
    }, BATAS_DAFTAR)
    games.set(m.chat, baru)
    return sock.sendMessage(m.chat, {
      text: `🐍 *ULAR TANGGA DIBUKA!*\n\nPembuka: ${tag(baru.host)}\n${MIN_PEMAIN}-${MAKS_PEMAIN} pemain.\n\n▸ Ikut: *${P}ulartangga gabung*\n▸ Mulai: *${P}ulartangga mulai* (oleh pembuka)\n\nAturan lengkap: ${P}ulartangga bantuan`,
      mentions: [baru.host.jid],
    })
  }

  if (!G) return m.balas(`Tidak ada permainan. Buka dengan *${P}ulartangga buat*`)

  if (sub === 'status') return m.balas(G.state === 'daftar' ? `🐍 Pendaftar (${G.pemain.length}/${MAKS_PEMAIN}): ${G.pemain.map((p) => p.nama).join(', ')}` : `🐍 *POSISI*\n\n${posisi(G)}\n\nGiliran: ${G.pemain[G.giliran].nama}`)

  if (sub === 'gabung') {
    if (G.state !== 'daftar') return m.balas('Permainan sudah berjalan.')
    if (G.pemain.some((p) => sama(p.ids, ids))) return m.balas('Kamu sudah terdaftar.')
    if (G.pemain.length >= MAKS_PEMAIN) return m.balas('Permainan sudah penuh.')
    const dipakai = new Set(G.pemain.map((p) => p.warna))
    G.pemain.push(baruPemain(m, IKON.findIndex((_, i) => !dipakai.has(i))))
    return m.balas(`✅ ${m.nama} bergabung ${IKON[G.pemain.at(-1).warna]} (${G.pemain.length}/${MAKS_PEMAIN}).`)
  }

  if (sub === 'keluar') {
    if (G.state !== 'daftar') return m.balas('Permainan sudah berjalan.')
    const i = G.pemain.findIndex((p) => sama(p.ids, ids))
    if (i < 0) return m.balas('Kamu belum terdaftar.')
    G.pemain.splice(i, 1)
    if (!G.pemain.length) {
      akhiriGame(G)
      return m.balas('Semua pemain keluar, permainan dibatalkan.')
    }
    return m.balas(`👋 ${m.nama} keluar (${G.pemain.length}/${MAKS_PEMAIN}).`)
  }

  if (sub === 'batal') {
    if (!pembuka()) return m.balas('⛔ Hanya pembuka permainan atau owner yang bisa membatalkan.')
    akhiriGame(G)
    return m.balas('🛑 Permainan ular tangga dibatalkan.')
  }

  if (sub === 'mulai') {
    if (!pembuka()) return m.balas('⛔ Hanya pembuka permainan atau owner yang bisa memulai.')
    if (G.state !== 'daftar') return m.balas('Permainan sudah berjalan.')
    if (G.pemain.length < MIN_PEMAIN) return m.balas(`Pemain kurang. Butuh minimal ${MIN_PEMAIN}, baru ${G.pemain.length}.`)
    clearTimeout(G.timerDaftar)
    // Urutan giliran diacak
    for (let i = G.pemain.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[G.pemain[i], G.pemain[j]] = [G.pemain[j], G.pemain[i]]
    }
    G.state = 'main'
    G.giliran = 0
    G.jumlahAwal = G.pemain.length
    jadwalkan(sock, G)
    return kirim(sock, G, `🏁 *ULAR TANGGA DIMULAI!* ${G.pemain.length} pemain\n\n*Urutan giliran*\n${G.pemain.map((p, i) => `${i + 1}. ${IKON[p.warna]} ${tag(p)}`).join('\n')}\n\n➡️ Giliran pertama ${tag(G.pemain[0])} — ketik *lempar* (${DETIK_GILIRAN} detik)`)
  }

  if (sub === 'lempar') {
    if (G.state !== 'main') return m.balas('Permainan belum dimulai.')
    if (!sama(G.pemain[G.giliran].ids, ids)) return m.balas(`Bukan giliranmu. Sekarang giliran ${G.pemain[G.giliran].nama}.`)
    return lempar(sock, G)
  }

  await m.balas(bantuan)
}

const __asli = {
  name: 'ulartangga',
  cat: 'game',
  desc: 'Ular tangga 2-6 pemain di grup (.ulartangga buat, gabung, mulai, lalu ketik lempar)',
  run: ulartangga,

  // Pemain cukup mengetik "lempar" saat gilirannya
  onMessage: async (sock, m) => {
    const G = games.get(m.chat)
    if (!G || G.state !== 'main') return false
    const t = m.teks.trim().toLowerCase()
    if (t !== 'lempar' && t !== 'kocok' && t !== '🎲') return false
    if (!sama(G.pemain[G.giliran].ids, m.ids || [])) return false
    await lempar(sock, G)
    return true
  },
}

export default tambahGambar(__asli, 'ulartangga')
