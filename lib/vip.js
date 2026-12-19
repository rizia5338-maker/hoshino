
export const aktif = (u) => {
  return (u?.vipSampai || 0) > Date.now()
}

export const sisa = (u) => {
  return Math.max(0, (u?.vipSampai || 0) - Date.now())
}

export const formatSisa = (ms) => {
  const menit = Math.floor(ms / 60000)
  const hari = Math.floor(menit / 1440)
  const jam = Math.floor(menit / 60)

  if (hari >= 1) return `${hari} hari`
  if (jam >= 1) return `${jam} jam`

  return `${menit} menit`
}

export const tambahVip = (u, hari) => {
  const dasar = aktif(u) ? u.vipSampai : Date.now()
  u.vipSampai = dasar + hari * 86400000
}

export const statusVip = (u) => {
  if (!aktif(u)) return 'Free'

  return `👑 VIP (${formatSisa(sisa(u))})`
}
