import { acak } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix

// ======================= .kana =======================
const dasar = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', shi: 'し', si: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', chi: 'ち', ti: 'ち', tsu: 'つ', tu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
}

const keKatakana = (hira) =>
  [...hira]
    .map((c) => {
      const cp = c.codePointAt(0)
      return cp >= 0x3041 && cp <= 0x3096 ? String.fromCodePoint(cp + 0x60) : c
    })
    .join('')

const romajiKeHiragana = (teks) => {
  const awal = teks.toLowerCase()
  const s = awal.replace(/l/g, 'r').replace(/v/g, 'b').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/c(?!h)/g, 'k')
  let hasil = ''
  let tidakDikenal = 0

  for (let i = 0; i < s.length; ) {
    const c = s[i]
    if (!/[a-z]/.test(c)) {
      if (c !== "'") hasil += c
      i++
      continue
    }
    // "tch" atau konsonan ganda menjadi っ kecil
    if (c === 't' && s.slice(i + 1, i + 3) === 'ch') {
      hasil += 'っ'
      i++
      continue
    }
    if (c === s[i + 1] && !'aiueon'.includes(c)) {
      hasil += 'っ'
      i++
      continue
    }
    let cocok = false
    for (const p of [3, 2, 1]) {
      const bagian = s.slice(i, i + p)
      if (bagian.length === p && dasar[bagian]) {
        hasil += dasar[bagian]
        i += p
        cocok = true
        break
      }
    }
    if (cocok) continue
    if (c === 'n') {
      hasil += 'ん'
      i++
      continue
    }
    hasil += c
    tidakDikenal++
    i++
  }
  return { hasil, tidakDikenal, disesuaikan: s !== awal }
}

const kana = async (s, m) => {
  const teks = m.args.join(' ').trim()
  if (!teks) {
    return m.balas(`🈶 *KANA*\n\nUbah teks romaji jadi hiragana dan katakana.\n\nContoh:\n${P}kana hoshino\n${P}kana sensei\n${P}kana kon'nichiwa\n\nUntuk nama Indonesia, hasilnya perkiraan bunyi (huruf yang tidak ada di bahasa Jepang disesuaikan).`)
  }
  if (teks.length > 60) return m.balas('Maksimal 60 karakter.')

  const { hasil, tidakDikenal, disesuaikan } = romajiKeHiragana(teks)
  await m.balas(
    `🈶 *KANA*\n\n📝 ${teks}\n\nひらがな : *${hasil}*\nカタカナ : *${keKatakana(hasil)}*` +
      (disesuaikan ? '\n\n_Huruf l→r, c→k, v→b, q→k, x→ks disesuaikan karena tidak ada di bahasa Jepang._' : '') +
      (tidakDikenal ? `\n_${tidakDikenal} huruf tidak punya padanan dan dibiarkan apa adanya._` : '')
  )
}

