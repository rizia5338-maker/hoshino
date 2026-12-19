// Baca pengaturan waktu dari perintah .catur, mis. ".catur @tag 5m", ".catur @tag 5m 3m", ".catur @tag 10m+5"
const MENIT = /^(\d+(?:[.,]\d+)?)m$/i
const MENIT_TAMBAH = /^(\d+(?:[.,]\d+)?)m?\+(\d+)d?$/i
const angka = (x) => parseFloat(String(x).replace(',', '.'))
const batasi = (menit) => Math.min(180, Math.max(0.5, menit))

export function ambilWaktu(args = []) {
  const sisa = []
  const menit = []
  let tambah = 0
  for (const a of args) {
    const s = String(a)
    let m = s.match(MENIT_TAMBAH)
    if (m) { menit.push(angka(m[1])); tambah = Math.min(60, parseInt(m[2])); continue }
    m = s.match(MENIT)
    if (m) { menit.push(angka(m[1])); continue }
    sisa.push(a)
  }
  if (!menit.length) return null
  return { args: sisa, a: batasi(menit[0]) * 60000, b: batasi(menit[1] ?? menit[0]) * 60000, tambah: tambah * 1000 }
}

// Bungkus perintah .catur: ambil token waktu dari argumen lalu simpan untuk mulaiGame
export function denganWaktu(def) {
  if (Array.isArray(def)) return def.map(denganWaktu)
  if (!def || typeof def.run !== 'function') return def
  return {
    ...def,
    run: (sock, m, ...r) => {
      const w = ambilWaktu(m.args || [])
      if (!w) return def.run.call(def, sock, m, ...r)
      globalThis.__caturWaktu ||= new Map()
      globalThis.__caturWaktu.set(m.chat, { a: w.a, b: w.b, tambah: w.tambah, penantang: m.sender, t: Date.now() })
      const mm = new Proxy(m, {
        get(t, k) {
          if (k === 'args') return w.args
          const v = t[k]
          return typeof v === 'function' ? v.bind(t) : v
        },
      })
      return def.run.call(def, sock, mm, ...r)
    },
  }
}
