import { identity } from "@/lib/auth";
import { connect } from "@/lib/client";
import { respond, type Metrics } from "@/lib/agent";
import { z } from "zod";
export const maxDuration = 45;
export async function POST(req: Request) {
  const id = await identity(req);
  if (!id) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const schema = z.object({
    text: z.string().trim().min(1).max(600),
    selection: z
      .string()
      .regex(/^D\d{4}$/)
      .optional(),
    fallback: z.boolean().optional(),
  });
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return Response.json(
      { error: "Provide a request up to 600 characters." },
      { status: 400 },
    );
  const stream = new ReadableStream({
    async start(c) {
      const send = (event: unknown) =>
        c.enqueue(new TextEncoder().encode(JSON.stringify(event) + "\n"));
      const metrics: Metrics = {
        mode: "fallback",
        input: 0,
        output: 0,
        model: process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
      };
      try {
        send({ status: "Reading your request…" });
        const client = await connect(id, (tool) => send({ tool }));
        try {
          const result = await respond(
            body.data.text,
            client.call,
            metrics,
            !body.data.fallback,
            body.data.selection,
          );
          for (const part of result.text.match(/\S+\s*/g) ?? [])
            send({ delta: part });
          send({ result, metrics });
        } finally {
          await client.close();
        }
      } catch {
        send({
          error:
            "I couldn’t complete that request. Please check your cart and try again.",
        });
      } finally {
        c.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-store",
    },
  });
}
