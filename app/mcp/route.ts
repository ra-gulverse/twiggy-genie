import { handle } from "@/lib/mcp";
export const POST = handle;
export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
