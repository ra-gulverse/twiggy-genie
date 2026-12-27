import { z } from "zod";
import { cities, diets, allergens } from "./profile";
const rid = z.string().regex(/^R\d{3}$/),
  did = z.string().regex(/^D\d{4}$/);
const filters = {
  query: z.string().max(100).optional(),
  diet: z.enum(diets).optional(),
  exclude_allergens: z.array(z.enum(allergens)).optional(),
  max_price: z.number().nonnegative().optional(),
  min_rating: z.number().min(0).max(5).optional(),
  min_spice: z.number().min(0).max(5).optional(),
  max_eta: z.number().positive().optional(),
};
export const inputs = {
  search_restaurants: z.object({
    ...filters,
    city: z.enum(cities).optional(),
    cuisine: z.string().max(50).optional(),
    max_price_band: z.number().min(1).max(4).optional(),
    restaurant: z.string().max(100).optional(),
  }),
  get_menu: z.object({ restaurant_id: rid, ...filters }),
  add_to_cart: z.object({
    dish_id: did,
    quantity: z.number().int().min(0).max(99).default(1),
    mode: z.enum(["add", "set", "replace"]).default("add"),
    replace_dish_id: did.optional(),
    restaurant_id: rid.optional(),
    max_total: z.number().nonnegative().optional(),
  }),
  view_cart: z.object({}),
  preview_order: z.object({}),
  place_order: z.object({
    confirmation_id: z.uuid(),
    approved: z.literal(true),
    second_confirmation_id: z.uuid().optional(),
    second_approved: z.literal(true).optional(),
  }),
  track_order: z.object({ order_id: z.uuid().optional() }),
  cancel_order: z.object({ order_id: z.uuid() }),
};
export type Tool = keyof typeof inputs;
export const descriptions: Record<Tool, string> = {
  search_restaurants:
    "Find open restaurants and matching safe dishes in the delivery city. Prices in INR. min_rating filters restaurants.",
  get_menu:
    "List eligible menu items by restaurant ID. min_rating filters dishes.",
  add_to_cart:
    "Add quantity, set absolute quantity (0 removes), or replace a line using replace_dish_id. Single restaurant per cart.",
  view_cart: "Read the current cart, total and ETA.",
  preview_order:
    "Revalidate and issue a 5-minute confirmation. Show the receipt to the user.",
  place_order:
    "Only after explicit user approval of the preview. Above INR 2000, show the second challenge and ask separately before resubmitting both IDs with second_approved.",
  track_order: "Read your order status. Defaults to the latest order.",
  cancel_order: "Cancel your order before preparation starts.",
};
const n = z.number(),
  s = z.string();
const dish = z.object({
  id: did,
  name: s,
  restaurant_id: rid,
  veg_type: s,
  jain_friendly: z.boolean(),
  spice_level: n,
  allergens: z.array(s),
  price: n,
  prep_minutes: n,
  rating: n,
});
const food = dish.extend({ restaurant: s, eta_minutes: n, cuisine: s });
const restaurant = z.object({
  id: rid,
  name: s,
  cuisine: s,
  city: s,
  rating: n,
  price_band: n,
  is_open: z.boolean(),
  open_hours: s,
  distance_km: n,
  eta_minutes: n,
});
export const cartSchema = z.object({
  items: z.array(dish.extend({ quantity: n })),
  restaurant: s,
  total: n,
  eta_minutes: n,
  address: s,
  city: s,
  version: n,
});
const preview = cartSchema.extend({
  confirmation_id: s,
  expires_at: s,
  requires_second_approval: z.boolean(),
});
const order = cartSchema.extend({ order_id: s, status: s, created_at: s });
export const outputs = {
  search_restaurants: z.object({
    restaurants: z.array(restaurant),
    matches: z.array(food),
    featured: z.array(food),
  }),
  get_menu: z.object({ restaurant, dishes: z.array(food) }),
  add_to_cart: cartSchema,
  view_cart: cartSchema,
  preview_order: preview,
  place_order: z.object({
    status: s,
    order_id: s.optional(),
    order: order.optional(),
    second_confirmation_id: s.optional(),
    total: n,
  }),
  track_order: order,
  cancel_order: order,
};
export type Result<T extends Tool> = z.infer<(typeof outputs)[T]>;
export type Food = z.infer<typeof food>;
export type Cart = z.infer<typeof cartSchema>;
export type Preview = z.infer<typeof preview>;
export type Order = z.infer<typeof order>;
