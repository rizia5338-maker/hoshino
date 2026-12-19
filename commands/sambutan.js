import { db, simpanDB } from '../lib/db.js'
import { nomorDari } from '../lib/util.js'
import { butuhAdmin } from '../lib/grup.js'
import { pengaturanGrup } from '../lib/pgrup.js'

const AWAL_WELCOME = '👋 Selamat datang {user} di *{grup}*!\n👥 Kamu anggota ke-{jumlah}.\nSemoga betah ya! 🎉'
const AWAL_GOODBYE = '👋 Selamat tinggal {user}.\nTerima kasih sudah pernah jadi bagian *{grup}*.'

// Pakai fungsi sebagai pengganti supaya karakter khusus di nama grup tidak ikut ditafsirkan
const isi = (tpl, { jid, grup, jumlah }) =>
  tpl
    .replaceAll('{user}', () => `@${nomorDari(jid)}`)
    .replaceAll('{grup}', () => grup)
    .replaceAll('{jumlah}', () => String(jumlah))

const aturOnOff = (kunci, nama) => async (sock, m) => {
  const g = await butuhAdmin(sock, m)
  if (!g) return
  const s = pengaturanGrup(m.chat)
  const pilih = (m.args[0] || '').toLowerCase()
  if (!['on', 'off'].includes(pilih)) return m.balas(`${nama} grup ini: *${s[kunci] ? 'ON' : 'OFF'}*\nContoh: .${kunci} on`)
  s[kunci] = pilih === 'on'
  simpanDB()
  await m.balas(`✅ ${nama} *${pilih.toUpperCase()}*`)
}

const aturTeks = (kunci, awal, nama) => async (sock, m) => {
  const g = await butuhAdmin(sock, m)
  if (!g) return
  const s = pengaturanGrup(m.chat)
  const teks = m.args.join(' ').trim().replace(/\\n/g, '\n')
  if (!teks) {
    return m.balas(
      `Teks ${nama} sekarang:\n\n${s[kunci] || awal}\n\n` +
        `Ubah: .set${nama} teksnya\nPenanda: {user} {grup} {jumlah}\nGanti baris: tulis \\n\nKembali ke awal: .set${nama} reset`
    )
  }
  if (teks.toLowerCase() === 'reset') delete s[kunci]
  else s[kunci] = teks.slice(0, 500)
  simpanDB()
  await m.balas(`✅ Teks ${nama} ${teks.toLowerCase() === 'reset' ? 'dikembalikan ke awal' : 'diperbarui'}.`)
}

export default [
  {
    name: 'welcome',
    cat: 'group',
    desc: 'Sambut anggota baru yang masuk grup (.welcome on / off)',
    run: aturOnOff('welcome', 'Welcome'),

    // Dipanggil saat ada anggota masuk atau keluar grup
    onGrup: async (sock, ev) => {
      if (ev.action !== 'add' && ev.action !== 'remove') return
      const s = db.settings.grup?.[ev.id]
      if (!s || !(ev.action === 'add' ? s.welcome : s.goodbye)) return

      let meta = {}
      try {
        meta = await sock.groupMetadata(ev.id)
      } catch {}
      const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
      const tpl = ev.action === 'add' ? s.welcomeTeks || AWAL_WELCOME : s.goodbyeTeks || AWAL_GOODBYE

      for (const p of ev.participants || []) {
        const jid = typeof p === 'string' ? p : p.id || p.phoneNumber
        if (!jid || idBot.includes(nomorDari(jid))) continue
        await sock.sendMessage(ev.id, {
          text: isi(tpl, { jid, grup: meta.subject || 'grup ini', jumlah: meta.participants?.length ?? '?' }),
          mentions: [jid],
        })
      }
    },
  },
  { name: 'goodbye', cat: 'group', desc: 'Pamit saat anggota keluar grup (.goodbye on / off)', run: aturOnOff('goodbye', 'Goodbye') },
  {
    name: 'setwelcome',
    cat: 'group',
    desc: 'Ubah teks welcome (.setwelcome Halo {user} di {grup}!), penanda: {user} {grup} {jumlah}',
    run: aturTeks('welcomeTeks', AWAL_WELCOME, 'welcome'),
  },
  {
    name: 'setgoodbye',
    cat: 'group',
    desc: 'Ubah teks goodbye (.setgoodbye Dadah {user}), penanda: {user} {grup} {jumlah}',
    run: aturTeks('goodbyeTeks', AWAL_GOODBYE, 'goodbye'),
  },
]