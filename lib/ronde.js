import { getUser, simpanDB } from './db.js'
import { setWaktu, hapusWaktu } from './gametimer.js'
import { salah } from './jawab.js'
import { config } from '../config.js'

const sama = (a = [], b = []) => a.some((x) => b.includes(x))
const jeda = (ms) => new Promise((r) => setTimeout(r, ms))

export function mesinRonde(o) {
  const P = config.prefix
  const sesi = new Map() // chat -> sesi game
  const kunci = (chat) => `${o.nama}:${chat}`
  const urutSkor = (s) => [...s.skor.values()].sort((a, b) => b.poin - a.poin)

  const papanSkor = (s) => {
    const urut = urutSkor(s)
    if (!urut.length) return 'Belum ada yang mencetak skor.'
    const medali = ['🥇', '🥈', '🥉']
    return urut.map((x, i) => `${medali[i] || `${i + 1}.`} ${x.nama} — ${x.poin}`).join('\n')
  }

  const akhiri = async (sock, s, selesai = true) => {
    hapusWaktu(kunci(s.chat))
    sesi.delete(s.chat)
    const urut = urutSkor(s)
    let t = `🏁 *${o.judul} ${selesai ? 'SELESAI' : 'DIHENTIKAN'}*\n\n${papanSkor(s)}`
    if (selesai && urut.length && urut[0].poin > 0) {
      const tertinggi = urut[0].poin
      const juara = urut.filter((x) => x.poin === tertinggi)
      for (const j of juara) getUser(j.jid, j.nama).poin += o.bonus
      simpanDB()
      t += `\n\n🏆 Juara: ${juara.map((j) => j.nama).join(', ')}\n💰 Bonus +${o.bonus} poin${juara.length > 1 ? ' masing-masing' : ''}`
    }
    await sock.sendMessage(s.chat, { text: t }).catch(() => {})
  }

  const mulaiRonde = async (sock, s) => {
    if (s.ronde >= s.total) return akhiri(sock, s)
    s.ronde++
    s.soal = o.ambilSoal()
    const sekarang = s.ronde

    await sock
      .sendMessage(s.chat, {
        text:
          `${o.ikon} *${o.judul}* — ronde ${s.ronde}/${s.total}\n\n${o.teksSoal(s.soal)}\n\n` +
          `💰 +${o.poinRonde} poin untuk yang tercepat\n⏱️ ${o.detik} detik`,
      })
      .catch(() => {})

    setWaktu(
      kunci(s.chat),
      o.detik,
      async () => {
        if (sesi.get(s.chat) !== s || s.ronde !== sekarang || !s.soal) return
        const jawab = o.jawaban(s.soal)
        s.soal = null
        s.kosong++
        await sock.sendMessage(s.chat, { text: `⏰ Waktu habis! Jawabannya: *${jawab}*` }).catch(() => {})
        if (s.kosong >= 3) {
          await sock.sendMessage(s.chat, { text: '😴 Tidak ada yang menjawab 3 ronde berturut-turut, game dihentikan.' }).catch(() => {})
          return akhiri(sock, s, false)
        }
        await jeda(2000)
        if (sesi.get(s.chat) === s) await mulaiRonde(sock, s)
      },
      (sisa) => {
        if (sesi.get(s.chat) === s && s.ronde === sekarang && s.soal) {
          sock.sendMessage(s.chat, { text: `⏳ Sisa ${sisa} detik!` }).catch(() => {})
        }
      }
    )
  }

  return {
    name: o.nama,
    cat: 'game',
    desc: o.desc,
    run: async (sock, m) => {
      if (!m.isGroup) return m.balas('Game ini dimainkan di grup, supaya ada lawannya.')
      const sub = (m.args[0] || '').toLowerCase()
      const s0 = sesi.get(m.chat)

      if (sub === 'stop' || sub === 'batal') {
        if (!s0) return m.balas('Tidak ada game yang berjalan.')
        if (!sama(s0.host, m.ids) && !m.isOwner) return m.balas('⛔ Hanya yang memulai game atau owner yang bisa menghentikan.')
        return akhiri(sock, s0, false)
      }
      if (s0) return m.balas(`Game masih berjalan (ronde ${s0.ronde}/${s0.total}).\n\n📊 Skor:\n${papanSkor(s0)}\n\nHentikan: ${P}${o.nama} stop`)

      let total = 5
      if (m.args[0] !== undefined) {
        total = parseInt(m.args[0], 10)
        if (!total || total < 1 || total > 10) return m.balas(`Jumlah ronde 1-10. Contoh: ${P}${o.nama} 5`)
      }

      const s = { chat: m.chat, total, ronde: 0, soal: null, skor: new Map(), kosong: 0, host: m.ids || [] }
      sesi.set(m.chat, s)
      await m.balas(
        `${o.ikon} *${o.judul}*\n\n${total} ronde • ${o.detik} detik per ronde\n` +
          `Yang tercepat menjawab +${o.poinRonde} poin.\nJuara akhir bonus +${o.bonus} poin.\n\n` +
          `Semua anggota boleh ikut. Bersiap...\n_Hentikan: ${P}${o.nama} stop_`
      )
      await jeda(2500)
      if (sesi.get(m.chat) === s) await mulaiRonde(sock, s)
    },

    onMessage: async (sock, m) => {
      const s = sesi.get(m.chat)
      if (!s || !s.soal || m.teks.length > o.maksPanjang) return false

      if (!o.cocok(m.teks, s.soal)) {
        if (o.reaksiSaja) await m.react('❌')
        else await salah(sock, m)
        return false
      }

      const soalIni = s.soal
      s.soal = null // kunci supaya jawaban kedua di ronde ini tidak dihitung
      s.kosong = 0
      hapusWaktu(kunci(m.chat))

      const x = s.skor.get(m.sender) || { nama: m.nama, jid: m.sender, poin: 0 }
      x.nama = m.nama
      x.poin++
      s.skor.set(m.sender, x)
      getUser(m.sender, m.nama).poin += o.poinRonde
      simpanDB()

      await m.balas(`✅ Benar, *${m.nama}*! Jawabannya *${o.jawaban(soalIni)}*\n+${o.poinRonde} poin\n\n📊 Skor:\n${papanSkor(s)}`)
      await jeda(2500)
      if (sesi.get(m.chat) === s) await mulaiRonde(sock, s)
      return true
    },
  }
}