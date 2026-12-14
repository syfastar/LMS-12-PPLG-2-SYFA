import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { getApiUser } from "@/lib/session";
import { toId } from "@/lib/resources";

export const dynamic = "force-dynamic";

export async function GET(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const user = await getApiUser();
  if (!user) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const id = toId(params.id);
  if (!id) return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });

  const f = await queryOne(
    "SELECT id, nama_file, mime, ukuran, data, uploader_role, uploader_id FROM berkas WHERE id = ? LIMIT 1",
    [id]
  );
  if (!f) return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });

  if (user.role === "siswa") {
    // siswa hanya boleh membuka file miliknya sendiri atau materi untuk kelasnya
    const milikSendiri = f.uploader_role === "siswa" && Number(f.uploader_id) === Number(user.id);
    const materi = milikSendiri
      ? true
      : await queryOne("SELECT id FROM materi WHERE file_url = ? AND kelas = ? LIMIT 1", [`/api/berkas/${id}`, user.kelas]);
    if (!materi) return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  }

  const inline = f.mime === "application/pdf" || f.mime.startsWith("image/");
  const namaAman = encodeURIComponent(f.nama_file);
  return new NextResponse(f.data, {
    status: 200,
    headers: {
      "Content-Type": f.mime,
      "Content-Length": String(f.ukuran),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${namaAman}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
}
