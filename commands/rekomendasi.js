import { acak } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix

const daftar = [
  { j: 'Fullmetal Alchemist: Brotherhood', g: ['aksi', 'fantasi', 'petualangan'], d: 'Dua bersaudara mencari Batu Bertuah untuk memulihkan tubuh mereka setelah percobaan alkimia terlarang.' },
  { j: 'Death Note', g: ['misteri', 'drama'], d: 'Seorang siswa menemukan buku yang bisa membunuh siapa pun, lalu diburu oleh detektif jenius.' },
  { j: 'Steins;Gate', g: ['scifi', 'misteri', 'drama'], d: 'Sekelompok teman tak sengaja menemukan cara mengirim pesan ke masa lalu dan menanggung akibatnya.' },
  { j: 'Haikyuu!!', g: ['olahraga', 'drama'], d: 'Perjalanan tim voli sekolah yang bangkit untuk mengejar kejuaraan nasional.' },
  { j: 'Spy x Family', g: ['komedi', 'aksi'], d: 'Seorang mata-mata, pembunuh bayaran, dan anak yang bisa membaca pikiran berpura-pura jadi keluarga biasa.' },
  { j: 'Frieren: Beyond Journey\'s End', g: ['fantasi', 'drama', 'petualangan'], d: 'Penyihir elf berumur panjang menapaki kembali perjalanan setelah rekan pahlawannya wafat, belajar memahami manusia.' },
  { j: 'Kimi no Na wa (Your Name)', g: ['romantis', 'fantasi', 'drama'], d: 'Dua remaja yang saling bertukar tubuh tanpa pernah bertemu mencoba mencari satu sama lain.' },
  { j: 'Koe no Katachi (A Silent Voice)', g: ['drama'], d: 'Mantan perundung berusaha menebus kesalahannya pada teman tuli yang dulu ia sakiti.' },
  { j: 'Toradora!', g: ['romantis', 'komedi'], d: 'Dua murid berwatak berlawanan sepakat saling membantu mendekati orang yang mereka sukai.' },
  { j: 'Kaguya-sama: Love Is War', g: ['romantis', 'komedi'], d: 'Dua murid jenius gengsi mengakui perasaan dan saling mengatur siasat agar pihak lain menyatakan cinta lebih dulu.' },
  { j: 'One Punch Man', g: ['aksi', 'komedi'], d: 'Pahlawan yang mengalahkan musuh dengan sekali pukul mencari lawan yang benar-benar menantang.' },
  { j: 'Mob Psycho 100', g: ['aksi', 'komedi', 'horor'], d: 'Anak SMP berkekuatan psikis luar biasa berusaha menjalani hidup yang biasa saja.' },
  { j: 'Kimetsu no Yaiba (Demon Slayer)', g: ['aksi', 'fantasi'], d: 'Seorang pemuda menjadi pembasmi iblis demi menyembuhkan adiknya.' },
  { j: 'Jujutsu Kaisen', g: ['aksi', 'horor', 'fantasi'], d: 'Siswa SMA masuk ke dunia penyihir jujutsu setelah menelan jari makhluk terkutuk yang kuat.' },
  { j: 'Shingeki no Kyojin (Attack on Titan)', g: ['aksi', 'drama', 'misteri'], d: 'Umat manusia bertahan di balik tembok tinggi dari raksasa pemakan manusia.' },
  { j: 'Cowboy Bebop', g: ['scifi', 'aksi', 'drama'], d: 'Sekelompok pemburu hadiah berkelana di tata surya dengan kapal Bebop.' },
  { j: 'Violet Evergarden', g: ['drama', 'fantasi'], d: 'Mantan tentara belajar memahami perasaan manusia lewat pekerjaannya menulis surat.' },
  { j: 'Mushishi', g: ['slice', 'fantasi', 'misteri'], d: 'Pengembara meneliti makhluk purba bernama Mushi yang memengaruhi kehidupan manusia.' },
  { j: 'Yuru Camp△ (Laid-Back Camp)', g: ['slice', 'komedi'], d: 'Para gadis menikmati kegiatan berkemah dengan santai dan makanan hangat.' },
  { j: 'K-On!', g: ['slice', 'komedi'], d: 'Klub musik ringan di sekolah yang hampir bubar karena kekurangan anggota.' },
  { j: 'Bocchi the Rock!', g: ['komedi', 'slice'], d: 'Gadis yang sangat pemalu bergabung dengan sebuah band demi mengatasi rasa gugupnya.' },
  { j: 'Grand Blue', g: ['komedi'], d: 'Mahasiswa baru terjebak di klub selam yang lebih sering berpesta daripada menyelam.' },
  { j: 'Gintama', g: ['komedi', 'aksi'], d: 'Samurai pemalas bertahan hidup lewat pekerjaan serabutan di Edo yang dikuasai alien.' },
  { j: 'Hunter x Hunter', g: ['petualangan', 'aksi', 'fantasi'], d: 'Seorang anak menjadi Hunter demi menemukan ayahnya.' },
  { j: 'One Piece', g: ['petualangan', 'aksi', 'komedi'], d: 'Pemuda berkekuatan karet berlayar bersama krunya mengejar harta karun legendaris.' },
  { j: 'Dr. Stone', g: ['scifi', 'petualangan'], d: 'Peradaban manusia membatu, lalu dibangun kembali lewat kekuatan sains.' },
  { j: 'Blue Archive The Animation', g: ['aksi', 'slice', 'drama'], d: 'Diadaptasi dari game Blue Archive: para siswi sekolah Abydos berjuang menyelamatkan sekolah mereka dengan bantuan seorang Sensei.' },
  { j: 'Chainsaw Man', g: ['aksi', 'horor'], d: 'Pemuda berutang bergabung dengan pemburu iblis setelah menyatu dengan iblis gergaji.' },
  { j: 'Made in Abyss', g: ['petualangan', 'fantasi', 'drama'], d: 'Seorang gadis kecil menuruni jurang raksasa penuh bahaya untuk mencari ibunya.' },
  { j: 'Vinland Saga', g: ['aksi', 'drama'], d: 'Pemuda Viking yang mencari balas dendam perlahan menemukan arti hidup yang sebenarnya.' },
  { j: 'Monster', g: ['misteri', 'drama'], d: 'Dokter jenius memburu pasien yang pernah ia selamatkan dan ternyata menjadi pembunuh.' },
  { j: 'Erased (Boku dake ga Inai Machi)', g: ['misteri', 'drama'], d: 'Seorang pria dapat kembali ke masa lalu untuk mencegah pembunuhan yang terjadi di masa kecilnya.' },
  { j: 'Anohana', g: ['drama', 'slice'], d: 'Sekelompok teman masa kecil berkumpul lagi setelah arwah salah seorang teman mereka muncul.' },
  { j: 'Re:Zero', g: ['fantasi', 'drama', 'misteri'], d: 'Pemuda yang terlempar ke dunia lain terus mengulang waktu setiap kali ia mati.' },
  { j: 'KonoSuba', g: ['komedi', 'fantasi', 'petualangan'], d: 'Kelompok petualang berantakan menghadapi dunia fantasi dengan penuh kekacauan.' },
  { j: 'Naruto', g: ['aksi', 'petualangan', 'fantasi'], d: 'Ninja muda yang dikucilkan bermimpi menjadi Hokage.' },
  { j: 'Kuroko no Basket', g: ['olahraga', 'drama'], d: 'Tim basket SMA dengan pemain bayangan menantang para pemain berbakat dari generasi ajaib.' },
  { j: 'Blue Lock', g: ['olahraga', 'drama'], d: 'Para striker muda diadu dalam program ketat untuk mencari penyerang terbaik Jepang.' },
  { j: 'Hyouka', g: ['misteri', 'slice'], d: 'Siswa yang hemat energi terseret memecahkan misteri sehari-hari bersama klub sastra.' },
]

