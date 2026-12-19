import { createCanvas, loadImage } from '@napi-rs/canvas'
import { FONT } from './fontutil.js'

const W = 1145, H = 1145
const TXT = '#f3ecff', SOFT = '#cdbcf5', RING = '#c9a8ff'

const rand = (a, b) => a + Math.random() * (b - a)
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(1) + 'K' : String(n))

function rr(g, x, y, w, h, r) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

function panel(g, x, y, w, h, r, glow = true) {
  g.save()
  rr(g, x, y, w, h, r)
  g.fillStyle = 'rgba(30,18,60,0.55)'
  g.fill()
  if (glow) { g.shadowColor = '#a784ff'; g.shadowBlur = 18 }
  g.strokeStyle = 'rgba(200,170,255,0.85)'
  g.lineWidth = 3
  g.stroke()
  g.restore()
}

function kaca(g, x, y, w, h, r) {
  rr(g, x, y, w, h, r)
  g.fillStyle = 'rgba(220,200,255,0.20)'
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.28)'
  g.lineWidth = 1.5
  g.stroke()
}

function teksFit(g, t, lebar) {
  let s = String(t)
  while (s.length > 2 && g.measureText(s).width > lebar) s = s.slice(0, -2)
  return s === String(t) ? s : s + '…'
}

function bungkus(g, t, lebar, maks) {
  const out = []
  let cur = ''
  for (const k of String(t).split(/\s+/)) {
    const c = cur ? cur + ' ' + k : k
    if (g.measureText(c).width > lebar && cur) { out.push(cur); cur = k } else cur = c
  }
  if (cur) out.push(cur)
  if (out.length > maks) { out.length = maks; out[maks - 1] = teksFit(g, out[maks - 1] + '…', lebar) }
  return out
}

// ---------- hiasan ----------
function kelopak(g, x, y, s, rot, a) {
  g.save()
  g.translate(x, y); g.rotate(rot); g.globalAlpha = a
  g.fillStyle = '#ffc2e6'
  g.beginPath()
  g.moveTo(0, -s)
  g.bezierCurveTo(s * 0.9, -s * 0.6, s * 0.7, s * 0.7, 0, s)
  g.bezierCurveTo(-s * 0.7, s * 0.7, -s * 0.9, -s * 0.6, 0, -s)
  g.fill()
  g.restore()
}

function bunga(g, x, y, r, a = 0.95) {
  g.save()
  g.translate(x, y); g.globalAlpha = a
  for (let i = 0; i < 5; i++) {
    g.save()
    g.rotate((i * Math.PI * 2) / 5)
    g.fillStyle = '#ffd3ee'
    g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.42, r * 0.62, 0, 0, Math.PI * 2); g.fill()
    g.strokeStyle = 'rgba(214,120,190,0.6)'; g.lineWidth = 1.5; g.stroke()
    g.restore()
  }
  g.fillStyle = '#ffb3dc'
  g.beginPath(); g.arc(0, 0, r * 0.2, 0, Math.PI * 2); g.fill()
  g.restore()
}

function kilau(g, x, y, s, c = '#ffffff') {
  g.fillStyle = c
  g.beginPath()
  g.moveTo(x, y - s)
  g.quadraticCurveTo(x, y, x + s, y)
  g.quadraticCurveTo(x, y, x, y + s)
  g.quadraticCurveTo(x, y, x - s, y)
  g.quadraticCurveTo(x, y, x, y - s)
  g.fill()
}

