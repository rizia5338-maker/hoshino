import { config } from '../config.js'

const P = config.prefix
const MAKS_OPSI = 8
const MENIT_OTOMATIS = 60
const polls = new Map() // chat -> polling

const sama = (a = [], b = []) => a.some((x) => b.includes(x))

const hitung = (p) => {
  const jml = p.opsi.map(() => 0)
  for (const v of p.suara) jml[v.idx]++
  return jml
}

const tampil = (p) => {
  const jml = hitung(p)
  const total = p.suara.length
  const baris = p.opsi.map((o, i) => {
    const persen = total ? Math.round((jml[i] / total) * 100) : 0
    const penuh = Math.round(persen / 10)
    return `${i + 1}. ${o}\n    ${'█'.repeat(penuh)}${'░'.repeat(10 - penuh)} ${jml[i]} suara (${persen}%)`
  })
  return `❓ *${p.tanya}*\n\n${baris.join('\n')}\n\n👥 Total suara: ${total}`
}

const tutup = async (sock, p, catatan = '') => {
  clearTimeout(p.timer)
  polls.delete(p.chat)
  await sock.sendMessage(p.chat, { text: `🏁 *POLLING DITUTUP*${catatan}\n\n${tampil(p)}` }).catch(() => {})
}

const bantuan =
  `📊 *POLLING*\n\n` +
  `▸ ${P}polling Pertanyaan | opsi 1 | opsi 2\n   (2-${MAKS_OPSI} opsi, dipisah tanda |)\n` +
  `▸ ${P}polling <nomor> — vote (boleh diganti)\n` +
  `▸ ${P}polling hasil — lihat hasil sementara\n` +
  `▸ ${P}polling tutup — tutup polling (pembuat)\n\n` +
  `Contoh:\n${P}polling Makan apa? | bakso | soto | nasi goreng\n\n` +
  `Polling otomatis ditutup setelah ${MENIT_OTOMATIS} menit.`

export default {
  name: 'polling',
  cat: 'group',
  desc: 'Buat polling di grup (.polling Makan apa? | bakso | soto), vote dengan .polling 1',
  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('Polling dibuat di grup.')
    const p = polls.get(m.chat)
    const sub = (m.args[0] || '').toLowerCase()

    if (!m.args.length) return m.balas(p ? `${tampil(p)}\n\nVote: ${P}polling <nomor>` : bantuan)

    if (sub === 'hasil' || sub === 'info') {
      if (!p) return m.balas('Tidak ada polling yang berjalan.')
      return m.balas(`📊 *HASIL SEMENTARA*\n\n${tampil(p)}`)
    }

    if (sub === 'tutup' || sub === 'stop') {
      if (!p) return m.balas('Tidak ada polling yang berjalan.')
      if (!sama(p.pembuat, m.ids) && !m.isOwner) return m.balas('⛔ Hanya pembuat polling atau owner yang bisa menutupnya.')
      return tutup(sock, p)
    }

    // Vote: hanya satu angka
    if (m.args.length === 1 && /^\d+$/.test(sub)) {
      if (!p) return m.balas(`Tidak ada polling yang berjalan. Buat dengan ${P}polling Pertanyaan | opsi 1 | opsi 2`)
      const n = parseInt(sub, 10)
      if (n < 1 || n > p.opsi.length) return m.balas(`Pilih nomor 1-${p.opsi.length}.`)
      const sudah = p.suara.find((v) => sama(v.ids, m.ids))
      if (sudah) sudah.idx = n - 1
      else p.suara.push({ ids: m.ids || [], idx: n - 1 })
      await m.react('🗳️')
      return
    }

    // Buat polling baru
    if (p) return m.balas(`Masih ada polling yang berjalan:\n\n${tampil(p)}\n\nVote: ${P}polling <nomor>\nTutup: ${P}polling tutup`)

    const bagian = m.args.join(' ').split('|').map((x) => x.trim()).filter(Boolean)
    const [tanya, ...opsi] = bagian
    if (!tanya || opsi.length < 2) return m.balas(`Butuh pertanyaan dan minimal 2 opsi.\nContoh: ${P}polling Makan apa? | bakso | soto`)
    if (opsi.length > MAKS_OPSI) return m.balas(`Maksimal ${MAKS_OPSI} opsi.`)
    if (tanya.length > 150 || opsi.some((o) => o.length > 60)) return m.balas('Pertanyaan maksimal 150 karakter dan tiap opsi maksimal 60 karakter.')

    const baru = { chat: m.chat, tanya, opsi, suara: [], pembuat: m.ids || [], timer: null }
    baru.timer = setTimeout(() => {
      if (polls.get(m.chat) === baru) tutup(sock, baru, ` (otomatis setelah ${MENIT_OTOMATIS} menit)`)
    }, MENIT_OTOMATIS * 60 * 1000)
    polls.set(m.chat, baru)

    await m.balas(
      `📊 *POLLING BARU*\n\n${tampil(baru)}\n\n` +
        `🗳️ Vote: *${P}polling <nomor>*\n📈 Hasil: *${P}polling hasil*\n🏁 Tutup: *${P}polling tutup* (pembuat)`
    )
  },
}