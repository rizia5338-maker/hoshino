import { getUser, simpanDB } from '../../lib/db.js'
import { acak } from '../../lib/util.js'
import { config } from '../../config.js'
import * as GT from '../../lib/gametimer.js'

const PESAN_SALAH = GT.PESAN_SALAH || '❌ Bot salah'
const norm = (s = '') => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const kirim = (sock, chat, text) => sock.sendMessage(chat, { text }).catch(() => {})

// ---------- Helper tampilan ----------
const GARIS = '┣┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈'
const kotak = (judul, baris = [], footer = '') => {
  const isi = baris.map((b) => (b === '---' ? GARIS : b === '' ? '┃' : `┃  ${b}`))
  return [
    `╭━━━━━━━━━━━━━━━━╮`,
    `┃  ✦ *${judul}* ✦`,
    `╰━┳━━━━━━━━━━━━━━╯`,
    ...isi,
    footer ? `╰━ ${footer}` : '╰━━━━━━━━━━━━━━━━',
  ].join('\n')
}

const bar = (sisa, total, panjang = 8) => {
  const isi = Math.max(0, Math.min(panjang, Math.round((sisa / total) * panjang)))
  return '▰'.repeat(isi) + '▱'.repeat(panjang - isi)
}

const topeng = (nama, buka = () => false) =>
  [...nama]
    .map((c, i) => (/[A-Za-z0-9]/.test(c) ? (buka(i) ? `*${c.toUpperCase()}*` : '▢') : '·'))
    .join(' ')

const hurufAwal = (n) => topeng(n, (i) => i === 0)
const hurufSeparuh = (n) => topeng(n, (i) => i === 0 || i % 2 === 0)
const huruf = (n) => n.replace(/[^A-Za-z0-9]/g, '').length

// ---------- Mesin game ----------
function buatTebak(o) {
  const games = new Map() // chat -> { s, timers }

  const selesai = (chat) => {
    const g = games.get(chat)
    if (g) {
      g.timers.forEach(clearTimeout)
      games.delete(chat)
    }
    return g
  }

  return {
    name: o.nama,
    cat: 'game',
    desc: `${o.desc}, hadiah ${o.hadiah} poin, waktu ${o.detik} detik`,
    aktif: (chat) => games.has(chat),

    run: async (sock, m) => {
      if (games.has(m.chat)) {
        return m.balas(
          kotak('SOAL MASIH AKTIF', ['⚠️ Jawab dulu soal sebelumnya ya.'], `Ketik *${config.prefix}nyerah* untuk menyerah`)
        )
      }
      const s = acak(o.soal)
      const g = { s, timers: [] }
      games.set(m.chat, g)

      try {
        await m.balas(
          kotak(`${o.ikon} ${o.judul}`, [
            '',
            ...o.teksSoal(s),
            '',
            '---',
            `💡 Petunjuk`,
            `   ${hurufAwal(s.n)}`,
            `🔤 Panjang : *${huruf(s.n)} huruf*`,
            '---',
            `🎁 Hadiah : *${o.hadiah} poin*`,
            `⏱️ Waktu  : *${o.detik} detik*`,
            `   ${bar(o.detik, o.detik)}`,
          ], '_Balas langsung dengan jawabanmu_ ✨')
        )
      } catch (e) {
        selesai(m.chat)
        throw e
      }

      for (const sisa of [30, 10]) {
        if (sisa < o.detik) {
          g.timers.push(
            setTimeout(() => {
              if (games.get(m.chat) !== g) return
              const hint = sisa === 30 ? hurufSeparuh(s.n) : hurufAwal(s.n)
              kirim(
                sock,
                m.chat,
                kotak(`⏳ SISA ${sisa} DETIK`, [
                  `   ${bar(sisa, o.detik)}`,
                  '',
                  `💡 ${hint}`,
                ], sisa === 30 ? 'Ayo semangat! 🔥' : 'Cepat, hampir habis! ⚡')
              )
            }, (o.detik - sisa) * 1000)
          )
        }
      }
      g.timers.push(
        setTimeout(() => {
          if (games.get(m.chat) !== g) return
          selesai(m.chat)
          kirim(
            sock,
            m.chat,
            kotak('⏰ WAKTU HABIS', [
              `   ${bar(0, o.detik)}`,
              '',
              `🎯 Jawaban : *${s.n}*`,
            ], 'Coba lagi di soal berikutnya! 🍀')
          )
        }, o.detik * 1000)
      )
    },

    // .nyerah
    onSemua: async (sock, m) => {
      if (!games.has(m.chat) || m.teks.toLowerCase().trim() !== config.prefix + 'nyerah') return false
      const g = selesai(m.chat)
      await m.balas(kotak('🏳️ MENYERAH', ['', `🎯 Jawaban : *${g.s.n}*`], 'Tidak apa-apa, coba lagi ya! 💪'))
      return true
    },

    onMessage: async (sock, m) => {
      const g = games.get(m.chat)
      if (!g || m.teks.length > 30) return false
      if (m.teks.startsWith(config.prefix)) return false // abaikan perintah lain
      const t = norm(m.teks)
      if (!t) return false

      const benar = [g.s.n, ...g.s.a].some((v) => norm(v) === t)
      if (!benar) {
        await sock.sendMessage(m.chat, { react: { text: '❌', key: m.raw.key } }).catch(() => {})
        await m.balas(PESAN_SALAH)
        return false
      }

      selesai(m.chat)
      const u = getUser(m.sender, m.nama)
      u.poin += o.hadiah
      simpanDB()
      await m.balas(
        kotak('🎉 JAWABAN BENAR', [
          '',
          `👤 Pemain  : *${m.nama}*`,
          `🎯 Jawaban : *${g.s.n}*`,
          '---',
          `🎁 Hadiah  : *+${o.hadiah} poin*`,
          `💰 Total   : *${u.poin} poin*`,
        ], 'Mantap! Lanjut lagi? 🔥')
      )
      return true
    },
  }
}

