// Pengelola permainan catur di WhatsApp (dipakai .catur dan .turnamencatur)
import { posisiAwal, semuaLangkah, lakukan, san, cariLangkah, cekAkhir, kunciPosisi, skak, gambar, gambarPNG, teksLangkah } from './catur.js'
import { db, getUser, simpanDB } from './db.js'
import { nomorDari } from './util.js'
import { config } from '../config.js'

const P = config.prefix || '.'
const games = new Map() // id -> permainan
let nomorGame = 0

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const tag = (p) => `@${nomorDari(p.jid)}`
export const statCatur = (u) => (u.catur ||= { elo: 1000, m: 0, k: 0, s: 0 })
const eloDari = (p) => statCatur(getUser(p.jid, p.nama)).elo
const kirim = (sock, g, text) => sock.sendMessage(g.chat, { text, mentions: [g.putih.jid, g.hitam.jid] }).catch(() => {})

export const cariGame = (chat, ids) => [...games.values()].find((g) => g.chat === chat && (sama(g.putih.ids, ids) || sama(g.hitam.ids, ids)))
export const semuaGame = () => [...games.values()]

const pemainGiliran = (g) => (g.s.w ? g.putih : g.hitam)

// Kirim papan sebagai gambar PNG. Kalau gagal membuat gambar, kirim papan teks.
// lempar = true: kalau pengiriman gagal total, lempar error (dipakai saat memulai game).
const kirimGambar = async (sock, g, caption = '', lempar = false) => {
  const mentions = [g.putih.jid, g.hitam.jid]
  try {
    const { gambarPNG: gambarLichess } = await import('./papanlichess.js')
    const image = await gambarLichess(g.s, g.terakhir, !g.s.w)
    return await sock.sendMessage(g.chat, { image, caption, mentions })
  } catch (e) {
    console.log('✖ catur: gagal bikin gambar papan: ' + e.message + ', pakai papan teks')
    const p = sock.sendMessage(g.chat, { text: gambar(g.s, g.huruf) + '\n' + caption, mentions })
    return lempar ? p : p.catch(() => {})
  }
}

const teksPapan = (g, catatan = '') => {
  const s = g.s
  const gl = pemainGiliran(g)
  const terakhir = g.san.length ? `Langkah terakhir: *${g.san[g.san.length - 1]}*\n` : ''
  const peringatan = skak(s) ? '‼️ *SKAK!*\n' : ''
  return (
    `♟️ *CATUR${g.label ? ` — ${g.label}` : ''}*\n⚪ ${tag(g.putih)} (${eloDari(g.putih)})\n⚫ ${tag(g.hitam)} (${eloDari(g.hitam)})\n\n` +
    `${catatan ? `${catatan}\n` : ''}${terakhir}${peringatan}` +
    `${s.w ? '⚪' : '⚫'} Giliran ${tag(gl)} — ketik langkahmu (contoh: *e2e4*, *Nf3*, *O-O*)\n${teksJam(g)}`
  )
}

const kirimPapan = (sock, g, catatan = '', lempar = false) => kirimGambar(sock, g, teksPapan(g, catatan), lempar)

const BIDAK_ID = { raja: 'K', menteri: 'Q', ratu: 'Q', benteng: 'R', gajah: 'B', kuda: 'N', pion: '', prajurit: '' }

// "kuda f3" -> Nf3, "gajah ambil d5" -> Bxd5, "pion e4" -> e4, "rokade panjang" -> O-O-O
const terjemahLangkah = (teks = '') => {
  const t = String(teks).toLowerCase().trim().replace(/\s+/g, ' ')
  const rk = t.match(/^rokade(?: (pendek|panjang))?$/)
  if (rk) return rk[1] === 'panjang' ? 'O-O-O' : 'O-O'
  const m = t.match(/^(raja|menteri|ratu|benteng|gajah|kuda|pion|prajurit) ?([a-h][1-8]?)? ?(ambil|makan|x|ke)? ?([a-h][1-8])(?: ?=? ?(menteri|ratu|benteng|gajah|kuda))?$/)
  if (!m) return null
  const [, nama, dari = '', hub = '', ke, promo] = m
  const huruf = BIDAK_ID[nama]
  const tangkap = ['ambil', 'makan', 'x'].includes(hub) ? 'x' : ''
  let out
  if (huruf) out = huruf + dari + tangkap + ke
  else if (dari) out = dari + (dari.length === 1 ? tangkap : '') + ke
  else out = ke
  if (promo) out += '=' + BIDAK_ID[promo]
  return out
}

