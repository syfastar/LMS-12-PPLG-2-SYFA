import { authorizeResource, json, handleError } from "@/lib/adminApi";
import { getRow, parseInput, updateRow, deleteRow, toId } from "@/lib/resources";

export const dynamic = "force-dynamic";

export async function PUT(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const auth = await authorizeResource(params.resource);
  if (auth.response) return auth.response;
  if (auth.res.readOnly) return json({ error: "Data ini hanya bisa dilihat" }, 405);

  const id = toId(params.id);
  if (!id) return json({ error: "Data tidak ditemukan" }, 404);
  const body = await request.json().catch(() => null);
  if (!body) return json({ error: "Data tidak valid" }, 400);

  try {
    const existing = await getRow(auth.res, id);
    if (!existing) return json({ error: "Data tidak ditemukan" }, 404);
    const { values, error } = await parseInput(auth.res, body, false);
    if (error) return json({ error }, 400);
    await updateRow(auth.res, id, values);
    return json({ id: String(id) });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const auth = await authorizeResource(params.resource);
  if (auth.response) return auth.response;

  const id = toId(params.id);
  if (!id) return json({ error: "Data tidak ditemukan" }, 404);

  try {
    const existing = await getRow(auth.res, id);
    if (!existing) return json({ error: "Data tidak ditemukan" }, 404);
    const blocked = auth.res.canDeleteRow?.(auth.user, existing);
    if (blocked) return json({ error: blocked }, 400);
    await deleteRow(auth.res, id);
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