// ---------- ikon ----------
function bintang(g, cx, cy, r, c) {
  g.fillStyle = c; g.beginPath()
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad)
  }
  g.closePath(); g.fill()
}
function hati(g, cx, cy, s, c) {
  g.fillStyle = c; g.beginPath()
  g.moveTo(cx, cy + s * 0.9)
  g.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.7, cy - s * 1.1, cx, cy - s * 0.35)
  g.bezierCurveTo(cx + s * 0.7, cy - s * 1.1, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9)
  g.fill()
}
function petir(g, cx, cy, s, c) {
  g.fillStyle = c; g.beginPath()
  g.moveTo(cx + s * 0.2, cy - s); g.lineTo(cx - s * 0.6, cy + s * 0.15); g.lineTo(cx - s * 0.05, cy + s * 0.15)
  g.lineTo(cx - s * 0.2, cy + s); g.lineTo(cx + s * 0.6, cy - s * 0.2); g.lineTo(cx + s * 0.05, cy - s * 0.2)
  g.closePath(); g.fill()
}
function mahkota(g, cx, cy, s, c) {
  g.fillStyle = c; g.beginPath()
  g.moveTo(cx - s, cy + s * 0.6); g.lineTo(cx - s, cy - s * 0.4); g.lineTo(cx - s * 0.5, cy + s * 0.05)
  g.lineTo(cx, cy - s * 0.7); g.lineTo(cx + s * 0.5, cy + s * 0.05); g.lineTo(cx + s, cy - s * 0.4)
  g.lineTo(cx + s, cy + s * 0.6); g.closePath(); g.fill()
}
function berlian(g, cx, cy, s, c) {
  g.fillStyle = c; g.beginPath()
  g.moveTo(cx - s, cy - s * 0.3); g.lineTo(cx - s * 0.5, cy - s * 0.8); g.lineTo(cx + s * 0.5, cy - s * 0.8)
  g.lineTo(cx + s, cy - s * 0.3); g.lineTo(cx, cy + s); g.closePath(); g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2
  g.beginPath(); g.moveTo(cx - s, cy - s * 0.3); g.lineTo(cx + s, cy - s * 0.3)
  g.moveTo(cx - s * 0.3, cy - s * 0.3); g.lineTo(cx, cy + s); g.moveTo(cx + s * 0.3, cy - s * 0.3); g.lineTo(cx, cy + s); g.stroke()
}
function orang(g, cx, cy, s, c) {
  g.fillStyle = c
  g.beginPath(); g.arc(cx, cy - s * 0.35, s * 0.4, 0, Math.PI * 2); g.fill()
  g.beginPath(); g.ellipse(cx, cy + s * 0.75, s * 0.75, s * 0.5, 0, Math.PI, Math.PI * 2); g.fill()
}
function kartuId(g, cx, cy, s, c) {
  g.fillStyle = c; rr(g, cx - s, cy - s * 0.7, s * 2, s * 1.4, 5); g.fill()
  g.fillStyle = 'rgba(40,20,80,0.9)'
  g.beginPath(); g.arc(cx - s * 0.5, cy - s * 0.1, s * 0.25, 0, Math.PI * 2); g.fill()
  g.fillRect(cx + s * 0.05, cy - s * 0.3, s * 0.7, s * 0.14); g.fillRect(cx + s * 0.05, cy + s * 0.05, s * 0.7, s * 0.14)
}
function gelembung(g, cx, cy, s, c) {
  g.fillStyle = c; rr(g, cx - s, cy - s * 0.75, s * 2, s * 1.35, s * 0.5); g.fill()
  g.beginPath(); g.moveTo(cx - s * 0.5, cy + s * 0.5); g.lineTo(cx - s * 0.8, cy + s); g.lineTo(cx - s * 0.1, cy + s * 0.55); g.fill()
}
function grup(g, cx, cy, s, c) {
  g.fillStyle = c
  for (const dx of [-s * 0.65, s * 0.65]) { g.beginPath(); g.arc(cx + dx, cy - s * 0.35, s * 0.33, 0, Math.PI * 2); g.fill() }
  g.beginPath(); g.arc(cx, cy - s * 0.2, s * 0.42, 0, Math.PI * 2); g.fill()
  g.beginPath(); g.ellipse(cx, cy + s * 0.85, s * 0.8, s * 0.5, 0, Math.PI, Math.PI * 2); g.fill()
}
function kalender(g, cx, cy, s, c) {
  g.fillStyle = c; rr(g, cx - s * 0.85, cy - s * 0.8, s * 1.7, s * 1.7, 5); g.fill()
  g.fillStyle = 'rgba(40,20,80,0.9)'; g.fillRect(cx - s * 0.85, cy - s * 0.35, s * 1.7, s * 0.14)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(cx - s * 0.6 + i * s * 0.5, cy + s * 0.05 + j * s * 0.4, s * 0.3, s * 0.25)
}
function batang(g, cx, cy, s, c) {
  g.fillStyle = c
  g.fillRect(cx - s * 0.8, cy + s * 0.1, s * 0.4, s * 0.8)
  g.fillRect(cx - s * 0.2, cy - s * 0.4, s * 0.4, s * 1.3)
  g.fillRect(cx + s * 0.4, cy - s * 0.9, s * 0.4, s * 1.8)
}
function pita(g, cx, cy, s, c) {
  g.strokeStyle = c; g.lineWidth = 4
  g.beginPath(); g.arc(cx, cy - s * 0.2, s * 0.65, 0, Math.PI * 2); g.stroke()
  g.fillStyle = c
  g.beginPath(); g.moveTo(cx - s * 0.5, cy + s * 0.3); g.lineTo(cx - s * 0.7, cy + s * 1); g.lineTo(cx - s * 0.2, cy + s * 0.75); g.lineTo(cx, cy + s * 1); g.lineTo(cx, cy + s * 0.4); g.fill()
}
function centang(g, cx, cy, s, c) {
  g.strokeStyle = c; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'
  g.beginPath(); g.moveTo(cx - s * 0.45, cy); g.lineTo(cx - s * 0.1, cy + s * 0.35); g.lineTo(cx + s * 0.5, cy - s * 0.35); g.stroke()
}
function pensil(g, cx, cy, s, c) {
  g.save(); g.translate(cx, cy); g.rotate(Math.PI / 4)
  g.fillStyle = c; g.fillRect(-s * 0.18, -s * 0.8, s * 0.36, s * 1.3)
  g.beginPath(); g.moveTo(-s * 0.18, s * 0.5); g.lineTo(s * 0.18, s * 0.5); g.lineTo(0, s * 0.85); g.fill()
  g.restore()
}

