CREATE TABLE `berkas_prisma` (
    `id` VARCHAR(191) NOT NULL,
    `nama_file` VARCHAR(200) NOT NULL,
    `mime` VARCHAR(150) NOT NULL,
    `ukuran` INTEGER NOT NULL,
    `data` MEDIUMBLOB NOT NULL,
    `uploader_id` VARCHAR(191) NOT NULL,
    `uploader_role` ENUM('ADMIN', 'SUPER_ADMIN', 'KEPSEK', 'KURIKULUM', 'GURU', 'SISWA') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `berkas_prisma_uploader_id_created_at_idx`(`uploader_id`, `created_at`),
    PRIMARY KEY (`id`),
    CONSTRAINT `berkas_prisma_uploader_id_fkey` FOREIGN KEY (`uploader_id`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