// ---------- Data bendera ----------
const bendera = [
  { f: '🇮🇩', n: 'Indonesia', a: ['indonesia'] },
  { f: '🇯🇵', n: 'Jepang', a: ['jepang', 'japan'] },
  { f: '🇰🇷', n: 'Korea Selatan', a: ['koreaselatan', 'korea', 'korsel', 'southkorea'] },
  { f: '🇰🇵', n: 'Korea Utara', a: ['koreautara', 'korut', 'northkorea'] },
  { f: '🇨🇳', n: 'Tiongkok', a: ['tiongkok', 'china', 'cina'] },
  { f: '🇮🇳', n: 'India', a: ['india'] },
  { f: '🇹🇭', n: 'Thailand', a: ['thailand', 'thai'] },
  { f: '🇻🇳', n: 'Vietnam', a: ['vietnam'] },
  { f: '🇲🇾', n: 'Malaysia', a: ['malaysia'] },
  { f: '🇸🇬', n: 'Singapura', a: ['singapura', 'singapore'] },
  { f: '🇵🇭', n: 'Filipina', a: ['filipina', 'philippines', 'pilipina'] },
  { f: '🇦🇺', n: 'Australia', a: ['australia'] },
  { f: '🇳🇿', n: 'Selandia Baru', a: ['selandiabaru', 'newzealand'] },
  { f: '🇺🇸', n: 'Amerika Serikat', a: ['amerikaserikat', 'amerika', 'usa', 'unitedstates'] },
  { f: '🇨🇦', n: 'Kanada', a: ['kanada', 'canada'] },
  { f: '🇧🇷', n: 'Brasil', a: ['brasil', 'brazil'] },
  { f: '🇦🇷', n: 'Argentina', a: ['argentina'] },
  { f: '🇲🇽', n: 'Meksiko', a: ['meksiko', 'mexico'] },
  { f: '🇬🇧', n: 'Inggris', a: ['inggris', 'uk', 'unitedkingdom', 'britania', 'england'] },
  { f: '🇫🇷', n: 'Prancis', a: ['prancis', 'perancis', 'france'] },
  { f: '🇩🇪', n: 'Jerman', a: ['jerman', 'germany'] },
  { f: '🇮🇹', n: 'Italia', a: ['italia', 'italy'] },
  { f: '🇪🇸', n: 'Spanyol', a: ['spanyol', 'spain'] },
  { f: '🇵🇹', n: 'Portugal', a: ['portugal'] },
  { f: '🇳🇱', n: 'Belanda', a: ['belanda', 'netherlands', 'holland'] },
  { f: '🇧🇪', n: 'Belgia', a: ['belgia', 'belgium'] },
  { f: '🇨🇭', n: 'Swiss', a: ['swiss', 'switzerland'] },
  { f: '🇸🇪', n: 'Swedia', a: ['swedia', 'sweden'] },
  { f: '🇳🇴', n: 'Norwegia', a: ['norwegia', 'norway'] },
  { f: '🇩🇰', n: 'Denmark', a: ['denmark'] },
  { f: '🇫🇮', n: 'Finlandia', a: ['finlandia', 'finland'] },
  { f: '🇷🇺', n: 'Rusia', a: ['rusia', 'russia'] },
  { f: '🇺🇦', n: 'Ukraina', a: ['ukraina', 'ukraine'] },
  { f: '🇵🇱', n: 'Polandia', a: ['polandia', 'poland'] },
  { f: '🇬🇷', n: 'Yunani', a: ['yunani', 'greece'] },
  { f: '🇹🇷', n: 'Turki', a: ['turki', 'turkey', 'turkiye'] },
  { f: '🇪🇬', n: 'Mesir', a: ['mesir', 'egypt'] },
  { f: '🇿🇦', n: 'Afrika Selatan', a: ['afrikaselatan', 'southafrica'] },
  { f: '🇳🇬', n: 'Nigeria', a: ['nigeria'] },
  { f: '🇰🇪', n: 'Kenya', a: ['kenya'] },
  { f: '🇲🇦', n: 'Maroko', a: ['maroko', 'morocco'] },
  { f: '🇸🇦', n: 'Arab Saudi', a: ['arabsaudi', 'saudi', 'saudiarabia'] },
  { f: '🇦🇪', n: 'Uni Emirat Arab', a: ['uniemiratarab', 'emiratarab', 'uea', 'uae'] },
  { f: '🇮🇷', n: 'Iran', a: ['iran'] },
  { f: '🇮🇶', n: 'Irak', a: ['irak', 'iraq'] },
  { f: '🇵🇰', n: 'Pakistan', a: ['pakistan'] },
  { f: '🇧🇩', n: 'Bangladesh', a: ['bangladesh'] },
  { f: '🇱🇰', n: 'Sri Lanka', a: ['srilanka'] },
  { f: '🇳🇵', n: 'Nepal', a: ['nepal'] },
  { f: '🇲🇲', n: 'Myanmar', a: ['myanmar', 'burma'] },
  { f: '🇰🇭', n: 'Kamboja', a: ['kamboja', 'cambodia'] },
  { f: '🇱🇦', n: 'Laos', a: ['laos'] },
  { f: '🇧🇳', n: 'Brunei', a: ['brunei', 'bruneidarussalam'] },
  { f: '🇹🇱', n: 'Timor Leste', a: ['timorleste', 'timortimur', 'easttimor'] },
  { f: '🇨🇱', n: 'Chili', a: ['chili', 'chile'] },
  { f: '🇨🇴', n: 'Kolombia', a: ['kolombia', 'colombia'] },
  { f: '🇵🇪', n: 'Peru', a: ['peru'] },
  { f: '🇨🇺', n: 'Kuba', a: ['kuba', 'cuba'] },
  { f: '🇮🇪', n: 'Irlandia', a: ['irlandia', 'ireland'] },
  { f: '🇦🇹', n: 'Austria', a: ['austria', 'autria'] },
  { f: '🇭🇺', n: 'Hungaria', a: ['hungaria', 'hungary'] },
  { f: '🇨🇿', n: 'Ceko', a: ['ceko', 'czechia', 'czech'] },
]

