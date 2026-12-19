import readline from 'readline'

export const tanya = (q) =>
  new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    rl.question(q, (a) => {
      rl.close()
      res(a)
    })
  })

export const bersihkanNomor = (n) => n.replace(/[^0-9]/g, '')
export const nomorDari = (jid = '') => jid.split('@')[0].split(':')[0]
export const acak = (arr) => arr[Math.floor(Math.random() * arr.length)]
export const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1))

export const waktuAktif = () => {
  const s = Math.floor(process.uptime())
  return `${Math.floor(s / 3600)}j ${Math.floor((s % 3600) / 60)}m ${s % 60}d`
}

export const hash = (str) => {
  let h = 0
  for (const c of str.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 1000003
  return h
}

export const namaMode = { public: '🌍 public', private: '🔒 private', group: '👥 group' }