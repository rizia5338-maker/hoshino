import crypto from 'crypto'

const zona = { wib: 'Asia/Jakarta', wita: 'Asia/Makassar', wit: 'Asia/Jayapura' }

export default [
  {
    name: 'hitung',
    cat: 'tools',
    desc: 'Kalkulator (.hitung 12*5+3)',
    run: async (s, m) => {
      const ekspresi = m.args.join(' ').replace(/x/gi, '*').replace(/\^/g, '**')
      if (!ekspresi) return m.balas('Contoh: .hitung 12*5+3')
      if (!/^[0-9+\-*/().%\s]+$/.test(ekspresi) || ekspresi.length > 100)
        return m.balas('Hanya angka dan + - * / ( ) % ^ yang boleh dipakai.')
      try {
        const hasil = Function(`"use strict"; return (${ekspresi})`)()
        if (typeof hasil !== 'number' || !isFinite(hasil)) return m.balas('Hasil tidak valid.')
        await m.balas(`🧮 ${ekspresi} = *${hasil}*`)
      } catch {
        await m.balas('Ekspresi tidak valid.')
      }
    },
  },
  {
    name: 'ingatkan',
    cat: 'tools',
    desc: 'Pengingat (.ingatkan 10m minum obat), d=detik m=menit j=jam, maks 6 jam',
    run: async (sock, m) => {
      const cocok = (m.args[0] || '').match(/^(\d+)(d|m|j)$/i)
      const isi = m.args.slice(1).join(' ').trim()
      if (!cocok || !isi) return m.balas('Contoh: .ingatkan 10m minum obat\n(d = detik, m = menit, j = jam, maks 6 jam)')
      const satuan = { d: 1, m: 60, j: 3600 }[cocok[2].toLowerCase()]
      const detik = parseInt(cocok[1], 10) * satuan
      if (detik < 1 || detik > 6 * 3600) return m.balas('Durasi 1 detik sampai 6 jam.')
      await m.balas(`⏰ Oke, aku ingatkan ${cocok[1]}${cocok[2]} lagi.\n_(Pengingat hilang kalau bot dimatikan.)_`)
      setTimeout(() => {
        sock.sendMessage(m.chat, { text: `⏰ *PENGINGAT*\n${isi}` }, { quoted: m.raw }).catch(() => {})
      }, detik * 1000)
    },
  },
  {
    name: 'waktu',
    cat: 'tools',
    desc: 'Jam & tanggal sekarang (.waktu wib / wita / wit)',
    run: async (s, m) => {
      const kode = (m.args[0] || 'wib').toLowerCase()
      if (!zona[kode]) return m.balas('Pilih: wib, wita, atau wit.')
      const t = new Date().toLocaleString('id-ID', {
        timeZone: zona[kode],
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
      await m.balas(`🕒 *${kode.toUpperCase()}*\n${t}`)
    },
  },
  {
    name: 'password',
    cat: 'tools',
    desc: 'Buat password acak (.password 16), panjang 8-32',
    run: async (s, m) => {
      const n = Math.min(32, Math.max(8, parseInt(m.args[0], 10) || 12))
      const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*'
      let p = ''
      for (let i = 0; i < n; i++) p += huruf[crypto.randomInt(huruf.length)]
      await m.balas(`🔐 Password (${n} karakter):\n\`${p}\``)
    },
  },
  {
    name: 'base64',
    cat: 'tools',
    desc: 'Encode/decode base64 (.base64 enc halo / .base64 dec aGFsbw==)',
    run: async (s, m) => {
      const mode = (m.args[0] || '').toLowerCase()
      const isi = m.args.slice(1).join(' ')
      if (!['enc', 'dec'].includes(mode) || !isi) return m.balas('Contoh:\n.base64 enc halo\n.base64 dec aGFsbw==')
      try {
        const hasil = mode === 'enc' ? Buffer.from(isi).toString('base64') : Buffer.from(isi, 'base64').toString('utf8')
        await m.balas(hasil.slice(0, 3000))
      } catch {
        await m.balas('Gagal memproses teks.')
      }
    },
  },
]