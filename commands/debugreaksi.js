export default {
  name: 'debugreaksi',
  cat: 'owner',
  desc: 'Sementara: catat format pesan reaksi (hapus setelah selesai)',
  run: async (sock, m) => m.balas('Perekam reaksi aktif. Beri reaksi stiker, lalu lihat log di Termux.'),
  onSemua: async (sock, m) => {
    try {
      const msg = m.raw?.message || {}
      const j = JSON.stringify(msg)
      if (/reaction/i.test(j)) console.log('[REAKSI]', j.slice(0, 1500))
    } catch {}
    return false
  },
}
