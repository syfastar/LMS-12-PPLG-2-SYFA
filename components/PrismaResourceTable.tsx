type TableData = {
  title: string;
  rows: Array<Record<string, string | number>>;
};

export default function PrismaResourceTable({ data }: { data: TableData }) {
  const columns = data.rows.length ? Object.keys(data.rows[0]).filter((column) => column !== "ID") : [];
  return (
    <main className="p-6 md:p-8">
      <h1 className="mb-1 text-2xl font-semibold">{data.title}</h1>
      <p className="mb-6 text-gray-500">Data ditampilkan dari relasi Prisma sesuai cakupan akun.</p>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          {columns.length > 0 && (
            <thead className="bg-gray-50 text-xs text-gray-500">
              <tr>{columns.map((column) => <th key={column} className="whitespace-nowrap p-3">{column}</th>)}</tr>
            </thead>
          )}
          <tbody>
            {data.rows.map((row, index) => (
              <tr key={index} className="border-t">
                {columns.map((column) => (
                  <td key={column} className="max-w-[30rem] whitespace-pre-wrap break-words p-3">
                    {column === "Detail" && typeof row[column] === "string"
                      ? <a href={String(row[column])} className="text-brand underline">Buka detail</a>
                      : String(row[column] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
            {data.rows.length === 0 && (
              <tr><td className="p-6 text-center text-gray-500">Belum ada data.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
