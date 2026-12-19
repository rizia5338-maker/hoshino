import fs from 'fs'

const FILE = new URL('../media/dongo.webp', import.meta.url).pathname
const jeda = new Map() // chat -> waktu stiker terakhir

// Kirim stiker sebagai balasan (reply) ke pesan jawaban yang salah
export async function stikerSalah(sock, m, detik = 3) {
  if (!fs.existsSync(FILE)) return false
  if (Date.now() - (jeda.get(m.chat) || 0) < detik * 1000) return false
  jeda.set(m.chat, Date.now())
  try {
    await sock.sendMessage(m.chat, { sticker: fs.readFileSync(FILE) }, { quoted: m.raw })
    return true
  } catch (e) {
    console.error('stiker salah gagal:', e.message)
    return false
  }
}
