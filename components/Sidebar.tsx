"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LogoutButton from "@/components/LogoutButton";
import ThemeToggle from "@/components/ThemeToggle";

const MENU = [
  { href: "/siswa/dashboard", label: "Dashboard", icon: "◫" },
  { href: "/siswa/kelas", label: "Kelas Saya", icon: "🏫" },
  { href: "/siswa/materi", label: "Materi Pelajaran", icon: "📘" },
  { href: "/siswa/tugas", label: "Tugas Saya", icon: "📋" },
  { href: "/siswa/ujian", label: "Ujian & Kuis", icon: "📝" },
  { href: "/siswa/performa", label: "Performa Akademik", icon: "📊" },
];

export default function Sidebar({ siswa, children }: { siswa: { nama?: string; nis?: string } | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="flex min-h-screen bg-gray-50">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Tutup menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
        />
      )}
      <aside
        id="student-navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col overflow-y-auto bg-sidebar text-white transition-transform lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:shrink-0 lg:transition-[width,opacity,transform] ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        } ${sidebarOpen ? "lg:w-64 lg:translate-x-0 lg:opacity-100" : "lg:pointer-events-none lg:w-0 lg:-translate-x-full lg:overflow-hidden lg:opacity-0"}`}
      >
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand font-bold">
            L
          </div>
          <div>
            <p className="font-semibold leading-tight">Lumina</p>
            <p className="text-xs leading-tight text-brand">Ruang belajar</p>
          </div>
        </div>

        <div className="mx-4 mb-4 flex items-center gap-3 rounded-lg bg-white/5 px-3 py-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/30 text-sm">
            🎒
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{siswa?.nama || "Siswa"}</p>
            <p className="text-xs text-brand">Siswa</p>
          </div>
        </div>

        <p className="mb-2 px-5 text-[11px] tracking-wide text-white/40">MENU</p>

        <nav className="flex-1 space-y-1 px-2" aria-label="Menu Siswa">
          {MENU.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-brand-dark text-white"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="w-4 text-center">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-2 pb-5">
          <LogoutButton />
        </div>
      </aside>
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 shadow-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
            aria-controls="student-navigation"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border text-gray-700 hover:bg-gray-50 lg:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={sidebarOpen ? "Sembunyikan sidebar" : "Tampilkan sidebar"}
            aria-controls="student-navigation"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
            className="hidden h-10 w-10 items-center justify-center rounded-lg border text-gray-700 hover:bg-gray-50 lg:flex"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
              <path d={sidebarOpen ? "M9 6v12" : "M15 6v12"} />
            </svg>
          </button>
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand font-bold text-white">L</span>
            <span className="hidden font-semibold tracking-tight text-gray-900 sm:inline">Lumina</span>
          </Link>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="hidden text-right sm:block">
              <span className="block max-w-48 truncate text-sm font-semibold text-gray-900">{siswa?.nama || "Siswa"}</span>
              <span className="block text-xs text-gray-500">Siswa</span>
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-light text-sm font-semibold text-brand-dark" aria-hidden="true">
              {siswa?.nama?.trim().charAt(0).toUpperCase() || "S"}
            </span>
          </div>
        </header>
        <div className="flex flex-1 flex-col">
          {children}
          <footer className="mt-auto border-t border-gray-200 bg-white px-5 py-5 text-center text-xs text-gray-500 sm:text-left">
            © Lumina · Portal pembelajaran sekolah
          </footer>
        </div>
      </div>
    </div>
  );
}
