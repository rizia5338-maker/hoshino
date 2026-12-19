import { db, simpanDB } from '../lib/db.js'

const MAKS = 100

async function setabout(sock, m) {
  const teks = m.args.join(' ').replace(/\s+/g, ' ').trim()
  const p = m.prefix || '.'

  db.users = db.users || {}
  const u = (db.users[m.sender] = db.users[m.sender] || {})

  if (!teks)
    return m.balas(
      '*Ubah Tentang Saya*\n\n' +
      `${p}setabout <teks> : ubah teks (maks ${MAKS} huruf)\n` +
      `${p}setabout hapus : kembali ke bawaan\n\n` +
      `Sekarang: ${u.about || '(bawaan)'}`
    )

  if (/^(hapus|reset)$/i.test(teks)) {
    delete u.about
    simpanDB()
    return m.balas('🗑️ Tentang Saya dikembalikan ke bawaan.')
  }

  if (teks.length > MAKS)
    return m.balas(`Terlalu panjang (${teks.length} huruf). Maksimal ${MAKS}.`)

  u.about = teks
  simpanDB()
  await m.react?.('✅')
  return m.balas(`✅ Tentang Saya diubah:\n"${teks}"\n\nLihat hasilnya dengan .profilecard`)
}

export default [
  { name: 'setabout', cat: 'info', desc: 'Ubah teks Tentang Saya di kartu profil', run: setabout },
  { name: 'ubahtentang', cat: 'info', desc: 'Alias setabout', run: setabout },
]
