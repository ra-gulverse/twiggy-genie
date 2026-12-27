# Twiggy Genie

A food ordering assistant for the supplied India AI Open dataset. Search by meal, restaurant or budget, change quantities in chat, review a priced cart and track a simulated delivery. The catalogue contains 120 restaurants and 3,000 dishes in six cities with the original R and D identifiers.

[Website](https://twiggy-genie-khaki-six.vercel.app) · [MCP endpoint](https://twiggy-genie-khaki-six.vercel.app/mcp) · [Architecture](ARCHITECTURE.md) · [AI usage](AI_USAGE.md)

![Desktop ordering screen with menu and cart](docs/desktop.png)

[Mobile screenshot](docs/mobile.png)

## Production verification

Verified 27 December 2026 against [the public deployment](https://twiggy-genie-khaki-six.vercel.app) from application commit `56a6599`. The deployment uses a production-only auth secret and pooled database connection. The credentials were configured manually on Vercel.

| Check | Observed result |
| --- | --- |
| Browser | Four clean Chromium flows passed in 45.3 seconds, covering profile and cart persistence, signup and login, mobile chat edits, menu search, both approval paths, tracking and cancellation. |
| Official SDK | Discovered exactly eight tools with typed schemas. Added D0001 for ₹343, previewed, placed, tracked and cancelled a simulated order over HTTPS. |
| Inspector CLI | Both tools/list and tools/call for get_menu on R001 passed. |
| Safety | Rejected malformed credentials, a disallowed Origin, unsuitable dishes and cross-user requests. Two competing final approvals for a ₹2,058 order yielded one order. Replay failed. |

The public app uses the stable production domain above for browser authentication. Use that domain for tests. A deployment-specific hostname may not match the configured origin.

## Run locally

Use Node 22.22.1 and npm 10.9.4. The committed lockfile and project npm settings reproduce the dependency resolution.

```powershell
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Set these variables in the local file. Keep it out of Git.

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | Pooled Neon PostgreSQL connection string with TLS |
| DATABASE_URL_UNPOOLED | Direct URL used by migration and seed. Can fall back to DATABASE_URL |
| BETTER_AUTH_SECRET | Random secret of at least 32 characters. AUTH_SECRET is accepted as an alternative |
| BETTER_AUTH_URL | Local origin http://localhost:3000. For production use the canonical HTTPS origin or Vercel’s production URL |
| GOOGLE_GENERATIVE_AI_API_KEY | Server-only Gemini developer key |
| USE_GEMINI | Set to true only if you want Gemini requests. Otherwise the local parser runs |
| GEMINI_MODEL | Defaults to gemini-3.1-flash-lite |

To create a secret safely on a new setup, fill the **empty** BETTER_AUTH_SECRET entry with the following command. It does not print the value.

```powershell
node -e "const fs=require('fs'),p='.env.local',s=fs.readFileSync(p,'utf8');if(/^BETTER_AUTH_SECRET=$/m.test(s))fs.writeFileSync(p,s.replace(/^BETTER_AUTH_SECRET=$/m,'BETTER_AUTH_SECRET='+require('crypto').randomBytes(48).toString('base64url')))"
node --env-file=.env.local scripts/check.mjs
npm.cmd run seed
npm.cmd run dev
```

Open [localhost on port 3000](http://localhost:3000). The seed applies [001.sql](migrations/001.sql) and upserts the two JSON catalogues. It does not read the evaluation file. Run it before starting the app.

## Test login and ordering

1. Open a new browser profile. Guest mode starts with a vegetarian Bengaluru profile and a ₹1,000 limit. Choose **Sign in** and **New here? Create an account**. Use a unique test email and a password of at least eight characters. There is no shared password.
2. Sign out and sign in again to check persistence. The guest cart is separate. Open **Preferences** to save a city, delivery address, optional coordinates, diet, exclusions and budget. Saving resets the cart.
3. Try “Order a masala dosa”, “Make it two” and “Replace it with idli”. Review the final quantity and total. A chat reply such as “yes” cannot place an order. Use the explicit checkout controls.
4. For the high-value flow, first set a ₹3,000 limit. Add six portions of D0001 from R001 for ₹2,058 via MCP or use the quantity controls on an equivalent high-value cart. Check the amount twice. Open **My orders** to track and cancel before preparation.

Delivery is simulated. No money changes hands. Food photos illustrate cuisines. Allergen checks use the provided dataset and cannot verify kitchen cross-contact.

### Optional conveniences

Genie remembers saved profile restrictions and refreshes active orders every 15 seconds. The last suggestion changes with Indian Standard Time. Try “Mujhe ek masala dosa 400 ke andar chahiye” and then “do kar do”. The parser covers common Hinglish food and quantity phrases. The interface and replies are in English.

When the browser provides speech recognition, the microphone button fills the draft for review. It never submits a message or approves checkout. The speaker button reads completed replies on supported devices. Voice is opt-in and the browser may process speech through its own service. Microphone hardware and speech quality were not tested.

## MCP access

Use a stateless Streamable HTTP client, with the endpoint at `/mcp` and an Authorization bearer header. A browser GET returns 405. The following creates a fresh isolated 24-hour identity without printing its token.

```powershell
$base = 'http://localhost:3000'
$body = '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
$session = Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType 'application/json' -Body $body
$headers = @{ Authorization = "Bearer $($session.token)" }
```

The response shape is `{"token":"…"}`. Supported diets are veg, jain, eggetarian and nonveg. Allowed allergen labels are peanut, tree_nut, soy, dairy, gluten, egg and shellfish. Each call creates a different user. The test scripts obtain and use their own temporary tokens.

| Tool | Example arguments or behavior |
| --- | --- |
| search_restaurants | `{"cuisine":"South Indian","min_rating":4,"max_price":400}` |
| get_menu | `{"restaurant_id":"R001"}` |
| add_to_cart | `{"dish_id":"D0001","quantity":1}`. Use mode set for an absolute quantity, 0 to remove, or replace with replace_dish_id |
| view_cart | `{}` |
| preview_order | `{}` issues a five-minute confirmation_id and complete receipt |
| place_order | Send confirmation_id and approved equal to true after approval. If status is SECOND_APPROVAL_REQUIRED, ask again and resubmit both IDs with approved and second_approved true |
| track_order | Supply order_id or omit for latest |
| cancel_order | Supply order_id before preparation |

See [SDK smoke](scripts/smoke.mjs), [Inspector](scripts/inspector.mjs) and [high-value and isolation tests](scripts/security.mjs). These exercise actual HTTP. They create and cancel simulated orders in disposable test identities.

## Verification

With the local app running, use a second PowerShell window.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npx.cmd playwright install chromium
npm.cmd run test:e2e
node scripts/smoke.mjs
node scripts/security.mjs
node scripts/inspector.mjs
npm.cmd run eval
npm.cmd run eval -- --fallback
node scripts/report.mjs
npm.cmd run build
```

The Vitest suite requires a seeded database. The browser, HTTP and evaluation scripts default to localhost. Set `$env:BASE_URL = 'https://twiggy-genie-khaki-six.vercel.app'` to target production instead. Remove the variable to return to localhost. Evaluations call the token and streaming chat endpoints with new profiles. Only the evaluator reads expectations. The model-enabled run uses one generation attempt per request with a 12-second timeout, no retries, and 4.2 seconds between samples. Requests may consume provider quota.

## Measured results

The final [production evaluation](results-production.json) scored **35/40 (87.5%)** against the public HTTPS deployment on 27 December 2026. Each case used a new identity. Run `npm.cmd run eval` with the production BASE_URL shown above to reproduce it. The script writes production results separately from the local benchmark.

| Production mode | Task success | Detected violations | MCP calls | Mean ms | p95 ms | Known input / output tokens |
| --- | --- | --- | --- | --- | --- | --- |
| All requests | 35/40 | 0 | 66 | 2,900 | 5,636 | 5,520 / 3,085 |
| Gemini 3.1 Flash Lite | 34/39 | 0 | 65 | 2,631 | 5,636 | 5,520 / 3,085 |
| Timeout fallback, ID 35 | 1/1 | 0 | 1 | 13,397 | 13,397 | Unknown provider usage |

The following earlier runs used the local Next.js development server with the same live Neon database. All latency measurements include authentication, tool calls and response handling. The wait between samples is excluded. The two indented modes below are subsets of the corrected local run.

| Run | Task success | Detected violations | MCP calls | Mean ms | p95 ms | Known input / output tokens |
| --- | --- | --- | --- | --- | --- | --- |
| [Initial mixed run](results-initial.json) | 32/40 | 0 | 60 | 3,949 | 12,728 | 4,825 / 2,759 |
| [Corrected mixed run](results-auto.json) | 35/40 | 0 | 66 | 2,768 | 7,120 | 5,384 / 3,031 |
| ↳ Gemini responses | 34/38 | 0 | 62 | 2,226 | 4,419 | 5,384 / 3,031 |
| ↳ Timeout fallbacks | 1/2 | 0 | 4 | 13,061 | 13,107 | Unknown provider usage |
| [Independent parser-only run](results-fallback.json) | 35/40 | 0 | 66 | 710 | 1,425 | 0 / 0 |

**Estimated incremental inference cost was US$0** at the confirmed free-tier rate. This is a rate-based calculation. No provider invoice was inspected. IDs 3 and 20 timed out in the corrected local run. ID 35 timed out in production. Their eventual provider usage is unavailable.

The scorer checks returned dishes, profile diet and allergens, amounts, unexpected placement and the requested behavior. A valid preview is required for confirmation cases. Refusals count only where the rubric accepts them. Attempts stop at preview or refusal, with checkout exercised separately. These checks cannot establish the absence of all safety errors.

Five cases scored as failures even though the app declined safely. ID 5 requests a large biryani order with a ₹400 profile cap in Pune. The app could not reach a high-value preview. IDs 15 and 29 have no local chicken biryani in Delhi and Pune. IDs 20 and 34 have no eligible dessert under ₹150 in Mumbai and Hyderabad. The two-stage approval path was tested separately with an eligible ₹2,058 order.

## Feature status and deployment

- M1–M2 include Better Auth, editable profiles, search and menu filters, price and distance checks, persistent carts and orders, cancellation and a timestamp simulator.
- M3 exposes exactly eight typed SDK tools. Genie uses the authenticated SDK client through the same Web Request handler. External clients connect over HTTPS.
- M4–M5 include natural-language discovery, clarification, quantity changes and replacements, streamed tool events and response fragments, explicit checkout and separate high-value approval. The model cannot directly place orders.
- M6 includes 40-case runs with and without Gemini. Local lint, typecheck, production build, 15 Vitest cases, four Playwright flows, SDK and Inspector checks passed.
- Saved preferences, tracking, selected Hinglish phrases, time-aware prompts and optional browser speech controls are included. See [ARCHITECTURE.md](ARCHITECTURE.md) for the catalogue, simulator and security trade-offs.

Deploy to Vercel using the Next.js preset, Node 22 and the repository root. Use Production-only sensitive variables for DATABASE_URL, BETTER_AUTH_SECRET and GOOGLE_GENERATIVE_AI_API_KEY. Set USE_GEMINI=true to enable inference. Run migrations locally. Redeploy after changing variables. A deployment without database or authentication configuration explicitly offers browse-only access and rejects transactional APIs. The Vercel GitHub login connection was unavailable for this project, so direct deployments and Git pushes are separate steps.

[AI_USAGE.md](AI_USAGE.md) records the development and runtime AI contributions.


