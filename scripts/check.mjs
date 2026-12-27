import postgres from "postgres";
for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
  const sql = postgres(process.env[key], {
    ssl: "verify-full",
    max: 1,
    connect_timeout: 10,
    prepare: false,
  });
  try {
    await sql`select 1`;
    console.log(key, "connected");
  } catch (e) {
    console.log(key, "failed", e.code);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}
