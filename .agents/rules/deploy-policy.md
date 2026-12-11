# Kebijakan Deployment LintasJB Group Multi-WA

1. **WAJIB Local-First pada Setiap Update**:
   - Setiap kali ada perubahan kode, fitur baru, perbaikan bug, atau update konfigurasi, **JANGAN PERNAH** langsung melakukan `git push` ke GitHub atau deploy ke Docker VPS.
   - Langkah wajib setelah update:
     1. Jalankan build (`npm.cmd run build`) dan test verifikasi (`npm.cmd test`).
     2. Deploy/jalankan terlebih dahulu di lingkungan **local** (`http://localhost:3000` atau `docker compose up --build -d` di local) agar pemilik proyek dapat mengecek dan menguji langsung.
     3. Tunggu konfirmasi eksplisit dari pemilik proyek bahwa versi local sudah oke sebelum melakukan `git push` ke GitHub atau update container di Docker VPS.
