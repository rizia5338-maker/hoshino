import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import { kotak } from '../../lib/tampil.js'

const P = config.prefix
const DETIK = 30 // batas waktu menyambung
const POIN_KATA = 3
const BONUS = 10
const MIN_KATA_BONUS = 6 // bonus hanya kalau sudah ada cukup kata

const awal = ['naruto', 'sakura', 'kakashi', 'otaku', 'manga', 'anime', 'sensei', 'hokage', 'shinobi', 'ichigo', 'konoha', 'luffy', 'sanji', 'goku', 'tanjiro', 'nezuko', 'hoshino', 'abydos', 'Riz']
const rooms = new Map() // chat -> { huruf, terakhir, dipakai, skor, timer, host }

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const bentukValid = (t) => /^[a-z]{3,15}$/.test(t) && /[aiueo]/.test(t) && new Set(t).size >= 2

const papanSkor = (r) => {
  const urut = [...r.skor.values()].sort((a, b) => b.poin - a.poin)
  if (!urut.length) return ['Belum ada yang menyambung.']
  const medali = ['🥇', '🥈', '🥉']
  return urut.map((x, i) => `${medali[i] || `${i + 1}.`} ${x.nama} · ${x.kata} kata · ${x.poin} poin`)
}

const akhiri = async (sock, chat, alasan) => {
  const r = rooms.get(chat)
  if (!r) return
  clearTimeout(r.timer)
  rooms.delete(chat)

  let bonus = []
  const urut = [...r.skor.values()].sort((a, b) => b.poin - a.poin)
  if (r.dipakai.size - 1 >= MIN_KATA_BONUS && urut.length) {
    const tertinggi = urut[0].poin
    const juara = urut.filter((x) => x.poin === tertinggi)
    for (const j of juara) getUser(j.jid, j.nama).poin += BONUS
    simpanDB()
    bonus = [`🏆 Juara: ${juara.map((j) => j.nama).join(', ')}`, `💰 Bonus +${BONUS} poin`]
  }

  const bagian = [
    [`📝 ${alasan}`, `🔚 Kata terakhir: ${r.kataAkhir.toUpperCase()}`, `📚 ${r.dipakai.size - 1} kata tersambung`],
    papanSkor(r),
  ]
  if (bonus.length) bagian.push(bonus)

  await sock
    .sendMessage(chat, { text: kotak('🔤 SAMBUNG KATA SELESAI', bagian, 'sampai jumpa di game berikutnya') })
    .catch(() => {})
}

const pasangTimer = (sock, chat, r) => {
  clearTimeout(r.timer)
  r.timer = setTimeout(() => akhiri(sock, chat, `Tidak ada yang menyambung dalam ${DETIK} detik.`), DETIK * 1000)
}

export default {
  name: 'sambungkata',
  cat: 'game',
  desc: `Game grup: sambung kata berawalan huruf terakhir kata sebelumnya, +${POIN_KATA} poin per kata`,
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    const r = rooms.get(m.chat)

    if (sub === 'stop' || sub === 'berhenti') {
      if (!r) return m.balas('Tidak ada game sambung kata yang berjalan.')
      if (!sama(r.host, m.ids) && !m.isOwner) return m.balas('⛔ Hanya yang memulai game atau owner yang bisa menghentikan.')
      return akhiri(sock, m.chat, 'Dihentikan.')
    }

    if (r) {
      return m.balas(
        kotak('🔤 SAMBUNG KATA', [
          [`Kata terakhir: ${r.kataAkhir.toUpperCase()}`, `Awali dengan huruf 「${r.huruf.toUpperCase()}」`],
          papanSkor(r),
        ], 'game sedang berjalan')
      )
    }

    const kata = acak(awal)
    const baru = {
      huruf: kata.at(-1),
      kataAkhir: kata,
      terakhir: [],
      dipakai: new Set([kata]),
      skor: new Map(),
      timer: null,
      host: m.ids || [],
    }
    rooms.set(m.chat, baru)
    pasangTimer(sock, m.chat, baru)

    await m.balas(
      kotak('🔤 SAMBUNG KATA', [
        [`Kata pertama: ${kata.toUpperCase()}`, `Awali dengan huruf 「${baru.huruf.toUpperCase()}」`],
        ['▸ Sambung dari huruf terakhir', '▸ 3-15 huruf, belum pernah dipakai', '▸ Tidak boleh 2x berturut-turut', `▸ ${DETIK} detik tiap kata`],
        [`💰 +${POIN_KATA} poin per kata`],
      ], `berhenti: ${P}sambungkata stop`)
    )
  },

  onMessage: async (sock, m) => {
    const r = rooms.get(m.chat)
    if (!r) return false
    const t = m.teks.toLowerCase().trim()
    if (!/^[a-z]+$/.test(t) || t.length > 15) return false // obrolan biasa diabaikan
    if (t[0] !== r.huruf) return false // bukan kata sambungan

    if (sama(r.terakhir, m.ids || [])) {
      await m.react('⏳')
      return true
    }
    if (r.dipakai.has(t)) {
      await m.react('🔁')
      return true
    }
    if (!bentukValid(t)) {
      await m.react('❌')
      return true
    }

    r.dipakai.add(t)
    r.huruf = t.at(-1)
    r.kataAkhir = t
    r.terakhir = m.ids || []
    const x = r.skor.get(m.sender) || { jid: m.sender, nama: m.nama, poin: 0, kata: 0 }
    x.nama = m.nama
    x.poin += POIN_KATA
    x.kata++
    r.skor.set(m.sender, x)
    getUser(m.sender, m.nama).poin += POIN_KATA
    simpanDB()
    pasangTimer(sock, m.chat, r)

    await m.balas(
      kotak('✅ BENAR', [
        [`👤 ${m.nama}: ${t.toUpperCase()}`, `🔗 Lanjut huruf 「${r.huruf.toUpperCase()}」`],
      ], `+${POIN_KATA} poin`)
    )
    return true
  },
}