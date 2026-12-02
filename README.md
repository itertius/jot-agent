<p align="center"><img src="docs/logo.svg" width="96" height="96" alt="jot logo"></p>

<h1 align="center">jot</h1>

**Income & expenses, logged from a slip.** Send a photo of a bank transfer slip and jot reads it,
records the transaction, and keeps your budgets and reports up to date. An MCP server lets AI agents
(like [Hermes Agent](https://github.com/NousResearch/hermes-agent)) use it for you, for example straight from Discord.

- **Slip reading**: Thai bank slips, PromptPay and e-receipts. The slip QR code is decoded for the bank
  transaction reference (no duplicates), and Claude vision reads amount, date, sender, receiver and memo.
  Low-confidence reads go to a review queue.
- **Dashboard**: income, expense, net, savings rate, cash-flow chart, spending by category, 6-month trend,
  top payees, budgets.
- **Budgets and recurring**: monthly limits per category with alerts at 80% and 100%. Rent, subscriptions and
  salary are added automatically.
- **Email reports**: a daily summary at your chosen hour, weekly (Monday) and monthly (1st) reports, and budget alerts.
- **Agent-ready**: an MCP server (`/api/mcp`) and REST API (`/api/v1`) with per-user API keys.
- **Passwordless**: sign in with GitHub, Google or a passkey.
- **English and Thai** interface, dark and light themes.

Stack: Next.js 16 · React 19 · shadcn/ui + Tailwind v4 · Drizzle + Neon Postgres · Better Auth ·
Vercel Blob · AI SDK 7 + Vercel AI Gateway · Resend + React Email · Vercel Schedules.

## Quick start (local)

```bash
pnpm install
cp .env.example .env.local     # or: vercel link && vercel env pull .env.local
openssl rand -base64 32        # → BETTER_AUTH_SECRET
pnpm db:migrate
pnpm dev
```

Without OAuth configured you can still try the app locally:

```bash
pnpm dev:user          # creates dev@example.com, prints an API key and a session cookie
pnpm dev:seed          # ~5 months of fake transactions
```

Set the printed cookie (`better-auth.session_token`) in your browser for `localhost`, or use the API key
with the REST/MCP endpoints.

## Deploy on Vercel

1. `vercel link`
2. Provision storage and email from the Marketplace:

   ```bash
   vercel integration add neon
   vercel blob create-store jot-slips --access private --yes
   vercel integration add resend/resend-email --meta domain=mail.example.com --meta region=us-east-1
   ```
3. Enable [AI Gateway](https://vercel.com/docs/ai-gateway) for the team. Functions authenticate with OIDC, so no key is needed.
4. Add env vars: `BETTER_AUTH_SECRET`, `APP_URL`, and the GitHub and/or Google OAuth client id/secret.
   OAuth callback URLs:
   - `https://<your-domain>/api/auth/callback/github`
   - `https://<your-domain>/api/auth/callback/google`
5. `vercel deploy --prod`. The build runs database migrations (`pnpm vercel-build`).
6. Add your domain: `vercel domains add jot.example.com` and point a CNAME to `cname.vercel-dns.com`.

An hourly [Vercel Schedule](https://vercel.com/docs/schedules) (`vercel.json`) creates recurring transactions and sends
reports. Self-hosting elsewhere? Call `runDueRecurring()` and `runNotifications()` from `src/server` on an hourly cron.

## Agent API

Create a key in **Settings → Agent access**. Send it as `Authorization: Bearer jot_...` (or `x-api-key`).

### MCP

`POST /api/mcp` (Streamable HTTP). Tools:

| Tool                                                            | Purpose                                                              |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| `upload_slip`                                                   | Record a slip from `image_url` (allowlisted hosts) or `image_base64` |
| `add_transaction` / `update_transaction` / `delete_transaction` | Manual edits                                                         |
| `list_transactions` / `list_review_queue`                       | Search and review                                                    |
| `get_summary`                                                   | Totals, categories, top payees, comparison with the previous period  |
| `get_budget_status` / `set_budget`                              | Monthly budgets ("can I afford X?")                                  |
| `add_recurring` / `list_recurring`                              | Repeating items                                                      |
| `list_categories` / `create_category`                           | Categories (English and Thai names)                                  |

### REST

```bash
# upload a slip file
curl -X POST $JOT_URL/api/v1/slips -H "Authorization: Bearer $JOT_API_KEY" -F file=@slip.jpg -F note="team lunch"
# add an expense
curl -X POST $JOT_URL/api/v1/transactions -H "Authorization: Bearer $JOT_API_KEY" \
  -H 'content-type: application/json' -d '{"type":"expense","amount":65,"category":"Food & Drink","counterparty":"Café"}'
# monthly summary
curl "$JOT_URL/api/v1/summary?period=month" -H "Authorization: Bearer $JOT_API_KEY"
```

Also: `GET/PATCH/DELETE /api/v1/transactions/:id`, `GET /api/v1/transactions/export` (CSV),
`GET/POST /api/v1/categories`, `GET/PUT /api/v1/budgets`.

### Hermes Agent + Discord

See [`hermes/README.md`](hermes/README.md). It covers the MCP config, a ready-made skill, and the Discord bot setup.

## Development

```bash
pnpm lint        # biome
pnpm typecheck
pnpm test        # vitest: QR parsing, timezone periods, recurrence, matching
pnpm email:dev   # preview email templates
```

Project layout:

```
src/app/(app)        dashboard, transactions, slips, budgets, settings
src/app/api          auth, mcp, v1 REST, slip images, scheduled tick
src/server           domain services (shared by UI, REST and MCP)
src/lib/slips        ingest (SSRF-safe), QR decode, Claude extraction
src/emails           React Email report template
hermes/              Hermes Agent skill + setup guide
```

## License

[MIT](LICENSE)
