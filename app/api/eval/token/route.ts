import { preferences } from "@/lib/profile";
import { init, issue } from "@/lib/auth";
export async function POST(req: Request) {
  const p = preferences.safeParse(await req.json().catch(() => null));
  if (!p.success)
    return Response.json({ error: "Invalid profile" }, { status: 400 });
  const id = "eval:" + crypto.randomUUID();
  await init(id, p.data);
  return Response.json(
    { token: await issue(id) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
