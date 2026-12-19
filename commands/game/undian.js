import { getUser, simpanDB } from '../../lib/db.js'
import { acak, nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'

const P = config.prefix
const MAKS_HADIAH = 1000
const MENIT_AWAL = 2
const MENIT_MAKS = 30
const rooms = new Map() // chat -> undian

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const sisaWaktu = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)} menit ${s % 60} detik`
}

// Hadiah baru dipotong dari host saat undian selesai, jadi kalau bot mati di tengah jalan tidak ada poin yang hilang
const akhiri = async (sock, u) => {
  clearTimeout(u.timer)
  rooms.delete(u.chat)
  const kirim = (text, mentions = []) => sock.sendMessage(u.chat, { text, mentions }).catch(() => {})

  if (!u.peserta.length) return kirim(`🎟️ *UNDIAN SELESAI*\n\nTidak ada yang ikut, undian dibatalkan. Tidak ada poin yang berpindah.`)

  const host = getUser(u.host.jid, u.host.nama)
  if (host.poin < u.hadiah) {
    return kirim(`🎟️ *UNDIAN DIBATALKAN*\n\nPoin ${u.host.nama} sekarang kurang dari hadiah ${u.hadiah} poin.`)
  }

  const menang = acak(u.peserta)
  host.poin -= u.hadiah
  getUser(menang.jid, menang.nama).poin += u.hadiah
  simpanDB()
  await kirim(
    `🎟️ *UNDIAN SELESAI*\n\n👥 ${u.peserta.length} peserta\n🏆 Pemenang: @${nomorDari(menang.jid)}\n💰 Hadiah: ${u.hadiah} poin (dari ${u.host.nama})\n\nSelamat! 🎉`,
    [menang.jid]
  )
}

const bantuan =
  `🎟️ *UNDIAN*\n\n` +
  `▸ ${P}undian <poin> [menit] — buat undian (hadiah 1-${MAKS_HADIAH} poin, ${MENIT_AWAL} menit kalau tidak diisi, maks ${MENIT_MAKS})\n` +
  `▸ ${P}undian ikut — ikut undian\n` +
  `▸ ${P}undian info — lihat status\n` +
  `▸ ${P}undian batal — batalkan (pembuat)\n\n` +
  `Hadiah diambil dari poin pembuat undian saat undian selesai.\nContoh: ${P}undian 100 3`

export default {
  name: 'undian',
  cat: 'group',
  desc: 'Undian berhadiah poin (.undian 100 3), yang mau ikut ketik .undian ikut',
  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('Undian dibuat di grup.')
    const u = rooms.get(m.chat)
    const sub = (m.args[0] || '').toLowerCase()

    if (!sub) return m.balas(u ? `🎟️ Sedang berjalan.\n\n${bantuan}` : bantuan)

    if (sub === 'ikut') {
      if (!u) return m.balas(`Tidak ada undian yang berjalan. Buat dengan ${P}undian 100 3`)
      if (sama(u.host.ids, m.ids)) return m.balas('Pembuat undian tidak ikut sebagai peserta.')
      if (u.peserta.some((x) => sama(x.ids, m.ids))) return m.balas('Kamu sudah ikut. Tunggu hasilnya ya.')
      u.peserta.push({ jid: m.sender, ids: m.ids || [], nama: m.nama })
      await m.react('🎟️')
      return m.balas(`✅ *${m.nama}* ikut undian. Peserta sekarang: ${u.peserta.length}`)
    }

    if (sub === 'info' || sub === 'status') {
      if (!u) return m.balas('Tidak ada undian yang berjalan.')
      return m.balas(
        `🎟️ *UNDIAN BERJALAN*\n\n💰 Hadiah: ${u.hadiah} poin\n👤 Pembuat: ${u.host.nama}\n👥 Peserta: ${u.peserta.length}\n⏱️ Sisa: ${sisaWaktu(u.selesaiPada - Date.now())}\n\nIkut: *${P}undian ikut*`
      )
    }

    if (sub === 'batal' || sub === 'stop') {
      if (!u) return m.balas('Tidak ada undian yang berjalan.')
      if (!sama(u.host.ids, m.ids) && !m.isOwner) return m.balas('⛔ Hanya pembuat undian atau owner yang bisa membatalkan.')
      clearTimeout(u.timer)
      rooms.delete(m.chat)
      return m.balas('🛑 Undian dibatalkan. Tidak ada poin yang berpindah.')
    }

    // Buat undian baru: .undian <poin> [menit]
    if (!/^\d+$/.test(sub)) return m.balas(bantuan)
    if (u) return m.balas(`Masih ada undian yang berjalan. Ketik ${P}undian info`)

    const hadiah = parseInt(sub, 10)
    if (hadiah < 1 || hadiah > MAKS_HADIAH) return m.balas(`Hadiah harus 1-${MAKS_HADIAH} poin.`)
    let menit = MENIT_AWAL
    if (m.args[1] !== undefined) {
      menit = parseInt(m.args[1], 10)
      if (!menit || menit < 1 || menit > MENIT_MAKS) return m.balas(`Waktu undian 1-${MENIT_MAKS} menit. Contoh: ${P}undian ${hadiah} 5`)
    }

    const host = getUser(m.sender, m.nama)
    if (host.poin < hadiah) return m.balas(`💸 Poinmu kurang. Butuh ${hadiah}, kamu punya ${host.poin}.`)

    const baru = {
      chat: m.chat,
      hadiah,
      host: { jid: m.sender, ids: m.ids || [], nama: m.nama },
      peserta: [],
      selesaiPada: Date.now() + menit * 60 * 1000,
      timer: null,
    }
    baru.timer = setTimeout(() => {
      if (rooms.get(m.chat) === baru) akhiri(sock, baru)
    }, menit * 60 * 1000)
    rooms.set(m.chat, baru)

    await m.balas(
      `🎟️ *UNDIAN DIMULAI!*\n\n💰 Hadiah: *${hadiah} poin*\n👤 Pembuat: ${m.nama}\n⏱️ Waktu: ${menit} menit\n\nIkut dengan ketik *${P}undian ikut*`
    )
  },
}