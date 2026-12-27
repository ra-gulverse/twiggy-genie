import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { createHash, randomUUID } from "node:crypto";
import {
  db,
  dishes,
  orders,
  restaurants,
  state,
  type Restaurant,
  type Dish,
  type Receipt,
} from "./db";
import { type Tool, inputs, outputs, type Result } from "./contracts";
import { center, type Profile } from "./profile";
import type { z } from "zod";
export class Rule extends Error {}
function check(value: unknown, reason: string): asserts value {
  if (!value) throw new Rule(reason);
}
export function allowed(p: Pick<Profile, "diet" | "allergens">, d: Dish) {
  return (
    (p.diet === "nonveg" ||
      (p.diet === "eggetarian" && d.veg_type !== "nonveg") ||
      (d.veg_type === "veg" && (p.diet !== "jain" || d.jain_friendly))) &&
    !p.allergens.some((a) => d.allergens.includes(a))
  );
}
export function distance(p: Profile, r: Restaurant) {
  const [lat, lng] = center[p.city],
    x = p.lat ?? lat,
    y = p.lng ?? lng,
    k = Math.PI / 180;
  const a =
    Math.sin(((x - r.lat) * k) / 2) ** 2 +
    Math.cos(x * k) *
      Math.cos(r.lat * k) *
      Math.sin(((y - r.lng) * k) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
}
const travel = (p: Profile, r: Restaurant) =>
  Math.ceil((distance(p, r) * 60) / 25);
export function status(
  created: Date,
  eta: number,
  cancelled = false,
  now = Date.now(),
) {
  const elapsed = (now - created.getTime()) / 60000;
  return cancelled
    ? "CANCELLED"
    : elapsed >= eta
      ? "DELIVERED"
      : elapsed >= eta * 0.65
        ? "OUT_FOR_DELIVERY"
        : elapsed >= 2
          ? "PREPARING"
          : elapsed >= 0.5
            ? "ACCEPTED"
            : "PLACED";
}
export function present(o: typeof orders.$inferSelect) {
  return {
    ...o.receipt,
    order_id: o.id,
    status: status(o.created, o.receipt.eta_minutes, o.cancelled),
    created_at: o.created.toISOString(),
  };
}
export async function history(id: string) {
  return (
    await db
      .select()
      .from(orders)
      .where(eq(orders.owner, id))
      .orderBy(desc(orders.created))
      .limit(20)
  ).map(present);
}
export async function update(id: string, profile: Profile) {
  await db
    .update(state)
    .set({
      profile,
      cart: {},
      version: sql`${state.version}+1`,
      approval: null,
    })
    .where(eq(state.id, id));
}
type Search = z.infer<typeof inputs.search_restaurants> & {
  restaurant_id?: string;
};
const includes = (a: string, b = "") =>
  a.toLowerCase().includes(b.toLowerCase());
async function lookup(p: Profile, q: Search) {
  check(
    !q.city || q.city === p.city,
    "Update the delivery city in your profile first.",
  );
  const rows = await db
    .select({ r: restaurants.data, d: dishes.data })
    .from(restaurants)
    .innerJoin(dishes, eq(dishes.restaurant_id, restaurants.id))
    .where(
      and(
        sql`${restaurants.data}->>'city' = ${p.city}`,
        q.restaurant_id ? eq(restaurants.id, q.restaurant_id) : undefined,
      ),
    );
  return filterMenu(p, q, rows);
}
export function filterMenu(
  p: Profile,
  q: Search,
  rows: { r: Restaurant; d: Dish }[],
) {
  const menu = !!q.restaurant_id;
  if (menu) {
    check(rows.length, "Restaurant unavailable in your city.");
    check(rows[0].r.is_open, "Restaurant is closed.");
  }
  const list = new Map<string, Result<"get_menu">["restaurant"]>();
  const matches: Result<"search_restaurants">["matches"] = [];
  for (const { r, d } of rows) {
    if (
      !r.is_open ||
      !includes(r.cuisine, q.cuisine) ||
      !includes(r.name, q.restaurant) ||
      r.price_band > (q.max_price_band ?? 4) ||
      (menu ? d.rating : r.rating) < (q.min_rating ?? 0)
    )
      continue;
    if (
      !allowed(p, d) ||
      !allowed(
        { diet: q.diet ?? "nonveg", allergens: q.exclude_allergens ?? [] },
        d,
      ) ||
      d.price > Math.min(p.budget, q.max_price ?? Infinity) ||
      d.spice_level < (q.min_spice ?? 0)
    )
      continue;
    if (
      !includes(d.name, q.query) &&
      !includes(d.id, q.query) &&
      (menu || ![r.name, r.cuisine, r.id].some((v) => includes(v, q.query)))
    )
      continue;
    const eta_minutes = travel(p, r) + d.prep_minutes;
    if (eta_minutes > (q.max_eta ?? Infinity)) continue;
    const old = list.get(r.id);
    if (!old || old.eta_minutes > eta_minutes)
      list.set(r.id, {
        id: r.id,
        name: r.name,
        rating: r.rating,
        cuisine: r.cuisine,
        price_band: r.price_band,
        city: r.city,
        is_open: true,
        open_hours: r.open_hours,
        distance_km: +distance(p, r).toFixed(2),
        eta_minutes,
      });
    matches.push({ ...d, restaurant: r.name, cuisine: r.cuisine, eta_minutes });
  }
  matches.sort(
    (a, b) =>
      b.rating - a.rating ||
      a.eta_minutes - b.eta_minutes ||
      a.price - b.price ||
      a.id.localeCompare(b.id),
  );
  if (menu) {
    const r = rows[0].r;
    return {
      restaurant: list.get(r.id) ?? {
        ...r,
        distance_km: distance(p, r),
        eta_minutes: travel(p, r),
      },
      dishes: matches,
    };
  }
  const featured: typeof matches = [];
  for (const term of [
    "masala dosa",
    "paneer butter masala",
    "biryani",
    "pani puri",
    "hakka noodles",
    "gulab jamun",
    "salad",
    "prawn curry",
    "thali",
  ]) {
    const f = matches.find((x) => includes(x.name, term));
    if (f) featured.push(f);
  }
  return {
    restaurants: [...list.values()].sort((a, b) => b.rating - a.rating),
    matches: matches.slice(0, 40),
    featured,
  };
}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type State = typeof state.$inferSelect;
async function receipt(tx: Tx, s: State): Promise<Receipt> {
  const ids = Object.keys(s.cart),
    p = s.profile;
  const result: Receipt = {
    items: [],
    restaurant: "",
    city: p.city,
    address: p.address,
    total: 0,
    eta_minutes: 0,
    version: s.version,
  };
  if (!ids.length) return result;
  const lines = await tx
    .select({ d: dishes.data, r: restaurants.data })
    .from(dishes)
    .innerJoin(restaurants, eq(restaurants.id, dishes.restaurant_id))
    .where(inArray(dishes.id, ids))
    .orderBy(dishes.id)
    .for("share");
  check(lines.length === ids.length, "Dish not found.");
  for (const { r, d } of lines) {
    check(r.is_open, "Restaurant is closed.");
    check(r.city === p.city, "Outside your delivery city.");
    check(
      r.id === lines[0].r.id,
      "Choose dishes from one restaurant per order.",
    );
    check(allowed(p, d), "Blocked by your diet or allergen settings.");
    const quantity = s.cart[d.id];
    check(quantity >= 1 && quantity <= 99, "Choose 1–99 portions.");
    result.items.push({ ...d, quantity });
    result.restaurant = r.name;
    result.total += quantity * d.price;
    result.eta_minutes = Math.max(
      result.eta_minutes,
      d.prep_minutes + travel(p, r),
    );
  }
  check(
    result.total <= p.budget,
    "Cart exceeds your ₹" +
      p.budget +
      " budget. Reduce quantity or edit your profile.",
  );
  return result;
}
export async function execute<T extends Tool>(
  id: string,
  name: T,
  args: unknown,
): Promise<Result<T>> {
  const parsed = inputs[name].safeParse(args);
  check(parsed.success, "Invalid tool arguments.");
  const result = await run(id, name, parsed.data);
  return outputs[name].parse(result) as Result<T>;
}
async function run(id: string, name: Tool, args: unknown) {
  if (name === "search_restaurants" || name === "get_menu") {
    const [row] = await db.select().from(state).where(eq(state.id, id));
    check(row, "Profile missing.");
    return lookup(row.profile, args as Search);
  }
  return db.transaction(async (tx) => {
    const [s] = await tx
      .select()
      .from(state)
      .where(eq(state.id, id))
      .for("update");
    check(s, "Profile missing.");
    const save = () =>
      tx
        .update(state)
        .set({ cart: s.cart, version: s.version, approval: s.approval })
        .where(eq(state.id, id));
    if (name === "track_order" || name === "cancel_order") {
      const { order_id } = inputs.track_order.parse(args);
      const [o] = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.owner, id),
            order_id ? eq(orders.id, order_id) : undefined,
          ),
        )
        .orderBy(desc(orders.created))
        .limit(1)
        .for("update");
      check(o, "Order not found.");
      if (name === "cancel_order") {
        check(
          ["PLACED", "ACCEPTED"].includes(present(o).status),
          "Cancellation window has closed.",
        );
        await tx
          .update(orders)
          .set({ cancelled: true })
          .where(and(eq(orders.owner, id), eq(orders.id, o.id)));
        o.cancelled = true;
      }
      return present(o);
    }
    if (name === "add_to_cart") {
      const a = inputs.add_to_cart.parse(args);
      if (a.mode === "replace") {
        check(
          a.replace_dish_id && s.cart[a.replace_dish_id],
          "Choose an existing line to replace.",
        );
        delete s.cart[a.replace_dish_id];
      }
      if (!a.quantity) {
        check(
          a.mode === "set" && s.cart[a.dish_id],
          "Select an existing item to remove.",
        );
        delete s.cart[a.dish_id];
      } else
        s.cart[a.dish_id] =
          (a.mode === "set" ? 0 : (s.cart[a.dish_id] ?? 0)) + a.quantity;
      s.version++;
      s.approval = null;
      const bill = await receipt(tx, s);
      check(
        !a.restaurant_id ||
          !bill.items.length ||
          bill.items[0].restaurant_id === a.restaurant_id,
        "Restaurant mismatch.",
      );
      check(
        bill.total <= (a.max_total ?? Infinity),
        "That would exceed your requested total.",
      );
      await save();
      return bill;
    }
    const bill = await receipt(tx, s);
    if (name === "view_cart") return bill;
    check(bill.items.length, "Your cart is empty.");
    const hash = createHash("sha256")
      .update(JSON.stringify([id, s.profile, bill]))
      .digest("hex");
    if (name === "preview_order") {
      s.approval = { id: randomUUID(), hash, expires: Date.now() + 300000 };
      await save();
      return {
        ...bill,
        confirmation_id: s.approval.id,
        expires_at: new Date(s.approval.expires).toISOString(),
        requires_second_approval: bill.total > 2000,
      };
    }
    check(name === "place_order", "Unknown action.");
    const input = inputs.place_order.parse(args),
      a = s.approval;
    check(
      a &&
        a.id === input.confirmation_id &&
        a.expires > Date.now() &&
        a.hash === hash,
      "Invalid or expired confirmation. Preview the cart again.",
    );
    if (bill.total > 2000) {
      if (!a.second) {
        check(
          !input.second_confirmation_id && !input.second_approved,
          "Separate second approval required.",
        );
        a.second = randomUUID();
        await save();
        return {
          status: "SECOND_APPROVAL_REQUIRED",
          second_confirmation_id: a.second,
          total: bill.total,
        };
      }
      check(
        input.second_approved && input.second_confirmation_id === a.second,
        "Separate second approval required.",
      );
    }
    const [o] = await tx
      .insert(orders)
      .values({ id: randomUUID(), owner: id, receipt: bill })
      .returning();
    s.cart = {};
    s.version++;
    s.approval = null;
    await save();
    return {
      order_id: o.id,
      order: present(o),
      status: "PLACED",
      total: bill.total,
    };
  });
}
