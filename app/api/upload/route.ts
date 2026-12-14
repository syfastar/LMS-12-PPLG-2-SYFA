import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { getApiUser } from "@/lib/session";
import { formatUkuran } from "@/lib/format";

export const dynamic = "force-dynamic";

// Batas body request di Vercel sekitar 4,5 MB, jadi file dibatasi 4 MB.
const MAX_BYTES = 4 * 1024 * 1024;

const TIPE = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain",
  csv: "text/csv",
  zip: "application/zip",
  rar: "application/vnd.rar",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

export async function POST(request) {
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  let form;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Data upload tidak valid" }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || typeof file === "string" || !file.size) {
    return NextResponse.json({ error: "Pilih file dulu" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Ukuran file maksimal 4 MB" }, { status: 413 });
  }

  const nama = String(file.name || "file").split(/[\\/]/).pop().slice(0, 200) || "file";
  const ext = nama.includes(".") ? nama.split(".").pop().toLowerCase() : "";
  const mime = TIPE[ext];
  if (!mime) {
    return NextResponse.json(
      { error: "Tipe file tidak didukung (boleh: pdf, doc/docx, ppt/pptx, xls/xlsx, txt, csv, zip, rar, gambar)" },
      { status: 400 }
    );
  }

  try {
    const data = Buffer.from(await file.arrayBuffer());
    const result = await query(
      "INSERT INTO berkas (nama_file, mime, ukuran, data, uploader_role, uploader_id) VALUES (?, ?, ?, ?, ?, ?)",
      [nama, mime, data.length, data, user.role === "siswa" ? "siswa" : "staff", user.id]
    );
    return NextResponse.json({
      id: String(result.insertId),
      url: `/api/berkas/${result.insertId}`,
      nama,
      ukuran: formatUkuran(data.length),
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Gagal menyimpan file" }, { status: 500 });
  }
}
