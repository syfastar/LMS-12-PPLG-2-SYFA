ALTER TABLE `User` DROP INDEX `User_nik_key`;

ALTER TABLE `User` CHANGE COLUMN `nik` `nip` VARCHAR(191) NULL;

CREATE UNIQUE INDEX `User_nip_key` ON `User`(`nip`);
