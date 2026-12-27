import { readFileSync, existsSync } from "node:fs";
for (const run of [
  "initial",
  "auto",
  "fallback",
  "production",
  "production-fallback",
]) {
  if (!existsSync("results-" + run + ".json")) continue;
  const rows = JSON.parse(readFileSync("results-" + run + ".json", "utf8"));
  for (const mode of ["all", "gemini", "fallback", "error"]) {
    const subset = rows.filter(
      (r) => mode === "all" || r.metrics.mode === mode,
    );
    if (!subset.length) continue;
    const durations = subset
      .map((x) => x.ms)
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const sum = (fn) => subset.reduce((n, r) => n + (fn(r) || 0), 0);
    console.log({
      run,
      mode,
      n: subset.length,
      success: sum((r) => Number(r.success)),
      violations: sum((r) => r.violations.length),
      calls: sum((r) => r.tools.length),
      meanMs: Math.round(sum((r) => r.ms) / durations.length),
      p95Ms: durations[Math.ceil(durations.length * 0.95) - 1],
      input: sum((r) => r.metrics.input),
      output: sum((r) => r.metrics.output),
      failed: subset.filter((r) => !r.success).map((r) => r.id),
    });
  }
}
