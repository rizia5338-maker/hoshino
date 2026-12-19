// Reaksi stiker asli WhatsApp: stickerMessage yang dikaitkan ke pesan induk (association type 11)
async function baileys() {
  try { return await import('@whiskeysockets/baileys') } catch { return await import('baileys') }
}

const STICKER_ANNOTATION = 11

export async function reaksiStiker(sock, key, buf) {
  if (!key?.remoteJid || !key?.id) throw new Error('key pesan tidak lengkap')
  const { generateWAMessageContent } = await baileys()
  const isi = await generateWAMessageContent(
    { sticker: buf, isAnimated: buf.includes('ANIM') },
    { upload: sock.waUploadToServer }
  )
  if (!isi?.stickerMessage) throw new Error('stiker gagal disiapkan')
  await sock.relayMessage(key.remoteJid, {
    messageContextInfo: { messageAssociation: { associationType: STICKER_ANNOTATION, parentMessageKey: key } },
    stickerMessage: isi.stickerMessage,
  }, {})
}
