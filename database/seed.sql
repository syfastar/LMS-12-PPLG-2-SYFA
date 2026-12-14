-- Data contoh + akun demo. PERHATIAN: mengosongkan semua tabel dulu.
--   Siswa : NIS 2024001      / password siswa123
--   Admin : username admin   / password admin123
--   Guru  : username guru    / password guru123
-- GANTI PASSWORD ini lewat menu Admin sebelum dipakai sungguhan.
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE hasil_ujian;
TRUNCATE TABLE soal;
TRUNCATE TABLE submission;
TRUNCATE TABLE ujian;
TRUNCATE TABLE tugas;
TRUNCATE TABLE materi;
TRUNCATE TABLE berkas;
TRUNCATE TABLE staff;
TRUNCATE TABLE siswa;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO staff (id, nama, username, password_hash, role) VALUES
(1, 'Administrator', 'admin', 'scrypt$2c06ee1d6218cf84f769f77fefd97fba$c38d0b2500bbe1f1bf9fc65fc71d919a3ecef575ca97aef3a76c0f8789c1794f878bd213a0fb43396a22e930b86d8acef0f3c8ae4bbc33bcce40149bc93522a3', 'admin'),
(2, 'Guru Demo', 'guru', 'scrypt$eb1728fb0f07d4145c4ccfbcb27ca052$08fdee3db94222773b6cf5f621a9f42e0c4a68a99a3c2dbbccf9c878daa23c864c0ca8fd3fc02497008b12ece56ab3f0a6aa035b4d582b5df47acb301d508dd3', 'guru');

INSERT INTO siswa (id, nama, nis, kelas, jurusan, status, semester, password_hash) VALUES
(1, 'Andi Saputra', '2024001', 'X PPLG 1', 'Pengembangan Perangkat Lunak dan Gim', 'Aktif', 'Ganjil 24/25', 'scrypt$c66b8686ea2b5299e824f866d7d456ef$ea9f03672453846495504dda2fecae3ffdefa1eb4f331ef2629e6a99e70ee5bc9b91e1bcd21a5419c885f5c1e191cba0d03b33241c8c321164bc46f75d7b71a6');

INSERT INTO materi (judul, mata_pelajaran, kelas, ukuran_file, file_url, tanggal_upload) VALUES
('Pengantar Algoritma dan Pemrograman', 'Pemrograman', 'X PPLG 1', '2.4 MB', '#', '2025-08-01 00:00:00'),
('Dasar HTML & CSS', 'Pemrograman Web', 'X PPLG 1', '5.1 MB', '#', '2025-08-05 00:00:00'),
('Pengantar JavaScript', 'Pemrograman Web', 'X PPLG 1', '120 MB', '#', '2025-08-10 00:00:00'),
('Konsep Jaringan Komputer', 'Jaringan Komputer', 'X PPLG 1', '3.8 MB', '#', '2025-08-12 00:00:00');

INSERT INTO tugas (id, judul, mata_pelajaran, deskripsi, deadline, kelas) VALUES
(1, 'Tugas 1: Membuat Algoritma Pengurutan', 'Pemrograman', 'Buat algoritma pengurutan (bubble sort) dalam bentuk flowchart atau pseudocode.', '2025-08-25 00:00:00', 'X PPLG 1'),
(2, 'Proyek Web Portofolio', 'Pemrograman Web', 'Buat halaman portofolio pribadi dengan HTML dan CSS. Kumpulkan link atau file zip.', '2025-09-01 00:00:00', 'X PPLG 1'),
(3, 'Laporan Konfigurasi Jaringan', 'Jaringan Komputer', 'Laporan konfigurasi jaringan LAN sederhana.', '2025-08-18 00:00:00', 'X PPLG 1');

INSERT INTO submission (tugas_id, siswa_id, status, isi_jawaban, nilai, dikumpulkan_pada) VALUES
(2, 1, 'Sedang Dikerjakan', NULL, NULL, NULL),
(3, 1, 'Sudah Dikumpulkan', 'Laporan sudah dikumpulkan (contoh data).', 88, '2025-08-17 00:00:00');

INSERT INTO ujian (id, judul, mata_pelajaran, kelas, tanggal, durasi_menit) VALUES
(1, 'UH 1 - Algoritma Dasar', 'Pemrograman', 'X PPLG 1', '2025-08-20 00:00:00', 5),
(2, 'Kuis Jaringan Komputer', 'Jaringan Komputer', 'X PPLG 1', '2025-08-22 00:00:00', 30),
(3, 'UTS Semester 1', 'Pemrograman Web', 'X PPLG 1', '2099-09-10 00:00:00', 90);

INSERT INTO soal (ujian_id, pertanyaan, pilihan, jawaban_benar, urutan) VALUES
(1, 'Struktur data apa yang bekerja dengan prinsip LIFO (Last In First Out)?', '["Queue","Stack","Array","Linked List"]', 1, 1),
(1, 'Kompleksitas waktu terbaik untuk algoritma Bubble Sort adalah?', '["O(1)","O(n)","O(n log n)","O(n^2)"]', 1, 2),
(1, 'Proses memecah masalah besar menjadi sub-masalah yang lebih kecil disebut?', '["Iterasi","Rekursi","Enkapsulasi","Polimorfisme"]', 1, 3),
(2, 'Perangkat yang menghubungkan beberapa komputer dalam satu jaringan LAN adalah?', '["Switch","Monitor","Printer","Speaker"]', 0, 1),
(2, 'Alamat IP versi 4 terdiri dari berapa bit?', '["16 bit","32 bit","64 bit","128 bit"]', 1, 2),
(2, 'Protokol yang dipakai untuk membuka halaman web adalah?', '["FTP","SMTP","HTTP","SSH"]', 2, 3),
(3, 'Tag HTML untuk membuat tautan adalah?', '["<link>","<a>","<href>","<url>"]', 1, 1),
(3, 'Properti CSS untuk mengubah warna teks adalah?', '["font-color","text-style","color","foreground"]', 2, 2);

-- samakan jumlah_soal dengan jumlah soal sebenarnya
UPDATE ujian SET jumlah_soal = (SELECT COUNT(*) FROM soal WHERE soal.ujian_id = ujian.id);
