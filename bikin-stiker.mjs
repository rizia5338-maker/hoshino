import sharp from 'sharp'
const src = process.argv[2]
if (!src) { console.log('Pakai: node bikin-stiker.mjs <file gambar>'); process.exit(1) }
await sharp(src)
  .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .webp({ quality: 90 })
  .toFile('media/dongo.webp')
console.log('Stiker jadi: media/dongo.webp ✅')
