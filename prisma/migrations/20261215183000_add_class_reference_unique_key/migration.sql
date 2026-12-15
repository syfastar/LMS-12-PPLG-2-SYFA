ALTER TABLE `KelasReferensi`
ADD COLUMN `uniqueKey` VARCHAR(64) NULL;

UPDATE `KelasReferensi`
SET `uniqueKey` = CONCAT('legacy:', `id`);

-- Keep any pre-existing duplicate combinations intact; new writes use one canonical key per combination.
UPDATE `KelasReferensi` AS r
JOIN (
  SELECT MIN(`id`) AS `id`
  FROM `KelasReferensi`
  WHERE `tingkat` IS NOT NULL
    AND `rombel` IS NOT NULL
    AND TRIM(`rombel`) <> ''
  GROUP BY
    LOWER(TRIM(`jenjang`)),
    `tingkat`,
    `jurusanId`,
    LOWER(TRIM(`rombel`))
) AS canonical ON canonical.`id` = r.`id`
SET r.`uniqueKey` = LOWER(SHA2(CONCAT(
  '[',
  JSON_QUOTE(LOWER(TRIM(r.`jenjang`))),
  ',',
  CAST(r.`tingkat` AS CHAR),
  ',',
  IF(r.`jurusanId` IS NULL, 'null', JSON_QUOTE(LOWER(r.`jurusanId`))),
  ',',
  JSON_QUOTE(LOWER(TRIM(r.`rombel`))),
  ']'
), 256));

ALTER TABLE `KelasReferensi`
MODIFY COLUMN `uniqueKey` VARCHAR(64) NOT NULL;

CREATE UNIQUE INDEX `KelasReferensi_uniqueKey_key`
ON `KelasReferensi`(`uniqueKey`);
