import { nomorDari, bersihkanNomor } from './util.js'

// Ambil target dari tag (@), reply, atau nomor yang diketik
export function ambilTarget(m) {
  const ctx = m.raw.message?.extendedTextMessage?.contextInfo
  const tag = ctx?.mentionedJid?.[0]
  if (tag) return { jid: tag, nomor: nomorDari(tag) }
  if (ctx?.participant) return { jid: ctx.participant, nomor: nomorDari(ctx.participant) }
  const n = bersihkanNomor(m.args[0] || '')
  if (n.length >= 8 && n.length <= 15) return { jid: n + '@s.whatsapp.net', nomor: n }
  return null
}