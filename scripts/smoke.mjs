import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const base = process.env.BASE_URL || "http://localhost:3000";
const r = await fetch(base + "/api/eval/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    diet: "veg",
    city: "Bengaluru",
    allergens: ["peanut"],
    budget: 500,
  }),
});
if (!r.ok) throw Error("Token endpoint " + r.status);
const { token } = await r.json();
const client = new Client({ name: "smoke", version: "1" });
await client.connect(
  new StreamableHTTPClientTransport(new URL("/mcp", base), {
    requestInit: { headers: { Authorization: "Bearer " + token } },
  }),
);
const tools = (await client.listTools()).tools;
console.log(
  "MCP tools",
  tools.map((t) => t.name),
  tools.every((t) => t.inputSchema && t.outputSchema),
);
if (tools.length !== 8) throw Error("Tool count");
async function call(name, args = {}) {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) throw Error(result.content[0].text);
  const data = result.structuredContent;
  console.log(
    name,
    data.status ??
      data.total ??
      data.dishes?.length ??
      data.restaurants?.length,
  );
  return data;
}
await call("search_restaurants", { cuisine: "South Indian" });
await call("get_menu", { restaurant_id: "R001" });
await call("add_to_cart", { dish_id: "D0001" });
await call("view_cart");
const { confirmation_id } = await call("preview_order");
const { order_id } = await call("place_order", {
  confirmation_id,
  approved: true,
});
await call("track_order", { order_id });
await call("cancel_order", { order_id });
await client.close();
