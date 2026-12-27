import { origin, init, issue } from "@/lib/auth";
import { NextResponse } from "next/server";
export async function POST(req: Request) {
  if (req.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  const id = "eval:guest:" + crypto.randomUUID();
  await init(id);
  const r = NextResponse.json({ ok: true });
  r.cookies.set("tg_guest", await issue(id), {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https"),
    maxAge: 86400,
    path: "/",
  });
  return r;
}
