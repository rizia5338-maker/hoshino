import { downloadMediaMessage } from '@whiskeysockets/baileys'

// Ambil gambar dari pesan ini atau dari pesan yang di-reply
export async function ambilGambar(m) {
  const ctx = m.raw.message?.extendedTextMessage?.contextInfo
  let target = null
  if (m.raw.message?.imageMessage) target = m.raw
  else if (ctx?.quotedMessage?.imageMessage) {
    target = {
      key: { remoteJid: m.chat, id: ctx.stanzaId, participant: ctx.participant },
      message: ctx.quotedMessage,
    }
  }
  if (!target) return null
  return downloadMediaMessage(target, 'buffer', {})
}
