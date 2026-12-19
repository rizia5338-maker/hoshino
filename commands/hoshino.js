import { db, getUser, simpanDB } from '../lib/db.js'
import { aktif } from '../lib/vip.js'
import { config } from '../config.js'

const P = config.prefix
const MODEL = process.env.AI_MODEL || 'openrouter/free'
const URL_AI = process.env.AI_URL || 'https://openrouter.ai/api/v1/chat/completions'

// Jatah gratis OpenRouter: 20 permintaan per menit dan 50 per hari untuk seluruh akun
const BATAS_HARIAN = 5 // per orang per hari (owner tanpa batas pribadi)
const BATAS_VIP = 10
const BATAS_GLOBAL = 45 // total per hari untuk semua orang, disisakan sedikit dari 50
const BATAS_PER_MENIT = 15
const JEDA = 10000 // jeda antar pesan per orang
const MAKS_PESAN = 500
const MAKS_RIWAYAT = 12 // jumlah pesan yang diingat (6 putaran)
const IDLE = 30 * 60 * 1000 // ingatan dihapus kalau 30 menit tidak aktif
const JEDA_KUOTA = 60 * 1000

const PERSONA = [
  'Kamu adalah Hoshino, tokoh yang bersifat tsundere.',
  'Kamu memanggil lawan bicara "Sensei".',
  'Jawab dalam bahasa Indonesia dan ada sedikit jepang latin, singkat saja (maksimal 3 sampai 4 kalimat). Boleh memakai emoji secukupnya.',
  'Kalau ditanya, kamu adalah AI yang berperan sebagai Hoshino Takanashi',
  'kamu merespons sama dengan hoshino takanasj di blue achive'
].join('\n')

const riwayat = new Map() // kunci -> { pesan: [], waktu }
const terakhir = new Map() // kunci -> waktu pesan terakhir
const sedang = new Set() // kunci yang sedang menunggu jawaban AI
const balasan = new Map() // id pesan Hoshino -> kunci (untuk melanjutkan obrolan lewat reply)
const jendela = [] // waktu panggilan AI dalam 1 menit terakhir
let jedaGlobalSampai = 0

const kunciUser = (m) => `${m.chat}|${(m.ids || [])[0] || m.sender}`
const hariWIB = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
const hariUTC = () => new Date().toISOString().slice(0, 10)

// Hitungan harian bersama (reset tengah malam UTC, sesuai OpenRouter)
const jatahGlobal = () => {
  const g = (db.settings.hoshinoGlobal ||= { tgl: '', n: 0 })
  if (g.tgl !== hariUTC()) {
    g.tgl = hariUTC()
    g.n = 0
  }
  return g
}

const penuhPerMenit = () => {
  const s = Date.now()
  while (jendela.length && s - jendela[0] > 60000) jendela.shift()
  return jendela.length >= BATAS_PER_MENIT
}

class GagalAI extends Error {
  constructor(jenis, pesan) {
    super(pesan)
    this.jenis = jenis
  }
}

const pesanError = (j) => (typeof j?.error === 'string' ? j.error : j?.error?.message) || ''

