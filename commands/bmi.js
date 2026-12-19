import { config } from '../config.js'

// Kategori mengikuti klasifikasi WHO untuk populasi Asia-Pasifik
const kategori = (v) => {
  if (v < 18.5) return ['Berat badan kurang', '🔵']
  if (v < 23) return ['Normal', '🟢']
  if (v < 25) return ['Berat badan berlebih (berisiko)', '🟡']
  if (v < 30) return ['Obesitas tingkat I', '🟠']
  return ['Obesitas tingkat II', '🔴']
}

const angka = (s) => Number(String(s || '').replace(',', '.'))

const perintah = async (sock, m) => {
  const tinggi = angka(m.args[0])
  const berat = angka(m.args[1])
  const contoh = `Contoh: ${config.prefix}bmi 170 65\n(tinggi dalam cm, lalu berat dalam kg)`

  if (!m.args[0] || !m.args[1] || Number.isNaN(tinggi) || Number.isNaN(berat)) return m.balas(`⚖️ Isi tinggi dan berat badan.\n${contoh}`)
  if (tinggi < 100 || tinggi > 250) return m.balas(`⚠️ Tinggi harus antara 100 sampai 250 cm.\n${contoh}`)
  if (berat < 20 || berat > 300) return m.balas(`⚠️ Berat harus antara 20 sampai 300 kg.\n${contoh}`)

  const h = tinggi / 100
  const bmi = berat / (h * h)
  const [nama, ikon] = kategori(bmi)
  const bawah = (18.5 * h * h).toFixed(1)
  const atas = (22.9 * h * h).toFixed(1)

  return m.balas(
    `⚖️ *HITUNG BMI*\n\n📏 Tinggi : ${tinggi} cm\n⚖️ Berat  : ${berat} kg\n\n${ikon} BMI *${bmi.toFixed(1)}* — ${nama}\n🎯 Rentang normal untuk tinggimu: ${bawah} – ${atas} kg\n\n_BMI hanya perkiraan kasar dan tidak menggantikan pemeriksaan tenaga kesehatan._`
  )
}

export default [
  { name: 'bmi', cat: 'tools', desc: `Hitung indeks massa tubuh (${config.prefix}bmi <tinggi cm> <berat kg>)`, run: perintah },
  { name: 'imt', cat: 'tools', desc: 'Alias bmi', run: perintah },
]
