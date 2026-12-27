import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { bearer, origin } from "./auth";
import { inputs, outputs, descriptions, type Tool } from "./contracts";
import { execute, Rule } from "./commerce";
export async function handle(request: Request) {
  const source = request.headers.get("origin");
  if (source && source !== origin)
    return new Response("Origin denied", { status: 403 });
  const id = await bearer(request);
  if (!id)
    return new Response("Valid MCP bearer token required", {
      status: 401,
      headers: { "WWW-Authenticate": "Bearer" },
    });
  const server = new McpServer({ name: "twiggy-genie", version: "1.0.0" });
  for (const name of Object.keys(inputs) as Tool[]) {
    server.registerTool(
      name,
      {
        description: descriptions[name],
        inputSchema: inputs[name],
        outputSchema: outputs[name],
      },
      async (args: unknown) => {
        try {
          const result = await execute(id, name, args);
          return {
            content: [{ type: "text" as const, text: JSON.stringify(result) }],
            structuredContent: result,
          };
        } catch (e) {
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text:
                  e instanceof Rule ? e.message : "Commerce request failed.",
              },
            ],
          };
        }
      },
    );
  }
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
