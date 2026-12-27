import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
const git = (...args) => execFileSync("git", args, { maxBuffer: 10_000_000 });
const env = parseEnv(readFileSync(".env.local", "utf8"));
const values = Object.values(env).filter((v) => v.length > 14);
const paths = git("ls-files", "-z").toString().split("\0").filter(Boolean);
const blocked = [];
for (const file of paths) {
  const raw = git("show", ":" + file);
  if (
    (/(^|\/)\.env/.test(file) && file !== ".env.example") ||
    /\.pem$|\.key$|\.vercel\/|node_modules|\.next\/|^\.tmp\//.test(file) ||
    values.some((v) => raw.includes(v)) ||
    /postgres(?:ql)?:\/\/[^\s/]+:[^\s/@]+@|AIza[\w-]{34,}|-----BEGIN (?:RSA )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}/.test(
      raw.toString(),
    )
  )
    blocked.push(file);
}
console.log("Inspected", paths.length, "index files. Flagged paths:", blocked);
if (blocked.length) process.exitCode = 1;
