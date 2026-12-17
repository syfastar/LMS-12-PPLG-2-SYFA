ALTER TABLE `Pengumuman`
    DROP FOREIGN KEY `Pengumuman_kelasId_fkey`;

ALTER TABLE `Pengumuman`
    MODIFY `kelasId` VARCHAR(191) NULL;

ALTER TABLE `Pengumuman`
    ADD CONSTRAINT `Pengumuman_kelasId_fkey`
    FOREIGN KEY (`kelasId`) REFERENCES `Kelas`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
