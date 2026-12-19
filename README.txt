MYBOT MODULAR

STRUKTUR:
- index.js                 koneksi WhatsApp dan event utama
- config.js                nomor bot, owner, API key, prefix, nama bot
- lib/logger.js            logger terminal dan banner
- lib/database.js          database koin, XP, level
- lib/menu.js              menu kategori
- lib/utils.js             fungsi bantuan
- commands/handler.js      pengarah command
- commands/games.js        game
- commands/database.js     profil, daily, top, transfer, setnama
- commands/media.js        TikTok, YouTube, sticker
- commands/ai.js           AI Anthropic
- commands/pinterest.js    pencarian Pinterest
- commands/tools.js        cuaca, sholat, kalkulator, ping, owner
- commands/group.js        tagall dan hidetag

CARA PAKAI DI TERMUX:
1. Ekstrak folder MyBot-Modular ke home Termux.
2. Masuk folder:
   cd ~/MyBot-Modular
3. Edit config.js dengan Acode:
   botNumber: "628xxxxxxxxxx"
4. Install paket:
   npm install
5. Jalankan:
   npm start

CATATAN:
- Login pertama meminta pairing code.
- Jangan hapus folder session jika tidak ingin login ulang.
- database.json dibuat otomatis saat ada pengguna.
- AI memerlukan API key Anthropic dan bisa menimbulkan biaya dari penyedia API.
- Fitur unduh YouTube/TikTok bergantung pada layanan pihak ketiga dan dapat berubah.
- Paket Baileys di sini dipatok ke 6.7.24 untuk menghindari perubahan API major 7.
