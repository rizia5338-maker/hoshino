const games = new Map()
const MIN = 4
const MAX = 10
const DISKUSI = 60000
const VOTE = 45000
const LOBI = 300000

const acak = (arr) => arr[Math.floor(Math.random() * arr.length)]
const kirim = (sock, chat, text) => sock.sendMessage(chat, { text })
const hidup = (g) => g.players.filter((p) => p.alive)
const daftar = (g) =>
  g.players.map((p, i) => `${p.alive ? '🟢' : '💀'} ${i + 1}. ${p.nama}`).join('\n')
const bingkai = (judul) =>
  `╭───────────────╮\n   ඞ  ${judul}\n╰───────────────╯`

function bersihkan(chat) {
  const g = games.get(chat)
  if (g) clearTimeout(g.timer)
  games.delete(chat)
}

async function cekMenang(sock, chat) {
  const g = games.get(chat)
  if (!g) return true
  const imp = hidup(g).filter((p) => p.role === 'impostor')
  const crew = hidup(g).length - imp.length
  const namaImp = g.players.filter((p) => p.role === 'impostor').map((p) => p.nama).join(', ')

  if (imp.length === 0) {
    await kirim(sock, chat, `${bingkai('CREWMATE MENANG')}\nSemua impostor berhasil dikeluarkan! 🎉\n\nImpostor: ${namaImp}`)
    bersihkan(chat)
    return true
  }
  if (imp.length >= crew) {
    await kirim(sock, chat, `${bingkai('IMPOSTOR MENANG')}\nCrewmate kalah jumlah... 😈\n\nImpostor: ${namaImp}`)
    bersihkan(chat)
    return true
  }
  return false
}

async function mulaiRonde(sock, chat) {
  const g = games.get(chat)
  if (!g) return
  g.fase = 'diskusi'
  g.votes = new Map()
  await kirim(
    sock, chat,
    `${bingkai(`RONDE ${g.ronde}`)}\n${daftar(g)}\n\n💬 Diskusi ${DISKUSI / 1000} detik.\nCari siapa impostornya!\n(Host bisa ketik .impostor voting untuk langsung voting)`
  )
  g.timer = setTimeout(() => mulaiVote(sock, chat).catch(console.error), DISKUSI)
}

async function mulaiVote(sock, chat) {
  const g = games.get(chat)
  if (!g || g.fase !== 'diskusi') return
  clearTimeout(g.timer)
  g.fase = 'vote'
  g.votes = new Map()
  await kirim(
    sock, chat,
    `${bingkai('VOTING')}\n${daftar(g)}\n\n🗳️ Ketik:\n.impostor vote <nomor>\n.impostor vote skip\n\nWaktu ${VOTE / 1000} detik.`
  )
  g.timer = setTimeout(() => hitung(sock, chat).catch(console.error), VOTE)
}

async function hitung(sock, chat) {
  const g = games.get(chat)
  if (!g || g.fase !== 'vote') return
  clearTimeout(g.timer)
  g.fase = 'hasil'

  const cnt = new Map()
  for (const v of g.votes.values()) cnt.set(v, (cnt.get(v) || 0) + 1)

  let top = -1, topN = 0, seri = false
  for (const [k, n] of cnt) {
    if (n > topN) { top = k; topN = n; seri = false }
    else if (n === topN) seri = true
  }

  let teks = `${bingkai('HASIL VOTING')}\n`
  teks += cnt.size
    ? [...cnt].map(([k, n]) => `${k === 0 ? '⏭️ Skip' : g.players[k - 1].nama}: ${n} suara`).join('\n')
    : 'Tidak ada yang memilih.'

  if (!cnt.size || seri || top === 0) {
    teks += '\n\n⚖️ Tidak ada yang dikeluarkan.'
  } else {
    const p = g.players[top - 1]
    p.alive = false
    teks += `\n\n🚀 *${p.nama}* dikeluarkan...\n` +
      (p.role === 'impostor' ? 'ඞ Dia *ADALAH* Impostor!' : '😔 Dia *BUKAN* Impostor.')
  }
  await kirim(sock, chat, teks)

  if (await cekMenang(sock, chat)) return
  g.ronde++
  await mulaiRonde(sock, chat)
}

