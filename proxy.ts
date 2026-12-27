import { NextResponse, type NextRequest } from "next/server";
export function proxy(req: NextRequest) {
  const size = Number(req.headers.get("content-length") ?? 0);
  if (size > 65536)
    return NextResponse.json({ error: "Request too large" }, { status: 413 });
  if (
    !process.env.DATABASE_URL ||
    !(process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET)
  ) {
    return NextResponse.json(
      { error: "Ordering is unavailable until server setup is complete." },
      { status: 503 },
    );
  }
  return NextResponse.next();
}
export const config = { matcher: ["/api/:path*", "/mcp"] };
