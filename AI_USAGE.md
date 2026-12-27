# AI usage log

Work performed on 27 December 2026 in IST.

| Area | AI contribution | Verification |
| --- | --- | --- |
| Implementation | Codex created the Next.js project, database migration and seed, application code, test harness and documentation using the supplied specification. | Reviewed dataset structure, inspected the Git index, ran TypeScript, lint, a production build, Vitest and Chromium. |
| Visuals | Image generation produced a nine-panel food photography illustration sheet. Codex wrote the orange mascot and shopping bag as SVG. | Reviewed desktop and mobile screenshots. Food photos are category illustrations, not photographs supplied by the restaurants. All dish names, prices, ratings and IDs come from the supplied catalogue. |
| Runtime | Gemini 3.1 Flash Lite through Vercel AI SDK extracts structured intent. The deterministic controller calls authenticated tools, builds replies from the results and handles timeouts. | Compared model-assisted and parser-only runs. Neither path can place an order from chat text. |
| Evaluation | Codex wrote the independent scorer and test cases. The sample requests and expectations were supplied by the competition. | The first pass found missed quantity-bearing purchase requests. A general quantity rule was updated, then the entire suite was run again. The original results were retained. |
| Operations | Codex used local PowerShell, npm, Git, the official MCP SDK and Inspector, and the Vercel connector. | Secret values are excluded from repository files and evaluation records. Production credentials are configured separately from the source. |

The application does not load the sample expectations. The deterministic parser uses food vocabulary and generic rules for quantities, exclusions, price and travel time. Reported success is from a programmatic rubric, not an independent human judge. These samples were visible during development and are not a held-out benchmark.

No billing upgrade was enabled. Generation used the user-confirmed free tier. Token counts reflect completed Gemini responses. Provider usage for timed-out requests is unknown.

After manual production configuration, Codex verified the Vercel deployment with isolated HTTP users and clean Chromium sessions. The first source deployment was browse-only. Full ordering was verified after the 11:30 PM IST target. After the core checks passed, Codex added time-based prompts, common Hinglish phrases and opt-in browser speech features. Browser speech support varies. No microphone recordings were made.
