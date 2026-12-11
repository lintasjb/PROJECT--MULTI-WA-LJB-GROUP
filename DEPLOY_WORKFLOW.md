# Alur Kerja Update & Deployment — LintasJB Group Multi-WA

Dokumen ini adalah SOP resmi setiap kali melakukan pembaruan pada aplikasi **LintasJB Group Multi-WA**.

## Prinsip Utama: Local First!
> **DILARANG** langsung push ke GitHub atau deploy ke Docker VPS setelah melakukan update kode.
> Seluruh perubahan **HARUS** dideploy dan diuji di **local** terlebih dahulu agar pemilik dapat memverifikasi secara langsung.

---

## Tahap 1: Uji & Deploy ke Local (Wajib Pertama)
1. Install dependency jika ada perubahan `package.json`:
   ```powershell
   npm.cmd install
   npm.cmd --prefix client install
   ```
2. Build frontend production:
   ```powershell
   npm.cmd run build
   ```
3. Jalankan smoke test:
   ```powershell
   npm.cmd test
   ```
4. Jalankan server di local:
   ```powershell
   npm.cmd start
   ```
   Buka `http://localhost:3000` di browser untuk mengecek UI, sesi WhatsApp, Bot AI, dan fitur koreksi.

---

## Tahap 2: Publikasi ke GitHub (Hanya Setelah ACC User)
Setelah pemilik mengonfirmasi bahwa hasil uji di local sudah sesuai:
```bash
git status
git add .
git commit -m "deskripsi update"
git push origin main
```

---

## Tahap 3: Update Docker di VPS (Hanya Setelah ACC User)
Di server VPS (via SSH):
```bash
cd /path/to/PROJECT-MULTI-WA-LJB-GROUP
git pull origin main
docker compose up -d --build
docker compose logs -f --tail=100
```
Pastikan status container `healthy` dengan `docker ps`.
