import { getUser, simpanDB } from '../../lib/db.js'
import { acak, nomorDari } from '../../lib/util.js'
import { config } from '../../config.js'
import { setWaktu, hapusWaktu } from '../../lib/gametimer.js'
import { kataImpostor } from '../../lib/data/impostor.js'

const P = config.prefix
const MIN = 3
const MAKS = 10
const MENIT_AWAL = 3
const MENIT_MAKS = 15
const DETIK_VOTE = 60
const HADIAH_WARGA = 20
const HADIAH_IMPOSTOR = 40
const MENIT_LOBI = 15 // room lobi yang tidak dimulai akan ditutup otomatis

const rooms = new Map() // chat -> room

// ---------- Tampilan ----------
const kotak = (judul, baris) =>
  `╭─〔 ${judul} 〕\n${baris.map((b) => (b === '' ? '│' : `│ ${b}`)).join('\n')}\n╰──────────────`

const daftarBaris = (room, tandaiHost = true) =>
  room.players.map((x, i) => `${i + 1}. ${x.nama}${tandaiHost && x === room.host ? ' 👑' : ''}`)

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const kunci = (room, tahap) => `impostor:${room.chat}:${tahap}`
const hapusSemuaWaktu = (room) => ['lobi', 'diskusi', 'vote'].forEach((t) => hapusWaktu(kunci(room, t)))
const hapusRoom = (room) => {
  hapusSemuaWaktu(room)
  rooms.delete(room.chat)
}
const cariPemain = (room, m) => room.players.find((x) => sama(x.ids, m.ids))
const roomDariPemain = (m) => [...rooms.values()].find((r) => r.players.some((x) => sama(x.ids, m.ids)))
const adalahHost = (room, m) => m.isOwner || sama(room.host.ids, m.ids)
const kirim = (sock, room, text, mention = false) =>
  sock
    .sendMessage(room.chat, mention ? { text, mentions: room.players.map((x) => x.jid) } : { text })
    .catch(() => {})
const jeda = (ms) => new Promise((r) => setTimeout(r, ms))

const buatPemain = (room, m) => {
  let nama = m.nama
  let n = 2
  while (room.players.some((x) => x.nama === nama)) nama = `${m.nama} (${n++})`
  return { jid: m.sender, pm: m.pmJid || m.sender, ids: m.ids || [], nama, vote: null }
}

// ---------- Tahap vote ----------
const mulaiVote = async (sock, room) => {
  if (room.state !== 'diskusi') return
  hapusWaktu(kunci(room, 'diskusi'))
  room.state = 'vote'

  await kirim(
    sock,
    room,
    kotak('🗳️ WAKTU VOTE', [
      'Siapa impostornya?',
      '',
      ...daftarBaris(room, false),
      '',
      `Ketik *${P}vote <nomor>*`,
      `Boleh di grup atau lewat PM ke bot`,
      `(PM = suaramu rahasia)`,
      '',
      `⏱️ Waktu: ${DETIK_VOTE} detik`,
      'Suara boleh diganti sebelum waktu habis.',
    ]),
    true
  )
  for (const x of room.players) {
    sock
      .sendMessage(x.pm, {
        text: kotak('🗳️ VOTE IMPOSTOR', [...daftarBaris(room, false), '', `Balas di sini: *${P}vote <nomor>*`]),
      })
      .catch(() => {})
  }

  setWaktu(
    kunci(room, 'vote'),
    DETIK_VOTE,
    () => hitung(sock, room),
    (sisa) => {
      if (room.state === 'vote') kirim(sock, room, `⏳ Waktu vote tersisa ${sisa} detik!`)
    }
  )
}

