import fs from 'fs'

const FILE = new URL('../data/apikey.json', import.meta.url).pathname

function baca() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')) } catch { return {} }
}

export const getKey = (nama = 'editimg') => baca()[nama] || ''

export function setKey(nama, nilai) {
  const d = baca()
  d[nama] = nilai
  fs.mkdirSync(new URL('../data/', import.meta.url).pathname, { recursive: true })
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2), { mode: 0o600 })
}

export function hapusKey(nama = 'editimg') {
  const d = baca()
  delete d[nama]
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2), { mode: 0o600 })
}

export const topeng = (k) => (k.length > 8 ? k.slice(0, 4) + '••••' + k.slice(-3) : '••••')