function hexagon(g, cx, cy, r, isi, stroke) {
  g.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
  }
  g.closePath()
  g.fillStyle = isi; g.fill()
  g.strokeStyle = stroke; g.lineWidth = 5; g.stroke()
}

export async function buatKartu(d) {
  const c = createCanvas(W, H)
  const g = c.getContext('2d')
  g.textBaseline = 'middle'

  // ----- latar -----
  const bg = g.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#1a1233'); bg.addColorStop(0.5, '#3a2a6e'); bg.addColorStop(1, '#221640')
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  if (d.latar) {
    try {
      const im = await loadImage(d.latar)
      const s = Math.max(W / im.width, H / im.height)
      g.globalAlpha = 0.5
      g.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s)
      g.globalAlpha = 1
    } catch {}
  }
  const ov = g.createLinearGradient(0, 0, 0, H)
  ov.addColorStop(0, 'rgba(40,20,90,0.35)'); ov.addColorStop(1, 'rgba(20,10,50,0.6)')
  g.fillStyle = ov; g.fillRect(0, 0, W, H)

  for (let i = 0; i < 26; i++) kelopak(g, rand(0, W), rand(0, H), rand(10, 22), rand(0, 6.28), rand(0.25, 0.7))
  bunga(g, 40, 30, 52); bunga(g, 150, 15, 40); bunga(g, 15, 150, 42)
  bunga(g, 1115, 640, 50); bunga(g, 1100, 760, 40); bunga(g, 30, 1110, 46)
  bunga(g, 1120, 1080, 44); bunga(g, 330, 1130, 36)
  kilau(g, 438, 135, 15); kilau(g, 1060, 80, 11); kilau(g, 300, 960, 9, '#e8d9ff')

  // ----- judul -----
  panel(g, 36, 95, 680, 73, 36)
  mahkota(g, 90, 132, 20, '#e6d6ff')
  g.fillStyle = TXT; g.textAlign = 'left'; g.font = `600 36px ${FONT}`
  g.fillText('Profil Pengguna', 143, 133)
  g.textAlign = 'right'; g.fillStyle = '#e6d6ff'; g.font = `italic 34px ${FONT}`
  g.fillText(d.namaBot || 'Hoshino Bot', 1048, 140)
  bunga(g, 1080, 140, 20)

  // ----- foto profil -----
  const cx = 259, cy = 388, R = 196
  g.save()
  g.shadowColor = '#a784ff'; g.shadowBlur = 40
  g.strokeStyle = RING; g.lineWidth = 9
  g.beginPath(); g.arc(cx, cy, R + 12, 0, Math.PI * 2); g.stroke()
  g.restore()
  g.save()
  g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip()
  if (d.avatar) {
    try {
      const im = await loadImage(d.avatar)
      const s = Math.max((R * 2) / im.width, (R * 2) / im.height)
      g.drawImage(im, cx - (im.width * s) / 2, cy - (im.height * s) / 2, im.width * s, im.height * s)
    } catch { d.avatar = null }
  }
  if (!d.avatar) {
    g.fillStyle = '#2c2250'; g.fillRect(cx - R, cy - R, R * 2, R * 2)
    g.fillStyle = '#e8ddff'; g.textAlign = 'center'; g.font = `bold 190px ${FONT}`
    g.fillText((d.nama[0] || '?').toUpperCase(), cx, cy + 8)
  }
  g.restore()
  bunga(g, 105, 245, 50); bunga(g, 105, 510, 42)

  // ----- info -----
  const X = 520
  g.textAlign = 'left'
  orang(g, 535, 243, 14, SOFT)
  g.fillStyle = SOFT; g.font = `27px ${FONT}`
  g.fillText('Nama Pengguna', 575, 243)

  g.fillStyle = '#ffffff'; g.font = `bold 62px ${FONT}`
  const nama = teksFit(g, d.nama, d.verified ? 440 : 520)
  g.fillText(nama, X, 307)
  if (d.verified) {
    const bx = X + g.measureText(nama).width + 36
    g.fillStyle = '#a784ff'; g.beginPath(); g.arc(bx, 305, 21, 0, Math.PI * 2); g.fill()
    centang(g, bx, 305, 17, '#ffffff')
  }

  kaca(g, 495, 353, 607, 64, 32)
  g.fillStyle = TXT; g.font = `italic 30px ${FONT}`; g.textAlign = 'left'
  g.fillText(teksFit(g, d.bio, 510), 530, 386)
  pensil(g, 1062, 385, 17, '#efe6ff')

  const baris = [
    [468, kartuId, 'ID WhatsApp'],
    [527, bintang, 'Level'],
    [581, petir, 'XP'],
    [631, null, 'Status'],
  ]
  for (const [y, ikon, label] of baris) {
    if (ikon) ikon(g, 533, y, 17, '#e3d6ff')
    else { g.fillStyle = '#e3d6ff'; g.beginPath(); g.arc(533, y, 13, 0, Math.PI * 2); g.fill() }
    g.fillStyle = TXT; g.font = `29px ${FONT}`; g.textAlign = 'left'
    g.fillText(label, 580, y)
  }
  g.font = `31px ${FONT}`
  g.fillText(d.nomor, 783, 468)
  g.fillText(`Lv. ${d.level}`, 703, 527)
  g.fillText(`${d.poin} / ${d.xpNext}`, 703, 581)

  rr(g, 803, 517, 232, 22, 11); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill()
  rr(g, 803, 517, Math.max(22, (232 * d.persen) / 100), 22, 11)
  const pg = g.createLinearGradient(803, 0, 1035, 0)
  pg.addColorStop(0, '#9b6bff'); pg.addColorStop(1, '#c9a8ff')
  g.fillStyle = pg; g.fill()
  g.textAlign = 'right'; g.fillText(`${d.persen}%`, 1100, 527)

  g.textAlign = 'left'
  g.fillStyle = d.online ? '#5fe08c' : '#8d8aa6'
  g.beginPath(); g.arc(715, 631, 13, 0, Math.PI * 2); g.fill()
  g.fillStyle = TXT; g.fillText(d.online ? 'Online' : '-', 750, 631)

  // ----- tentang saya -----
  panel(g, 38, 672, 512, 238, 28)
  g.fillStyle = '#e3d6ff'; g.font = `bold 70px ${FONT}`; g.textAlign = 'left'
  g.fillText('“', 66, 716)
  g.fillStyle = TXT; g.font = `600 30px ${FONT}`
  g.fillText('Tentang Saya', 127, 702)
  kaca(g, 48, 740, 492, 140, 22)
  g.fillStyle = TXT; g.font = `italic 31px ${FONT}`
  const ls = bungkus(g, d.tentang, 440, 3)
  ls.forEach((t, i) => g.fillText(t, 72, 772 + i * 40 - (ls.length - 1) * 5))
  g.strokeStyle = 'rgba(230,214,255,0.8)'; g.lineWidth = 2
  g.beginPath(); g.moveTo(200, 898); g.lineTo(355, 898); g.stroke()
  kilau(g, 372, 898, 9)

  // ----- statistik -----
  panel(g, 568, 672, 538, 238, 28)
  batang(g, 612, 702, 18, '#e3d6ff')
  g.fillStyle = TXT; g.font = `600 30px ${FONT}`; g.textAlign = 'left'
  g.fillText('Statistik', 652, 702)
  kaca(g, 578, 732, 518, 166, 22)
  const st = [
    [gelembung, 'Total Chat', fmt(d.chat)],
    [hati, 'Total Reaksi', fmt(d.reaksi)],
    [grup, 'Total Grup', d.grup],
    [kalender, 'Bergabung Sejak', d.gabung],
  ]
  st.forEach(([ikon, lb, v], i) => {
    const y = 763 + i * 41
    ikon(g, 622, y, 14, '#e3d6ff')
    g.fillStyle = TXT; g.font = `27px ${FONT}`; g.textAlign = 'left'
    g.fillText(lb, 662, y)
    g.font = `600 27px ${FONT}`; g.textAlign = 'right'
    g.fillText(String(v), 1068, y)
  })

  // ----- badge -----
  panel(g, 38, 928, 488, 160, 28)
  pita(g, 82, 958, 14, '#e3d6ff')
  g.fillStyle = TXT; g.font = `600 28px ${FONT}`; g.textAlign = 'left'
  g.fillText('Badge', 120, 956)
  const lencana = [
    [d.badge.bintang, '#e8b730', '#f5d56a', (x, y) => bintang(g, x, y, 22, '#fff2b8')],
    [d.badge.mahkota, '#7a4fd0', '#a784ff', (x, y) => mahkota(g, x, y, 20, '#e6d6ff')],
    [d.badge.berlian, '#2f7fd8', '#7ec3ff', (x, y) => berlian(g, x, y, 20, '#bfe6ff')],
    [d.badge.hati, '#b52a78', '#ff6fb8', (x, y) => hati(g, x, y + 2, 17, '#ffc2e6')],
    [d.badge.vip, '#d9a521', '#ffe08a', (x, y) => { g.fillStyle = '#fff2b8'; g.font = `bold 28px ${FONT}`; g.textAlign = 'center'; g.fillText('VIP', x, y + 2) }],
  ]
  lencana.forEach(([aktif, isi, tepi, gbr], i) => {
    const x = 98 + i * 86, y = 1022
    g.save()
    g.globalAlpha = aktif ? 1 : 0.28
    hexagon(g, x, y, 40, isi, tepi)
    gbr(x, y)
    g.restore()
  })

  // ----- kutipan -----
  g.fillStyle = '#e6d6ff'; g.textAlign = 'left'; g.font = `italic 34px ${FONT}`
  g.fillText('Tetap semangat,', 560, 990)
  g.fillText('dan jangan lupa bahagia', 548, 1034)
  g.font = `italic 26px ${FONT}`; g.fillStyle = SOFT
  g.fillText('— ' + teksFit(g, d.nama, 380), 640, 1078)

  return c.toBuffer('image/png')
}
