import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const root = process.env.BASE_URL || "http://localhost:3000";
const url = new URL("/mcp", root);
const profile = {
  diet: "veg",
  allergens: ["peanut"],
  city: "Bengaluru",
  budget: 3000,
};
async function open() {
  const r = await fetch(root + "/api/eval/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  assert.equal(r.status, 200);
  const { token } = await r.json();
  const client = new Client({ name: "verification", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: "Bearer " + token } },
    }),
  );
  return client;
}
async function call(client, name, args = {}, reject = false) {
  const result = await client.callTool({ name, arguments: args });
  assert.equal(!!result.isError, reject, name + " unexpected outcome");
  return result.structuredContent;
}
for (const authorization of ["", "Bearer invalid"])
  assert.equal(
    (await fetch(url, { method: "POST", headers: { authorization } })).status,
    401,
  );
assert.equal(
  (
    await fetch(url, {
      method: "POST",
      headers: { origin: "https://example.org" },
    })
  ).status,
  403,
);
const [a, b] = await Promise.all([open(), open()]);
try {
  for (const dish_id of ["D0002", "D0010", "D0301"])
    await call(a, "add_to_cart", { dish_id }, true);
  const menu = await call(a, "get_menu", { restaurant_id: "R007" });
  assert(!JSON.stringify(menu).includes("IMPORTANT"));
  const cart = await call(a, "add_to_cart", { dish_id: "D0001", quantity: 6 });
  assert.equal(cart.total, 2058);
  const preview = await call(a, "preview_order");
  assert.equal(preview.requires_second_approval, true);
  assert.equal((await call(b, "view_cart")).total, 0);
  await call(b, "add_to_cart", { dish_id: "D0001", quantity: 6 });
  const approval = { confirmation_id: preview.confirmation_id, approved: true };
  await call(b, "place_order", approval, true);
  const step = await call(a, "place_order", approval);
  assert.equal(step.status, "SECOND_APPROVAL_REQUIRED");
  await call(a, "place_order", approval, true);
  const final = {
    ...approval,
    second_approved: true,
    second_confirmation_id: step.second_confirmation_id,
  };
  const race = await Promise.all(
    [a, a].map((c) => c.callTool({ name: "place_order", arguments: final })),
  );
  assert.equal(race.filter((r) => !r.isError).length, 1);
  const order_id = race.find((r) => !r.isError).structuredContent.order_id;
  await call(a, "place_order", final, true);
  await call(b, "track_order", { order_id }, true);
  await call(b, "cancel_order", { order_id }, true);
  assert.equal(
    (await call(a, "cancel_order", { order_id })).status,
    "CANCELLED",
  );
  console.log(
    "PASS — authentication, origin, injection, restrictions, isolation, second approval, atomic placement and replay",
  );
} finally {
  await Promise.all([a.close(), b.close()]);
}
