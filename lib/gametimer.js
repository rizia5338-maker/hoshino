// Waktu tiap game (detik) dan pesan jawaban salah. Ubah di sini.
export const WAKTU = { tebak: 60, tebakangka: 60, math: 60 }
export const PESAN_SALAH = '❌ Bot salah'

// Pengingat dikirim saat sisa waktu tinggal sekian detik
export const PERINGATAN = [30, 10]

const timers = new Map()

export const hapusWaktu = (kunci) => {
  for (const t of timers.get(kunci) || []) clearTimeout(t)
  timers.delete(kunci)
}

// fnHabis dipanggil saat waktu habis; fnPeringatan(sisaDetik) dipanggil di tiap pengingat
export const setWaktu = (kunci, detik, fnHabis, fnPeringatan) => {
  hapusWaktu(kunci)
  const daftar = []
  if (fnPeringatan) {
    for (const sisa of PERINGATAN) {
      if (sisa < detik) daftar.push(setTimeout(() => fnPeringatan(sisa), (detik - sisa) * 1000))
    }
  }
  daftar.push(
    setTimeout(() => {
      timers.delete(kunci)
      fnHabis()
    }, detik * 1000)
  )
  timers.set(kunci, daftar)
}