// ---------- Hasil ----------
const hitung = async (sock, room) => {
  if (room.state !== 'vote') return
  room.state = 'selesai'
  hapusSemuaWaktu(room)

  const jumlah = room.players.map(() => 0)
  for (const x of room.players) if (x.vote !== null) jumlah[x.vote]++
  const tertinggi = Math.max(...jumlah)
  const teratas = jumlah.map((n, i) => (n === tertinggi ? i : -1)).filter((i) => i >= 0)
  const imp = room.players[room.impostor]

  let kejadian
  let wargaMenang = false
  if (tertinggi === 0) {
    kejadian = 'Tidak ada yang memberi suara.'
  } else if (teratas.length > 1) {
    kejadian = `Suara seri: ${teratas.map((i) => room.players[i].nama).join(' & ')}. Tidak ada yang tersingkir.`
  } else {
    const t = room.players[teratas[0]]
    wargaMenang = teratas[0] === room.impostor
    kejadian = `*${t.nama}* tersingkir dengan ${tertinggi} suara.`
  }

  const rekap = room.players.map((x, i) => `${x.nama}: ${jumlah[i]} suara`)
  const hadiah = []
  for (const [i, x] of room.players.entries()) {
    const u = getUser(x.jid, x.nama)
    if (wargaMenang && i !== room.impostor) {
      u.poin += HADIAH_WARGA
      hadiah.push(`${x.nama} +${HADIAH_WARGA}`)
    } else if (!wargaMenang && i === room.impostor) {
      u.poin += HADIAH_IMPOSTOR
      hadiah.push(`${x.nama} +${HADIAH_IMPOSTOR}`)
    }
  }
  simpanDB()

  await kirim(
    sock,
    room,
    kotak('📊 HASIL VOTE', [
      ...rekap,
      '',
      kejadian,
      '',
      `😈 Impostor : *${imp.nama}*`,
      `🔑 Kata     : *${room.kata}*`,
      '',
      `🏆 Pemenang : *${wargaMenang ? 'WARGA 🎉' : 'IMPOSTOR 😈'}*`,
      `💰 Poin     : ${hadiah.join(', ') || '-'}`,
    ])
  )
  rooms.delete(room.chat)
}

// ---------- Mulai permainan ----------
const mulaiGame = async (sock, m, room) => {
  const entri = acak(kataImpostor)
  const idxImp = Math.floor(Math.random() * room.players.length)

  const gagal = []
  for (const [i, x] of room.players.entries()) {
    const teks =
      i === idxImp
        ? kotak('🕵️ PERANMU', [
            '😈 *IMPOSTOR*',
            '',
            'Kamu TIDAK tahu kata rahasianya.',
            `💡 Clue: ${entri.clue}`,
            '',
            'Berpura-puralah tahu dan jangan',
            'sampai ketahuan!',
          ])
        : kotak('🕵️ PERANMU', [
            '👤 *WARGA*',
            '',
            `🔑 Kata rahasia: *${entri.kata}*`,
            '',
            'Beri petunjuk halus di grup.',
            'Jangan sebut katanya langsung,',
            'supaya impostor tidak bisa menebak.',
          ])
    try {
      await sock.sendMessage(x.pm, { text: teks })
    } catch {
      gagal.push(x.nama)
    }
    await jeda(500)
  }

  if (gagal.length) {
    return m.balas(
      kotak('⚠️ PM GAGAL TERKIRIM', [
        `Pemain: *${gagal.join(', ')}*`,
        '',
        'Mereka harus kirim pesan apa saja',
        'ke bot lewat chat pribadi dulu.',
        '',
        `Setelah itu host ketik *${P}impostor start* lagi.`,
        '_(Peran diacak ulang, abaikan PM yang sudah masuk.)_',
      ])
    )
  }

  hapusWaktu(kunci(room, 'lobi'))
  room.kata = entri.kata
  room.impostor = idxImp
  room.state = 'diskusi'
  const pembuka = acak(room.players)

  await kirim(
    sock,
    room,
    kotak('🕵️ IMPOSTOR DIMULAI', [
      '📨 Peran sudah dikirim lewat PM.',
      'Cek chat pribadi dengan bot.',
      '',
      '*Pemain*',
      ...daftarBaris(room),
      '',
      `🗣️ Bicara pertama: @${nomorDari(pembuka.jid)}`,
      `⏱️ Diskusi: ${room.menit} menit`,
      '',
      'Beri petunjuk halus tentang kata rahasia.',
      `Host bisa akhiri lebih awal: *${P}diskusiselesai*`,
    ]),
    true
  )

  setWaktu(
    kunci(room, 'diskusi'),
    room.menit * 60,
    () => mulaiVote(sock, room),
    (sisa) => {
      if (room.state === 'diskusi') kirim(sock, room, `⏳ Diskusi tersisa ${sisa} detik!`)
    }
  )
}

