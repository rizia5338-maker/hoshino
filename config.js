import 'dotenv/config'

// ==================================================
// BANTUAN ENV
// ==================================================

const env = (key, fallback = '') => {
  const v = process.env[key]
  return v && v.trim() ? v.trim() : fallback
}

const envBool = (key, fallback = false) => {
  const v = env(key, '').toLowerCase()
  if (!v) return fallback
  return ['1', 'true', 'ya', 'yes', 'on', 'aktif'].includes(v)
}

const envNum = (key, fallback = 0) => {
  const v = Number(env(key, ''))
  return Number.isFinite(v) ? v : fallback
}

// ==================================================
// KUNCI AI
// ==================================================

const aiKey = env('AI_KEY')
const grokKey = env('GROK_KEY')

// ==================================================
// CONFIG
// ==================================================

export const config = {
  // ---------- IDENTITAS BOT ----------
  namaBot: env('NAMA_BOT', 'Hoshino'),
  prefix: '.',
  sessionDir: env('SESSION_DIR', 'session'),
  dbFile: env('DB_FILE', 'db.json'),

  // ---------- BRANDING ----------
  saluran: env(
    'SALURAN',
    'https://whatsapp.com/channel/0029VbDYBVwIHphQeDxnku3s'
  ),
  menuFoto: env('MENU_FOTO', 'Hoshino.jpg'),

  // ---------- OWNER ----------
  // Nomor owner utama (bisa lebih dari satu, pisah koma di .env)
  // Contoh .env: OWNER=6281234567890,6289876543210
  owner: env('OWNER', '')
    .split(',')
    .map((s) => s.replace(/[^0-9]/g, ''))
    .filter(Boolean),
  ownerExtra: env('OWNER_EXTRA', '')
    .split(',')
    .map((s) => s.replace(/[^0-9]/g, ''))
    .filter(Boolean),

  // ---------- ZONA WAKTU ----------
  // Dipakai hoshino.js & fitur lain yang butuh waktu.
  timezone: env('TIMEZONE', 'Asia/Jakarta'),
  locale: env('LOCALE', 'id-ID'),
  labelZona: env('LABEL_ZONA', 'WIB (Asia/Jakarta)'),

  // ---------- AI: HOSHINO (GROQ) ----------
  ai: {
    key: aiKey,
    model: env('AI_MODEL', 'llama-3.3-70b-versatile'),
    url: env(
      'AI_URL',
      'https://api.groq.com/openai/v1/chat/completions'
    ),
    aktif: Boolean(aiKey),

    // ---------- AI: GROK (OPENROUTER) ----------
    grokKey,
    grokModel: env('GROK_MODEL', 'openai/gpt-oss-120b'),
    grokUrl: env(
      'GROK_URL',
      'https://openrouter.ai/api/v1/chat/completions'
    ),
    grokAktif: Boolean(grokKey)
  },

  // ---------- BATAS FITUR AI ----------
  // Dipakai hoshino.js (biar gampang diubah tanpa edit file fitur)
  batas: {
    harian: envNum('AI_BATAS_HARIAN', 5),
    vip: envNum('AI_BATAS_VIP', 10),
    global: envNum('AI_BATAS_GLOBAL', 40),
    perMenit: envNum('AI_BATAS_PER_MENIT', 15),
    jeda: envNum('AI_JEDA_MS', 10000),
    maksPesan: envNum('AI_MAKS_PESAN', 500),
    maksRiwayat: envNum('AI_MAKS_RIWAYAT', 12),
    idle: envNum('AI_IDLE_MS', 30 * 60 * 1000),
    jedaKuota: envNum('AI_JEDA_KUOTA_MS', 60 * 1000),
    timeout: envNum('AI_TIMEOUT_MS', 45000)
  },

  // ---------- FITUR ON/OFF ----------
  fitur: {
    ai: envBool('FITUR_AI', true),
    grok: envBool('FITUR_GROK', true),
    debug: envBool('DEBUG', false)
  },

  // ---------- KATEGORI MENU ----------
  kategori: {
    info: '📌 INFO',
    game: '🎮 PERMAINAN',
    rpg: '🎒 RPG & PETUALANG',
    media: '📥 DOWNLOAD & MEDIA',
    fun: '🎉 FUN',
    tools: '🛠️ ALAT',
    group: '👥 GRUP',
    database: '💾 DATABASE',
    vip: '👑 VIP SHOP',
    ai: '🧠 AI',
    owner: '👑 OWNER'
  }
}

// ==================================================
// VALIDASI SEDERHANA (hanya warning, tidak crash)
// ==================================================

const cekUrl = (name, url) => {
  try {
    new URL(url)
  } catch {
    console.warn(`⚠️  config.${name} bukan URL valid: "${url}"`)
  }
}

cekUrl('ai.url', config.ai.url)
cekUrl('ai.grokUrl', config.ai.grokUrl)
cekUrl('saluran', config.saluran)

if (!config.ai.aktif) {
  console.warn('⚠️  AI_KEY kosong — fitur .hoshino tidak akan aktif.')
}

if (!config.ai.grokAktif && config.fitur.grok) {
  console.warn('⚠️  GROK_KEY kosong — fitur Grok tidak akan aktif.')
}

if (config.owner.length === 0) {
;
}

export default config