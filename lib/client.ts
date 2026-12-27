import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { handle } from "./mcp";
import { origin, issue } from "./auth";
import { Rule } from "./commerce";
import { outputs, type Tool, type Result } from "./contracts";
export type Call = <T extends Tool>(
  name: T,
  args?: Record<string, unknown>,
) => Promise<Result<T>>;
export async function connect(id: string, trace?: (name: Tool) => void) {
  const token = await issue(id);
  const client = new Client({ name: "twiggy-assistant", version: "1.0.0" });
  // Loop back through the Web Request handler so serverless instances need no public self-fetch.
  const transport = new StreamableHTTPClientTransport(new URL("/mcp", origin), {
    requestInit: { headers: { Authorization: "Bearer " + token } },
    fetch: async (url, init) => handle(new Request(url, init)),
  });
  await client.connect(transport);
  const call: Call = async <T extends Tool>(
    name: T,
    args: Record<string, unknown> = {},
  ) => {
    trace?.(name);
    const r = await client.callTool({ name, arguments: args });
    if (r.isError)
      throw new Rule(
        Array.isArray(r.content) && r.content[0]?.type === "text"
          ? r.content[0].text
          : "Unable to complete request.",
      );
    return outputs[name].parse(r.structuredContent) as Result<T>;
  };
  return { call, close: () => client.close() };
}
