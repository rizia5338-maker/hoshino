import fs from 'fs'

const laporan = []

const edit = (file, ubah) => {
  if (!fs.existsSync(file)) return laporan.push(`LEWAT  ${file} (file tidak ada)`)
  const asli = fs.readFileSync(file, 'utf8')
  const baru = ubah(asli)
  if (baru === asli) return laporan.push(`SAMA   ${file}`)
  if (!fs.existsSync(`${file}.bak`)) fs.writeFileSync(`${file}.bak`, asli) // cadangan sekali saja
  fs.writeFileSync(file, baru)
  laporan.push(`UBAH   ${file}`)
}

const hapusBaris = (t, ...pola) => t.split('\n').filter((l) => !pola.some((p) => p.test(l))).join('\n')
const sisip = (t, jangkar, teks, tanda) => (t.includes(tanda) || !t.includes(jangkar) ? t : t.replace(jangkar, () => jangkar + teks))
const impor = (t, baris) => (t.includes(baris) ? t : `${baris}\n${t}`)
const ganti = (t, pasangan) => pasangan.reduce((x, [a, b]) => x.split(a).join(b), t)

// ----- Game kata -----
edit('commands/game/hangman.js', (t) => {
  t = hapusBaris(t, /k: '(motor|bengkel|knalpot|bensin)'/)
  t = sisip(t, 'const kata = [', '...animeHangman,', 'animeHangman')
  return impor(t, "import { animeHangman } from '../../lib/data/anime.js'")
})

edit('commands/game/siapakahaku.js', (t) => {
  t = hapusBaris(t, /\{ n: '(Ban|Helm|Bensin)'/)
  t = sisip(t, 'const soal = [', '...animeSiapa,', 'animeSiapa')
  return impor(t, "import { animeSiapa } from '../../lib/data/anime.js'")
})

edit('lib/data/impostor.js', (t) => {
  t = hapusBaris(t, /kata: '(Motor|Bensin|Helm|Ban|Tukang Tambal Ban)'/)
  t = sisip(t, 'export const kataImpostor = [', '...animeImpostor,', 'animeImpostor')
  return impor(t, "import { animeImpostor } from './anime.js'")
})

edit('lib/data/kalimat.js', (t) => {
  t = hapusBaris(t, /(ban motor|knalpot|motor bersih|helm saat|bensin habis|tukang tambal|ban yang saling)/i)
  t = sisip(t, 'export const kalimat = [', '...animeKalimat,', 'animeKalimat')
  return impor(t, "import { animeKalimat } from './anime.js'")
})

edit('lib/data/tebakan2.js', (t) => {
  t = t.replace(/ {2}\/\/ Otomotif\n[\s\S]*?\n\n/, '')
  t = sisip(t, 'export const soal2 = [', '...animeSoal,', 'animeSoal')
  return impor(t, "import { animeSoal } from './anime.js'")
})

edit('commands/game/sambungkata.js', (t) =>
  t.replace(
    /^const awal = \[.*\]$/m,
    () =>
      "const awal = ['naruto', 'sakura', 'kakashi', 'otaku', 'manga', 'anime', 'sensei', 'hokage', 'shinobi', 'ichigo', 'konoha', 'luffy', 'sanji', 'goku', 'tanjiro', 'nezuko', 'hoshino', 'abydos']"
  )
)

edit('commands/game/wordle.js', (t) => {
  t = t.split("'motor', ").join('')
  if (!t.includes("'otaku'")) t = t.replace("'ujian', ", () => "'anime', 'manga', 'otaku', 'ninja', 'luffy', 'chibi', 'ujian', ")
  return t
})

edit('lib/data/family100.js', (t) => {
  t = hapusBaris(t, /(merek motor|bagian dari motor)/)
  t = sisip(t, 'export const soalFamily = [', '...animeFamily,', 'animeFamily')
  return impor(t, "import { animeFamily } from './anime.js'")
})

edit('lib/data/caklontong.js', (t) => hapusBaris(t, /tambal ban/i))

// ----- Seru-seruan -----
edit('commands/seru.js', (t) => {
  t = hapusBaris(t, /ban motor/i, /tukang tambal/i, /jadi helm/i, /bukan bensin/i, /kuservis/i)
  t = ganti(t, [['di mana parkir motor. 🏍️', 'di mana kamu menyimpan manga-mu. 📚']])
  t = sisip(t, 'const gombal = [', '...animeGombal,', 'animeGombal')
  t = sisip(t, 'const receh = [', '...animeReceh,', 'animeReceh')
  return impor(t, "import { animeGombal, animeReceh } from '../lib/data/anime.js'")
})

edit('commands/khodam.js', (t) => {
  t = hapusBaris(t, /\['(Ban Serep Sakti|Knalpot Brong Halus|Helm Retak Seribu|Tukang Tambal Ban Bijak|Rem Cakram Sabar|Aki Soak Setia|Bensin Eceran)'/)
  t = sisip(t, 'const daftar = [', '...animeKhodam,', 'animeKhodam')
  return impor(t, "import { animeKhodam } from '../lib/data/anime.js'")
})

edit('commands/tambahan.js', (t) => {
  t = hapusBaris(t, /ban motor/i)
  t = t.replace(/\n {2}\{\n {4}name: 'bbm',[\s\S]*?\n {2}\},/, '') // buang .bbm
  t = sisip(t, 'const pantun = [', '...animePantun,', 'animePantun')
  return impor(t, "import { animePantun } from '../lib/data/anime.js'")
})

edit('commands/tanya.js', (t) =>
  ganti(t, [
    ["'di bengkel'", "'di toko manga'"],
    ["'di pom bensin'", "'di kafe anime'"],
    ["'di toko ban'", "'di konvensi anime'"],
    ["'di tempat tambal ban'", "'di perpustakaan'"],
    ["'Karena bensinnya habis.'", "'Karena episode terbarunya belum rilis.'"],
    ["'Karena ban motornya bocor.'", "'Karena lagi maraton anime.'"],
    ['punya motor baru', 'nonton anime baru'],
    ['jumlah ban motor di dunia?', 'jumlah episode One Piece?'],
    ['kunci motorku?', 'volume manga-ku?'],
  ])
)

edit('lib/data/dare2.js', (t) =>
  ganti(t, [
    ['ban motor siap meluncur', 'Sensei, aku mau tidur siang'],
    ['tentang bensin atau ban motor', 'tentang anime favoritmu'],
  ])
)

// ----- Ekonomi, nota, alat -----
edit('commands/ekonomi.js', (t) => {
  if (t.includes('animeKerja')) return t
  t = t.replace(/const pekerjaan = \[[\s\S]*?\n\]/, () => 'const pekerjaan = animeKerja')
  return impor(t, "import { animeKerja } from '../lib/data/anime.js'")
})

edit('commands/usaha.js', (t) =>
  ganti(t, [
    ['ganti ban 2x150rb', 'figure 2x150rb'],
    ['tambal ban 20rb', 'poster 20rb'],
    ['tambal 20rb', 'poster 20rb'],
    ['servis lengkap 85.000', 'komik 85.000'],
    ['beli motor', 'beli figure'],
  ])
)

// Pendaftaran perintah khusus kendaraan dilepas (fungsinya dibiarkan, tidak terpakai)
edit('commands/alat5.js', (t) => hapusBaris(t, /name: '(ukurban|tekanan|servis)'/))

console.log(laporan.join('\n'))
console.log('\nSelesai. Cadangan tiap file ada di <nama>.bak. Restart bot untuk menerapkan.')