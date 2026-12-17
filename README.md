# Lumina — LMS sekolah (Next.js App Router + TypeScript + Prisma/MySQL)

Lumina memakai Next.js App Router, TypeScript, Prisma 6, dan MySQL/MariaDB di Laragon.
Skema Prisma baru disimpan di `prisma/schema.prisma`; tabel aplikasi lama tetap
dipertahankan selama migrasi bertahap.

## Fitur

**Login** — pilih Admin, Guru, atau Siswa; Admin mencakup Admin, Super Admin, Kepala
Sekolah, dan Kurikulum. Siswa masuk dengan NIS, Guru dengan NIP/email, dan akun admin
bootstrap dengan username/email. Sesi memakai
cookie bertanda tangan (HMAC), password di-hash (scrypt).

**Siswa** — Dashboard, Materi (unduh file), Tugas (jawaban teks/link + lampiran file),
Ujian pilihan ganda dengan timer (dinilai di server, kunci jawaban tidak dikirim ke browser).

**Guru** — Dashboard, Materi (unggah file/link), Tugas, **Penilaian Tugas** (lihat jawaban +
nilai 0–100), Ujian & Kuis, Bank Soal, Hasil Ujian (bisa di-reset agar siswa mengulang).

**Role Prisma** — `ADMIN`, `SUPER_ADMIN`, `KEPSEK`, `KURIKULUM`, `GURU`, dan `SISWA`.
Login legacy Admin/Guru/Siswa tetap tersedia. Akun Prisma memakai email atau NIS; akun
staf bootstrap juga menerima username.

Portal staff memiliki route dan layout terpisah: `/admin`, `/super-admin`, `/kepsek`,
`/kurikulum`, dan `/guru`. Login mengarahkan setiap role ke dashboard portalnya dan
setiap layout membatasi akses ke role yang sesuai.
Semua portal memiliki header/footer, sidebar responsif, dan tombol tema terang/gelap
yang menyimpan preferensi di browser.

## 1. Jalankan di lokal (Laragon)

1. Start **Laragon** (Start All) sampai MySQL aktif.
2. Masuk ke folder proyek, lalu `npm install`.
3. Siapkan `.env.local` dengan koneksi Laragon. Prisma memakai `DATABASE_URL`
   jika tersedia atau membentuknya dari `DB_HOST`, `DB_PORT`, `DB_USER`,
   `DB_PASSWORD`, dan `DB_NAME` tanpa menampilkan credential.
4. Untuk database baru, jalankan `npm run db:setup` untuk tabel legacy lalu
   `npm run db:migrate:deploy` untuk tabel Prisma. Perintah migration menambah skema
   Prisma dan tidak menjalankan reset.
5. `npm run dev` → http://localhost:3000

Jika tabel legacy `staff` lama masih memakai kolom `username`, `db:setup` akan
mengubah nama kolom itu menjadi `nip` tanpa menghapus nilai atau akun.

Jangan gunakan `db:reset` pada database berisi data. Untuk database lama, backup lebih
dulu dan tinjau `prisma/migrations/20261214180000_init/migration.sql`; jangan jalankan
`migrate dev` sebelum baseline database lama disepakati.

Untuk menyiapkan akun Admin, Super Admin, Kepsek, dan Kurikulum yang belum ada, jalankan
`npm run db:bootstrap-accounts`. Username sudah ditentukan (`admin`, `superadmin`,
`kepsek`, `kurikulum`); password acak yang dibuat akan ditampilkan satu kali di terminal.
Perintah ini melewati role yang sudah memiliki akun dan tidak mengubah password akun
yang ada. Untuk bootstrap Super Admin satu per satu dengan email dan password pilihan,
jalankan `npm run db:bootstrap-super-admin`.
Jika password Admin terlupa, reset hanya akun Admin dengan
`npm run db:bootstrap-accounts -- --admin-only --reset`. Password baru bersifat
acak dan langsung aktif; simpan password yang ditampilkan di terminal.
Untuk membuat atau mereset keempat akun privat sekaligus, jalankan
`npm run db:reset-private-accounts` di terminal. Perintah ini mengganti password
akun Admin, Super Admin, Kepsek, dan Kurikulum yang sudah ada, membuat akun yang belum
ada. Password acak baru langsung aktif dan ditampilkan satu kali di terminal; akun
nonaktif atau role yang memiliki akun ganda membuat perintah berhenti tanpa mengubah
password apa pun.

## 2. Deploy ke Vercel + TiDB Cloud

> Vercel berjalan di internet, jadi **tidak bisa** memakai MySQL Laragon di
> laptopmu. Gunakan database TiDB Cloud yang bisa diakses dari Vercel.

1. Buat cluster/database di TiDB Cloud dan siapkan koneksi TLS. Catat host, port, user,
   password, dan nama database dari halaman koneksi TiDB.
2. Atur `.env.local` ke database TiDB tersebut untuk setup dari komputer lokal:

   | Nama | Isi |
   |---|---|
   | `DATABASE_URL` | URL Prisma dari TiDB, dengan parameter TLS sesuai petunjuk TiDB |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | nilai koneksi TiDB |
   | `DB_SSL` | `true` |

3. Pastikan schema `lumina` sudah dibuat di TiDB, lalu jalankan
   `npm run db:migrate:deploy`. Deployment ini memakai tabel Prisma. Jangan jalankan
   `db:setup:schema` atau `db:reset` di database production: skema legacy memakai nama
   tabel yang bertabrakan dengan model Prisma pada MySQL/TiDB yang tidak membedakan
   kapitalisasi.
