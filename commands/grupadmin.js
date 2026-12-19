import { butuhAdmin } from '../lib/grup.js'
import { ambilTarget } from '../lib/target.js'
import { nomorDari } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix

const ubah = (aksi, contoh, hasil) => async (sock, m) => {
  const g = await butuhAdmin(sock, m)
  if (!g) return
  if (!g.isBotAdmin) return m.balas('⚠️ Jadikan bot admin grup dulu supaya bisa mengubah anggota.')
  const t = ambilTarget(m)
  if (!t) return m.balas(`Contoh: ${contoh}\nAtau tag/reply orangnya.`)

  const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
  if (idBot.includes(t.nomor)) return m.balas('Aku tidak bisa melakukan itu pada diriku sendiri.')

  try {
    const r = await sock.groupParticipantsUpdate(m.chat, [t.jid], aksi)
    const status = String(r?.[0]?.status ?? '200')
    if (status !== '200') {
      return m.balas(`Gagal (kode ${status}). Biasanya karena orangnya tidak ada di grup ini, atau dia pembuat grup.`)
    }
    await sock.sendMessage(m.chat, { text: `${hasil} @${t.nomor}`, mentions: [t.jid] })
  } catch (e) {
    await m.balas(`Gagal: ${e.message}`.slice(0, 300))
  }
}

export default [
  {
    name: 'kick',
    cat: 'group',
    desc: `Keluarkan anggota (${P}kick @orang, atau reply pesannya)`,
    run: ubah('remove', `${P}kick @orang`, '🚪 Dikeluarkan:'),
  },
  {
    name: 'promote',
    cat: 'group',
    desc: `Jadikan admin (${P}promote @orang)`,
    run: ubah('promote', `${P}promote @orang`, '⬆️ Sekarang admin:'),
  },
  {
    name: 'demote',
    cat: 'group',
    desc: `Turunkan dari admin (${P}demote @orang)`,
    run: ubah('demote', `${P}demote @orang`, '⬇️ Bukan admin lagi:'),
  },
  {
    name: 'linkgrup',
    cat: 'group',
    desc: 'Ambil link undangan grup (admin)',
    run: async (sock, m) => {
      const g = await butuhAdmin(sock, m)
      if (!g) return
      if (!g.isBotAdmin) return m.balas('⚠️ Jadikan bot admin grup dulu supaya bisa mengambil link.')
      try {
        const kode = await sock.groupInviteCode(m.chat)
        await m.balas(`🔗 *${g.meta.subject}*\nhttps://chat.whatsapp.com/${kode}`)
      } catch (e) {
        await m.balas(`Gagal mengambil link: ${e.message}`.slice(0, 300))
      }
    },
  },
]