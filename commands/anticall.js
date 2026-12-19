import { db, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { config } from '../config.js'

const P = config.prefix
const JENDELA_BLOKIR = 30 * 60 * 1000 // telepon lagi dalam 30 menit (mode blokir) = diblokir
const JEDA_TEGUR = 5 * 60 * 1000 // peringatan tidak dikirim berulang ke orang yang sama
const DURASI_TES = 10 * 60 * 1000

const riwayat = new Map() // penelepon -> { n, terakhir, tegur }
let tesSampai = 0 // sampai kapan pengecualian owner dimatikan (untuk mencoba dari HP owner)
let kejadian = { t: 0, dari: '', status: '', hasil: '' } // panggilan terakhir yang terdeteksi

const mode = () => db.settings.anticall ?? db.settings.antitelpon ?? 'off' // off | tolak | blokir
const stat = () => (db.settings.anticallStat ||= db.settings.antitelponStat || { ditolak: 0, diblokir: 0 })
const label = { off: '⛔ OFF', tolak: '✅ ON (tolak + peringatan)', blokir: '🚫 ON (tolak + blokir kalau mengulang)' }
const jam = (t) => new Date(t).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })

export default {
  name: 'anticall',
  cat: 'owner',
  owner: true,
  desc: 'Tolak otomatis panggilan ke bot (.anticall on / blokir / off, .anticall tes on untuk mencoba dari HP owner)',
  run: async (sock, m) => {
    const sub = (m.args[0] || '').toLowerCase()
    const peta = { on: 'tolak', tolak: 'tolak', blokir: 'blokir', off: 'off', mati: 'off' }

    if (sub === 'tes') {
      const p = (m.args[1] || '').toLowerCase()
      if (p === 'off') {
        tesSampai = 0
        return m.balas('🧪 Mode tes dimatikan. Owner kembali dikecualikan dari penolakan.')
      }
      tesSampai = Date.now() + DURASI_TES
      return m.balas(
        `🧪 *MODE TES ANTI CALL*\n\nSelama 10 menit, panggilan dari nomor owner juga ditolak supaya bisa dicoba dari HP-mu sendiri.\n` +
          `Status: ${label[mode()]}${mode() === 'off' ? `\n\n⚠️ Anti call masih OFF. Nyalakan dulu dengan ${P}anticall on` : '\n\nSilakan telepon nomor bot sekarang.'}\n_Matikan: ${P}anticall tes off_`
      )
    }

    if (!sub) {
      const s = stat()
      const k = kejadian.t
        ? `${jam(kejadian.t)} WIB dari ${kejadian.dari} (${kejadian.status}) → ${kejadian.hasil}`
        : 'belum ada panggilan yang terdeteksi sejak bot menyala'
      return m.balas(
        `📵 *ANTI CALL*\n\nStatus : ${label[mode()]}\nMode tes: ${Date.now() < tesSampai ? 'AKTIF' : 'mati'}\nDitolak: ${s.ditolak} panggilan\nDiblokir: ${s.diblokir} nomor\n\n` +
          `📞 Panggilan terakhir: ${k}\n\n▸ ${P}anticall on — tolak + kirim peringatan\n▸ ${P}anticall blokir — tolak, dan blokir kalau menelepon lagi dalam 30 menit\n▸ ${P}anticall off — matikan\n▸ ${P}anticall tes — mencoba dari HP owner\n\n` +
          `_Owner dan nomor yang terdaftar sebagai owner tidak ditolak, kecuali mode tes aktif._`
      )
    }
    if (!peta[sub]) return m.balas(`Pilihan: on, blokir, off, atau tes.\nContoh: ${P}anticall on`)

    db.settings.anticall = peta[sub]
    simpanDB()
    await m.balas(`📵 Anti call: ${label[peta[sub]]}`)
  },

  // Dipanggil setiap ada panggilan masuk ke nomor bot
  onPanggilan: async (sock, calls) => {
    const pengecualian = [
      nomorDari(sock.user?.id),
      nomorDari(sock.user?.lid),
      ...config.ownerExtra,
      ...(db.settings.owners || []),
    ].filter(Boolean)

    for (const c of calls) {
      const ids = [c.from, c.chatId, c.callerPn].filter(Boolean).map(nomorDari)
      kejadian = { t: Date.now(), dari: ids[0] || '?', status: c.status || '?', hasil: '' }
      console.log(`📞 Panggilan ${c.status} dari ${ids.join('/')} (video=${!!c.isVideo}, offline=${!!c.offline}) | anticall=${mode()}`)

      if (mode() === 'off') {
        kejadian.hasil = 'dilewati (anticall OFF)'
        continue
      }
      if (c.status !== 'offer') {
        kejadian.hasil = 'bukan panggilan baru'
        continue
      }
      if (c.offline) {
        kejadian.hasil = 'panggilan lama saat bot mati, tidak bisa ditolak'
        continue
      }
      if (Date.now() >= tesSampai && ids.some((i) => pengecualian.includes(i))) {
        kejadian.hasil = 'dilewati (nomor owner)'
        continue
      }

      // Tolak dulu, secepat mungkin, sebelum mengerjakan hal lain
      let ditolak = false
      try {
        await sock.rejectCall(c.id, c.from)
        stat().ditolak++
        ditolak = true
        kejadian.hasil = 'DITOLAK'
      } catch (e) {
        kejadian.hasil = `gagal menolak: ${e.message}`
        console.log(`✖ Gagal menolak panggilan: ${e.message}`)
      }

      const kunci = ids[0] || c.from
      const sekarang = Date.now()
      let r = riwayat.get(kunci)
      if (!r || sekarang - r.terakhir > JENDELA_BLOKIR) r = { n: 0, terakhir: sekarang, tegur: 0 }
      r.n++
      r.terakhir = sekarang
      riwayat.set(kunci, r)

      // Pesan dikirim ke nomor telepon penelepon kalau tersedia (lebih andal daripada ID @lid)
      const tujuan = [c.callerPn, c.from].find((j) => j && j.endsWith('@s.whatsapp.net')) || c.from

      if (mode() === 'blokir' && r.n >= 2) {
        try {
          await sock.sendMessage(tujuan, {
            text: '🚫 Kamu menelepon lagi padahal nomor ini bot dan tidak menerima panggilan. Nomormu diblokir otomatis.',
          })
          await sock.updateBlockStatus(c.from, 'block')
          stat().diblokir++
          kejadian.hasil += ' + DIBLOKIR'
        } catch (e) {
          console.log(`✖ Gagal memblokir: ${e.message}`)
        }
        riwayat.delete(kunci)
      } else if (ditolak && sekarang - r.tegur > JEDA_TEGUR) {
        r.tegur = sekarang
        try {
          await sock.sendMessage(tujuan, {
            text:
              `📵 Maaf, nomor ini adalah *bot* dan tidak menerima panggilan ${c.isVideo ? 'video' : 'suara'}.\n` +
              `Silakan kirim pesan saja ya. Ketik *${P}menu* untuk melihat fitur.` +
              (mode() === 'blokir' ? '\n\n⚠️ Menelepon lagi akan membuat nomormu diblokir otomatis.' : ''),
          })
          kejadian.hasil += ' + peringatan terkirim'
        } catch (e) {
          console.log(`✖ Gagal kirim peringatan: ${e.message}`)
        }
      }
      simpanDB()
    }
  },
}
