import { acak } from './util.js'

export const pilihBerbobot = (daftar) => {
  const total = daftar.reduce((a, x) => a + x.w, 0)
  let r = Math.random() * total
  for (const x of daftar) {
    r -= x.w
    if (r < 0) return x
  }
  return daftar[daftar.length - 1]
}

// ----- Joran -----
// luck: pengali peluang tangkapan langka | mult: pengali poin | dupe: poin kalau dapat joran yang sama
export const rods = {
  bambu: { nama: 'Joran Bambu', e: '🎋', luck: 1, mult: 1, harga: 0, dupe: 0 },
  fiber: { nama: 'Joran Fiber', e: '🎣', luck: 1.3, mult: 1.1, harga: 300, dupe: 30 },
  karbon: { nama: 'Joran Karbon', e: '⚡', luck: 1.7, mult: 1.25, harga: 900, dupe: 80 },
  emas: { nama: 'Joran Emas', e: '🌟', luck: 2.2, mult: 1.4, harga: 2500, dupe: 200 },
  legend: { nama: 'Joran Legenda', e: '🔱', luck: 3, mult: 1.7, harga: 0, dupe: 300 },
  mythic: { nama: 'Joran Mythic', e: '🌈', luck: 4, mult: 2, harga: 0, dupe: 600 },
}

export const punyaRod = (u) => {
  u.rods ||= ['bambu']
  if (!u.rods.includes('bambu')) u.rods.push('bambu')
  if (!rods[u.rod]) u.rod = 'bambu'
  return u.rods
}

export const rodAktif = (u) => {
  punyaRod(u)
  return rods[u.rod]
}

// Mengembalikan false kalau sudah punya. Joran yang lebih bagus otomatis dipakai.
export const tambahRod = (u, id) => {
  punyaRod(u)
  if (u.rods.includes(id)) return false
  u.rods.push(id)
  if (rods[id].luck > rods[u.rod].luck) u.rod = id
  return true
}

// ----- Item -----
export const langka = {
  common: { nama: 'Umum', e: '⚪' },
  uncommon: { nama: 'Tidak Umum', e: '🟢' },
  rare: { nama: 'Langka', e: '🔵' },
  epic: { nama: 'Epik', e: '🟣' },
  legend: { nama: 'Legenda', e: '🟡' },
}

// id (dipakai di .jual) -> data item
export const items = {
  kayu: { nama: 'Kayu Lapuk', r: 'common', nilai: 4 },
  batu: { nama: 'Batu Kali', r: 'common', nilai: 6 },
  tulang: { nama: 'Tulang Ikan', r: 'common', nilai: 7 },
  botol: { nama: 'Botol Plastik', r: 'common', nilai: 5 },
  kristal: { nama: 'Kristal Biru', r: 'uncommon', nilai: 30 },
  koin: { nama: 'Koin Kuno', r: 'uncommon', nilai: 40 },
  peta: { nama: 'Peta Tua', r: 'uncommon', nilai: 35 },
  permata: { nama: 'Permata Hijau', r: 'rare', nilai: 90 },
  pedang: { nama: 'Pedang Berkarat', r: 'rare', nilai: 100 },
  gelang: { nama: 'Gelang Emas', r: 'rare', nilai: 110 },
  mahkota: { nama: 'Mahkota Retak', r: 'epic', nilai: 280 },
  telur: { nama: 'Telur Naga', r: 'epic', nilai: 320 },
  hati: { nama: 'Hati Samudra', r: 'legend', nilai: 1000 },
}

// Peluang tiap kelangkaan (total tidak harus 100)
export const BOBOT_GACHA_ITEM = { common: 55, uncommon: 28, rare: 12, epic: 4, legend: 1 }
export const BOBOT_ADVENTURE = { common: 60, uncommon: 28, rare: 9, epic: 2.5, legend: 0.5 }

export const acakItem = (bobot) => {
  const r = pilihBerbobot(Object.entries(bobot).map(([k, w]) => ({ k, w }))).k
  return acak(Object.keys(items).filter((id) => items[id].r === r))
}

export const tambahItem = (u, id, n = 1) => {
  u.inv ||= {}
  u.inv[id] = (u.inv[id] || 0) + n
}