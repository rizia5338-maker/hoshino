import { nomorDari } from './util.js'

export async function infoGrup(sock, m) {
  const meta = await sock.groupMetadata(m.chat)
  const idPengirim = [...(m.ids || []), nomorDari(m.sender)].filter(Boolean)
  const idBot = [nomorDari(sock.user?.id), nomorDari(sock.user?.lid)].filter(Boolean)
  const semuaId = (p) => [p.id, p.lid, p.phoneNumber].filter(Boolean).map(nomorDari)
  const cari = (cocok) => meta.participants.find((p) => semuaId(p).some(cocok))

  const pengirim = cari((i) => idPengirim.includes(i))
  const bot = cari((i) => idBot.includes(i))
  return { meta, isAdmin: !!pengirim?.admin, isBotAdmin: !!bot?.admin }
}

export async function butuhAdmin(sock, m) {
  if (!m.isGroup) {
    await m.balas('Perintah ini hanya untuk grup.')
    return null
  }
  const g = await infoGrup(sock, m)
  if (!g.isAdmin && !m.isOwner) {
    await m.balas('⛔ Perintah ini hanya untuk admin grup.')
    return null
  }
  return g
}