export default {
  name: 'infogrup',
  cat: 'group',
  desc: 'Info grup ini',
  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('Perintah ini hanya untuk grup.')
    const g = await sock.groupMetadata(m.chat)
    const dibuat = g.creation ? new Date(g.creation * 1000).toLocaleDateString('id-ID') : '-'
    let t =
      `╭─「 👥 INFO GRUP 」\n` +
      `│ Nama   : ${g.subject}\n` +
      `│ Anggota: ${g.participants.length}\n` +
      `│ Dibuat : ${dibuat}\n` +
      `╰───────────`
    if (g.desc) t += `\n\n📝 ${g.desc}`
    await m.balas(t.slice(0, 3000))
  },
}