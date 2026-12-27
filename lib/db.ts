import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import {
  pgTable,
  text,
  boolean,
  timestamp,
  jsonb,
  integer,
  uuid,
} from "drizzle-orm/pg-core";
import type { Profile } from "./profile";
import type restaurantData from "../twiggy_genie_v1/restaurants.json";
import type dishData from "../twiggy_genie_v1/dishes.json";
export type Restaurant = (typeof restaurantData)[number];
export type Dish = (typeof dishData)[number];
const time = (s: string) => timestamp(s, { withTimezone: true });
const base = () => ({
  id: text("id").primaryKey(),
  createdAt: time("createdAt").notNull(),
  updatedAt: time("updatedAt").notNull(),
});
export const user = pgTable("tg_user", {
  ...base(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull(),
  image: text("image"),
});
export const session = pgTable("tg_session", {
  ...base(),
  token: text("token").unique().notNull(),
  expiresAt: time("expiresAt").notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId").notNull(),
});
export const account = pgTable("tg_account", {
  ...base(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId").notNull(),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: time("accessTokenExpiresAt"),
  refreshTokenExpiresAt: time("refreshTokenExpiresAt"),
  scope: text("scope"),
  password: text("password"),
});
export const verification = pgTable("tg_verification", {
  ...base(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: time("expiresAt").notNull(),
});
export const restaurants = pgTable("tg_restaurants", {
  id: text("id").primaryKey(),
  data: jsonb("data").$type<Restaurant>().notNull(),
});
export const dishes = pgTable("tg_dishes", {
  id: text("id").primaryKey(),
  restaurant_id: text("restaurant_id"),
  data: jsonb("data").$type<Dish>().notNull(),
});
export type Approval = {
  id: string;
  hash: string;
  expires: number;
  second?: string;
};
export type Receipt = {
  items: (Dish & { quantity: number })[];
  restaurant: string;
  total: number;
  eta_minutes: number;
  address: string;
  city: string;
  version: number;
};
export const state = pgTable("tg_state", {
  id: text("id").primaryKey(),
  profile: jsonb("profile").$type<Profile>().notNull(),
  version: integer("version").default(0).notNull(),
  cart: jsonb("cart").$type<Record<string, number>>().default({}).notNull(),
  approval: jsonb("approval").$type<Approval>(),
});
export const orders = pgTable("tg_orders", {
  id: uuid("id").primaryKey(),
  owner: text("owner").notNull(),
  receipt: jsonb("receipt").$type<Receipt>().notNull(),
  created: time("created").defaultNow().notNull(),
  cancelled: boolean("cancelled").default(false).notNull(),
});
export const db = drizzle(
  postgres(process.env.DATABASE_URL || "postgres://localhost/twiggy", {
    prepare: false,
    max: 5,
    ssl: "verify-full",
    idle_timeout: 15,
    connect_timeout: 10,
  }),
);