// ---------- Data game ----------
const soalGame = [
  { e: '⚔️👑📱', c: 'MOBA 5 lawan 5 di HP. Ada hero seperti Layla dan Miya, dan tujuannya menghancurkan base musuh.', n: 'Mobile Legends', a: ['mobilelegends', 'mobilelegend', 'ml', 'mlbb'] },
  { e: '🔥🏝️🔫', c: 'Battle royale di HP dengan 50 pemain. Ada karakter yang punya skill khusus dan peta Bermuda.', n: 'Free Fire', a: ['freefire', 'ff'] },
  { e: '🪂🍳🔫', c: 'Battle royale 100 pemain, peta Erangel, dan kemenangan disebut "chicken dinner".', n: 'PUBG Mobile', a: ['pubg', 'pubgmobile', 'pubgm'] },
  { e: '⛏️🟫🧟', c: 'Dunia kotak-kotak. Kamu menambang bahan dan membangun apa saja, tapi waspada creeper.', n: 'Minecraft', a: ['minecraft'] },
  { e: '🧱🎮👶', c: 'Platform berisi ribuan game buatan pemain, karakternya berbentuk balok, mata uangnya Robux.', n: 'Roblox', a: ['roblox'] },
  { e: '🚀🕵️🔪', c: 'Ada impostor di antara kru pesawat luar angkasa. Pemain voting untuk mencari siapa yang mencurigakan.', n: 'Among Us', a: ['amongus'] },
  { e: '🌍⚔️✨', c: 'RPG dunia terbuka bertema fantasi di Teyvat, ada Paimon dan sistem gacha karakter.', n: 'Genshin Impact', a: ['genshinimpact', 'genshin'] },
  { e: '🏗️🪂🚌', c: 'Battle royale yang bisa membangun dinding dan tangga sendiri, mulai dari bus terbang.', n: 'Fortnite', a: ['fortnite'] },
  { e: '🎯🔫🦸', c: 'FPS taktis 5 lawan 5 dengan agen berskill seperti Jett dan Sage, buatan Riot Games.', n: 'Valorant', a: ['valorant'] },
  { e: '🏰⚔️🧙', c: 'Bangun desa lalu serang desa pemain lain dengan pasukan seperti Barbarian dan Archer.', n: 'Clash of Clans', a: ['clashofclans', 'coc'] },
  { e: '👑🃏⚔️', c: 'Strategi kartu real-time, tujuannya menghancurkan menara raja lawan.', n: 'Clash Royale', a: ['clashroyale', 'cr'] },
  { e: '🚇🏃🛹', c: 'Pelari kabur dari petugas di rel kereta sambil mengumpulkan koin dan menghindari rintangan.', n: 'Subway Surfers', a: ['subwaysurfers', 'subwaysurfer'] },
  { e: '🐤🟢', c: 'Burung kecil harus lolos dari celah pipa hijau, cukup dengan ketukan jari.', n: 'Flappy Bird', a: ['flappybird'] },
  { e: '🍬🍭🍫', c: 'Cocokkan tiga atau lebih permen sewarna supaya meledak dan naik level.', n: 'Candy Crush', a: ['candycrush', 'candycrushsaga'] },
  { e: '🐦😡🐷', c: 'Lempar burung dengan ketapel untuk menghancurkan benteng para babi hijau.', n: 'Angry Birds', a: ['angrybirds', 'angrybird'] },
  { e: '⚡🔴⚪', c: 'Tangkap makhluk kecil dengan bola khusus. Maskotnya berwarna kuning dan bisa menyetrum.', n: 'Pokemon', a: ['pokemon'] },
  { e: '🍄👨‍🔧🏰', c: 'Tukang ledeng berkumis melompat-lompat untuk menyelamatkan Putri Peach dari Bowser.', n: 'Super Mario', a: ['supermario', 'mario', 'mariobros'] },
  { e: '🗡️🧝🛡️', c: 'Pahlawan bernama Link berpetualang menyelamatkan sebuah putri yang namanya sama dengan judul gamenya.', n: 'The Legend of Zelda', a: ['zelda', 'legendofzelda', 'thelegendofzelda'] },
  { e: '🫘🏁🌀', c: 'Puluhan tokoh gemuk lucu berlomba melewati rintangan, dan hanya satu yang jadi pemenang.', n: 'Fall Guys', a: ['fallguys'] },
  { e: '🏃‍♂️💥🏁', c: 'Balapan rintangan konyol yang mudah dimainkan di HP, 32 pemain jatuh bangun sampai tersisa satu.', n: 'Stumble Guys', a: ['stumbleguys'] },
  { e: '🚗🔫🌆', c: 'Open world kriminal dengan kota seperti Los Santos dan Vice City.', n: 'GTA', a: ['gta', 'grandtheftauto', 'gtav', 'gta5'] },
  { e: '⚽🏟️🎮', c: 'Game sepak bola populer dari Konami yang dulu bernama PES.', n: 'eFootball', a: ['efootball', 'pes', 'pesmobile'] },
  { e: '🎖️🔫💣', c: 'FPS perang modern dengan banyak seri, di antaranya Modern Warfare dan Black Ops.', n: 'Call of Duty', a: ['callofduty', 'cod', 'codm', 'codmobile'] },
  { e: '🛡️🗺️👾', c: 'MOBA PC dari Valve, turnamen The International terkenal dengan hadiah sangat besar.', n: 'Dota 2', a: ['dota2', 'dota'] },
  { e: '🏆🧙‍♂️🗡️', c: "MOBA PC dari Riot Games, bermain di Summoner's Rift dan punya turnamen dunia bernama Worlds.", n: 'League of Legends', a: ['leagueoflegends', 'lol'] },
  { e: '🚂⭐🌌', c: 'RPG turn-based dengan kereta luar angkasa bernama Astral Express.', n: 'Honkai Star Rail', a: ['honkaistarrail', 'honkai', 'hsr'] },
  { e: '🏛️🏃💀', c: 'Pelari kabur dari monster di kuil kuno sambil mengumpulkan koin.', n: 'Temple Run', a: ['templerun'] },
  { e: '🌻🧟🌱', c: 'Tanam tumbuhan untuk menahan serbuan zombie yang menuju rumahmu.', n: 'Plants vs Zombies', a: ['plantsvszombies', 'plantsvszombie', 'pvz'] },
  { e: '⛏️🌲👾', c: 'Game kotak 2D untuk menggali, membangun, dan melawan bos seperti Eye of Cthulhu.', n: 'Terraria', a: ['terraria'] },
  { e: '🌾🐔🧑‍🌾', c: 'Warisi pertanian kakek, bercocok tanam, dan berteman dengan penduduk lembah.', n: 'Stardew Valley', a: ['stardewvalley', 'stardew'] },
  { e: '🎯🪂🦸', c: 'Battle royale dengan tim 3 orang dan karakter berkemampuan khusus yang disebut legend.', n: 'Apex Legends', a: ['apexlegends', 'apex'] },
  { e: '🧱⬛🔲', c: 'Susun balok yang jatuh supaya membentuk baris penuh dan menghilang.', n: 'Tetris', a: ['tetris'] },
  { e: '🟡👻🍒', c: 'Makhluk kuning melahap titik-titik di labirin sambil menghindari hantu.', n: 'Pac-Man', a: ['pacman'] },
  { e: '🎲🃏🪙', c: 'Game kartu dan domino populer di Indonesia dengan chip sebagai taruhannya.', n: 'Higgs Domino', a: ['higgsdomino', 'higgs'] },
  { e: '🎲🏠🔴', c: 'Game papan dadu untuk empat warna, antar semua pionmu sampai ke rumah.', n: 'Ludo King', a: ['ludoking', 'ludo'] },
]

