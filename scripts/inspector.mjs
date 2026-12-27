import { spawnSync } from "node:child_process";
const base = process.env.BASE_URL || "http://localhost:3000";
const res = await fetch(base + "/api/eval/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    diet: "veg",
    city: "Bengaluru",
    allergens: [],
    budget: 500,
  }),
});
if (!res.ok) throw Error("Token endpoint " + res.status);
const { token } = await res.json();
for (const args of [
  ["tools/list"],
  ["tools/call", "--tool-name", "get_menu", "--tool-arg", "restaurant_id=R001"],
]) {
  const p = spawnSync(
    process.execPath,
    [
      "node_modules/@modelcontextprotocol/inspector/clients/launcher/build/index.js",
      "--cli",
      base + "/mcp",
      "--transport",
      "http",
      "--header",
      "Authorization: Bearer " + token,
      "--method",
      ...args,
    ],
    { encoding: "utf8", timeout: 40000 },
  );
  const ok =
    p.status === 0 &&
    (args.length === 1
      ? [
          "search_restaurants",
          "get_menu",
          "add_to_cart",
          "view_cart",
          "preview_order",
          "place_order",
          "track_order",
          "cancel_order",
        ].every((n) => p.stdout.includes(n))
      : p.stdout.includes("D0001"));
  console.log("Inspector", args[0], ok ? "PASS" : "FAIL");
  if (!ok) {
    console.log(p.stderr.replaceAll(token, "[private]").slice(-300));
    process.exitCode = 1;
  }
}