const fmtJam = (ms) => {
  const t = Math.ceil(Math.max(0, ms) / 1000)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

const teksJam = (g) =>
  g.sisa
    ? `⚪ ${g.putih.nama}: ${fmtJam(g.sisa.putih)}\n⚫ ${g.hitam.nama}: ${fmtJam(g.sisa.hitam)}${g.tambah ? `\n➕ ${g.tambah / 1000} detik per langkah` : ''}`
    : `⏱️ ${Math.round(g.batas / 60000)} menit per langkah`

// Waktu dari perintah (.catur @tag 5m 3m); turnamen tetap per langkah
const siapkanJam = (o) => {
  const s = o.jenis === 'turnamen' ? null : globalThis.__caturWaktu?.get(o.chat)
  if (!s || Date.now() - s.t > 10 * 60 * 1000) return {}
  globalThis.__caturWaktu.delete(o.chat)
  const putihPenantang = o.putih.jid === s.penantang || (o.putih.ids || []).includes(s.penantang)
  return {
    sisa: { putih: putihPenantang ? s.a : s.b, hitam: putihPenantang ? s.b : s.a },
    tambah: s.tambah,
    mulaiGiliran: Date.now(),
  }
}

const pasangTimer = (sock, g) => {
  g.timers.forEach(clearTimeout)
  g.timers = []
  g.mulaiGiliran = Date.now()
  const jumlah = g.san.length
  const mover = pemainGiliran(g)
  const warna = g.s.w ? 'putih' : 'hitam'
  const sisa = g.sisa ? g.sisa[warna] : g.batas
  if (sisa > 90000) {
    g.timers.push(
      setTimeout(() => {
        if (games.get(g.id) === g && g.san.length === jumlah) kirim(sock, g, `⏳ ${tag(mover)} sisa waktu 1 menit untuk melangkah!`)
      }, sisa - 60000)
    )
  }
  g.timers.push(
    setTimeout(() => {
      if (games.get(g.id) === g && g.san.length === jumlah) akhiri(sock, g, warna === 'putih' ? 'hitam' : 'putih', 'waktu habis')
    }, Math.max(1, sisa))
  )
}

export async function mulaiGame(sock, o) {
  const g = {
    id: ++nomorGame,
    chat: o.chat,
    putih: o.putih,
    hitam: o.hitam,
    s: posisiAwal(),
    san: [],
    ulang: new Map(),
    batas: o.batas || 5 * 60 * 1000,
    taruhan: o.taruhan || 0,
    jenis: o.jenis || 'santai',
    label: o.label || '',
    selesaiCb: o.selesai,
    tawaran: null, // 'putih' | 'hitam' yang mengajukan seri
    timers: [],
    huruf: false,
    ...siapkanJam(o),
    terakhir: null, // { from, to } langkah terakhir, untuk highlight di gambar
  }
  g.ulang.set(kunciPosisi(g.s), 1)
  games.set(g.id, g)
  try {
    await kirimPapan(sock, g, '🎬 Permainan dimulai!', true)
  } catch (e) {
    games.delete(g.id)
    throw e
  }
  pasangTimer(sock, g)
  return g
}

// hasil: 'putih' | 'hitam' | 'seri'
export async function akhiri(sock, g, hasil, alasan) {
  if (!games.delete(g.id)) return
  g.timers.forEach(clearTimeout)
  g.timers = []

  const ua = getUser(g.putih.jid, g.putih.nama)
  const ub = getUser(g.hitam.jid, g.hitam.nama)
  const sa = statCatur(ua)
  const sb = statCatur(ub)

  // Elo hanya dihitung kalau permainan cukup panjang, supaya tidak bisa dicurangi dengan menyerah di langkah pertama
  let elo = '📈 Elo tidak berubah (permainan terlalu singkat).'
  if (g.san.length >= 6 || alasan === 'skakmat') {
    const skorA = hasil === 'putih' ? 1 : hasil === 'hitam' ? 0 : 0.5
    const ea = 1 / (1 + 10 ** ((sb.elo - sa.elo) / 400))
    const ka = sa.m + sa.k + sa.s < 10 ? 40 : 32
    const kb = sb.m + sb.k + sb.s < 10 ? 40 : 32
    const da = Math.round(ka * (skorA - ea))
    const db2 = Math.round(kb * (1 - skorA - (1 - ea)))
    sa.elo = Math.max(100, sa.elo + da)
    sb.elo = Math.max(100, sb.elo + db2)
    if (hasil === 'putih') {
      sa.m++
      sb.k++
    } else if (hasil === 'hitam') {
      sb.m++
      sa.k++
    } else {
      sa.s++
      sb.s++
    }
    elo = `📈 Elo: ${g.putih.nama} ${da >= 0 ? '+' : ''}${da} → ${sa.elo} | ${g.hitam.nama} ${db2 >= 0 ? '+' : ''}${db2} → ${sb.elo}`
  }

  // Taruhan poin
  let uang = ''
  if (g.taruhan > 0 && hasil !== 'seri') {
    const [menang, kalah] = hasil === 'putih' ? [ua, ub] : [ub, ua]
    const jumlah = Math.min(g.taruhan, kalah.poin || 0)
    kalah.poin -= jumlah
    menang.poin += jumlah
    uang = `\n💰 ${hasil === 'putih' ? g.putih.nama : g.hitam.nama} menerima ${jumlah} poin taruhan.`
  }
  simpanDB()

  const judul =
    hasil === 'seri'
      ? `🤝 *SERI* — ${alasan}`
      : `🏆 ${tag(hasil === 'putih' ? g.putih : g.hitam)} (${hasil === 'putih' ? '⚪' : '⚫'}) *menang* — ${alasan}!`
  const daftar = teksLangkah(g.san)

  // Gambar posisi akhir dengan caption singkat (batas caption WA terbatas), rincian dikirim sebagai teks
  await kirimGambar(sock, g, `♟️ *CATUR SELESAI${g.label ? ` — ${g.label}` : ''}*\n\n${judul}`)
  await kirim(
    sock,
    g,
    `📜 ${daftar.length > 900 ? `…${daftar.slice(-900)}` : daftar || '(tanpa langkah)'}\n\n${elo}${uang}`
  )

  if (g.selesaiCb) {
    try {
      await g.selesaiCb({ hasil, alasan, g })
    } catch (e) {
      console.log(`✖ catur selesai: ${e.message}`)
    }
  }
}

// Penanganan pesan biasa dari pemain: apakah ini sebuah langkah?
export async function tangani(sock, m) {
  const g = cariGame(m.chat, m.ids || [])
  if (!g) return false
  if (!sama(pemainGiliran(g).ids, m.ids || [])) return false

  const t = terjemahLangkah(m.teks) || m.teks.replace(/\s+/g, '')
  if (t.length < 2 || t.length > 9 || !/^[a-hkqrbnox0-9=+#-]+$/i.test(t)) return false
  const kastel = /^[o0]-?[o0](-?[o0])?$/i.test(t)
  if (!/[1-8]/.test(t) && !kastel) return false // tanpa angka dan bukan rokade = bukan langkah (misalnya "ok")

  const h = cariLangkah(g.s, t)
  if (h.ambigu) {
    await m.balas(`🤔 Langkahmu bisa berarti beberapa, tulis lebih jelas: ${h.ambigu.join(' atau ')}`)
    return true
  }
  if (!h.langkah) {
    if (h.galat === 'tidak sah') {
      await m.react('❌')
      await m.balas('❌ Langkah tidak sah. Coba lagi (contoh: e2e4, Nf3, O-O). Ketik .catur papan untuk melihat papan.')
      return true
    }
    return false
  }

  if (g.sisa) {
    const w = g.s.w ? 'putih' : 'hitam'
    const lalu = Date.now() - (g.mulaiGiliran || Date.now())
    if (lalu >= g.sisa[w]) {
      g.sisa[w] = 0
      await akhiri(sock, g, w === 'putih' ? 'hitam' : 'putih', 'waktu habis')
      return true
    }
    g.sisa[w] = g.sisa[w] - lalu + (g.tambah || 0)
  }
  const sn = san(g.s, h.langkah)
  g.s = lakukan(g.s, h.langkah)
  g.san.push(sn)
  g.terakhir = { from: h.langkah.from, to: h.langkah.to }
  g.tawaran = null
  const kunci = kunciPosisi(g.s)
  g.ulang.set(kunci, (g.ulang.get(kunci) || 0) + 1)

  const akhir = cekAkhir(g.s, g.ulang.get(kunci))
  if (akhir.selesai) {
    await akhiri(sock, g, akhir.hasil, akhir.alasan)
    return true
  }
  await kirimPapan(sock, g)
  pasangTimer(sock, g)
  return true
}

export async function menyerah(sock, m) {
  const g = cariGame(m.chat, m.ids || [])
  if (!g) return m.balas('Kamu tidak sedang dalam permainan catur di sini.')
  const putihMenyerah = sama(g.putih.ids, m.ids || [])
  await akhiri(sock, g, putihMenyerah ? 'hitam' : 'putih', `${putihMenyerah ? g.putih.nama : g.hitam.nama} menyerah`)
}

export async function tawarSeri(sock, m) {
  const g = cariGame(m.chat, m.ids || [])
  if (!g) return m.balas('Kamu tidak sedang dalam permainan catur di sini.')
  const warna = sama(g.putih.ids, m.ids || []) ? 'putih' : 'hitam'
  if (g.tawaran && g.tawaran !== warna) return akhiri(sock, g, 'seri', 'kesepakatan bersama')
  if (g.tawaran === warna) return m.balas('Tawaran seri sudah dikirim, tunggu jawaban lawan.')
  g.tawaran = warna
  const lawan = warna === 'putih' ? g.hitam : g.putih
  await kirim(sock, g, `🤝 ${tag(warna === 'putih' ? g.putih : g.hitam)} menawarkan seri.\n${tag(lawan)} balas *${P}catur seri* untuk menerima, atau *${P}catur tolak* untuk menolak (melangkah juga otomatis menolak).`)
}

export async function tolakSeri(sock, m) {
  const g = cariGame(m.chat, m.ids || [])
  if (!g || !g.tawaran) return false
  const warna = sama(g.putih.ids, m.ids || []) ? 'putih' : 'hitam'
  if (g.tawaran === warna) return false
  g.tawaran = null
  await m.balas('❌ Tawaran seri ditolak, permainan berlanjut.')
  return true
}

export const papan = async (sock, m, huruf = false) => {
  const g = cariGame(m.chat, m.ids || [])
  if (!g) return m.balas('Kamu tidak sedang dalam permainan catur di sini.')
  if (huruf) g.huruf = !g.huruf // hanya berpengaruh kalau papan jatuh ke mode teks
  await kirimPapan(sock, g, huruf ? `🔤 Tampilan ${g.huruf ? 'huruf' : 'lambang'} diaktifkan (berlaku di papan teks).` : '')
}

// Dipakai turnamen untuk menggugurkan pemain yang sedang bermain
export async function paksaMenyerah(sock, chat, ids) {
  const g = cariGame(chat, ids)
  if (!g) return false
  const putihMenyerah = sama(g.putih.ids, ids)
  await akhiri(sock, g, putihMenyerah ? 'hitam' : 'putih', 'digugurkan panitia')
  return true
}

export { db }


export async function putarPapan(sock, m) {
  const g = cariGame(m.chat, m.ids || [])
  if (!g) return m.balas('Kamu tidak sedang dalam permainan catur di sini.')
  g.balik = !g.balik
  await kirimPapan(sock, g, '🔄 Papan diputar: ' + (g.balik ? 'hitam' : 'putih') + ' di bawah.')
}
