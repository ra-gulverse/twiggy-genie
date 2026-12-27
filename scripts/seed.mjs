import postgres from "postgres";
import { readFileSync } from "node:fs";
const sql = postgres(
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
  { ssl: "verify-full", max: 1, onnotice: () => {} },
);
const read = (f) => readFileSync(f, "utf8");
try {
  const rs = JSON.parse(read("twiggy_genie_v1/restaurants.json")),
    ds = JSON.parse(read("twiggy_genie_v1/dishes.json"));
  if (rs.length !== 120 || ds.length !== 3000) throw Error("dataset");
  await sql.begin(async (tx) => {
    await tx.unsafe(read("migrations/001.sql"));
    await tx`insert into tg_restaurants select r->>'id',r from jsonb_array_elements(${tx.json(rs)}) r on conflict(id) do update set data=excluded.data`;
    await tx`insert into tg_dishes select d->>'id',d->>'restaurant_id',d from jsonb_array_elements(${tx.json(ds)}) d on conflict(id) do update set data=excluded.data,restaurant_id=excluded.restaurant_id`;
  });
  console.log(
    "Seed complete",
    await sql`select (select count(*) from tg_restaurants) restaurants,count(*) dishes from tg_dishes`,
  );
} catch (e) {
  console.error("Seed failed", e.code, e.constraint_name);
  process.exitCode = 1;
} finally {
  await sql.end();
}
