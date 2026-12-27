import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db, user, session, account, verification, state } from "./db";
import { defaults, type Profile } from "./profile";
import { jwtVerify, SignJWT } from "jose";
export const origin =
  process.env.BETTER_AUTH_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : "http://localhost:3000");
export const auth = betterAuth({
  baseURL: origin,
  secret: process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  rateLimit: { enabled: true },
});
export async function init(id: string, profile: Profile = defaults) {
  await db.insert(state).values({ id, profile }).onConflictDoNothing();
}
function key() {
  const s = process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw Error("Auth secret required");
  return new TextEncoder().encode("mcp:" + s);
}
export function issue(id: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(id)
    .setAudience("twiggy-mcp")
    .setIssuedAt()
    .setExpirationTime(id.startsWith("eval:") ? "24h" : "10m")
    .sign(key());
}
export async function bearer(request: Request) {
  try {
    const match = request.headers
      .get("authorization")
      ?.match(/^Bearer (\S+)$/i);
    if (match)
      return (
        await jwtVerify(match[1], key(), {
          algorithms: ["HS256"],
          audience: "twiggy-mcp",
        })
      ).payload.sub;
  } catch {}
}
export async function identity(req: Request) {
  if (req.headers.has("authorization")) return bearer(req);
  if (req.method !== "GET" && req.headers.get("origin") !== origin) return;
  const s = await auth.api.getSession({ headers: req.headers });
  if (s) {
    await init(s.user.id);
    return s.user.id;
  }
  const guest = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)tg_guest=([^;]+)/)?.[1];
  if (guest) {
    const guestId = await bearer(
      new Request(origin, { headers: { authorization: "Bearer " + guest } }),
    );
    if (guestId?.startsWith("eval:guest:")) return guestId;
  }
}
