import { PESAN_SALAH } from './gametimer.js'

// Hapus semua selain huruf/angka, jadi "Gado-Gado" = "gado gado" = "gadogado"
export const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '')

// longgar = true: jawaban boleh berada di dalam kalimat (variasi minimal 4 huruf)
export const cocok = (teks, daftar, longgar = false) => {
  const n = norm(teks)
  if (!n) return false
  return daftar.some((v) => {
    const x = norm(v)
    return n === x || (longgar && x.length >= 4 && n.includes(x))
  })
}

// Jawaban salah: reaksi ❌ + balasan teks
export const salah = async (sock, m) => {
  await sock.sendMessage(m.chat, { react: { text: '❌', key: m.raw.key } }).catch(() => {})
  await m.balas(PESAN_SALAH)
}