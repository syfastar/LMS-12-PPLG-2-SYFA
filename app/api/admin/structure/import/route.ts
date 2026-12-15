import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getApiUser } from "@/lib/session";
import { canManageSchoolStructure } from "@/lib/permissions";
import {
  createClassReference,
  createClassStructure,
  isValidClassGrade,
  normalizeSchoolLevel,
} from "@/lib/schoolStructure";
import { mapSpreadsheetRows, readSpreadsheet, SpreadsheetInputError } from "@/lib/spreadsheetImport";

export const dynamic = "force-dynamic";

const classHeaders = {
  jenjang: ["jenjang", "tingkat pendidikan", "level"],
  jurusan: ["jurusan", "nama jurusan", "program keahlian", "kompetensi keahlian"],
  tingkat: ["tingkat", "kelas", "grade"],
  rombel: ["rombel", "rombongan belajar", "grup", "group"],
};
const majorHeaders = { nama: ["nama", "jurusan", "nama jurusan", "program keahlian", "kompetensi keahlian"] };
const subjectHeaders = { nama: ["nama", "mapel", "mata pelajaran", "nama mapel", "nama mata pelajaran"] };

export async function POST(request: Request) {
  const actor = await getApiUser();
  if (!actor) return NextResponse.json({ error: "Belum login." }, { status: 401 });
  if (!canManageSchoolStructure(actor.role) || typeof actor.id !== "string") {
    return NextResponse.json({ error: "Aksi ini hanya tersedia untuk Admin atau Super Admin Prisma." }, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const type = form?.get("type");
  const file = form?.get("file");
  if (type !== "kelas" && type !== "rombel" && type !== "jurusan" && type !== "mapel") {
    return NextResponse.json({ error: "Pilih jenis data yang valid." }, { status: 400 });
  }
  if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function" || typeof file.name !== "string") {
    return NextResponse.json({ error: "Pilih file .xlsx atau .csv terlebih dahulu." }, { status: 400 });
  }

  try {
    const matrix = await readSpreadsheet(file);
    if (type === "kelas" || type === "rombel") {
      const rows = mapSpreadsheetRows(matrix, classHeaders);
      if (!rows.length) return NextResponse.json({ error: "Tidak ada baris kelas untuk diimpor." }, { status: 400 });
      if (rows.length > 500) return NextResponse.json({ error: "Maksimal 500 baris kelas per impor." }, { status: 400 });

      let created = 0;
      let existing = 0;
      const issues: Array<{ row: number; reason: string }> = [];
      const labelsInFile = new Set<string>();
      for (const row of rows) {
        const jenjang = normalizeSchoolLevel(row.values.jenjang || "");
        const jurusan = row.values.jurusan || "";
        const tingkat = Number(row.values.tingkat);
        const rombel = row.values.rombel || "";
        if (!jenjang || (type === "kelas" && !jurusan) || jurusan.length > 150 ||
          !Number.isInteger(tingkat) || !isValidClassGrade(jenjang, tingkat) || !rombel || rombel.length > 50) {
          issues.push({ row: row.rowNumber, reason: "Jenjang atau tingkat tidak cocok, atau data rombel tidak lengkap." });
          continue;
        }

        const labelKey = `${jenjang} ${tingkat} ${jurusan} ${rombel}`.toLocaleLowerCase("id-ID");
        if (labelsInFile.has(labelKey)) {
          issues.push({ row: row.rowNumber, reason: "Kombinasi kelas duplikat di dalam file." });
          continue;
        }
        labelsInFile.add(labelKey);

        try {
          const result = await prisma.$transaction(async (tx) => {
            if (type === "kelas") return createClassStructure(tx, { jenjang, jurusan, tingkat, rombel });
            const major = jurusan
              ? await tx.jurusan.upsert({ where: { nama: jurusan }, create: { nama: jurusan }, update: {}, select: { id: true } })
              : null;
            return createClassReference(tx, {
              jenjang,
              jurusanId: major?.id || null,
              tingkat,
              rombel,
            });
          });
          if (result.created) created += 1;
          else existing += 1;
        } catch (error) {
          if (error instanceof Error && error.message === "CLASS_LABEL_CONFLICT") {
            issues.push({ row: row.rowNumber, reason: "Label kelas sudah terdaftar dengan struktur berbeda." });
            continue;
          }
          throw error;
        }
      }

      return NextResponse.json({ created, existing, skipped: issues.length, issues }, { status: 201 });
    }

    const aliases = type === "jurusan" ? majorHeaders : subjectHeaders;
    const rows = mapSpreadsheetRows(matrix, aliases);
    if (!rows.length) return NextResponse.json({ error: "Tidak ada baris data untuk diimpor." }, { status: 400 });
    if (rows.length > 1000) return NextResponse.json({ error: "Maksimal 1000 nama per impor." }, { status: 400 });

    const issues: Array<{ row: number; reason: string }> = [];
    const names: string[] = [];
    const namesInFile = new Set<string>();
    for (const row of rows) {
      const nama = row.values.nama || "";
      const key = nama.toLocaleLowerCase("id-ID");
      if (!nama || nama.length > 150) {
        issues.push({ row: row.rowNumber, reason: "Nama wajib diisi (maksimal 150 karakter)." });
      } else if (namesInFile.has(key)) {
        issues.push({ row: row.rowNumber, reason: "Nama duplikat di dalam file." });
      } else {
        namesInFile.add(key);
        names.push(nama);
      }
    }

    const existing = type === "jurusan"
      ? await prisma.jurusan.findMany({ where: { nama: { in: names } }, select: { nama: true } })
      : await prisma.mapel.findMany({ where: { nama: { in: names } }, select: { nama: true } });
    const existingNames = new Set(existing.map((item) => item.nama.toLocaleLowerCase("id-ID")));
    const newNames = names.filter((nama) => existingNames.has(nama.toLocaleLowerCase("id-ID")) === false);
    let created = 0;
    if (newNames.length) {
      const result = type === "jurusan"
        ? await prisma.jurusan.createMany({ data: newNames.map((nama) => ({ nama })), skipDuplicates: true })
        : await prisma.mapel.createMany({ data: newNames.map((nama) => ({ nama })), skipDuplicates: true });
      created = result.count;
    }

    return NextResponse.json({
      created,
      existing: names.length - created,
      skipped: issues.length,
      issues,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof SpreadsheetInputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Impor struktur sekolah gagal." }, { status: 500 });
  }
}