const genre = ['aksi', 'komedi', 'romantis', 'fantasi', 'drama', 'scifi', 'olahraga', 'misteri', 'slice', 'petualangan', 'horor']
const alias = {
  action: 'aksi', comedy: 'komedi', lucu: 'komedi', romance: 'romantis', romantic: 'romantis', fantasy: 'fantasi', 'sci-fi': 'scifi',
  'sci fi': 'scifi', sport: 'olahraga', thriller: 'misteri', mystery: 'misteri', 'slice of life': 'slice', sliceoflife: 'slice',
  santai: 'slice', adventure: 'petualangan', petualang: 'petualangan', horror: 'horor', seram: 'horor',
}

const rekomendasi = async (s, m) => {
  const mentah = m.args.join(' ').trim().toLowerCase()
  const g = alias[mentah] || mentah

  if (g && !genre.includes(g)) {
    return m.balas(`Genre "${mentah}" tidak dikenal.\n\nGenre: ${genre.join(', ')}\nContoh: ${P}rekomendasi komedi`)
  }
  const pool = g ? daftar.filter((x) => x.g.includes(g)) : daftar
  const x = acak(pool)

  await m.balas(
    `🎬 *REKOMENDASI ANIME*${g ? ` — ${g}` : ''}\n\n*${x.j}*\n🏷️ ${x.g.join(' • ')}\n\n${x.d}\n\n` +
      `_Ketik ${P}rekomendasi lagi untuk judul lain, atau pilih genre: ${genre.join(', ')}._`
  )
}

export default { name: 'rekomendasi', cat: 'fun', desc: 'Rekomendasi anime acak (.rekomendasi, atau .rekomendasi komedi)', run: rekomendasi }