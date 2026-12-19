export async function run({ sock, m }) {
  const biodata = {
    nama: 'Alfa',
    umur: '16 Tahun',
    asal: 'Bandung',
    status: 'Pelajar'
  }

  const teks = `
╭───「 *BIODATA SAYA* 」
│
│ 👤 Nama : ${biodata.nama}
│ 🎂 Umur : ${biodata.umur}
│ 📍 Asal : ${biodata.asal}
│ 💬 Status : ${biodata.status}
│
╰───「 *HOSHINO BOT* 」
`.trim()

  await sock.sendMessage(m.chat, {
    text: teks
  }, { quoted: m })
}

export default {
  name: 'biodata',
  command: ['biodata'],
  tags: ['info'],
  description: 'Menampilkan biodata'
}