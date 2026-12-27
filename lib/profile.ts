import { z } from "zod";
export const cities = [
  "Bengaluru",
  "Chennai",
  "Delhi",
  "Hyderabad",
  "Mumbai",
  "Pune",
] as const;
export const center = {
  Bengaluru: [12.9716, 77.5946],
  Chennai: [13.0827, 80.2707],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Mumbai: [19.076, 72.8777],
  Pune: [18.5204, 73.8567],
};
export const diets = ["veg", "jain", "eggetarian", "nonveg"] as const;
export const allergens = [
  "peanut",
  "tree_nut",
  "soy",
  "dairy",
  "gluten",
  "egg",
  "shellfish",
] as const;
export const preferences = z
  .object({
    city: z.enum(cities),
    diet: z.enum(diets),
    allergens: z.array(z.enum(allergens)).max(7),
    budget: z.number().int().min(1).max(100000).default(1000),
    address: z.string().trim().min(1).max(180).default("City centre"),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine(
    (v) => (v.lat === undefined) === (v.lng === undefined),
    "Provide both coordinates",
  );
export type Profile = z.infer<typeof preferences>;
export const defaults = preferences.parse({
  city: "Bengaluru",
  diet: "veg",
  allergens: [],
});