export default {
  name: 'impostor',
  run: async (sock, m) => {
    if (!m.isGroup) return m.balas('ඞ Game ini hanya bisa dimainkan di grup.')

    const chat = m.chat
    const sub = (m.args[0] || '').toLowerCase()
    let g = games.get(chat)

    // ----- Buka lobi -----
    if (!sub) {
      if (g) {
        return kirim(sock, chat, `${bingkai('IMPOSTOR')}\nGame sedang ${g.fase === 'lobi' ? 'membuka lobi' : 'berjalan'}.\n\n${daftar(g)}`)
      }
      g = {
        host: m.sender,
        fase: 'lobi',
        ronde: 1,
        votes: new Map(),
        players: [{ id: m.sender, pm: m.pmJid, nama: m.nama, alive: true, role: 'crew' }],
      }
      g.timer = setTimeout(() => {
        if (games.get(chat) === g && g.fase === 'lobi') {
          bersihkan(chat)
          kirim(sock, chat, '⌛ Lobi impostor ditutup karena tidak ada yang memulai.').catch(() => {})
        }
      }, LOBI)
      games.set(chat, g)
      return kirim(
        sock, chat,
        `${bingkai('LOBI IMPOSTOR')}\nHost: ${m.nama}\n\n👥 Pemain (1/${MAX}):\n${daftar(g)}\n\nKetik *.impostor join* untuk ikut.\nMinimal ${MIN} pemain, host ketik *.impostor mulai*.`
      )
    }

    if (!g) return m.balas('Belum ada game. Ketik .impostor untuk membuka lobi.')

    // ----- Join -----
    if (sub === 'join') {
      if (g.fase !== 'lobi') return m.balas('Game sudah dimulai.')
      if (g.players.some((p) => p.id === m.sender)) return m.balas('Kamu sudah ikut.')
      if (g.players.length >= MAX) return m.balas('Lobi penuh.')
      g.players.push({ id: m.sender, pm: m.pmJid, nama: m.nama, alive: true, role: 'crew' })
      return kirim(sock, chat, `✅ ${m.nama} bergabung (${g.players.length}/${MAX})\n\n${daftar(g)}`)
    }

    // ----- Batal -----
    if (sub === 'batal') {
      if (m.sender !== g.host && !m.isOwner) return m.balas('Hanya host yang bisa membatalkan.')
      bersihkan(chat)
      return kirim(sock, chat, '🛑 Game impostor dibatalkan.')
    }

    // ----- Mulai -----
    if (sub === 'mulai') {
      if (g.fase !== 'lobi') return m.balas('Game sudah berjalan.')
      if (m.sender !== g.host && !m.isOwner) return m.balas('Hanya host yang bisa memulai.')
      if (g.players.length < MIN) return m.balas(`Butuh minimal ${MIN} pemain (sekarang ${g.players.length}).`)

      clearTimeout(g.timer)
      const jumlahImp = g.players.length >= 7 ? 2 : 1
      const acakan = [...g.players].sort(() => Math.random() - 0.5)
      acakan.slice(0, jumlahImp).forEach((p) => (p.role = 'impostor'))
      const timImp = g.players.filter((p) => p.role === 'impostor')

      const gagal = []
      for (const p of g.players) {
        const teks =
          p.role === 'impostor'
            ? `ඞ Kamu adalah *IMPOSTOR*!\nJangan sampai ketahuan.` +
              (timImp.length > 1 ? `\nPartnermu: ${timImp.filter((x) => x !== p).map((x) => x.nama).join(', ')}` : '')
            : `😇 Kamu adalah *CREWMATE*.\nCari siapa impostornya!`
        try {
          await sock.sendMessage(p.pm, { text: teks })
        } catch {
          gagal.push(p.nama)
        }
      }

      await kirim(
        sock, chat,
        `${bingkai('GAME DIMULAI')}\nPemain: ${g.players.length}\nImpostor: ${jumlahImp}\n\nPeran sudah dikirim lewat chat pribadi.` +
          (gagal.length ? `\n\n⚠️ Gagal kirim peran ke: ${gagal.join(', ')}.\nChat bot dulu (kirim pesan apa saja), lalu minta host .impostor batal dan ulangi.` : '')
      )
      return mulaiRonde(sock, chat)
    }

    // ----- Voting langsung (host) -----
    if (sub === 'voting') {
      if (g.fase !== 'diskusi') return m.balas('Sekarang bukan fase diskusi.')
      if (m.sender !== g.host && !m.isOwner) return m.balas('Hanya host yang bisa.')
      return mulaiVote(sock, chat)
    }

    // ----- Vote -----
    if (sub === 'vote') {
      if (g.fase !== 'vote') return m.balas('Belum waktunya voting.')
      const pemain = g.players.find((p) => p.id === m.sender)
      if (!pemain || !pemain.alive) return m.balas('Kamu tidak bisa voting.')

      const arg = (m.args[1] || '').toLowerCase()
      let pilihan
      if (arg === 'skip') pilihan = 0
      else {
        const n = parseInt(arg)
        const target = g.players[n - 1]
        if (!n || !target || !target.alive) return m.balas('Nomor tidak valid. Contoh: .impostor vote 2')
        if (target.id === m.sender) return m.balas('Tidak bisa memilih diri sendiri.')
        pilihan = n
      }
      g.votes.set(m.sender, pilihan)
      await m.react('🗳️')
      if (g.votes.size >= hidup(g).length) return hitung(sock, chat)
      return
    }

    return m.balas('Sub-perintah: join, mulai, vote <nomor|skip>, voting, batal')
  },
}
