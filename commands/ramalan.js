import { hash } from '../lib/util.js'

const bintang = (n) => '⭐'.repeat(n) + '▫️'.repeat(5 - n)

const kataRejeki = ['Lagi seret, hemat dulu ya.', 'Biasa saja, jangan boros.', 'Cukup lancar hari ini.', 'Ada rezeki tak terduga.', 'Rezeki deras, tapi tetap ditabung!']
const kataCinta = ['Fokus ke diri sendiri dulu.', 'Sabar, jangan gegabah.', 'Obrolan hangat menantimu.', 'Ada yang diam-diam perhatian.', 'Suasana hati sedang manis!']
const kataSemangat = ['Hari yang berat, pelan-pelan saja.', 'Butuh istirahat lebih.', 'Energi cukup stabil.', 'Produktif dan fokus.', 'Penuh semangat, tancap gas!']

export default {
  name: 'ramalan',
  cat: 'fun',
  desc: 'Ramalan harian (.ramalan atau .ramalan Riz), hanya hiburan',
  run: async (s, m) => {
    const nama = m.args.join(' ').trim() || m.nama
    const hari = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric' })
    const nilai = (kunci) => (hash(`${nama}|${hari}|${kunci}`) % 5) + 1
    const r = nilai('rejeki')
    const c = nilai('cinta')
    const e = nilai('semangat')
    await m.balas(
      `🔮 *RAMALAN ${nama.toUpperCase()}*\n_${hari}_\n\n` +
        `💰 Rejeki ${bintang(r)}\n${kataRejeki[r - 1]}\n\n` +
        `💞 Cinta ${bintang(c)}\n${kataCinta[c - 1]}\n\n` +
        `⚡ Semangat ${bintang(e)}\n${kataSemangat[e - 1]}\n\n` +
        `_Hanya hiburan, jangan dianggap serius ya._`
    )
  },
}