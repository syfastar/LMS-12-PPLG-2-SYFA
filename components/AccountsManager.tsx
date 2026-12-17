"use client";

import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";

type Account = {
  id: string;
  nama: string;
  email: string;
  nis: string | null;
  nip: string | null;
  role: string;
  status: string;
  createdAt: string;
  jenisKelamin: string | null;
  kelasReferensiId: string | null;
  kelasReferensi: {
    id: string;
    label: string;
    jurusan: { id: string; nama: string } | null;
    kelas: { id: string; judul: string } | null;
  } | null;
  kelasGuruMapel: Array<{
    kelasId: string;
    mapelId: string;
    kelas: { id: string; judul: string; kelasReferensi: { label: string } | null };
    mapel: { nama: string };
  }>;
};

type RombelOption = {
  id: string;
  label: string;
  jenjang: string;
  jurusanId: string | null;
  jurusan: string | null;
  kelas: string | null;
  kelasId: string | null;
};
type SubjectOption = { id: string; nama: string };
type TeacherAssignment = { kelasId: string; mapelId: string };

type Credential = {
  row: number;
  nama: string;
  email: string;
  nis?: string;
  nip?: string;
  kelasRombel?: string;
  password: string;
};

type ImportIssue = { row: number; reason: string };

const roleOptions = [
  ["ADMIN", "Admin"],
  ["SUPER_ADMIN", "Super Admin"],
  ["KEPSEK", "Kepala Sekolah"],
  ["KURIKULUM", "Kurikulum"],
  ["GURU", "Guru"],
  ["SISWA", "Siswa"],
];

