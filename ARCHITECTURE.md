# Twiggy Genie architecture

```mermaid
flowchart TD
  Browser[Next.js UI] --> Auth[Better Auth email and password]
  Browser --> Shop[Profile, cart controls and order history]
  Browser --> Chat[Streaming chat endpoint]
  Chat --> Extract[Gemini Flash Lite via Vercel AI SDK]
  Extract --> Plan[Validated food request]
  Chat -->|Timeout or disabled| Local[Rule parser]
  Local --> Plan
  Plan --> Policy[Deterministic action selection]
  Policy --> Client[Official MCP client]
  Shop --> Client
  Client -->|Signed bearer, server-side HTTP loopback| Handler[Stateless MCP handler]
  Evaluator --> Token[POST /api/eval/token]
  Token -->|Fresh subject| Evaluator
  Evaluator -->|Bearer via POST /mcp| Handler
  Handler --> Core[Commerce service]
  Core --> DB[(Neon PostgreSQL)]
  Auth --> DB
  Shop --> DB
  Token --> DB
```

## Identity and data model

Better Auth uses Drizzle and the `tg_user`, `tg_account`, `tg_session` and `tg_verification` tables. Passwords and browser session cookies are managed by the library. A guest receives a separate signed, HttpOnly cookie. Signing in switches identity without merging the guest cart into the account.

| Table | Purpose |
| --- | --- |
| tg_restaurants | Original R IDs with the full catalogue row in JSONB. |
| tg_dishes | Original D IDs, restaurant foreign key and dish JSONB. |
| tg_state | One row per authenticated, guest or eval subject. Contains preferences, the dish-to-quantity map, cart version and current challenge. |
| tg_orders | UUID, indexed owner, order time, cancellation flag and immutable receipt snapshot. |

Database state is independent of Vercel instances. The direct Neon connection runs the migration and upserts catalogue records in a transaction. The app uses the pooled URL with prepared statements disabled. The seed never truncates accounts or orders.

## Tool boundary

A fresh MCP server and Web Standard Streamable HTTP transport handle each POST. The endpoint uses JSON responses without a persistent session or a long-lived GET stream. The internal SDK client supplies a fetch adapter that passes a Web Request to the same bearer check, transport, Zod schemas and callbacks as the external route. This avoids making the deployment connect to its own public domain. The SDK smoke test and Inspector exercise real HTTP separately.

Signed tokens carry a subject, expiration and MCP audience. An eval token is valid for 24 hours and cannot select another subject. A signed-in client receives a short-lived internal bearer during a tool call. Browser mutations require a matching Origin unless a bearer was explicitly supplied. Account queries scope all order reads and cancellations to the authenticated subject. The app never uses a user ID from the model or tool arguments.

## Decisions that affect an order

1. The profile sets a hard ceiling per order. A vegetarian sees vegetarian items, a Jain customer also requires the Jain flag, an eggetarian can include egg, and nonveg allows all three categories. Explicit exclusions intersect with these rules.
2. Search uses the saved city and dataset availability. Menu filters can narrow results. The service projects safe restaurant fields and omits descriptions. The Gemini prompt contains the user's request, never database rows, addresses from the saved profile, tokens or confirmation IDs.
3. Travel time is the ceiling of Haversine kilometres divided by 25 km/h and converted to minutes. The longest preparation time in the cart is added once. A typed address is a delivery label. The user can set map coordinates, otherwise ETA starts at the city centre.
4. A database transaction locks the subject row. The app rereads the catalogue under a shared lock, checks a single open restaurant, restrictions, quantities and current prices, then computes a receipt. No client price contributes to the result.
5. The preview issues a random challenge valid for five minutes. A fingerprint covers the subject, profile and canonical receipt including cart version, items, totals and address. An edit increments the version and clears the challenge. Saving preferences clears the cart as well.
6. Only a deliberate checkout action in the UI calls placement. The chat action vocabulary excludes placement and cancellation. A valid first approval above ₹2,000 produces a new challenge. A separate call must include both challenge IDs and the second explicit approval while the original preview remains valid. No approval can override a budget or allergen block.
7. Checkout inserts the receipt and consumes the approval and cart in the same locked transaction. A second simultaneous caller sees the committed state and fails. A direct MCP caller is a trusted delegate for collecting actual user consent. The protocol can verify challenge sequencing, not prove that a person clicked a button.
8. Status is derived on read. Acceptance starts after 30 seconds, preparation after two minutes, dispatch after 65% of ETA and delivery at ETA. Cancellation is available only before preparation. The UI refreshes active orders every 15 seconds.

## Trade-offs and production limits

- This is a simulated ordering service. No card charges, dispatch provider or geocoder are involved. Allergen metadata comes from the dataset and cannot establish real kitchen cross-contact safety.
- One restaurant per cart simplifies ETA and atomic placement. A profile save intentionally discards cart lines. There is one active preview per subject, so a second tab can invalidate an earlier approval.
- The model extracts structured intent. The app renders facts from tool results and streams progress and reply fragments as NDJSON. Chat history lives in the tab. Cart edits survive refresh. Natural-language interpretation can miss complex references or multiple requests in one message.
- JSONB keeps seed IDs and fields transparent at this scale. Search reads eligible city rows before filtering. At larger scale, index normalized dietary and city columns and paginate results.
- Public evaluation and guest onboarding create real database rows. A long-lived public deployment needs abuse limits, token revocation, retention and cleanup policies. Browser automation creates isolated users. Keep this project on a dedicated database.
- Without the required production database and auth configuration the proxy returns HTTP 503 for transactional endpoints. The public catalogue can still show the actual default-city dataset in explicitly labelled browse-only mode. It cannot issue tokens, answer chat or accept orders.
