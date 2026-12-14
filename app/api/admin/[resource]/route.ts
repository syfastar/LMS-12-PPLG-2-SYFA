import { authorizeResource, json, handleError } from "@/lib/adminApi";
import { listRows, parseInput, createRow } from "@/lib/resources";

export const dynamic = "force-dynamic";

export async function GET(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const auth = await authorizeResource(params.resource);
  if (auth.response) return auth.response;
  try {
    return json({ rows: await listRows(auth.res) });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(request, context) {
  const params = await context.params; // Promise sejak Next 15
  const auth = await authorizeResource(params.resource);
  if (auth.response) return auth.response;
  if (auth.res.readOnly) return json({ error: "Data ini hanya bisa dilihat" }, 405);

  const body = await request.json().catch(() => null);
  if (!body) return json({ error: "Data tidak valid" }, 400);

  try {
    const { values, error } = await parseInput(auth.res, body, true);
    if (error) return json({ error }, 400);
    const id = await createRow(auth.res, values);
    return json({ id: String(id) }, 201);
  } catch (err) {
    return handleError(err);
  }
}
