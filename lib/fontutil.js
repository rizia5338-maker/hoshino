import { GlobalFonts } from '@napi-rs/canvas'
import fs from 'fs'
import { fileURLToPath } from 'url'

export let FONT = 'sans-serif'
try {
  const dir = fileURLToPath(new URL('../fonts/', import.meta.url))
  const f = fs.readdirSync(dir).find((x) => /\.(ttf|otf)$/i.test(x))
  if (f) {
    GlobalFonts.registerFromPath(dir + f, 'FxFont')
    FONT = 'FxFont'
  }
} catch {}
