import { db } from './db.js'

// Pengaturan per grup, dengan nilai awal untuk semua fitur grup
export const pengaturanGrup = (chat) => {
  db.settings.grup ||= {}
  const s = (db.settings.grup[chat] ||= {})
  s.antilink ??= false
  s.antispam ??= false
  s.welcome ??= false
  s.goodbye ??= false
  return s
}