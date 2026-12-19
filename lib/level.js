import { getUser, simpanDB } from './db.js'
import { rand } from './util.js'

const JEDA = 5000 // jeda minimal antar pemberian XP per orang
const terakhir = new Map()

export const xpUntuk = (lv) => 50 * lv * lv
export const levelDari = (xp) => Math.floor(Math.sqrt(xp / 50))

export const pangkat = (lv) => {
  if (lv < 1) return '🌱Murid Baru'
  if (lv < 5) return '🎒Murid Pindahan'
  if (lv < 10) return '📚Anggota Perpustakaan'
  if (lv < 15) return '🎯Anggota Klub'
  if (lv < 20) return '🏫Murid Kivotos'
  if (lv < 30) return '🎖️Wakil Ketua Osis'
  if (lv < 40) return '✨Ketua Osis'
  if (lv < 50) return '💙Anggota Schale'
  if (lv < 70) return '🎓Sensei Muda'
  if (lv < 85) return '🧢Sensei'
return '👑Sensei Legendaris'
}

// Dipanggil setelah sebuah perintah berhasil dijalankan
export async function tambahXP(sock, m, cmd) {
  try {
    if (cmd?.cat === 'owner') return
    const sekarang = Date.now()
    if (sekarang - (terakhir.get(m.sender) || 0) < JEDA) return
    terakhir.set(m.sender, sekarang)

    const u = getUser(m.sender, m.nama)
    u.xp = (u.xp || 0) + rand(5, 15)
    const baru = levelDari(u.xp)
    const lama = u.level || 0

    if (baru > lama) {
      u.level = baru
      const hadiah = baru * 10
      u.poin += hadiah
      simpanDB()
      await sock.sendMessage(m.chat, {
        text:
          `🎉 *Maneh naek level*\n\n*${m.nama}* naik ke level *${baru}*\n` +
          `Pangkat: ${pangkat(baru)}\n🎁 Hadiah: +${hadiah} poin`,
      })
    } else {
      simpanDB()
    }
  } catch {}
}