import fs from 'fs'
const f = 'commands/tebakgame.js'
let s = fs.readFileSync(f, 'utf8')
if (s.includes('kirimSoal')) { console.log('Sudah dipatch.'); process.exit() }

const HELPER = `import { HERO, FF, BENDERA } from '../lib/tebakdata.js'
import fs from 'fs'
import sharp from 'sharp'

const DIR_GAMBAR = new URL('../media/tebak/', import.meta.url).pathname

function cariFile(folder, nama) {
  const dir = DIR_GAMBAR + folder + '/'
  try {
    const n = norm(nama)
    const f = fs.readdirSync(dir).find((x) => /\\.(jpe?g|png|webp)$/i.test(x) && norm(x.replace(/\\.[^.]+$/, '')) === n)
    return f ? dir + f : null
  } catch { return null }
}

async function renderGambar(s) {
  let buf
  if (s.file) buf = fs.readFileSync(s.file)
  else {
    const r = await fetch(s.url, { signal: AbortSignal.timeout(10000) })
    if (!r.ok) throw new Error('unduh gambar gagal ' + r.status)
    buf = Buffer.from(await r.arrayBuffer())
  }
  let img = await sharp(buf).rotate().resize(720, 720, { fit: 'inside', withoutEnlargement: true }).toBuffer()
  const blok = s.samar?.[s.shown - 1] || 0
  if (blok > 0) {
    const { width: w, height: h } = await sharp(img).metadata()
    const kecil = await sharp(img).resize(Math.max(2, Math.round(w / blok)), Math.max(2, Math.round(h / blok))).toBuffer()
    img = await sharp(kecil).resize(w, h, { kernel: 'nearest' }).toBuffer()
  }
  return sharp(img).jpeg({ quality: 88 }).toBuffer()
}

async function kirimSoal(sock, m, s) {
  const teks = teksSoal(s)
  if (s.file || s.url) {
    try {
      return await sock.sendMessage(m.chat, { image: await renderGambar(s), caption: teks }, { quoted: m.raw })
    } catch (e) {
      console.error('tebak gambar gagal:', e.message)
    }
  }
  return m.balas(teks)
}
`

const edit = [
  ["import { HERO, FF, BENDERA } from '../lib/tebakdata.js'\n", HELPER],
  ["clue: [h.c[0], \`Role: \${h.r}\`, h.c[1], h.c[2]],",
   "clue: [h.c[0], \`Role: \${h.r}\`, h.c[1], h.c[2]],\n        file: cariFile('heroml', h.n),\n        samar: [30, 18, 10, 0],"],
  ["clue: [c.e, \`Tipe kemampuan: \${c.t}\`, c.x, \`Nama kemampuan: \${c.k}\`],",
   "clue: [c.e, \`Tipe kemampuan: \${c.t}\`, c.x, \`Nama kemampuan: \${c.k}\`],\n        file: cariFile('ff', c.n),\n        samar: [30, 18, 10, 0],"],
  ["        kunci: [nama, ...alias],\n",
   "        kunci: [nama, ...alias],\n        url: \`https://flagcdn.com/w640/\${kode.toLowerCase()}.png\`,\n"],
  ["  await m.balas(teksSoal(baru))", "  await kirimSoal(sock, m, baru)"],
  ["    return m.balas(teksSoal(s))", "    return kirimSoal(sock, m, s)"],
]
for (const [a, b] of edit) {
  if (!s.includes(a)) { console.log('GAGAL, tidak ketemu:', a); process.exit(1) }
  s = s.replace(a, () => b)
}
fs.writeFileSync(f, s)
console.log('Beres ✅')
