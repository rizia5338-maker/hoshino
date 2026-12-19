import { animeFamily } from './anime.js'
// q = pertanyaan, a = daftar jawaban; tiap jawaban = [tulisan yang ditampilkan, variasi lain yang diterima...]
export const soalFamily = [...animeFamily,
  { q: 'Sebutkan hewan peliharaan yang umum di rumah', a: [['kucing'], ['anjing'], ['ikan'], ['burung'], ['kelinci'], ['hamster']] },
  { q: 'Sebutkan buah yang berwarna merah', a: [['apel'], ['stroberi'], ['semangka'], ['ceri', 'cherry'], ['delima'], ['tomat']] },
  { q: 'Sebutkan benda yang ada di dapur', a: [['kompor'], ['panci'], ['wajan'], ['piring'], ['sendok'], ['pisau'], ['kulkas']] },
  { q: 'Sebutkan pekerjaan yang memakai seragam', a: [['polisi'], ['tentara'], ['satpam'], ['dokter'], ['perawat'], ['pilot'], ['pramugari']] },
  { q: 'Sebutkan sayuran yang berwarna hijau', a: [['bayam'], ['kangkung'], ['sawi'], ['brokoli'], ['buncis'], ['kol', 'kubis']] },
  { q: 'Sebutkan alat transportasi umum', a: [['bus'], ['kereta'], ['angkot'], ['pesawat'], ['ojek'], ['taksi'], ['kapal']] },
  { q: 'Sebutkan benda yang dibawa ke sekolah', a: [['tas'], ['buku'], ['pensil'], ['pulpen', 'pena'], ['penggaris'], ['bekal'], ['penghapus']] },
  { q: 'Sebutkan makanan khas Indonesia', a: [['rendang'], ['nasi goreng'], ['sate'], ['gado-gado', 'gado gado'], ['bakso'], ['soto'], ['rawon']] },
  { q: 'Sebutkan bulan yang punya 31 hari', a: [['januari'], ['maret'], ['mei'], ['juli'], ['agustus'], ['oktober'], ['desember']] },
  { q: 'Sebutkan alat musik', a: [['gitar'], ['piano'], ['drum'], ['biola'], ['seruling', 'suling'], ['angklung'], ['bass', 'bas']] },
  { q: 'Sebutkan minuman yang biasa disajikan panas', a: [['teh'], ['kopi'], ['susu'], ['jahe', 'wedang jahe'], ['cokelat', 'coklat'], ['bandrek']] },
  { q: 'Sebutkan benda yang ada di kamar tidur', a: [['kasur'], ['bantal'], ['selimut'], ['lemari'], ['guling'], ['kipas'], ['sprei', 'seprai']] },
  { q: 'Sebutkan negara di Asia Tenggara', a: [['indonesia'], ['malaysia'], ['singapura'], ['thailand'], ['vietnam'], ['filipina'], ['kamboja']] },
  { q: 'Sebutkan olahraga yang memakai bola', a: [['sepak bola', 'bola', 'futsal'], ['basket', 'bola basket'], ['voli', 'bola voli'], ['tenis'], ['golf'], ['kasti']] },
  { q: 'Sebutkan hal yang biasa dilakukan saat liburan', a: [['jalan-jalan', 'jalan jalan'], ['tidur'], ['berenang', 'renang'], ['makan'], ['foto', 'berfoto'], ['berkemah', 'camping']] },
]