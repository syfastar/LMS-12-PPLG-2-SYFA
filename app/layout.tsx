import "./globals.css";

export const metadata = {
  title: {
    default: "Lumina — Portal Pembelajaran Sekolah",
    template: "%s | Lumina",
  },
  description: "Lumina menyatukan materi, tugas, asesmen, dan perjalanan belajar sekolah dalam satu portal.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className="bg-gray-50 text-gray-900">{children}</body>
    </html>
  );
}