// ---------- Bantuan ----------
const bantuan = kotak('🕵️ IMPOSTOR', [
  '*Cara main*',
  '1. Host buat room, pemain bergabung',
  '2. Bot kirim peran lewat PM',
  '3. Diskusi di grup, beri petunjuk halus',
  '4. Vote siapa impostornya',
  '',
  '*Peran*',
  '👤 Warga: dapat kata rahasia',
  '😈 Impostor: hanya dapat clue',
  '',
  '*Perintah room*',
  `▸ ${P}impostor create [menit]`,
  `▸ ${P}impostor join`,
  `▸ ${P}impostor start`,
  `▸ ${P}impostor waktu <menit>`,
  `▸ ${P}impostor info`,
  `▸ ${P}impostor keluar`,
  `▸ ${P}impostor batal`,
  '',
  '*Perintah saat game*',
  `▸ ${P}diskusiselesai`,
  '   host akhiri diskusi, mulai vote',
  `▸ ${P}vote <nomor>`,
  '   pilih impostor (boleh lewat PM)',
  '',
  '*Aturan*',
  `👥 ${MIN}-${MAKS} pemain, 1 impostor`,
  `⏱️ Diskusi 1-${MENIT_MAKS} menit (awal ${MENIT_AWAL}), vote ${DETIK_VOTE} detik`,
  `🏆 Warga menang +${HADIAH_WARGA} poin, impostor menang +${HADIAH_IMPOSTOR}`,
  'Suara seri atau kosong = impostor menang',
])

