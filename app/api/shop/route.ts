import { auth, identity } from "@/lib/auth";
import { connect } from "@/lib/client";
import { preferences } from "@/lib/profile";
import { db, state } from "@/lib/db";
import { eq } from "drizzle-orm";
import { history, Rule, update } from "@/lib/commerce";
import { inputs, type Tool } from "@/lib/contracts";
export async function GET(req: Request) {
  const id = await identity(req);
  if (!id) return Response.json(null, { status: 401 });
  const client = await connect(id);
  try {
    const [[user], orders, cart, session] = await Promise.all([
      db.select({ profile: state.profile }).from(state).where(eq(state.id, id)),
      history(id),
      client.call("view_cart"),
      auth.api.getSession({ headers: req.headers }),
    ]);
    return Response.json(
      { ...user, orders, cart, name: session?.user.name },
      { headers: { "Cache-Control": "no-store" } },
    );
  } finally {
    await client.close();
  }
}
export async function POST(req: Request) {
  const id = await identity(req);
  if (!id) return Response.json({ error: "Please sign in." }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (body?.name === "profile") {
    const p = preferences.safeParse(body.args);
    if (!p.success)
      return Response.json(
        { error: "Check delivery preferences." },
        { status: 400 },
      );
    await update(id, p.data);
    return Response.json(p.data);
  }
  if (typeof body?.name !== "string" || !Object.hasOwn(inputs, body.name))
    return Response.json({ error: "Unknown action." }, { status: 400 });
  const client = await connect(id);
  try {
    return Response.json(await client.call(body.name as Tool, body.args));
  } catch (e) {
    return Response.json(
      { error: e instanceof Rule ? e.message : "Action failed." },
      { status: 400 },
    );
  } finally {
    await client.close();
  }
}