// ======================= .jepang =======================
// [kata kunci dipisah |, tulisan Jepang, romaji, arti]
const kamus = [
  ['halo|selamat siang|konnichiwa', 'こんにちは', 'konnichiwa', 'Halo / selamat siang'],
  ['selamat pagi|pagi|ohayou', 'おはようございます', 'ohayou gozaimasu', 'Selamat pagi'],
  ['selamat malam|malam|konbanwa', 'こんばんは', 'konbanwa', 'Selamat malam (sapaan)'],
  ['selamat tidur|tidur|oyasumi', 'おやすみなさい', 'oyasumi nasai', 'Selamat tidur'],
  ['terima kasih|makasih|arigatou', 'ありがとうございます', 'arigatou gozaimasu', 'Terima kasih (sopan). Santai: ありがとう arigatou'],
  ['sama-sama|sama sama|douitashimashite', 'どういたしまして', 'douitashimashite', 'Sama-sama'],
  ['maaf|minta maaf|gomen', 'ごめんなさい', 'gomen nasai', 'Maaf'],
  ['permisi|maaf mengganggu|sumimasen', 'すみません', 'sumimasen', 'Permisi / maaf / terima kasih (serbaguna)'],
  ['ya|hai', 'はい', 'hai', 'Ya'],
  ['tidak|bukan|iie', 'いいえ', 'iie', 'Tidak'],
  ['tolong|mohon|onegai', 'おねがいします', 'onegai shimasu', 'Tolong / mohon'],
  ['mengerti|paham|wakarimashita', 'わかりました', 'wakarimashita', 'Saya mengerti'],
  ['tidak mengerti|tidak paham|wakarimasen', 'わかりません', 'wakarimasen', 'Saya tidak mengerti'],
  ['selamat tinggal|sayonara', 'さようなら', 'sayounara', 'Selamat tinggal'],
  ['sampai jumpa|bye|mata ne', 'またね', 'mata ne', 'Sampai jumpa (santai)'],
  ['selamat makan|itadakimasu', 'いただきます', 'itadakimasu', 'Ucapan sebelum makan'],
  ['terima kasih makanannya|gochisousama', 'ごちそうさまでした', 'gochisousama deshita', 'Ucapan setelah makan'],
  ['aku pulang|tadaima', 'ただいま', 'tadaima', 'Aku pulang (saat tiba di rumah)'],
  ['selamat datang kembali|okaeri', 'おかえりなさい', 'okaeri nasai', 'Selamat datang kembali'],
  ['aku berangkat|ittekimasu', 'いってきます', 'ittekimasu', 'Aku berangkat'],
  ['hati-hati|hati hati', 'きをつけて', 'ki wo tsukete', 'Hati-hati'],
  ['semangat|berjuang|ganbatte', 'がんばって', 'ganbatte', 'Semangat! / berjuanglah'],
  ['hebat|keren|luar biasa|sugoi', 'すごい', 'sugoi', 'Hebat / luar biasa'],
  ['lucu|imut|kawaii', 'かわいい', 'kawaii', 'Lucu / imut'],
  ['enak|lezat|oishii', 'おいしい', 'oishii', 'Enak'],
  ['guru|sensei', 'せんせい', 'sensei', 'Guru / dokter / ahli (sapaan hormat)'],
  ['senior|senpai', 'せんぱい', 'senpai', 'Senior'],
  ['teman|sahabat|tomodachi', 'ともだち', 'tomodachi', 'Teman'],
  ['suka|suki', 'すき', 'suki', 'Suka. Lengkapnya: 好きです suki desu (aku suka)'],
  ['cinta|aishiteru', 'あいしてる', 'aishiteru', 'Aku mencintaimu (sangat kuat, jarang diucapkan)'],
  ['bodoh|baka', 'ばか', 'baka', 'Bodoh (kasar, hati-hati memakainya)'],
  ['tunggu|matte', 'まって', 'matte', 'Tunggu!'],
  ['ayo|mari|ikou', 'いこう', 'ikou', 'Ayo pergi'],
  ['berapa harganya|harga|ikura', 'いくらですか', 'ikura desu ka', 'Berapa harganya?'],
  ['senang bertemu|perkenalan|hajimemashite', 'はじめまして', 'hajimemashite', 'Senang berkenalan'],
  ['apa kabar|ogenki', 'おげんきですか', 'ogenki desu ka', 'Apa kabar?'],
  ['baik|sehat|genki', 'げんきです', 'genki desu', 'Aku baik-baik saja'],
  ['selamat ulang tahun|ulang tahun|otanjoubi', 'おたんじょうびおめでとう', 'otanjoubi omedetou', 'Selamat ulang tahun'],
  ['selamat|omedetou', 'おめでとう', 'omedetou', 'Selamat!'],
  ['lapar|onaka', 'おなかがすいた', 'onaka ga suita', 'Aku lapar'],
  ['ngantuk|mengantuk|nemui', 'ねむい', 'nemui', 'Mengantuk'],
  ['lelah|capek|tsukareta', 'つかれた', 'tsukareta', 'Aku lelah'],
  ['jangan menyerah|akiramenai', 'あきらめないで', 'akiramenaide', 'Jangan menyerah'],
  ['kuat|tsuyoi', 'つよい', 'tsuyoi', 'Kuat'],
  ['indah|cantik|kirei', 'きれい', 'kirei', 'Indah / cantik / bersih'],
  ['takut|menakutkan|kowai', 'こわい', 'kowai', 'Menakutkan / takut'],
  ['tidur siang|hirune', 'ひるね', 'hirune', 'Tidur siang'],
  ['air|mizu', 'みず', 'mizu', 'Air'],
  ['api|hi', 'ひ', 'hi', 'Api'],
  ['kucing|neko', 'ねこ', 'neko', 'Kucing'],
  ['anjing|inu', 'いぬ', 'inu', 'Anjing'],
  ['sekolah|gakkou', 'がっこう', 'gakkou', 'Sekolah'],
  ['rumah|ie|uchi', 'いえ', 'ie', 'Rumah'],
  ['hujan|ame', 'あめ', 'ame', 'Hujan'],
  ['bintang|hoshi', 'ほし', 'hoshi', 'Bintang'],
  ['bulan|tsuki', 'つき', 'tsuki', 'Bulan'],
  ['matahari|taiyou', 'たいよう', 'taiyou', 'Matahari'],
  ['langit|sora', 'そら', 'sora', 'Langit'],
  ['pahlawan|hero|hiiroo', 'ヒーロー', 'hiiroo', 'Pahlawan (hero)'],
]

