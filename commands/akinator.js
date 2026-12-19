import { Aki } from 'aki-api'
import { config } from '../config.js'

const IDLE = 5 * 60 * 1000 // sesi hangus kalau 5 menit tidak dijawab
const sesi = new Map() // chat -> { aki, player, timer, fase, tebakan, i }
const p = () => config.prefix || '.'

const JAWAB = {
  ya: 0, y: 0, iya: 0, '0': 0,
  tidak: 1, no: 1, n: 1, nggak: 1, gak: 1, '1': 1,
  'tidak tahu': 2, tidaktahu: 2, gatau: 2, 'gak tau': 2, 'ga tau': 2, '2': 2,
  mungkin: 3, '3': 3,
  'mungkin tidak': 4, 'mungkin enggak': 4, 'kayaknya tidak': 4, '4': 4,
}
const norm = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim()

function setTimer(sock, chat) {
  const s = sesi.get(chat)
  if (!s) return
  clearTimeout(s.timer)
  s.timer = setTimeout(() => {
    if (sesi.get(chat) !== s) return
    sesi.delete(chat)
    sock.sendMessage(chat, { text: '⌛ Sesi Akinator berakhir karena tidak ada jawaban.' }).catch(() => {})
  }, IDLE)
}

function akhiri(chat) {
  const s = sesi.get(chat)
  if (s) clearTimeout(s.timer)
  sesi.delete(chat)
}

const teksPertanyaan = (aki) =>
  `🧞 *AKINATOR* • Pertanyaan ${aki.currentStep + 1}\n\n` +
  `❓ ${aki.question}\n\n` +
  `📊 Progres: ${Math.round(aki.progress)}%\n\n` +
  `Jawab: *ya* / *tidak* / *tidak tahu* / *mungkin* / *mungkin tidak*\n` +
  `(atau angka 0-4)\n` +
  `↩️ *back* = kembali  •  🛑 *stop* = berhenti`

async function tampilTebakan(sock, m, s) {
  const g = s.tebakan[s.i]
  const caption =
    `🧞 *Aku rasa karaktermu adalah...*\n\n` +
    `*${g.name}*\n_${g.description || '-'}_\n\n` +
    `Benar? Jawab *ya* atau *tidak*`
  if (g.absolute_picture_path) {
    try {
      return await sock.sendMessage(m.chat, { image: { url: g.absolute_picture_path }, caption }, { quoted: m.raw })
    } catch {}
  }
  return m.balas(caption)
}

async function mulai(sock, m) {
  if (sesi.has(m.chat)) {
    return m.balas(`Masih ada sesi Akinator di chat ini.\nKetik *stop* untuk berhenti, atau lanjut menjawab.`)
  }
  await m.react?.('⏳')
  try {
    const aki = new Aki({ region: 'id', childMode: true })
    await aki.start()
    sesi.set(m.chat, { aki, player: m.sender, fase: 'tanya', tebakan: [], i: 0 })
    setTimer(sock, m.chat)
    await m.react?.('🧞')
    await m.balas(
      `🧞 *AKINATOR*\n\nPikirkan seorang karakter (nyata atau fiksi), nanti aku tebak!\n\n` +
      `Hanya *${m.nama || 'pemain'}* yang bisa menjawab.\n\n` + teksPertanyaan(aki)
    )
  } catch (e) {
    akhiri(m.chat)
    await m.react?.('❌')
    await m.balas(
      '❌ Gagal terhubung ke server Akinator.\n' +
      'Server mereka kadang menolak koneksi dari bot. Coba lagi beberapa saat.\n\n' +
      '_' + String(e.message || e).slice(0, 120) + '_'
    )
  }
}

// Jawaban pemain (teks biasa, tanpa prefix)
async function hookJawaban(sock, m) {
  const s = sesi.get(m.chat)
  if (!s) return false
  if (m.sender !== s.player) return false

  const t = norm(m.teks)
  if (!t) return false

  if (t === 'stop' || t === 'berhenti' || t === 'udahan') {
    akhiri(m.chat)
    await m.balas('🛑 Akinator dihentikan.')
    return true
  }

  try {
    // ----- fase menebak -----
    if (s.fase === 'tebak') {
      if (['ya', 'y', 'iya', 'benar'].includes(t)) {
        akhiri(m.chat)
        await m.react?.('🎉')
        await m.balas(`🎉 Yeay, aku berhasil menebak!\nMain lagi? Ketik ${p()}akinator`)
        return true
      }
      if (['tidak', 'bukan', 'salah', 'no', 'n'].includes(t)) {
        s.i++
        if (s.i < s.tebakan.length) {
          setTimer(sock, m.chat)
          await tampilTebakan(sock, m, s)
        } else {
          akhiri(m.chat)
          await m.balas(`😔 Aku menyerah, kamu menang!\nMain lagi? Ketik ${p()}akinator`)
        }
        return true
      }
      return false
    }

    // ----- fase bertanya -----
    const aki = s.aki
    if (t === 'back' || t === 'kembali' || t === 'mundur') {
      if (aki.currentStep <= 0) {
        await m.balas('Sudah di pertanyaan pertama.')
        return true
      }
      await aki.back()
      setTimer(sock, m.chat)
      await m.balas(teksPertanyaan(aki))
      return true
    }

    if (!(t in JAWAB)) return false // bukan jawaban: biarkan fitur lain memproses

    await m.react?.('🤔')
    await aki.step(JAWAB[t])

    if (aki.progress >= 80 || aki.currentStep >= 78) {
      await aki.win()
      s.tebakan = (aki.answers || []).slice(0, 4)
      if (!s.tebakan.length) {
        akhiri(m.chat)
        await m.balas(`😔 Aku tidak bisa menebak. Kamu menang!\nMain lagi? Ketik ${p()}akinator`)
        return true
      }
      s.fase = 'tebak'
      s.i = 0
      setTimer(sock, m.chat)
      await tampilTebakan(sock, m, s)
      return true
    }

    setTimer(sock, m.chat)
    await m.balas(teksPertanyaan(aki))
    return true
  } catch (e) {
    akhiri(m.chat)
    await m.balas('❌ Sesi Akinator terputus: ' + String(e.message || e).slice(0, 120) + `\nMulai lagi dengan ${p()}akinator`)
    return true
  }
}

export default [
  {
    name: 'akinator',
    cat: 'game',
    desc: 'Main Akinator: bot menebak karakter yang kamu pikirkan',
    run: mulai,
    onMessage: hookJawaban,
  },
  { name: 'aki', cat: 'game', desc: 'Alias akinator', run: mulai },
]
