import fs from 'fs'
const f = 'commands/editimg.js'
let s = fs.readFileSync(f, 'utf8')
const a = s.indexOf('async function upload')
const b = s.indexOf('\n}\n', a)
if (a < 0 || b < 0) { console.log('GAGAL: fungsi upload tidak ketemu'); process.exit(1) }

const baru = `async function upload(buf) {
  const blob = () => new Blob([buf], { type: 'image/jpeg' })
  const coba = [
    async () => {
      const f = new FormData()
      f.append('reqtype', 'fileupload')
      f.append('fileToUpload', blob(), 'in.jpg')
      return (await (await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: f })).text()).trim()
    },
    async () => {
      const f = new FormData()
      f.append('reqtype', 'fileupload')
      f.append('time', '1h')
      f.append('fileToUpload', blob(), 'in.jpg')
      return (await (await fetch('https://litterbox.catbox.moe/resources/internals/api.php', { method: 'POST', body: f })).text()).trim()
    },
    async () => {
      const f = new FormData()
      f.append('files[]', blob(), 'in.jpg')
      return (await (await fetch('https://uguu.se/upload?output=text', { method: 'POST', body: f })).text()).trim()
    },
  ]
  for (const fn of coba) {
    try {
      const url = await fn()
      if (url.startsWith('http')) return url
    } catch {}
  }
  throw new Error('Upload gambar gagal di semua layanan')
}`
s = s.slice(0, a) + baru + s.slice(b + 2)
fs.writeFileSync(f, s)
console.log('Beres ✅')