4. Siapkan akun staf dengan `npm run db:bootstrap-accounts` saat koneksi lokal
   diarahkan ke TiDB. Simpan password acak dari terminal secara aman.
5. Buat repository GitHub bernama `LMS-12-PPLG-2-SYFA`, lalu push kode. Pastikan
   `.env` dan `.env.local` tidak pernah ditambahkan ke repository.
6. Import repository GitHub di Vercel. Tambahkan Environment Variables untuk
   Production (serta Preview jika dibutuhkan):

   | Nama | Isi |
   |---|---|
   | `DATABASE_URL` | URL Prisma TiDB dengan TLS |
   | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | nilai koneksi TiDB |
   | `DB_SSL` | `true` |
   | `SESSION_SECRET` | rahasia acak minimal 16 karakter, berbeda dari lokal |

7. Deploy, lalu coba login dan alur database. Rotasi password akun jika pernah
   dibagikan atau tersimpan di tempat yang tidak aman.

Jangan masukkan kredensial database atau `SESSION_SECRET` ke source code, screenshot
publik, atau GitHub. File environment lokal dikecualikan oleh `.gitignore`.

## Impor dan ekspor data

Menu Kelola Akun menerima impor `.xlsx` atau CSV UTF-8 untuk Siswa dan Guru
(maksimal 5 MB dan 50 akun per file). Gunakan header `Nama`, `Email`, dan `NIS`
untuk Siswa, atau `Nama`, `Email`, `NIP` untuk Guru. Kolom NIS/NIP sebaiknya
diformat sebagai teks di spreadsheet agar nol di depan tetap terjaga. NIP wajib untuk
Guru dan menjadi pengenal login (bukan username/NIK). Akun baru
mendapat password acak yang hanya ditampilkan setelah impor; unduh dan simpan
kredensial tersebut dengan aman sebelum meninggalkan halaman.

Menu Kelas & Rombel menerima impor `.xlsx` atau CSV UTF-8 untuk mapel, jurusan,
serta kelas/rombel (maksimal 5 MB; 1000 baris nama atau 500 baris kelas). Header
nama dapat berupa `Nama Mapel` atau `Nama Jurusan`; kelas memerlukan kolom
`Jenjang`, `Jurusan`, `Tingkat` (angka), dan `Rombel`. Daftar akun, mapel,
jurusan, dan kelas/rombel dapat diekspor sebagai CSV yang kompatibel dengan Excel.
Pada detail asesmen, hasil Siswa juga dapat diekspor sebagai workbook Excel `.xlsx`.
Tombol Cetak membuka dialog cetak browser; pilih **Save as PDF / Simpan sebagai PDF**
untuk menyimpan rekap nilai menjadi PDF.

Detail Ujian/Kuis menyediakan ekspor paket asesmen `.xlsx`, `.docx`, dan PDF
(melalui dialog cetak). Impor tersedia untuk ketiga format, satu asesmen per file,
maksimal 4 MB dan 250 soal. Gunakan tombol template Excel/Word di menu Asesmen.
Excel menggunakan satu baris per soal dengan metadata asesmen pada baris pertama
(metadata yang diulang harus konsisten). Word/PDF memakai label dan blok soal pada
template; PDF harus berisi teks, bukan hasil scan. Pilih tipe soal `PILIHAN_GANDA`,
`CHECKBOX`, atau `ESSAY`; opsi memakai label A–J, dan kunci pilihan memakai label
seperti `A` atau `A,C`. Nama mapel dan kelas harus cocok dengan data yang sudah ada.
Impor membuat asesmen baru dan tidak mengubah asesmen yang sudah ada.

## Catatan

- **Upload file** disimpan di tabel `berkas` (database), maksimal **4 MB** per file
  (batas body request Vercel). Untuk file lebih besar, tempel link (Google Drive dll.)
  atau ganti penyimpanan ke Vercel Blob / S3.
- **Zona waktu:** tanggal disimpan UTC dan ditampilkan dalam WIB (Asia/Jakarta).
- Belum ada fitur "lupa password" / ganti password mandiri — admin mengubahnya lewat menu
  Data Siswa / Data Guru. Belum ada pembatasan percobaan login (rate limit).
- `npm run prisma:generate` menghasilkan Prisma Client.
- `npm run db:migrate:dev` hanya untuk database development terisolasi.
- `npm run db:migrate:deploy` menerapkan migration yang sudah ditinjau; jangan jalankan
  terhadap production tanpa backup dan persetujuan.

## Struktur

- `prisma/schema.prisma`, `prisma/migrations/` — schema Prisma dan migration incremental
- `database/schema.sql`, `database/seed.sql` — tabel legacy dan data demo lama
- `lib/prisma.ts` Prisma Client · `lib/session.ts` login/sesi · `lib/password.ts`, `lib/token.ts`
- `lib/db.ts` akses query legacy yang dipertahankan selama masa migrasi
- `app/login`, `app/siswa/*` — halaman autentikasi dan Siswa
- `app/admin/*`, `app/super-admin/*`, `app/kepsek/*`, `app/kurikulum/*`, `app/guru/*` — portal staff per role
- `app/api/*` — endpoint (auth, upload, berkas, admin, penilaian, siswa)
- `scripts/setup-db.js` — `db:setup` / `db:reset`
