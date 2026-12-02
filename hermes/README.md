# Using jot with Hermes Agent

[Hermes Agent](https://github.com/NousResearch/hermes-agent) can run jot for you: drop a slip into
Discord, Hermes uploads it, jot reads it and records the transaction.

```
Discord ──image──▶ Hermes (your server) ──upload-slip.sh──▶ jot /api/v1/slips
                         │
                         └──MCP tools──▶ jot /api/mcp (add, list, summary, budgets…)
```

## 1. Create an API key in jot

jot → **Settings → Agent access** → name it `hermes` → **Create key**. Copy it (shown once).

## 2. Add secrets to Hermes

Append to `~/.hermes/.env` on the Hermes host (see [`env.example`](env.example)):

```bash
JOT_URL=https://jot.example.com
JOT_API_KEY=jot_...
```

## 3. Register the MCP server

Merge [`config.example.yaml`](config.example.yaml) into `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  jot:
    url: https://jot.example.com/api/mcp
    headers:
      Authorization: "Bearer ${JOT_API_KEY}"
    timeout: 120
```

## 4. Install the skill

```bash
mkdir -p ~/.hermes/skills/finance
cp -r hermes/skills/finance/jot ~/.hermes/skills/finance/
chmod +x ~/.hermes/skills/finance/jot/scripts/upload-slip.sh
```

The skill teaches Hermes when to log slips, how to confirm, and how to answer budget questions.
Images from chat arrive as local files, so the skill uploads them with `scripts/upload-slip.sh`
(multipart `curl`) instead of sending base64 through the model.

## 5. Connect Discord

1. <https://discord.com/developers/applications> → **New Application** → **Bot** → **Reset Token** → copy.
2. Under **Privileged Gateway Intents**, enable **Message Content Intent**.
3. **OAuth2 → URL Generator**: scopes `bot`, `applications.commands`; permissions _Send Messages_,
   _Read Message History_, _Attach Files_, _Add Reactions_. Open the URL and add the bot to your private server.
4. In `~/.hermes/.env`:

   ```bash
   DISCORD_BOT_TOKEN=...
   DISCORD_ALLOWED_USERS=<your Discord user id>
   # optional: a #slips channel that does not need @mentions
   DISCORD_FREE_RESPONSE_CHANNELS=<channel id>
   ```
5. Restart the gateway: `hermes gateway restart` (or restart the Docker container).

## 6. Try it

- DM the bot a slip photo → `✅ ฿185.00 → Sunrise Coffee Co. (Food & Drink)`
- "spent 65 on coffee" → logged
- "เดือนนี้ใช้ไปเท่าไหร่" → monthly summary
- "can I afford a 3000 baht jacket?" → budget check

## Security notes

- The API key gives full access to one jot account. Keep it only in `~/.hermes/.env`; revoke it in jot Settings if leaked.
- Keep `DISCORD_ALLOWED_USERS` set so strangers cannot log transactions into your ledger.
- jot only downloads images by URL from hosts in `SLIP_IMAGE_HOSTS` (default: Discord CDN).
