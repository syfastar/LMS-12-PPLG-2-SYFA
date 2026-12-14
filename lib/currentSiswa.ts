import { getSessionUser } from "./session";

/** Siswa yang sedang login (null bila belum login / bukan siswa). */
export async function getCurrentSiswa() {
  const user = await getSessionUser();
  return user && user.role === "siswa" ? user : null;
}