const panggil = async (messages) => {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45000)
  try {
    const r = await fetch(URL_AI, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.ai.key}`,
        'X-Title': 'Hoshino WhatsApp Bot',
      },
      body: JSON.stringify({ model: MODEL, messages }),
    })
    const j = await r.json().catch(() => ({}))

    if (r.status === 401 || r.status === 403) throw new GagalAI('kunci', pesanError(j) || `HTTP ${r.status}`)
    if (r.status === 402) throw new GagalAI('kredit', pesanError(j) || 'perlu kredit')
    if (r.status === 404) throw new GagalAI('model', pesanError(j) || 'model tidak ditemukan')
    if (r.status === 429) throw new GagalAI('kuota', pesanError(j) || 'kuota habis')
    if (!r.ok) throw new GagalAI('umum', pesanError(j) || `HTTP ${r.status}`)
    if (j?.error) throw new GagalAI('umum', pesanError(j) || 'balasan error')

    let teks = j?.choices?.[0]?.message?.content
    if (Array.isArray(teks)) teks = teks.map((x) => x?.text || '').join('')
    // Buang bagian "berpikir" yang kadang ikut dikirim sebagian model
    return String(teks || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
  } finally {
    clearTimeout(timer)
  }
}

const bantuan =
  `😴 *HOSHINO*\n\n` +
  `Ngobrol dengan Hoshino, AI yang santai dan suka tidur siang.\n\n` +
  `▸ ${P}hoshino <pesanmu>\n▸ Balas pesan Hoshino dengan teks biasa untuk melanjutkan\n▸ ${P}hoshino reset — hapus ingatan obrolan\n▸ ${P}hoshino jatah — lihat sisa jatah\n\n` +
  `Contoh: ${P}hoshino halo, lagi apa?\n\n` +
  `⚠️ Jangan kirim data pribadi. Obrolan diproses layanan AI gratis pihak ketiga, dan Hoshino hanyalah AI.`

const bicara = async (sock, m, teks) => {
  if (!teks) return m.balas(bantuan)
  if (teks.length > MAKS_PESAN) return m.balas(`Pesannya kepanjangan, Sensei... maksimal ${MAKS_PESAN} karakter ya. 😴`)

  const kunci = kunciUser(m)
  const u = getUser(m.sender, m.nama)

  const tunggu = (terakhir.get(kunci) || 0) + JEDA - Date.now()
  if (!m.isOwner && tunggu > 0) return m.balas(`😴 Pelan-pelan, Sensei... tunggu ${Math.ceil(tunggu / 1000)} detik lagi.`)
  if (sedang.has(kunci)) return m.balas('😴 Sebentar ya, Hoshino masih mikir jawaban yang tadi...')

  if (Date.now() < jedaGlobalSampai) {
    return m.balas(`😴 Hoshino lagi kehabisan tenaga. Coba lagi ${Math.ceil((jedaGlobalSampai - Date.now()) / 1000)} detik lagi ya, Sensei.`)
  }

  // Jatah harian bersama (supaya tidak melebihi batas gratis OpenRouter)
  const g = jatahGlobal()
  if (g.n >= BATAS_GLOBAL) return m.balas('😴 Jatah AI gratis hari ini sudah habis, Sensei. Hoshino bisa ngobrol lagi sekitar jam 07.00 WIB besok.')
  if (penuhPerMenit()) return m.balas('😴 Lagi banyak yang ngobrol, Sensei. Tunggu sebentar ya.')

  // Jatah harian pribadi
  const hari = hariWIB()
  if (u.hoshino?.tgl !== hari) u.hoshino = { tgl: hari, n: 0 }
  const batas = aktif(u) ? BATAS_VIP : BATAS_HARIAN
  if (!m.isOwner && u.hoshino.n >= batas) {
    return m.balas(`😴 Jatah ngobrolmu hari ini habis (${batas} pesan). Besok lanjut lagi ya, Sensei.${aktif(u) ? '' : `\n_VIP mendapat ${BATAS_VIP} pesan per hari. Lihat ${P}shop_`}`)
  }

  let ing = riwayat.get(kunci)
  if (!ing || Date.now() - ing.waktu > IDLE) ing = { pesan: [], waktu: Date.now() }

  terakhir.set(kunci, Date.now())
  sedang.add(kunci)
  sock.sendPresenceUpdate('composing', m.chat).catch(() => {})

  // Permintaan yang gagal pun dihitung oleh OpenRouter, jadi dihitung sebelum memanggil
  g.n++
  jendela.push(Date.now())
  simpanDB()

  try {
    const pesanBaru = { role: 'user', content: `${m.nama}: ${teks}` }
    const jawab = await panggil([{ role: 'system', content: PERSONA }, ...ing.pesan, pesanBaru])
    if (!jawab) return await m.balas('😴 ...Hoshino malah bengong, Sensei. Coba pakai kalimat lain ya.')

    ing.pesan.push(pesanBaru, { role: 'assistant', content: jawab })
    if (ing.pesan.length > MAKS_RIWAYAT) ing.pesan.splice(0, ing.pesan.length - MAKS_RIWAYAT)
    ing.waktu = Date.now()
    riwayat.set(kunci, ing)
    if (riwayat.size > 300) riwayat.delete(riwayat.keys().next().value)

    u.hoshino.n++
    simpanDB()

    const kirim = await m.balas(`😴 *Hoshino*\n${jawab.slice(0, 1500)}`)
    if (kirim?.key?.id) {
      balasan.set(kirim.key.id, kunci)
      if (balasan.size > 500) balasan.delete(balasan.keys().next().value)
    }
  } catch (e) {
    console.log(`✖ hoshino (${e.jenis || 'umum'}): ${e.message}`)
    if (e.jenis === 'kuota') {
      jedaGlobalSampai = Date.now() + JEDA_KUOTA
      await m.balas('😴 Hoshino lagi kehabisan tenaga (batas AI gratis sedang penuh). Coba lagi sebentar lagi ya, Sensei.')
    } else if (e.jenis === 'kunci') {
      await m.balas('⚠️ API key ditolak atau tidak valid. Owner perlu memeriksa AI_KEY.')
    } else if (e.jenis === 'kredit') {
      await m.balas('⚠️ Akun OpenRouter meminta kredit untuk permintaan ini. Owner perlu memeriksa akunnya.')
    } else if (e.jenis === 'model') {
      await m.balas('⚠️ Model AI tidak ditemukan. Owner perlu memeriksa AI_MODEL (bawaan: openrouter/free).')
    } else if (e.name === 'AbortError') {
      await m.balas('😴 Hoshino ketiduran di tengah jalan... coba lagi ya, Sensei.')
    } else {
      await m.balas('😴 Hoshino lagi error, Sensei. Coba lagi sebentar lagi.')
    }
  } finally {
    sedang.delete(kunci)
  }
}

const jalankan = async (sock, m) => {
  if (!config.ai.aktif) return m.balas('Hoshino belum aktif: API key belum diisi.')
  const sub = (m.args[0] || '').toLowerCase()

  if (sub === 'reset' || sub === 'lupakan') {
    riwayat.delete(kunciUser(m))
    return m.balas('😴 Oke, Hoshino sudah lupa obrolan tadi. Mulai dari awal ya, Sensei.')
  }

  if (sub === 'jatah') {
    const u = getUser(m.sender, m.nama)
    if (u.hoshino?.tgl !== hariWIB()) u.hoshino = { tgl: hariWIB(), n: 0 }
    const batas = aktif(u) ? BATAS_VIP : BATAS_HARIAN
    const g = jatahGlobal()
    return m.balas(
      `😴 *JATAH HOSHINO*\n\n👤 Jatahmu hari ini: ${m.isOwner ? 'tanpa batas (owner)' : `${Math.max(0, batas - u.hoshino.n)}/${batas} pesan`}\n` +
        `🌐 Jatah AI gratis bersama: ${Math.max(0, BATAS_GLOBAL - g.n)}/${BATAS_GLOBAL} (reset sekitar jam 07.00 WIB)`
    )
  }

  await bicara(sock, m, m.args.join(' ').trim())
}

export default [
  {
    name: 'hoshino',
    cat: 'fun',
    desc: 'Ngobrol dengan Hoshino (AI), balas pesannya untuk melanjutkan (.hoshino halo)',
    run: jalankan,

    // Melanjutkan obrolan lewat reply ke pesan Hoshino (tanpa titik)
    onMessage: async (sock, m) => {
      if (!config.ai.aktif) return false
      const id = m.raw.message?.extendedTextMessage?.contextInfo?.stanzaId
      if (!id || balasan.get(id) !== kunciUser(m)) return false
      await bicara(sock, m, m.teks.trim())
      return true
    },
  },
  { name: 'chat', hidden: true, cat: 'fun', desc: 'Sama seperti .hoshino', run: jalankan },
]