const angka = [
  ['1', 'いち', 'ichi'], ['2', 'に', 'ni'], ['3', 'さん', 'san'], ['4', 'よん / し', 'yon / shi'], ['5', 'ご', 'go'],
  ['6', 'ろく', 'roku'], ['7', 'なな / しち', 'nana / shichi'], ['8', 'はち', 'hachi'], ['9', 'きゅう', 'kyuu'], ['10', 'じゅう', 'juu'],
]

const baris = (e) => `*${e[1]}* (${e[2]})\n   ${e[3]}`

const jepang = async (s, m) => {
  const q = m.args.join(' ').trim().toLowerCase()
  if (!q) {
    return m.balas(`🗾 *KAMUS JEPANG MINI*\n\n▸ ${P}jepang terima kasih\n▸ ${P}jepang halo\n▸ ${P}jepang acak — frasa acak\n▸ ${P}jepang angka — angka 1-10\n▸ ${P}kana <nama> — ubah ke huruf Jepang\n\nCari dengan kata Indonesia atau romaji. Berisi ${kamus.length} frasa dan kata umum.`)
  }
  if (q === 'acak') return m.balas(`🗾 *FRASA ACAK*\n\n${baris(acak(kamus))}`)
  if (q === 'angka') return m.balas(`🔢 *ANGKA JEPANG*\n\n${angka.map((a) => `${a[0]}. ${a[1]} (${a[2]})`).join('\n')}`)

  const tepat = kamus.filter((e) => e[0].split('|').includes(q) || e[2] === q)
  const mirip = kamus.filter((e) => !tepat.includes(e) && (e[0].includes(q) || e[2].includes(q) || e[3].toLowerCase().includes(q)))
  const hasil = [...tepat, ...mirip].slice(0, 5)
  if (!hasil.length) return m.balas(`Kata "${q}" tidak ada di kamus mini.\nCoba kata lain, atau ${P}jepang acak.`)
  await m.balas(`🗾 *"${q}"*\n\n${hasil.map(baris).join('\n\n')}`)
}

export default [
  { name: 'kana', cat: 'fun', desc: 'Ubah romaji jadi hiragana dan katakana (.kana hoshino)', run: kana },
  { name: 'jepang', cat: 'fun', desc: 'Kamus frasa Jepang mini (.jepang terima kasih, .jepang acak, .jepang angka)', run: jepang },
]