// ---------- Daftar perintah ----------
// Catatan: .tebakbendera sudah dipakai tebakbendera.js, jadi versi emoji dinamai tebakemoji
const tebakEmoji = buatTebak({
  nama: 'tebakemoji',
  ikon: '🏳️',
  judul: 'TEBAK BENDERA',
  desc: 'Tebak nama negara dari emoji benderanya',
  detik: 60,
  hadiah: 15,
  soal: bendera,
  teksSoal: (s) => ['🌍 Bendera negara apakah ini?', '', `        ${s.f}`],
})

const tebakGame = buatTebak({
  nama: 'tebakgame',
  ikon: '🎮',
  judul: 'TEBAK GAME',
  desc: 'Tebak nama game dari emoji dan ciri-cirinya',
  detik: 60,
  hadiah: 15,
  soal: soalGame,
  teksSoal: (s) => ['🕹️ Game apakah ini?', '', `      ${s.e}`, '', `_${s.c}_`],
})

// .tebakan = acak antara tebakemoji dan tebakgame
const tebakAcak = {
  name: 'tebakan',
  cat: 'game',
  desc: 'Tebak acak: emoji bendera atau game',
  run: (sock, m) => {
    const lagi = [tebakEmoji, tebakGame].find((t) => t.aktif(m.chat))
    return (lagi || acak([tebakEmoji, tebakGame])).run(sock, m)
  },
}

export default [tebakEmoji, tebakGame, tebakAcak]