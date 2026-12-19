// [nama, peran]. Peran: hoki, pekerja, cendekia, petarung
const tabel = {
  3: [
    ['Gojo Satoru', 'petarung'], ['Levi Ackerman', 'petarung'], ['Zero Two', 'hoki'], ['Rem', 'pekerja'], ['Mikasa Ackerman', 'petarung'],
    ['Lelouch Lamperouge', 'cendekia'], ['Saber', 'petarung'], ['Frieren', 'cendekia'], ['Hoshino', 'hoki'], ['Power', 'hoki'],
  ],
  2: [
    ['Naruto Uzumaki', 'petarung'], ['Monkey D. Luffy', 'petarung'], ['Son Goku', 'petarung'], ['Tanjiro Kamado', 'pekerja'], ['Nezuko Kamado', 'hoki'],
    ['Anya Forger', 'hoki'], ['Loid Forger', 'cendekia'], ['Yor Forger', 'petarung'], ['Sasuke Uchiha', 'petarung'], ['Roronoa Zoro', 'petarung'],
    ['Eren Yeager', 'petarung'], ['Killua Zoldyck', 'hoki'], ['Gon Freecss', 'hoki'], ['Light Yagami', 'cendekia'], ['Edward Elric', 'cendekia'],
    ['Megumin', 'petarung'], ['Asuka Langley', 'petarung'], ['Rei Ayanami', 'cendekia'], ['Saitama', 'pekerja'], ['Kakashi Hatake', 'cendekia'],
  ],
  1: [
    ['Nobita Nobi', 'hoki'], ['Doraemon', 'pekerja'], ['Pikachu', 'petarung'], ['Tony Tony Chopper', 'pekerja'], ['Usopp', 'hoki'], ['Sanji', 'pekerja'],
    ['Sakura Haruno', 'cendekia'], ['Hinata Hyuga', 'hoki'], ['Vegeta', 'petarung'], ['Krillin', 'pekerja'], ['Aqua', 'hoki'], ['Kazuma Satou', 'hoki'],
    ['Shizuka Minamoto', 'cendekia'], ['Takeshi Gouda', 'petarung'], ['Ash Ketchum', 'petarung'], ['Misty', 'pekerja'], ['Rock Lee', 'petarung'],
    ['Nami', 'pekerja'], ['Usagi Tsukino', 'hoki'], ['Yuuji Itadori', 'petarung'],
  ],
}

export const bintang = { 3: '⭐⭐⭐', 2: '⭐⭐', 1: '⭐' }
export const peran = {
  hoki: { nama: 'Hoki', e: '🍀', ket: 'bonus poin dari .mancing dan .adventure' },
  pekerja: { nama: 'Pekerja', e: '💼', ket: 'bonus poin dari .daily, .kerja, dan .vipbonus' },
  cendekia: { nama: 'Cendekia', e: '🎓', ket: 'bonus XP tiap memakai perintah' },
  petarung: { nama: 'Petarung', e: '⚔️', ket: 'bonus damage di .serang dan kekuatan di .duel' },
}

export const kolam = { 3: tabel[3].map((x) => x[0]), 2: tabel[2].map((x) => x[0]), 1: tabel[1].map((x) => x[0]) }
export const semuaNama = [...kolam[3], ...kolam[2], ...kolam[1]]

const rarPeta = new Map()
const peranPeta = new Map()
for (const r of [3, 2, 1]) for (const [n, p] of tabel[r]) {
  rarPeta.set(n, r)
  peranPeta.set(n, p)
}

export const rarity = (n) => rarPeta.get(n) || 0
export const peranDari = (n) => peranPeta.get(n) || null
export const salinan = (u, n) => (n && u?.summon?.koleksi?.[n]) || 0

// Salinan ganda = limit break, maksimal 5 (butuh 6 salinan)
export const MAKS_LB = 5
export const limitBreak = (n) => Math.max(0, Math.min(MAKS_LB, n - 1))

const BONUS_DASAR = { 1: 0.05, 2: 0.1, 3: 0.18 }
const KEKUATAN = { 1: 100, 2: 180, 3: 300 }
const LAJU_MISI = { 1: 3, 2: 8, 3: 20 } // poin per jam
export const NILAI_DAUR = { 1: 10, 2: 30, 3: 120 }

export const persenBonus = (nama, n) => (BONUS_DASAR[rarity(nama)] || 0) + 0.02 * limitBreak(n)
export const kekuatan = (nama, n) => (KEKUATAN[rarity(nama)] || 0) * (1 + 0.12 * limitBreak(n))
export const laju = (nama, n) => Math.round((LAJU_MISI[rarity(nama)] || 0) * (1 + 0.1 * limitBreak(n)))

// Partner yang sedang dipakai (null kalau belum dipasang atau karakternya sudah tidak dimiliki)
export const partnerAktif = (u) => {
  const nama = u?.partner
  const n = salinan(u, nama)
  if (!nama || n < 1) return null
  return { nama, r: rarity(nama), peran: peranDari(nama), n, persen: persenBonus(nama, n) }
}

// Bonus (0.18 = 18%) kalau peran partner cocok dengan jenis yang diminta
export const bonusPersen = (u, jenis) => {
  const p = partnerAktif(u)
  return p && p.peran === jenis ? p.persen : 0
}

const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '')

// Cari karakter dari ketikan pengguna: nama lengkap, atau sebagian nama selama tidak ambigu
export const cariNama = (q, pool = semuaNama) => {
  const k = norm(q)
  if (!k) return { nama: null, ambigu: [] }
  const tepat = pool.find((n) => norm(n) === k)
  if (tepat) return { nama: tepat, ambigu: [] }
  const cocok = pool.filter((n) => norm(n).includes(k))
  if (cocok.length === 1) return { nama: cocok[0], ambigu: [] }
  return { nama: null, ambigu: cocok }
}