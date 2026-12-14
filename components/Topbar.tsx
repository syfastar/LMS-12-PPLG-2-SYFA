export default function Topbar({ section, siswa, roleLabel = "Siswa" }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b bg-white px-4 py-3 sm:px-8 sm:py-4">
      <p className="text-sm text-gray-400">
        Lumina <span className="mx-1">/</span>
        <span className="text-gray-700">{section}</span>
      </p>
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <span className="relative text-lg">
          🔔
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
            3
          </span>
        </span>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-brand-light flex items-center justify-center">
            🎒
          </div>
          <div className="hidden leading-tight sm:block">
            <p className="text-sm font-medium">{siswa?.nama || roleLabel}</p>
            <p className="text-xs text-brand">{roleLabel}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
