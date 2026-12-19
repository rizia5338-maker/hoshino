export default {
  name: 'myid',
  cat: 'info',
  desc: 'Lihat ID-mu yang dikenali bot (untuk .addowner)',
  run: async (sock, m) => {
    await m.balas(
      `🪪 *ID-MU*\n\n` +
        `${m.ids.map((i) => `• ${i}`).join('\n') || '-'}\n\n` +
        `Status: ${m.isUtama ? '👑 Owner utama' : m.isOwner ? '👑 Owner' : 'Pengguna biasa'}\n\n` +
        `_Owner utama bisa menjadikanmu owner dengan .addowner <salah satu angka di atas>_`
    )
  },
}