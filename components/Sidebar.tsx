"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import LogoutButton from "@/components/LogoutButton";

const MENU = [
  { href: "/siswa/dashboard", label: "Dashboard", icon: "◫" },
  { href: "/siswa/materi", label: "Materi Pelajaran", icon: "📘" },
  { href: "/siswa/tugas", label: "Tugas Saya", icon: "📋" },
  { href: "/siswa/ujian", label: "Ujian & Kuis", icon: "📝" },
];

export default function Sidebar({ siswa, children }: { siswa: { nama?: string; nis?: string } | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen">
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
        className={`fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col overflow-y-auto bg-sidebar text-white transition-transform lg:static lg:min-h-screen lg:w-64 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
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
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-white px-4 lg:hidden">
          <button
            type="button"
            aria-label="Buka menu"
            aria-controls="student-navigation"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div>
            <p className="text-sm font-semibold text-gray-900">Lumina</p>
            <p className="text-xs text-gray-500">Siswa</p>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
