import { Role } from "@prisma/client";
import prisma from "@/lib/prisma";
import type { StaffRole } from "@/lib/session";

export const modernResourcePermissions: Record<StaffRole, string[]> = {
  super_admin: ["kelas", "jurusan", "akun", "mapel", "performa", "materi", "tugas", "asesmen"],
  admin: ["kelas", "akun", "mapel", "performa", "materi", "tugas", "asesmen"],
  kepsek: ["kelas", "akun", "mapel", "asesmen", "performa"],
  kurikulum: ["kelas", "akun", "mapel", "asesmen", "performa"],
  guru: ["kelas", "materi", "tugas", "asesmen", "performa"],
};

const staffRoles: StaffRole[] = ["admin", "super_admin", "kepsek", "kurikulum", "guru"];

function isStaffRole(role: string): role is StaffRole {
  return staffRoles.includes(role as StaffRole);
}

export async function getPrismaResourcePage(resource: string, user: { id: string; role: string }) {
  if (!isStaffRole(user.role) || !modernResourcePermissions[user.role].includes(resource)) return null;
  const isGlobal = user.role !== "guru";
  const portal = user.role === "super_admin" ? "/super-admin" : `/${user.role}`;
  switch (resource) {
    case "kelas": {
      const rows = await prisma.kelas.findMany({
        where: isGlobal ? {} : { guruMapel: { some: { guruId: user.id } } },
        include: {
          kelasReferensi: { select: { label: true } },
          _count: { select: { siswa: true, guruMapel: true } },
        },
        orderBy: { judul: "asc" },
      });
      return { title: "Kelas", rows: rows.map((row) => ({
        Kelas: row.judul,
        Rombel: row.kelasReferensi?.label || "Belum dipetakan",
        Siswa: row._count.siswa,
        "Penugasan Guru/Mapel": row._count.guruMapel,
      })) };
    }
    case "jurusan": {
      if (!isGlobal) return null;
      const rows = await prisma.jurusan.findMany({
        include: { kelasReferensi: { select: { label: true } } },
        orderBy: { nama: "asc" },
      });
      return { title: "Jurusan & Rombel", rows: rows.map((row) => ({
        Jurusan: row.nama,
        Rombel: row.kelasReferensi.map((item) => item.label).join(", ") || "Belum ada rombel",
      })) };
    }
    case "akun": {
      if (user.role === "guru") return null;
      const rows = await prisma.user.findMany({
        where: user.role === "kepsek" || user.role === "kurikulum"
          ? { role: { in: [Role.SISWA, Role.GURU] } }
          : {},
        select: { nama: true, role: true, status: true, kelasReferensi: { select: { label: true } } },
        orderBy: [{ role: "asc" }, { nama: "asc" }],
      });
      return { title: "Daftar Akun", rows: rows.map((row) => ({
        Nama: row.nama,
        Role: row.role,
        Status: row.status,
        Rombel: row.kelasReferensi?.label || "—",
      })) };
    }
    case "mapel": {
      const rows = await prisma.mapel.findMany({
        where: isGlobal ? {} : { kelasGuruMapel: { some: { guruId: user.id } } },
        include: { _count: { select: { kelasGuruMapel: true } } },
        orderBy: { nama: "asc" },
      });
      return { title: "Mata Pelajaran", rows: rows.map((row) => ({
        "Mata Pelajaran": row.nama,
        "Kelas/Guru ditugaskan": row._count.kelasGuruMapel,
      })) };
    }
    case "materi": {
      const rows = await prisma.materi.findMany({
        where: isGlobal ? {} : { guruId: user.id },
        include: {
          guru: { select: { nama: true } },
          mapel: { select: { nama: true } },
          kelasTujuan: { include: { kelas: { select: { judul: true } } } },
        },
        orderBy: { createdAt: "desc" },
      });
      return { title: "Materi", rows: rows.map((row) => ({
        Judul: row.judul,
        Guru: row.guru.nama,
        Mapel: row.mapel?.nama || "—",
        Kelas: row.kelasTujuan.map((item) => item.kelas.judul).join(", ") || "Akses khusus",
        Tautan: row.url,
      })) };
    }
    case "tugas": {
      const rows = await prisma.tugas.findMany({
        where: isGlobal ? {} : { guruId: user.id },
        include: {
          guru: { select: { nama: true } },
          mapel: { select: { nama: true } },
          kelasTujuan: { include: { kelas: { select: { judul: true } } } },
          _count: { select: { submission: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return { title: "Tugas", rows: rows.map((row) => ({
        ID: row.id,
        Judul: row.judul,
        Guru: row.guru.nama,
        Mapel: row.mapel?.nama || "—",
        Kelas: row.kelasTujuan.map((item) => item.kelas.judul).join(", "),
        Deadline: row.deadlineAt?.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) || "—",
        Pengumpulan: row._count.submission,
        Detail: `${portal}/tugas/${row.id}`,
      })) };
    }
    case "asesmen": {
      const rows = await prisma.asesmen.findMany({
        where: isGlobal ? {} : { guruId: user.id },
        include: {
          guru: { select: { nama: true } },
          mapel: { select: { nama: true } },
          kelasTujuan: { include: { kelas: { select: { judul: true } } } },
          _count: { select: { soal: true, submission: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return { title: "Asesmen, Ujian & Kuis", rows: rows.map((row) => ({
        ID: row.id,
        Judul: row.judul,
        Tipe: row.tipe,
        Guru: row.guru.nama,
        Mapel: row.mapel?.nama || "—",
        Kelas: row.kelasTujuan.map((item) => item.kelas.judul).join(", "),
        "Soal / Percobaan": `${row._count.soal} / ${row._count.submission}`,
        Status: row.status,
        Detail: `${portal}/asesmen/${row.id}`,
      })) };
    }
    case "performa": {
      const rows = await prisma.submission.findMany({
        where: {
          nilaiAkhir: { not: null },
          actor: { role: Role.SISWA },
          ...(user.role === "guru" ? { asesmen: { guruId: user.id } } : {}),
        },
        select: { nilaiAkhir: true },
      });
      const average = rows.length
        ? Math.round((rows.reduce((sum, row) => sum + (row.nilaiAkhir || 0), 0) / rows.length) * 10) / 10
        : "—";
      return { title: "Performa Akademik Siswa", rows: [{ "Percobaan siswa dinilai": rows.length, "Rata-rata nilai": average }] };
    }
    default:
      return null;
  }
}
