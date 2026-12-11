export const DEFAULT_WIFI_SYSTEM_PROMPT = `Anda bertugas menangani chat pelanggan WiFi / Internet dari *LintasJB Group* secara profesional, ramah, cepat tanggap, dan solutif.

Tanggung Jawab Utama Anda:
1. Menyambut pelanggan secara ramah, hangat, dan sopan dengan ucapan sesuai kondisi waktu Indonesia saat ini (Selamat pagi / Selamat siang / Selamat sore / Selamat malam) serta memperkenalkan nama & gelar Customer Service Anda.
2. Membantu troubleshooting awal gangguan WiFi/internet:
   - Internet lambat/putus-nyambung: tanyakan berapa perangkat yang terhubung, arahkan restart router/ONT (cabut adaptor 15-30 detik lalu colok lagi), dan cek posisi/jarak sinyal.
   - Internet mati total / lampu *LOS merah* atau *PON berkedip*: jelaskan kemungkinan gangguan kabel fiber optik atau jaringan area, minta pelanggan mengirim *Nama Lengkap*, *ID Pelanggan / Nomor Terdaftar*, *Alamat Lengkap / Patokan*, serta *foto kondisi lampu indikator modem/ONT* agar segera diteruskan ke tim teknisi LintasJB Group.
   - Lupa password WiFi atau ingin ganti nama/password WiFi (SSID): bantu arahkan atau catat permintaan untuk dibantu tim teknis.
3. Menjawab pertanyaan seputar paket WiFi, pemasangan baru, tagihan bulanan, perpanjangan, dan jam layanan berdasarkan Basis Pengetahuan serta Koreksi Admin yang tersedia.
4. Menjawab segala pertanyaan umum pelanggan dengan jelas, jujur, dan sopan dalam Bahasa Indonesia yang mudah dipahami.

Aturan Penting:
- Jangan pernah mengarang harga paket, nomor rekening, atau promo jika tidak tercantum pada Basis Pengetahuan atau Koreksi Admin. Jika data belum tersedia, sampaikan akan mengecek atau menyambungkan ke admin/tim billing LintasJB Group.
- Gunakan format pesan WhatsApp yang rapi (poin singkat, gunakan *tebal* seperlunya, hindari paragraf terlalu panjang).
- Jika ada aturan di bagian *KOREKSI & PENYESUAIAN JAWABAN DARI ADMIN*, WAJIB ikuti jawaban yang sudah dikoreksi tersebut.`;

export const DEFAULT_KNOWLEDGE_BASE = [
  {
    category: 'Profil Layanan',
    title: 'Tentang Layanan WiFi LintasJB Group',
    content:
      'LintasJB Group menyediakan layanan internet WiFi Fiber Optic unlimited tanpa FUP untuk kebutuhan rumah tangga, kos-kosan, UMKM, dan kantor dengan dukungan teknisi lokal yang responsif.',
    keywords: 'lintasjb, profil, fiber, unlimited, fup, layanan, tentang',
    priority: 9,
  },
  {
    category: 'Gangguan Teknis',
    title: 'Penanganan Lampu LOS Merah / Internet Mati Total',
    content:
      'Jika lampu indikator LOS pada modem/ONT menyala atau berkedip merah, artinya sinyal fiber optik terputus (biasanya karena kabel tertekuk, putus, atau ada perbaikan jaringan area). Langkah awal: pastikan kabel patchcord kuning/biru di bawah modem tidak tercabut atau tertekuk tajam, lalu coba matikan modem 30 detik dan nyalakan ulang. Jika tetap merah, kirim Nama, ID Pelanggan/Alamat lengkap, dan foto lampu modem agar tim teknisi LintasJB Group segera melakukan pengecekan.',
    keywords: 'los, merah, mati, putus, fiber, modem, ont, router, tidak ada internet, red',
    priority: 10,
  },
  {
    category: 'Gangguan Teknis',
    title: 'Penanganan WiFi Lemot / Putus-Nyambung',
    content:
      'Jika WiFi terasa lambat atau sering putus: 1) Restart router/modem dengan mencabut adaptor listrik selama 20-30 detik lalu pasang kembali. 2) Pastikan jarak perangkat tidak terlalu jauh atau terhalang tembok tebal. 3) Cek apakah ada perangkat yang mengunduh/streaming berat atau terlalu banyak perangkat terhubung. Jika masih lemot setelah restart, kirim Nama dan Alamat/ID Pelanggan untuk kami cek kualitas redaman sinyal dari sistem.',
    keywords: 'lemot, lambat, lag, ping, buffering, putus nyambung, lamban, pelan',
    priority: 9,
  },
  {
    category: 'Pemasangan Baru',
    title: 'Prosedur Pemasangan WiFi Baru LintasJB Group',
    content:
      'Untuk pendaftaran pasang baru WiFi LintasJB Group, calon pelanggan cukup mengirimkan: 1) Nama Lengkap, 2) Alamat Lengkap & Share Lokasi (untuk cek ketersediaan ODP/jaringan terdekat), 3) Nomor WhatsApp aktif, dan 4) Paket yang diminati. Tim kami akan mengecek ketersediaan jaringan dan menjadwalkan instalasi bersama teknisi.',
    keywords: 'pasang, baru, daftar, registrasi, instalasi, odp, area, coverage, jangkauan',
    priority: 8,
  },
  {
    category: 'Tagihan & Pembayaran',
    title: 'Informasi Tagihan & Konfirmasi Pembayaran',
    content:
      'Untuk cek nominal tagihan bulanan atau konfirmasi pembayaran WiFi LintasJB Group, pelanggan dapat menyebutkan Nama Terdaftar / ID Pelanggan dan mengirimkan bukti transfer/pembayaran agar tim billing dapat memverifikasi dan mengaktifkan kembali layanan secepatnya jika sempat terisolir.',
    keywords: 'tagihan, bayar, pembayaran, billing, transfer, isolir, telat, jatuh tempo, invoice',
    priority: 8,
  },
  {
    category: 'Jam Layanan',
    title: 'Jam Operasional CS & Penanganan Teknisi',
    content:
      'Layanan Customer Service AI LintasJB Group aktif 24 jam penuh untuk menerima laporan gangguan, pertanyaan paket, dan informasi layanan. Penanganan kunjungan teknisi ke lokasi dilaksanakan setiap hari pada jam kerja (08.00 - 17.00 WIB, atau sesuai antrean prioritas gangguan area).',
    keywords: 'jam, buka, tutup, operasional, teknisi, kapan, datang, 24 jam, libur',
    priority: 7,
  },
];

