import { acak, nomorDari } from '../../lib/util.js'
import { truth } from '../../lib/data/truth.js'
import { dare } from '../../lib/data/dare.js'

// Soal tambahan opsional
let truth2 = []
let dare2 = []
try { truth2 = (await import('../../lib/data/truth2.js')).truth2 } catch {}
try { dare2 = (await import('../../lib/data/dare2.js')).dare2 } catch {}

const WAKTU_PILIH = 90000 // orang terpilih punya 90 detik untuk memilih
const jeda = (ms) => new Promise((r) => setTimeout(r, ms))

// chat -> { ids: [semua ID orang terpilih], jid, sampai }
const terpilih = new Map()

export default {
  name: 'spin',
  cat: 'game',
  desc: 'Putar botol untuk memilih satu anggota grup, lalu dia memilih truth atau dare',
  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('🍾 .spin hanya bisa dipakai di grup.')

    const meta = await sock.groupMetadata(m.chat)
    const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
    const semuaId = (p) => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(nomorDari)

    // Semua anggota kecuali bot sendiri
    const kandidat = meta.participants.filter((p) => !semuaId(p).some((i) => idBot.includes(i)))
    if (!kandidat.length) return m.balas('Tidak ada anggota yang bisa dipilih.')

    const korban = acak(kandidat)

    await m.balas('🍾 Botol berputar...')
    await jeda(1500)
    await sock.sendMessage(m.chat, { text: '🍾 ...berputar...' })
    await jeda(1500)

    terpilih.set(m.chat, {
      ids: semuaId(korban),
      sampai: Date.now() + WAKTU_PILIH,
    })

    await sock.sendMessage(m.chat, {
      text:
        `🍾 *SPIN*\n\nBotol berhenti di @${nomorDari(korban.id)}!\n\n` +
        `Pilih salah satu dengan membalas:\n▸ *truth*\n▸ *dare*\n\n` +
        `⏱️ Waktu ${WAKTU_PILIH / 1000} detik`,
      mentions: [korban.id],
    })
  },

  // Dipanggil untuk pesan biasa (tanpa titik). Hanya orang terpilih yang direspons.
  onMessage: async (sock, m) => {
    const sesi = terpilih.get(m.chat)
    if (!sesi) return false

    if (Date.now() > sesi.sampai) {
      terpilih.delete(m.chat)
      return false
    }

    const pilihan = m.teks.toLowerCase().trim()
    if (pilihan !== 'truth' && pilihan !== 'dare') return false

    // Cocokkan pengirim dengan orang yang terpilih
    const idPengirim = [...(m.ids || []), nomorDari(m.sender)].filter(Boolean)
    if (!idPengirim.some((i) => sesi.ids.includes(i))) return false

    terpilih.delete(m.chat)
    const soal = pilihan === 'truth' ? acak([...truth, ...truth2]) : acak([...dare, ...dare2])
    const judul = pilihan === 'truth' ? '🫣 TRUTH' : '😈 DARE'

    await m.balas(`${judul} untuk *${m.nama}*\n\n${soal}\n\n_Putar lagi dengan .spin_`)
    return true
  },
}