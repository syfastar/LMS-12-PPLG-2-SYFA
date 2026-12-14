import { NextResponse } from "next/server";
import { getApiUser } from "./session";
import { getResource } from "./resources";

export function json(data, status = 200) {
  return NextResponse.json(data, { status });
}

/** Pastikan pengguna adalah staff yang berhak atas resource ini. */
export async function authorizeResource(key) {
  const user = await getApiUser();
  if (!user) return { response: json({ error: "Belum login" }, 401) };
  if (user.role === "siswa") return { response: json({ error: "Tidak diizinkan" }, 403) };
  const res = getResource(key);
  if (!res) return { response: json({ error: "Data tidak ditemukan" }, 404) };
  if (!res.roles.includes(user.role)) return { response: json({ error: "Tidak diizinkan" }, 403) };
  return { user, res };
}

export function handleError(err) {
  if (err?.code === "ER_DUP_ENTRY") {
    return json({ error: "Data sudah ada (NIS / username tidak boleh sama)." }, 409);
  }
  if (err?.code === "ER_ROW_IS_REFERENCED_2" || err?.code === "ER_ROW_IS_REFERENCED") {
    return json({ error: "Data masih dipakai oleh data lain, tidak bisa dihapus." }, 409);
  }
  console.error(err);
  return json({ error: "Terjadi kesalahan di server." }, 500);
}