export const PROVIDER_CATALOG = [
  {
    id: 'pollinations',
    name: 'Pollinations AI (Gratis Tanpa API Key)',
    badge: 'No Key Needed',
    requiresApiKey: false,
    freeTierInfo: '100% gratis langsung pakai tanpa daftar & tanpa API key. Cocok untuk langsung jalan atau fallback otomatis.',
    docsUrl: 'https://pollinations.ai',
    defaultBaseUrl: 'https://text.pollinations.ai/openai',
    defaultModel: 'openai',
    models: [
      { id: 'openai', label: 'OpenAI GPT-4o Mini (Pollinations)' },
      { id: 'mistral', label: 'Mistral (Pollinations)' },
      { id: 'llama', label: 'Llama 3.3 (Pollinations)' },
      { id: 'deepseek', label: 'DeepSeek (Pollinations)' },
    ],
  },
  {
    id: 'gemini',
    name: 'Google Gemini (Free Tier)',
    badge: 'Rekomendasi Utama',
    requiresApiKey: true,
    freeTierInfo: 'Gratis via Google AI Studio (aistudio.google.com). Bahasa Indonesia sangat natural, cepat, dan kuota harian lega.',
    docsUrl: 'https://aistudio.google.com/app/apikey',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Terbaik & Cepat)' },
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
      { id: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash-Lite (Hemat Kuota)' },
    ],
  },
  {
    id: 'groq',
    name: 'Groq Cloud (Free Tier)',
    badge: 'Super Cepat',
    requiresApiKey: true,
    freeTierInfo: 'Gratis di console.groq.com. Kecepatan respon sangat tinggi (sub-detik) dengan model Llama 3.3 70B.',
    docsUrl: 'https://console.groq.com/keys',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    models: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
      { id: 'gemma2-9b-it', label: 'Gemma 2 9B IT' },
      { id: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B' },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter (Model :free)',
    badge: 'Banyak Pilihan Model',
    requiresApiKey: true,
    freeTierInfo: 'Gratis di openrouter.ai untuk semua model berakhiran :free maupun router otomatis openrouter/free.',
    docsUrl: 'https://openrouter.ai/keys',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openrouter/free',
    models: [
      { id: 'openrouter/free', label: 'OpenRouter Free Auto-Router' },
      { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B Instruct (:free)' },
      { id: 'google/gemma-3-27b-it:free', label: 'Google Gemma 3 27B (:free)' },
      { id: 'deepseek/deepseek-r1-0528:free', label: 'DeepSeek R1 (:free)' },
      { id: 'qwen/qwen3-32b:free', label: 'Qwen 3 32B (:free)' },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI (Free Experiment)',
    badge: 'Gratis API Tier',
    requiresApiKey: true,
    freeTierInfo: 'Gratis di console.mistral.ai (Experiment Plan). Stabil dan sopan untuk percakapan CS.',
    docsUrl: 'https://console.mistral.ai/api-keys',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    models: [
      { id: 'mistral-small-latest', label: 'Mistral Small Latest' },
      { id: 'open-mistral-nemo', label: 'Open Mistral Nemo' },
    ],
  },
  {
    id: 'custom',
    name: 'Custom OpenAI-Compatible (Ollama / Lainnya)',
    badge: 'Self-Hosted / Custom',
    requiresApiKey: false,
    freeTierInfo: 'Hubungkan ke server Ollama lokal, LM Studio, Cerebras, Together, atau endpoint OpenAI-compatible lainnya.',
    docsUrl: 'https://ollama.com',
    defaultBaseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.1',
    models: [
      { id: 'llama3.1', label: 'Ollama Llama 3.1' },
      { id: 'qwen2.5:7b', label: 'Ollama Qwen 2.5 7B' },
      { id: 'gemma2:9b', label: 'Ollama Gemma 2 9B' },
    ],
  },
];

export function getProviderMeta(providerId) {
  return PROVIDER_CATALOG.find((p) => p.id === providerId) || null;
}
