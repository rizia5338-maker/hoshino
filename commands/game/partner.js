import { getUser, simpanDB } from '../../lib/db.js'
import { aktif } from '../../lib/vip.js'
import { config } from '../../config.js'
import { bintang, peran, peranDari, rarity, salinan, semuaNama, cariNama, partnerAktif, laju, limitBreak, MAKS_LB } from '../../lib/karakter.js'

const P = config.prefix
const angka = (n) => Number(n || 0).toLocaleString('id-ID')

// ======================= .partner =======================
const daftarPeran = Object.values(peran).map((p) => `${p.e} *${p.nama}*: ${p.ket}`).join('\n')

const partner = async (sock, m) => {
  const u = getUser(m.sender, m.nama)
  const arg = m.args.join(' ').trim()
  const p = partnerAktif(u)

  if (!arg) {
    if (!p) return m.balas(`🎴 *PARTNER*\n\nBelum ada partner.\nPasang: *${P}partner <nama karakter>*\n\n${daftarPeran}\n\nBonus: ⭐ 5%, ⭐⭐ 10%, ⭐⭐⭐ 18%, tambah 2% per salinan ganda (maks +10%).`)
    return m.balas(
      `🎴 *PARTNERMU*\n\n${bintang[p.r]} *${p.nama}*\n${peran[p.peran].e} ${peran[p.peran].nama}: ${peran[p.peran].ket}\n📈 Bonus: *+${Math.round(p.persen * 100)}%* (limit break ${limitBreak(p.n)}/${MAKS_LB})\n\n` +
        `Ganti: ${P}partner <nama> • Lepas: ${P}partner lepas`
    )
  }

  if (['lepas', 'hapus', 'copot'].includes(arg.toLowerCase())) {
    if (!u.partner) return m.balas('Kamu belum memasang partner.')
    delete u.partner
    simpanDB()
    return m.balas('🎴 Partner dilepas.')
  }

  const pool = semuaNama.filter((n) => salinan(u, n) > 0)
  if (!pool.length) return m.balas(`Kamu belum punya karakter. Dapatkan dengan *${P}summon*.`)
  const { nama, ambigu } = cariNama(arg, pool)
  if (!nama) return m.balas(ambigu.length ? `Maksudmu yang mana?\n${ambigu.map((x) => `• ${x}`).join('\n')}` : `Kamu tidak punya karakter "${arg}".\nLihat koleksimu di ${P}karakterku`)

  u.partner = nama
  simpanDB()
  const baru = partnerAktif(u)
  await m.balas(`🎴 Partner dipasang: ${bintang[baru.r]} *${nama}*\n${peran[baru.peran].e} ${peran[baru.peran].nama}: ${peran[baru.peran].ket}\n📈 Bonus: *+${Math.round(baru.persen * 100)}%*`)
}

// ======================= .misi =======================
const SLOT = 3
const SLOT_VIP = 5
const MAKS_JAM = 8

const hasilMisi = (u, mi) => {
  const lama = Math.min(mi.jam, (Date.now() - mi.mulai) / 3600000)
  return Math.max(0, Math.floor(laju(mi.nama, salinan(u, mi.nama)) * lama))
}

const sisaTeks = (mi) => {
  const ms = mi.mulai + mi.jam * 3600000 - Date.now()
  if (ms <= 0) return 'selesai ✅'
  const j = Math.floor(ms / 3600000)
  const mnt = Math.ceil((ms % 3600000) / 60000)
  return `${j}j ${mnt}m lagi`
}

const baris = (u, mi) => `${peran[peranDari(mi.nama)].e} ${bintang[rarity(mi.nama)]} ${mi.nama} — ${sisaTeks(mi)} (+${angka(hasilMisi(u, mi))} poin)`

const bantuanMisi =
  `🗺️ *MISI KARAKTER*\n\n▸ ${P}misi kirim <nama> [jam] — kirim karakter (1-${MAKS_JAM} jam, awal ${MAKS_JAM})\n▸ ${P}misi ambil — ambil hasil semua misi (karakter yang belum selesai ikut pulang, hasilnya proporsional)\n▸ ${P}misi — lihat status\n\n` +
  `Hasil per jam: ⭐ 3, ⭐⭐ 8, ⭐⭐⭐ 20 poin, tambah 10% per salinan ganda.\nSlot ${SLOT} (VIP ${SLOT_VIP}).`

const misi = async (sock, m) => {
  const u = getUser(m.sender, m.nama)
  u.misi ||= []
  const slot = aktif(u) ? SLOT_VIP : SLOT
  const sub = (m.args[0] || '').toLowerCase()

  if (!sub || sub === 'status' || sub === 'list') {
    if (!u.misi.length) return m.balas(bantuanMisi)
    return m.balas(`🗺️ *MISI BERJALAN* (${u.misi.length}/${slot})\n\n${u.misi.map((mi) => baris(u, mi)).join('\n')}\n\nAmbil hasil: *${P}misi ambil*`)
  }

  if (sub === 'ambil') {
    if (!u.misi.length) return m.balas('Tidak ada misi yang berjalan.')
    const total = u.misi.reduce((a, mi) => a + hasilMisi(u, mi), 0)
    const rincian = u.misi.map((mi) => baris(u, mi))
    u.misi = []
    u.poin += total
    simpanDB()
    return m.balas(`🗺️ *HASIL MISI*\n\n${rincian.join('\n')}\n\n💰 Total: *+${angka(total)} poin*\nSaldo: ${angka(u.poin)} poin\n_Karakter sudah pulang, bisa dikirim lagi._`)
  }

  if (sub === 'kirim') {
    const arg = m.args.slice(1)
    let jam = MAKS_JAM
    if (arg.length >= 2 && /^\d{1,2}$/.test(arg[arg.length - 1])) jam = parseInt(arg.pop(), 10)
    if (jam < 1 || jam > MAKS_JAM) return m.balas(`Durasi 1-${MAKS_JAM} jam.`)
    if (!arg.length) return m.balas(bantuanMisi)
    if (u.misi.length >= slot) return m.balas(`Slot misi penuh (${slot}). Ambil hasilnya dengan ${P}misi ambil`)

    const sedang = new Set(u.misi.map((mi) => mi.nama))
    const pool = semuaNama.filter((n) => salinan(u, n) > 0 && !sedang.has(n))
    if (!pool.length) return m.balas(sedang.size ? 'Semua karakter yang kamu punya sedang bertugas.' : `Kamu belum punya karakter. Dapatkan dengan *${P}summon*.`)
    const { nama, ambigu } = cariNama(arg.join(' '), pool)
    if (!nama) return m.balas(ambigu.length ? `Maksudmu yang mana?\n${ambigu.map((x) => `• ${x}`).join('\n')}` : `Karakter "${arg.join(' ')}" tidak tersedia (belum punya, atau sedang bertugas).`)

    u.misi.push({ nama, mulai: Date.now(), jam })
    simpanDB()
    const perkiraan = laju(nama, salinan(u, nama)) * jam
    return m.balas(`🗺️ ${peran[peranDari(nama)].e} *${nama}* berangkat bertugas ${jam} jam.\n💰 Perkiraan hasil: ${angka(perkiraan)} poin\n_Ambil dengan ${P}misi ambil._`)
  }

  await m.balas(bantuanMisi)
}

export default [
  { name: 'partner', cat: 'game', desc: 'Pasang karakter sebagai partner untuk bonus pasif (.partner hoshino, .partner lepas)', run: partner },
  { name: 'misi', cat: 'game', desc: 'Kirim karakter bertugas untuk dapat poin (.misi kirim hoshino 8, .misi ambil)', run: misi },
]