import "./globals.css";
import Script from "next/script";

const themeInitializationScript = `
try {
  const savedTheme = localStorage.getItem("lumina-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", savedTheme === "dark" || (!savedTheme && prefersDark));
} catch (error) {
  console.error("Preferensi tema tidak dapat dibaca.", error);
}
`;

export const metadata = {
  title: {
    default: "Lumina — Portal Pembelajaran Sekolah",
    template: "%s | Lumina",
  },
  description: "Lumina menyatukan materi, tugas, asesmen, dan perjalanan belajar sekolah dalam satu portal.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="bg-gray-50 text-gray-900">
        {children}
        <Script
          id="lumina-theme-initialization"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeInitializationScript }}
        />
      </body>
    </html>
  );
}
