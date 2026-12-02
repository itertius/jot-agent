---

name: jot
description: "Personal income & expense ledger (jot): log bank slips from chat images, add/edit transactions, budgets, monthly summaries."
version: 1.0.0
author: jot-agent contributors
license: MIT
platforms: [linux, macos]
metadata:
hermes:
tags: [finance, expenses, budget, slip, receipt, money, บัญชี, สลิป]
prerequisites:
commands: [curl]
---

# jot — income & expense ledger

jot is the user's personal money tracker. It reads Thai bank transfer slips (and other receipts),
records income/expenses, tracks monthly budgets, and emails daily/weekly/monthly reports.

Tools come from the `jot` MCP server (configured in `~/.hermes/config.yaml`). Slip **images** are
uploaded with the bundled script, because chat images arrive as local files.

## Environment

- `JOT_URL` — base URL, e.g. `https://jot.example.com`
- `JOT_API_KEY` — the user's key from jot → Settings → Agent access

## When to use

- The user sends an image of a bank slip, transfer confirmation, PromptPay receipt, or e-receipt.
- The user says things like "spent 120 on lunch", "จ่ายค่ากาแฟ 65", "got paid 42000", "รับเงินเดือน".
- Questions: "how much did I spend this week?", "เดือนนี้ใช้ไปเท่าไหร่", "can I afford a 3,000 baht jacket?"
- Budget or recurring setup: "set food budget to 6000", "rent 8500 every 1st".

## Procedures

### A slip / receipt image arrives

1. For **each** image file the user sent, run:
   `bash ~/.hermes/skills/finance/jot/scripts/upload-slip.sh "<local image path>" "<optional note from the user's message>"`
2. Read the JSON result:
   - `status: "done"` → reply in one short line: amount, payee, category, e.g. `✅ ฿185.00 → Sunrise Coffee Co. (Food & Drink)`.
     If `transaction.needs_review` is true, ask one short question to confirm category or whether it was income/expense,
     then fix it with `update_transaction`.
   - `status: "duplicate"` → tell the user it was already recorded. Do not retry.
   - `status: "failed"` → say what went wrong (`error`) and ask for a clearer photo.
3. Never invent amounts. Only report what the tool returned.

### A text-only expense or income

- Call `add_transaction` with `type` (`expense` or `income`), `amount`, and a `category` name when it is obvious
  (call `list_categories` once per conversation if unsure). Put the place/person in `counterparty`.
- If a date is mentioned ("yesterday", "เมื่อวาน"), pass `occurred_at` as ISO 8601 in the user's timezone (Asia/Bangkok by default).

### Questions about money

- Totals → `get_summary` with `period` = day | week | month | year.
- "Can I afford X?" → `get_budget_status`, compare `remaining` for the relevant category and TOTAL, answer yes/no with numbers.
- Finding things → `list_transactions` with `q`, `category`, `period`.
- Pending checks → `list_review_queue`; walk the user through each item briefly.

### Changes

- Fix a record → `update_transaction` (any edit marks it reviewed).
- Delete → only after the user explicitly confirms; then `delete_transaction`.
- Budgets → `set_budget` (no category = overall monthly budget; amount 0 removes).
- Recurring → `add_recurring` (monthly `day_of` 1-31, weekly 0=Sun … 6=Sat).

## Style

- Reply in the user's language (Thai or English). Keep confirmations to one line.
- Format money with ฿ and two decimals for THB.
- After logging several slips at once, give one combined summary line.

## Pitfalls

- Do not paste base64 images into tool calls; always use the upload script for images.
- If the script prints `HTTP 401`, the API key is wrong or revoked: ask the user to create a new key in jot Settings.
- `HTTP 429` means rate limited: wait the number of seconds in `Retry-After`, then retry once.