export default function AccountsManager({
  initialUsers,
  availableRombels,
  availableSubjects,
  allowPrivilegedRoles,
  currentUserId,
}: {
  initialUsers: Account[];
  availableRombels: RombelOption[];
  availableSubjects: SubjectOption[];
  allowPrivilegedRoles: boolean;
  currentUserId: string;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [importing, setImporting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState("");
  const [importRole, setImportRole] = useState<"SISWA" | "GURU">("SISWA");
  const [credentialRole, setCredentialRole] = useState<"SISWA" | "GURU">("SISWA");
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [importIssues, setImportIssues] = useState<ImportIssue[]>([]);
  const [role, setRole] = useState("GURU");
  const [roleFilter, setRoleFilter] = useState("SEMUA");
  const [searchFilter, setSearchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [majorFilter, setMajorFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [rombelFilter, setRombelFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [menuAccountId, setMenuAccountId] = useState("");
  const [kelasReferensiId, setKelasReferensiId] = useState("");
  const [teacherAssignments, setTeacherAssignments] = useState<TeacherAssignment[]>([]);
  const [teacherAssignmentsDirty, setTeacherAssignmentsDirty] = useState(false);
  const availableRoles = allowPrivilegedRoles
    ? roleOptions
    : roleOptions.filter(([value]) => value === "SISWA" || value === "GURU");
  const majorOptions = [...new Map(availableRombels
    .filter((rombel) => rombel.jurusanId && rombel.jurusan)
    .map((rombel) => [rombel.jurusanId as string, rombel.jurusan as string])).entries()]
    .map(([id, nama]) => ({ id, nama }));
  const classOptions = [...new Map(availableRombels
    .filter((rombel) => rombel.kelasId && rombel.kelas)
    .map((rombel) => [rombel.kelasId as string, rombel.kelas as string])).entries()]
    .map(([id, nama]) => ({ id, nama }));
  const visibleUsers = users.filter((account) => {
    if (roleFilter !== "SEMUA" && account.role !== roleFilter) return false;
    if (statusFilter && account.status !== statusFilter) return false;
    const searchable = [account.nama, account.email, account.nis, account.nip].filter(Boolean).join(" ").toLocaleLowerCase("id-ID");
    if (searchFilter && !searchable.includes(searchFilter.trim().toLocaleLowerCase("id-ID"))) return false;
    if (roleFilter === "SISWA") {
      if (majorFilter && account.kelasReferensi?.jurusan?.id !== majorFilter) return false;
      if (classFilter && account.kelasReferensi?.kelas?.id !== classFilter) return false;
      if (rombelFilter && account.kelasReferensi?.id !== rombelFilter) return false;
    }
    if (roleFilter === "GURU") {
      if (subjectFilter && !account.kelasGuruMapel.some((assignment) => assignment.mapelId === subjectFilter)) return false;
      if (classFilter && !account.kelasGuruMapel.some((assignment) => assignment.kelasId === classFilter)) return false;
    }
    return true;
  });
  const roleFilterCount = (value: string) => users.filter((account) => account.role === value).length;

  function changeRoleFilter(value: string) {
    setRoleFilter(value);
    setMajorFilter("");
    setClassFilter("");
    setRombelFilter("");
    setSubjectFilter("");
  }

  function resetListFilters() {
    setSearchFilter("");
    setStatusFilter("");
    setMajorFilter("");
    setClassFilter("");
    setRombelFilter("");
    setSubjectFilter("");
  }

  function openCreateAccount() {
    setEditingAccount(null);
    setRole("GURU");
    setKelasReferensiId("");
    setTeacherAssignments([{ kelasId: "", mapelId: "" }]);
    setTeacherAssignmentsDirty(false);
    setAccountError("");
    setError("");
    setMessage("");
    setModalOpen(true);
  }

  function openEditAccount(account: Account) {
    setEditingAccount(account);
    setRole(account.role);
    setKelasReferensiId(account.kelasReferensiId || "");
    setTeacherAssignments(account.kelasGuruMapel.map(({ kelasId, mapelId }) => ({ kelasId, mapelId })));
    setTeacherAssignmentsDirty(false);
    setAccountError("");
    setError("");
    setMessage("");
    setModalOpen(true);
  }

  async function saveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setAccountError("");
    setError("");
    setMessage("");
    try {
      const formData = new FormData(form);
      const values: Record<string, unknown> = Object.fromEntries([...formData.entries()].map(([key, value]) => [key, String(value)]));
      if (role === "GURU" && (!editingAccount || teacherAssignmentsDirty)) {
        values.teacherAssignments = teacherAssignments;
      }
      const response = await fetch(editingAccount ? `/api/admin/accounts/${editingAccount.id}` : "/api/admin/accounts", {
        method: editingAccount ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || `Akun gagal ${editingAccount ? "diperbarui" : "dibuat"}.`);
      if (editingAccount) {
        setUsers((current) => current.map((item) => item.id === editingAccount.id ? { ...item, ...payload.user } : item));
        setMessage("Akun berhasil diperbarui.");
      } else {
        setUsers((current) => [payload.user, ...current]);
        setMessage("Akun berhasil dibuat.");
      }
      form.reset();
      setModalOpen(false);
      setEditingAccount(null);
    } catch (caught) {
      setAccountError(caught instanceof Error ? caught.message : "Akun gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(account: Account) {
    const status = account.status === "AKTIF" ? "NONAKTIF" : "AKTIF";
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Status akun gagal diubah.");
      setUsers((current) => current.map((item) => item.id === account.id ? { ...item, ...payload.user } : item));
      setMessage(`Akun ${account.nama} berhasil ${status === "AKTIF" ? "diaktifkan" : "dinonaktifkan"}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Status akun gagal diubah.");
    }
  }

  async function deleteAccount(account: Account) {
    if (!window.confirm(`Hapus akun ${account.nama} (${account.email})? Akun dengan riwayat pembelajaran tidak dapat dihapus; nonaktifkan akun tersebut agar riwayatnya tetap tersimpan.`)) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/accounts/${account.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Akun gagal dihapus.");
      setUsers((current) => current.filter((item) => item.id !== account.id));
      setMessage(`Akun ${account.nama} berhasil dihapus.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Akun gagal dihapus.");
    } finally {
      setSaving(false);
    }
  }

  async function importAccounts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setImporting(true);
    setError("");
    setMessage("");
    setCredentials([]);
    setImportIssues([]);
    try {
      const formData = new FormData(form);
      formData.set("role", importRole);
      const response = await fetch("/api/admin/accounts/import", { method: "POST", body: formData });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Impor akun gagal.");

      const newCredentials: Credential[] = payload.credentials || [];
      setCredentials(newCredentials);
      setCredentialRole(importRole);
      setImportIssues(payload.issues || []);
      const accountsResponse = await fetch("/api/admin/accounts");
      const accountsPayload = await accountsResponse.json().catch(() => ({}));
      if (!accountsResponse.ok) throw new Error(accountsPayload.error || "Akun dibuat, tetapi daftar akun gagal dimuat ulang.");
      setUsers(accountsPayload.users);
      setMessage(`Berhasil membuat ${payload.created} akun; ${payload.skipped} baris dilewati.`);
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impor akun gagal.");
    } finally {
      setImporting(false);
    }
  }

  function downloadCredentials() {
    downloadCsv(
      `akun-${credentialRole.toLowerCase()}-password-awal.csv`,
      ["Baris", "Nama", credentialRole === "SISWA" ? "NIS" : "NIP", "Kelas/Rombel", "Password awal"],
      credentials.map((item) => [item.row, item.nama, item.nis || item.nip || "", item.kelasRombel || "", item.password]),
    );
  }

  function downloadAccountList() {
    downloadCsv(
      "daftar-akun.csv",
      ["Nama", "Role", "NIS", "NIP", "Kelas/Rombel", "Status", "Dibuat"],
      visibleUsers.map((item) => [item.nama, item.role, item.nis, item.nip, item.kelasReferensi?.label, item.status, item.createdAt]),
    );
  }

  return (
    <div className="space-y-6">
      {(error || message) && (
        <p role={error ? "alert" : "status"} className={`rounded-lg border p-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {error || message}
        </p>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup formulir akun" onClick={() => setModalOpen(false)} className="absolute inset-0 bg-black/50" />
          <section role="dialog" aria-modal="true" aria-labelledby="account-modal-title" className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7 dark:bg-gray-800">
            <header className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">{editingAccount ? "Perbarui data" : "Akun baru"}</p>
                <h2 id="account-modal-title" className="mt-1 text-xl font-semibold">{editingAccount ? `Ubah akun ${editingAccount.nama}` : "Buat akun"}</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Lengkapi informasi akun pada formulir ini.</p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Tutup" className="rounded-lg border px-3 py-1.5 text-sm hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700">Tutup</button>
            </header>
            <form onSubmit={saveAccount} className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm">Nama
                <input name="nama" defaultValue={editingAccount?.nama || ""} required maxLength={150} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
              </label>
              {editingAccount ? (
                <div className="text-sm">
                  <span className="block">Role</span>
                  <span className="mt-1 block rounded-lg border bg-gray-50 px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">{editingAccount.role}</span>
                </div>
              ) : (
                <label className="text-sm">Role
                  <select name="role" value={role} onChange={(event) => { setRole(event.target.value); setKelasReferensiId(""); }} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">
                    {availableRoles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              )}
              {role === "SISWA" && <>
                <label className="text-sm">NIS
                  <input name="nis" defaultValue={editingAccount?.nis || ""} required maxLength={30} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
                </label>
                <label className="text-sm">Kelas / Rombel
                  <select
                    name="kelasReferensiId"
                    value={kelasReferensiId}
                    onChange={(event) => setKelasReferensiId(event.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900"
                  >
                    <option value="">Pilih kelas / rombel</option>
                    {availableRombels.map((rombel) => (
                      <option key={rombel.id} value={rombel.id}>
                        {rombel.label} · {rombel.jenjang}{rombel.kelas ? "" : " · kelas belum dibuat"}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs text-gray-500">
                    {availableRombels.length
                      ? "Siswa akan masuk otomatis ke kelas pembelajaran jika kelasnya sudah dibuat."
                      : "Belum ada rombel. Tambahkan rombel terlebih dahulu."}
                  </span>
                </label>
              </>}
              {role === "GURU" && <label className="text-sm">NIP
                <input name="nip" defaultValue={editingAccount?.nip || ""} required maxLength={30} className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
              </label>}
              <label className="text-sm">Jenis kelamin
                <select name="jenisKelamin" defaultValue={editingAccount?.jenisKelamin || ""} required className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">
                  <option value="">Pilih jenis kelamin</option>
                  <option value="PRIA">Pria</option>
                  <option value="PEREMPUAN">Perempuan</option>
                </select>
              </label>
              {role === "GURU" && (
                <section className="space-y-3 rounded-lg border p-4 sm:col-span-2 dark:border-gray-600">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-medium">Kelas/Rombel dan Mata Pelajaran yang Diampu</h3>
                      <p className="mt-1 text-xs text-gray-500">Guru akan langsung mendapat akses ke kelas dan mapel yang dipilih.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherAssignments((current) => [...current, { kelasId: "", mapelId: "" }]);
                        setTeacherAssignmentsDirty(true);
                      }}
                      className="rounded-lg border px-3 py-1.5 text-xs dark:border-gray-600"
                    >
                      Tambah penugasan
                    </button>
                  </div>
                  {teacherAssignments.map((assignment, index) => (
                    <div key={index} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                      <label className="text-sm">Kelas / Rombel
                        <select
                          value={assignment.kelasId}
                          onChange={(event) => {
                            setTeacherAssignments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, kelasId: event.target.value } : item));
                            setTeacherAssignmentsDirty(true);
                          }}
                          required={!editingAccount || teacherAssignments.length > 0}
                          className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900"
                        >
                          <option value="">Pilih kelas/rombel</option>
                          {availableRombels.filter((rombel) => rombel.kelasId).map((rombel) => (
                            <option key={rombel.id} value={rombel.kelasId || ""}>
                              {rombel.label} · {rombel.kelas}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-sm">Mata Pelajaran
                        <select
                          value={assignment.mapelId}
                          onChange={(event) => {
                            setTeacherAssignments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, mapelId: event.target.value } : item));
                            setTeacherAssignmentsDirty(true);
                          }}
                          required={!editingAccount || teacherAssignments.length > 0}
                          className="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900"
                        >
                          <option value="">Pilih mata pelajaran</option>
                          {availableSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.nama}</option>)}
                        </select>
                      </label>
                      <button
                        type="button"
                        disabled={teacherAssignments.length === 1 && !editingAccount}
                        onClick={() => {
                          setTeacherAssignments((current) => current.filter((_, itemIndex) => itemIndex !== index));
                          setTeacherAssignmentsDirty(true);
                        }}
                        className="self-end rounded-lg border px-3 py-2 text-sm text-red-600 disabled:opacity-40 dark:border-gray-600"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                  {!teacherAssignments.length && <p className="text-sm text-gray-500">Belum ada kelas/mapel yang ditugaskan.</p>}
                  {!availableRombels.some((rombel) => rombel.kelasId) && <p className="text-xs text-amber-700">Buat kelas dari rombel terlebih dahulu agar dapat ditugaskan ke Guru.</p>}
                  {!availableSubjects.length && <p className="text-xs text-amber-700">Tambahkan mata pelajaran terlebih dahulu.</p>}
                </section>
              )}
              {!editingAccount && <label className="text-sm">Password awal / sementara (minimal 12 karakter)
                <span className="mt-1 flex rounded-lg border bg-white dark:border-gray-600 dark:bg-gray-900">
                  <input name="password" type={showPassword ? "text" : "password"} required minLength={12} maxLength={200} autoComplete="new-password" className="min-w-0 flex-1 rounded-l-lg px-3 py-2.5 outline-none" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="px-3 text-sm text-gray-500" aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}>
                    {showPassword ? "Sembunyikan" : "Tampilkan"}
                  </button>
                </span>
              </label>}
              {editingAccount && <label className="text-sm">Password baru (opsional)
                <span className="mt-1 flex rounded-lg border bg-white dark:border-gray-600 dark:bg-gray-900">
                  <input name="password" type={showPassword ? "text" : "password"} minLength={12} maxLength={200} autoComplete="new-password" className="min-w-0 flex-1 rounded-l-lg px-3 py-2.5 outline-none" />
                  <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="px-3 text-sm text-gray-500" aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}>
                    {showPassword ? "Sembunyikan" : "Tampilkan"}
                  </button>
                </span>
              </label>}
              {accountError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">{accountError}</p>}
              <div className="flex justify-end gap-2 border-t pt-4 sm:col-span-2 dark:border-gray-700">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border px-4 py-2.5 text-sm dark:border-gray-600">Batal</button>
                <button disabled={saving} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">
                  {saving ? "Menyimpan..." : editingAccount ? "Simpan perubahan" : "Buat akun"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <section className="space-y-4 rounded-xl border bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Impor akun dari spreadsheet</h2>
            <p className="mt-1 text-sm text-gray-500">
              File .xlsx atau .csv, maksimal 5 MB dan {importRole === "SISWA" ? "50 siswa" : "50 guru"} per impor.
              Email dan {importRole === "SISWA" ? "NIS" : "NIP"} wajib tersedia.
            </p>
          </div>
          <button type="button" onClick={openCreateAccount} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
            Buat akun manual
          </button>
        </div>
        <form onSubmit={importAccounts} className="grid gap-3 md:grid-cols-[180px_1fr_auto] md:items-end">
          <label className="text-sm">Jenis akun
            <select
              value={importRole}
              onChange={(event) => setImportRole(event.target.value as "SISWA" | "GURU")}
              className="mt-1 w-full rounded-lg border px-3 py-2"
            >
              <option value="SISWA">Siswa</option>
              <option value="GURU">Guru</option>
            </select>
          </label>
          <label className="text-sm">File data
            <input name="file" type="file" accept=".xlsx,.csv" required className="mt-1 block w-full rounded-lg border p-2 text-sm" />
          </label>
          <button disabled={importing} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
            {importing ? "Mengimpor..." : "Impor akun"}
          </button>
        </form>
        <p className="text-xs text-gray-500">
          Header dikenali otomatis: <b>Nama, {importRole === "SISWA" ? "NIS, Kelas/Rombel" : "NIP"}</b>.
          NIS/NIP sebaiknya diformat sebagai teks supaya angka nol di depan tidak terhapus. Duplikat dilewati.
          Untuk Siswa, kolom Kelas/Rombel berisi nama rombel yang terdaftar.
          Password acak ditampilkan satu kali setelah akun berhasil dibuat.
        </p>
        {importIssues.length > 0 && (
          <ul className="max-h-48 list-inside list-disc overflow-auto rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            {importIssues.map((item) => <li key={`${item.row}-${item.reason}`}>Baris {item.row}: {item.reason}</li>)}
          </ul>
        )}
        {credentials.length > 0 && (
          <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-medium text-amber-950">Simpan password awal sekarang</h3>
                <p className="text-xs text-amber-900">Password tidak dapat ditampilkan lagi setelah meninggalkan halaman ini.</p>
              </div>
              <button type="button" onClick={downloadCredentials} className="rounded-lg border border-amber-500 px-3 py-2 text-sm font-medium text-amber-950">
                Unduh kredensial CSV
              </button>
              <button type="button" onClick={() => setShowCredentials((visible) => !visible)} className="rounded-lg border border-amber-500 px-3 py-2 text-sm font-medium text-amber-950">
                {showCredentials ? "Sembunyikan password" : "Tampilkan password"}
              </button>
            </div>
            <div className="max-h-72 overflow-auto rounded border bg-white">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gray-50"><tr><th className="p-2">Nama</th><th className="p-2">{credentialRole === "SISWA" ? "NIS" : "NIP"}</th><th className="p-2">Kelas/Rombel</th><th className="p-2">Password awal</th></tr></thead>
                <tbody>{credentials.map((item) => <tr key={`${item.row}-${item.nis || item.nip}`} className="border-t"><td className="p-2">{item.nama}</td><td className="p-2">{item.nis || item.nip}</td><td className="p-2">{item.kelasRombel || "—"}</td><td className="p-2 font-mono">{showCredentials ? item.password : "••••••••••••"}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <div className="rounded-xl border bg-white">
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Daftar akun</h2>
              <p className="mt-1 text-xs text-gray-500">{visibleUsers.length} dari {users.length} akun</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={downloadAccountList} className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
                Ekspor CSV
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter akun berdasarkan role">
            <button
              type="button"
              onClick={() => changeRoleFilter("SEMUA")}
              aria-pressed={roleFilter === "SEMUA"}
              className={`rounded-full px-3 py-1.5 text-sm ${roleFilter === "SEMUA" ? "bg-brand text-white" : "border text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"}`}
            >
              Semua ({users.length})
            </button>
            {availableRoles.map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => changeRoleFilter(value)}
                aria-pressed={roleFilter === value}
                className={`rounded-full px-3 py-1.5 text-sm ${roleFilter === value ? "bg-brand text-white" : "border text-gray-600 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"}`}
              >
                {label} ({roleFilterCount(value)})
              </button>
            ))}
          </div>
          <div className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:bg-gray-900">
            {roleFilter === "SISWA" && <>
              <label className="text-xs text-gray-600 dark:text-gray-300">Jurusan
                <select value={majorFilter} onChange={(event) => setMajorFilter(event.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800">
                  <option value="">Semua jurusan</option>
                  {majorOptions.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}
                </select>
              </label>
              <label className="text-xs text-gray-600 dark:text-gray-300">Kelas
                <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800">
                  <option value="">Semua kelas</option>
                  {classOptions.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}
                </select>
              </label>
              <label className="text-xs text-gray-600 dark:text-gray-300">Rombel
                <select value={rombelFilter} onChange={(event) => setRombelFilter(event.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800">
                  <option value="">Semua rombel</option>
                  {availableRombels.map((rombel) => <option key={rombel.id} value={rombel.id}>{rombel.label}</option>)}
                </select>
              </label>
            </>}
            {roleFilter === "GURU" && <>
              <label className="text-xs text-gray-600 dark:text-gray-300">Mata pelajaran
                <select value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800">
                  <option value="">Semua mata pelajaran</option>
                  {availableSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.nama}</option>)}
                </select>
              </label>
              <label className="text-xs text-gray-600 dark:text-gray-300">Kelas
                <select value={classFilter} onChange={(event) => setClassFilter(event.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800">
                  <option value="">Semua kelas</option>
                  {classOptions.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}
                </select>
              </label>
            </>}
            <label className="text-xs text-gray-600 dark:text-gray-300">Status akun
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800">
                <option value="">Semua status</option>
                <option value="AKTIF">Aktif</option>
                <option value="NONAKTIF">Nonaktif</option>
              </select>
            </label>
            <label className="text-xs text-gray-600 dark:text-gray-300">Cari akun
              <input type="search" value={searchFilter} onChange={(event) => setSearchFilter(event.target.value)} placeholder="Nama, email, NIS/NIP..." className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800" />
            </label>
            <div className="flex items-end">
              <button type="button" onClick={resetListFilters} className="rounded-lg border bg-white px-3 py-2 text-sm hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:hover:bg-gray-700">Reset filter</button>
            </div>
          </div>
        </div>
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50 text-xs text-gray-500 shadow-sm">
              <tr><th className="p-3">Nama</th><th className="p-3">NIS/NIP</th><th className="p-3">Kelas/Rombel</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3"><span className="sr-only">Opsi akun</span></th></tr>
            </thead>
            <tbody>
            {visibleUsers.map((account) => (
              <tr key={account.id} className="border-t">
                <td className="p-3">{account.nama}</td>
                <td className="p-3">{account.nis || account.nip || "—"}</td>
                <td className="p-3">{account.kelasReferensi?.label || [...new Set(account.kelasGuruMapel.map((item) => item.kelas.kelasReferensi?.label || item.kelas.judul))].join(", ") || "—"}</td>
                <td className="p-3">{roleOptions.find(([value]) => value === account.role)?.[1] || account.role}</td>
                <td className="p-3">{account.status}</td>
                <td className="p-3 text-right">
                  <div className="relative inline-block text-left">
                    <button type="button" aria-label={`Opsi akun ${account.nama}`} aria-expanded={menuAccountId === account.id} onClick={() => setMenuAccountId(menuAccountId === account.id ? "" : account.id)} className="rounded-lg border px-2.5 py-1 text-lg leading-none hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700">
                      ⋮
                    </button>
                    {menuAccountId === account.id && (
                      <div className="absolute right-0 top-full z-30 mt-1 w-44 rounded-xl border bg-white p-1.5 shadow-xl dark:border-gray-600 dark:bg-gray-800">
                        <button type="button" onClick={() => { setMenuAccountId(""); openEditAccount(account); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700">
                          Ubah
                        </button>
                        <button type="button" onClick={() => { setMenuAccountId(""); void setStatus(account); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700">
                          {account.status === "AKTIF" ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          disabled={saving || account.id === currentUserId}
                          title={account.id === currentUserId ? "Akun yang sedang digunakan tidak dapat dihapus" : undefined}
                          onClick={() => { setMenuAccountId(""); void deleteAccount(account); }}
                          className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-red-950/30"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
              {visibleUsers.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-gray-500">{users.length ? "Tidak ada akun pada filter ini." : "Belum ada akun."}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
