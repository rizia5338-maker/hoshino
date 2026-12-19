import { nomorDari } from '../lib/util.js'

const pilih = (arr) => arr[Math.floor(Math.random() * arr.length)]

const acak2 = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, 2)
}

const UCAPAN = [
  'Semoga langgeng 💞',
  'Jangan lupa traktir segrup, PJnya ditunggu! 🍜',
  'Cinta lokasi di grup, resmi hari ini! 💘',
  'Hai🌙',
  'Awas baper, ini murni takdir dari bot 🤭',
]

const bar = (persen, panjang = 10) => {
  const n = Math.round((persen / 100) * panjang)
  return '▰'.repeat(n) + '▱'.repeat(panjang - n)
}

const jadian = async (s, m) => {
  if (!m.chat?.endsWith('@g.us')) return m.balas('Fitur ini hanya bisa dipakai di grup.')

  const meta = await s.groupMetadata(m.chat)
  const botId = (s.user?.id || '').split(':')[0].split('@')[0]

  const anggota = meta.participants
    .map((p) => p.id)
    .filter((id) => nomorDari(id) !== botId)

  if (anggota.length < 2) return m.balas('Anggota grup kurang untuk dijodohkan.')

  const [a, b] = acak2(anggota)
  const cocok = Math.floor(Math.random() * 51) + 50 // 50-100%

  const teks = [
    '┏━━━ 💘 JADIAN 💘 ━━━┓',
    '┃ 🎉 Selamat kepada',
    `┃ @${nomorDari(a)}`,
    '┃       💞',
    `┃ @${nomorDari(b)}`,
    '┣━━━━━━━━━━━━━━━━━━',
    `┃ 💖 Kecocokan: ${cocok}%`,
    `┃ ${bar(cocok)}`,
    '┣━━━━━━━━━━━━━━━━━━',
    `┃ ${pilih(UCAPAN)}`,
    '┗━━━━━━━━━━━━━━━━━━┛',
  ].join('\n')

  await s.sendMessage(m.chat, { text: teks, mentions: [a, b] })
}

export default [
  { name: 'jadian', cat: 'fun', desc: 'Jodohkan 2 anggota grup secara acak', run: jadian },
]