export default [
  {
    name: 'impostor',
    cat: 'game',
    desc: `Game tebak impostor ${MIN}-${MAKS} pemain, peran dibagi lewat PM (ketik .impostor untuk bantuan)`,
    run: async (sock, m) => {
      const sub = (m.args[0] || '').toLowerCase()
      const room = rooms.get(m.chat)

      if (!sub || sub === 'help') return m.balas(bantuan)

      if (sub === 'create' || sub === 'buat') {
        if (!m.isGroup) return m.balas('Game ini dimainkan di grup. Buat room di grup ya.')
        if (room) return m.balas(`Sudah ada room di grup ini. Ketik ${P}impostor join untuk bergabung.`)
        if (roomDariPemain(m)) return m.balas('Kamu masih tergabung di room lain.')
        let menit = MENIT_AWAL
        if (m.args[1] !== undefined) {
          menit = parseInt(m.args[1], 10)
          if (!menit || menit < 1 || menit > MENIT_MAKS) return m.balas(`Waktu diskusi harus 1-${MENIT_MAKS} menit. Contoh: ${P}impostor create 5`)
        }
        const baru = { chat: m.chat, players: [], state: 'lobi', menit, kata: null, impostor: null, host: null }
        baru.host = buatPemain(baru, m)
        baru.players.push(baru.host)
        rooms.set(m.chat, baru)
        setWaktu(kunci(baru, 'lobi'), MENIT_LOBI * 60, () => {
          if (rooms.get(m.chat) === baru && baru.state === 'lobi') {
            rooms.delete(m.chat)
            kirim(sock, baru, '⌛ Room impostor ditutup karena tidak dimulai.')
          }
        })
        return m.balas(
          kotak('🕵️ ROOM IMPOSTOR DIBUAT', [
            `👑 Host   : ${baru.host.nama}`,
            `⏱️ Diskusi: ${menit} menit`,
            `👥 Pemain : 1/${MAKS}`,
            '',
            `▸ Gabung: *${P}impostor join*`,
            `▸ Mulai : *${P}impostor start*`,
            `   (min ${MIN} pemain, host)`,
          ])
        )
      }

      if (!room) return m.balas(`Tidak ada room di grup ini. Buat dengan ${P}impostor create`)

      if (sub === 'join' || sub === 'gabung') {
        if (room.state !== 'lobi') return m.balas('Game sudah berjalan, tunggu ronde berikutnya.')
        if (cariPemain(room, m)) return m.balas('Kamu sudah ada di room ini.')
        if (roomDariPemain(m)) return m.balas('Kamu masih tergabung di room lain.')
        if (room.players.length >= MAKS) return m.balas(`Room penuh (maks ${MAKS} pemain).`)
        room.players.push(buatPemain(room, m))
        return m.balas(
          kotak(`✅ BERGABUNG (${room.players.length}/${MAKS})`, [
            ...daftarBaris(room),
            '',
            room.players.length >= MIN ? `Siap dimulai: *${P}impostor start*` : `Butuh minimal ${MIN} pemain`,
          ])
        )
      }

      if (sub === 'info' || sub === 'status') {
        const tahap = { lobi: 'Menunggu pemain', diskusi: 'Diskusi', vote: 'Voting', selesai: 'Selesai' }[room.state]
        return m.balas(
          kotak('🕵️ INFO ROOM', [
            `📍 Status : ${tahap}`,
            `⏱️ Diskusi: ${room.menit} menit`,
            `👥 Pemain : ${room.players.length}/${MAKS}`,
            '',
            ...daftarBaris(room),
          ])
        )
      }

      if (sub === 'keluar') {
        if (room.state !== 'lobi') return m.balas('Game sudah berjalan, tidak bisa keluar.')
        const x = cariPemain(room, m)
        if (!x) return m.balas('Kamu tidak ada di room ini.')
        if (x === room.host) return m.balas(`Host tidak bisa keluar. Tutup room dengan ${P}impostor batal.`)
        room.players = room.players.filter((p) => p !== x)
        return m.balas(`👋 ${x.nama} keluar. Pemain ${room.players.length}/${MAKS}`)
      }

      if (sub === 'batal' || sub === 'stop') {
        if (!adalahHost(room, m)) return m.balas('⛔ Hanya host yang bisa menutup room.')
        hapusRoom(room)
        return m.balas('🛑 Room impostor ditutup.')
      }

      if (sub === 'waktu') {
        if (!adalahHost(room, m)) return m.balas('⛔ Hanya host yang bisa mengubah waktu.')
        if (room.state !== 'lobi') return m.balas('Waktu hanya bisa diubah sebelum game dimulai.')
        const menit = parseInt(m.args[1], 10)
        if (!menit || menit < 1 || menit > MENIT_MAKS) return m.balas(`Waktu diskusi harus 1-${MENIT_MAKS} menit. Contoh: ${P}impostor waktu 5`)
        room.menit = menit
        return m.balas(`⏱️ Waktu diskusi diubah jadi ${menit} menit.`)
      }

      if (sub === 'start' || sub === 'mulai') {
        if (!adalahHost(room, m)) return m.balas('⛔ Hanya host yang bisa memulai.')
        if (room.state !== 'lobi') return m.balas('Game sudah berjalan.')
        if (room.players.length < MIN) return m.balas(`Pemain kurang. Minimal ${MIN}, sekarang ${room.players.length}.`)
        await m.balas('📨 Membagikan peran lewat PM...')
        return mulaiGame(sock, m, room)
      }

      return m.balas(bantuan)
    },
  },
  {
    name: 'diskusiselesai',
    hidden: true,
    cat: 'game',
    desc: 'Akhiri diskusi impostor dan mulai vote (host)',
    run: async (sock, m) => {
      if (!m.isGroup) return m.balas('Gunakan perintah ini di grup tempat game berlangsung.')
      const room = rooms.get(m.chat)
      if (!room) return m.balas('Tidak ada game impostor di grup ini.')
      if (room.state !== 'diskusi') return m.balas('Saat ini bukan waktu diskusi.')
      if (!adalahHost(room, m)) return m.balas('⛔ Hanya host yang bisa mengakhiri diskusi.')
      await mulaiVote(sock, room)
    },
  },
  {
    name: 'vote',
    hidden: true,
    cat: 'game',
    desc: 'Pilih siapa impostor (.vote 2), boleh lewat PM ke bot supaya rahasia',
    run: async (sock, m) => {
      const room = m.isGroup ? rooms.get(m.chat) : roomDariPemain(m)
      if (!room) return m.balas('Kamu tidak sedang dalam game impostor.')
      if (room.state !== 'vote') return m.balas('Belum waktunya vote.')
      const x = cariPemain(room, m)
      if (!x) return m.balas('Hanya pemain yang bisa vote.')

      const n = parseInt(m.args[0], 10)
      if (!n || n < 1 || n > room.players.length) {
        return m.balas(kotak('🗳️ PILIH NOMOR', [...daftarBaris(room, false), '', `Contoh: ${P}vote 2`]))
      }
      if (room.players[n - 1] === x) return m.balas('Tidak bisa vote dirimu sendiri.')

      x.vote = n - 1
      const sudah = room.players.filter((p) => p.vote !== null).length

      if (m.isGroup) await m.react('🗳️')
      else await m.balas(`✅ Vote tercatat untuk *${room.players[n - 1].nama}*.\nBoleh diganti sebelum waktu habis.`)

      await kirim(sock, room, `🗳️ ${sudah}/${room.players.length} pemain sudah vote.`)
      if (sudah === room.players.length) await hitung(sock, room)
    },
  },
]