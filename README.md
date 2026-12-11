# LintasJB Group — Multi-WhatsApp & AI Customer Service WiFi Hub

Aplikasi Multi-WhatsApp dan Bot AI Customer Service WiFi dengan branding **LintasJB Group**, dirancang aman, ringan, tahan berjalan **24 jam non-stop** di Docker, mendukung banyak sesi WhatsApp sekaligus dengan **Nama Bot AI & Gelar berbeda per sesi**, berbagai pilihan **Bot AI Gratis**, serta **Kustomisasi & Koreksi Jawaban** saat bot menjawab keliru.

---

## Fitur Utama

1. **Multi-WhatsApp 24/7 (`@whiskeysockets/baileys`)**
   - Jalankan banyak nomor WhatsApp CS secara bersamaan (misal: CS Area Timur, CS Area Barat, CS Billing).
   - Tautkan via **Scan QR Code** langsung di web atau **Pairing Code 8 digit** (nomor HP).
   - **Auto-Reconnect** dengan exponential backoff, **Watchdog** pemantau socket macet, dan **Auto-Start** saat Docker restart.
   - **Human Takeover Otomatis**: saat admin membalas dari HP atau dashboard, bot otomatis jeda sementara agar tidak bertabrakan.

2. **Bot AI Customer Service WiFi Berbeda Per Sesi**
   - Atur **Nama Bot AI**, **Gelar / Jabatan** (default: *Customer Service WiFi LintasJB Group*), **Kalimat Sapaan**, dan **System Prompt** khusus untuk setiap sesi WhatsApp.
   - Siap menangani keluhan WiFi (lampu LOS merah, internet lemot, lupa password WiFi, info paket, pasang baru, tagihan) dan berbagai pertanyaan pelanggan secara otomatis.

3. **Berbagai Pilihan Bot AI Gratis + Fallback Otomatis**
   - **Pollinations AI** (Gratis 100% langsung pakai tanpa API Key)
   - **Google Gemini Free Tier** (`gemini-2.5-flash`, `gemini-2.0-flash`)
   - **Groq Cloud Free Tier** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`)
   - **OpenRouter Free Models** (`openrouter/free`, Llama 3.3, Gemma 3, DeepSeek R1 `:free`)
   - **Mistral AI Free Tier** (`mistral-small-latest`)
   - **Custom OpenAI-Compatible** (Ollama lokal / provider gratis lain)
   - Jika satu provider mencapai batas kuota atau error, sistem otomatis berpindah ke provider cadangan.

4. **Kustomisasi & Koreksi Jawaban Bot**
   - Klik **"Koreksi Jawaban Ini"** langsung dari Inbox chat pelanggan atau Simulator Uji Bot.
   - Pilih mode **Panduan AI** (bot menyusun jawaban luwes mengikuti koreksi) atau **Balas Persis** (bot mengirim persis teks koreksi Anda tanpa melenceng).
   - Berlaku **Global** untuk seluruh sesi atau khusus **1 sesi tertentu**, lengkap dengan **Basis Pengetahuan WiFi (Knowledge Base)**.

5. **Keamanan Production**
   - Login admin dengan `bcryptjs` + JWT `HttpOnly` cookie, proteksi brute-force rate limit, `helmet` CSP, validasi ID sesi anti path-traversal, dan masking API key di seluruh response API.

---

## Menjalankan di Local (Tanpa Docker)

1. Salin konfigurasi lingkungan:
   ```powershell
   copy .env.example .env
   ```
2. Install dependencies & build frontend:
   ```powershell
   npm.cmd run install:all
   npm.cmd run build
   ```
3. Jalankan server:
   ```powershell
   npm.cmd start
   ```
4. Buka `http://localhost:3000` di browser.
   - **Username default**: `admin`
   - **Password default**: `LintasJB@2026` *(segera ganti di menu Pengaturan setelah login)*

---

## Menjalankan di Docker (24 Jam Non-Stop)

```bash
cp .env.example .env
# Ubah ADMIN_PASSWORD di .env sebelum deploy ke VPS!
docker compose up -d --build
```
Pantau kesehatan & log container:
```bash
docker compose ps
docker compose logs -f --tail=100
```

---

## Kebijakan Update (Local-First)

Lihat [DEPLOY_WORKFLOW.md](DEPLOY_WORKFLOW.md). Setiap ada pembaruan aplikasi:
1. Selalu build, test, dan jalankan di **local** terlebih dahulu untuk diperiksa.
2. Jangan langsung push ke GitHub atau update Docker di VPS sebelum hasil local disetujui.
