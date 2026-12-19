import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import { kolam, bintang, peran, peranDari, rarity, salinan, limitBreak, persenBonus, cariNama, semuaNama, kekuatan, laju, partnerAktif, MAKS_LB } from '../../lib/karakter.js'

const P = config.prefix
const HARGA = 50
const HARGA_10 = 450 // diskon untuk 10 tarikan
const PITY = 50 // tarikan ke-50 pasti ⭐⭐⭐
const JEDA = 5000
const terakhir = new Map()
const angka = (n) => Number(n || 0).toLocaleString('id-ID')

const status = (u) => (u.summon ||= { pity: 0, total: 0, koleksi: {} })

// Satu tarikan. minimal2 = true menjamin hasil minimal ⭐⭐ (tarikan terakhir paket 10)
const tarik = (s, minimal2 = false) => {
  s.pity++
  let r
  if (s.pity >= PITY) r = 3
  else {
    const x = Math.random()
    r = x < 0.03 ? 3 : x < 0.2 ? 2 : 1
  }
  if (minimal2 && r === 1) r = 2
  if (r === 3) s.pity = 0
  const nama = acak(kolam[r])
  s.koleksi[nama] = (s.koleksi[nama] || 0) + 1
  s.total++
  return { r, nama, n: s.koleksi[nama] }
}

const tanda = (n) => (n === 1 ? ' 🆕' : n <= 1 + MAKS_LB ? ` ⬆️LB${limitBreak(n)}` : ' 🔁 (bisa didaur)')

const summon = async (sock, m) => {
  let n = 1
  if (m.args[0] !== undefined) {
    if (!/^\d{1,2}$/.test(m.args[0]) || +m.args[0] < 1 || +m.args[0] > 10) {
      return m.balas(
        `🌟 *SUMMON*\n\n▸ ${P}summon — 1 tarikan (${HARGA} poin)\n▸ ${P}summon 10 — 10 tarikan (${HARGA_10} poin, minimal 1 karakter ⭐⭐)\n` +
          `▸ ${P}karakterku — koleksimu\n▸ ${P}partner — pasang karakter untuk bonus\n▸ ${P}misi — kirim karakter bertugas\n\n⭐⭐⭐ 3% • ⭐⭐ 17% • ⭐ 80%\nPity: tarikan ke-${PITY} pasti ⭐⭐⭐\nSalinan ganda = limit break (bonus makin besar).`
      )
    }
    n = parseInt(m.args[0], 10)
  }

  const biaya = n === 10 ? HARGA_10 : n * HARGA
  const tunggu = (terakhir.get(m.sender) || 0) + JEDA - Date.now()
  if (tunggu > 0) return m.balas(`⏳ Tunggu ${Math.ceil(tunggu / 1000)} detik lagi.`)

  const u = getUser(m.sender, m.nama)
  if (u.poin < biaya) return m.balas(`💸 Poinmu kurang ${angka(biaya - u.poin)} lagi.\nButuh ${angka(biaya)}, kamu punya ${angka(u.poin)}.`)

  terakhir.set(m.sender, Date.now())
  u.poin -= biaya
  const s = status(u)

  const hasil = []
  for (let i = 0; i < n; i++) {
    const garansi = n === 10 && i === 9 && !hasil.some((x) => x.r >= 2)
    hasil.push(tarik(s, garansi))
  }
  simpanDB()

  const urut = [...hasil].sort((a, b) => b.r - a.r)
  const adaTiga = hasil.some((x) => x.r === 3)
  await m.balas(
    `🌟 *SUMMON x${n}* (-${angka(biaya)} poin)\n\n${urut.map((x) => `${bintang[x.r]} ${peran[peranDari(x.nama)].e} ${x.nama}${tanda(x.n)}`).join('\n')}\n\n` +
      `${adaTiga ? '🎉 Dapat ⭐⭐⭐!\n' : ''}🎯 Pity: ${s.pity}/${PITY}\n💰 Sisa poin: ${angka(u.poin)}\n_Pasang partner: ${P}partner <nama>_`
  )
}

const karakterku = async (sock, m) => {
  const u = getUser(m.sender, m.nama)
  const s = u.summon
  if (!s || !s.total) return m.balas(`Koleksimu masih kosong.\nMulai dengan *${P}summon* (${HARGA} poin).`)

  const punya = semuaNama.filter((n) => s.koleksi[n]).length
  const blok = [3, 2, 1].map((r) => {
    const dimiliki = kolam[r].filter((n) => s.koleksi[n])
    const isi = dimiliki.length ? dimiliki.map((n) => `${peran[peranDari(n)].e} ${n}${s.koleksi[n] > 1 ? ` ×${s.koleksi[n]}` : ''}`).join('\n') : '-'
    return `${bintang[r]} (${dimiliki.length}/${kolam[r].length})\n${isi}`
  })
  const p = partnerAktif(u)
  await m.balas(
    `📚 *KOLEKSI ${(u.nama || m.nama).toUpperCase()}*\n\nTerkumpul: ${punya}/${semuaNama.length} karakter • Total summon: ${angka(s.total)}\nPity: ${s.pity}/${PITY}\n` +
      `🎴 Partner: ${p ? `*${p.nama}* (${peran[p.peran].e} +${Math.round(p.persen * 100)}%)` : 'belum dipasang'}\n\n${blok.join('\n\n')}\n\n` +
      `🍀 hoki • 💼 pekerja • 🎓 cendekia • ⚔️ petarung\n_Detail: ${P}karakter <nama>_`
  )
}

const karakter = async (sock, m) => {
  const q = m.args.join(' ').trim()
  if (!q) return m.balas(`Contoh: ${P}karakter hoshino`)
  const { nama, ambigu } = cariNama(q)
  if (!nama) {
    return m.balas(ambigu.length ? `Maksudmu yang mana?\n${ambigu.map((x) => `• ${x}`).join('\n')}` : `Karakter "${q}" tidak ditemukan.\nLihat daftar di ${P}karakterku`)
  }

  const u = getUser(m.sender, m.nama)
  const n = salinan(u, nama)
  const r = rarity(nama)
  const pr = peran[peranDari(nama)]
  const lb = limitBreak(n)
  const bonus = Math.round(persenBonus(nama, Math.max(1, n)) * 100)

  await m.balas(
    `${bintang[r]} *${nama}*\n\n${pr.e} Peran: *${pr.nama}*\n   ${pr.ket}\n\n` +
      `📦 Dimiliki: ${n ? `${n} salinan (limit break ${lb}/${MAKS_LB})` : 'belum punya'}\n` +
      `📈 Bonus sebagai partner: +${bonus}%${n ? '' : ' (dengan 1 salinan)'}\n` +
      `🎯 Misi: ${laju(nama, Math.max(1, n))} poin per jam\n⚔️ Kekuatan duel: ${Math.round(kekuatan(nama, Math.max(1, n)) * (peranDari(nama) === 'petarung' ? 1.2 : 1))}`
  )
}

export default [
  { name: 'summon', cat: 'game', desc: `Gacha karakter anime ${HARGA} poin (.summon, .summon 10), pity di tarikan ke-${PITY}`, run: summon },
  { name: 'karakterku', cat: 'game', desc: 'Lihat koleksi karakter dari .summon', run: karakterku },
  { name: 'karakter', cat: 'game', desc: 'Detail satu karakter: peran, bonus, misi (.karakter hoshino)', run: karakter },
]