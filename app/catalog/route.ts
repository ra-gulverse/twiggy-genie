import { defaults } from "@/lib/profile";
import { inputs, outputs } from "@/lib/contracts";
import { filterMenu, Rule } from "@/lib/commerce";
import restaurants from "@/twiggy_genie_v1/restaurants.json";
import dishes from "@/twiggy_genie_v1/dishes.json";
// A public, read-only catalogue for deployments that do not yet have database access.
const byId = new Map(
  restaurants.filter((r) => r.city === defaults.city).map((r) => [r.id, r]),
);
const all = dishes
  .filter((d) => byId.has(d.restaurant_id))
  .map((d) => ({ r: byId.get(d.restaurant_id)!, d }));
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = body?.name;
  if (name !== "search_restaurants" && name !== "get_menu")
    return Response.json({ error: "Browse only" }, { status: 400 });
  const tool = name as "search_restaurants" | "get_menu";
  const q = inputs[tool].safeParse(body.args);
  if (!q.success)
    return Response.json({ error: "Check your filters." }, { status: 400 });
  try {
    const rows =
      "restaurant_id" in q.data
        ? all.filter((x) => x.r.id === body.args.restaurant_id)
        : all;
    return Response.json(
      outputs[tool].parse(filterMenu(defaults, q.data, rows)),
    );
  } catch (e) {
    return Response.json(
      { error: e instanceof Rule ? e.message : "No results" },
      { status: 400 },
    );
  }
}
