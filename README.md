# CodeStarters Discord → Notion Bot

@mention the bot with a natural-language request and it adds an entry to the CodeStarters Notion tracker. The Cursor SDK (`composer-2.5`) parses the message into structured fields; the official Notion client writes the page.

```
@CodeStarters Tracker log task: design flyer, due Friday
→ ⏳ … ✅ Added to the tracker: **Design flyer** · Due: 2026-07-10
  https://notion.so/...
```

## 1. Discord Developer Portal setup

1. Go to <https://discord.com/developers/applications> → **New Application** → name it (e.g. `CodeStarters Tracker`).
2. **Bot** tab → **Reset Token** → copy into `DISCORD_BOT_TOKEN`. Copy the Application ID into `DISCORD_CLIENT_ID`.
3. Under **Privileged Gateway Intents**, enable **Message Content Intent** (required to read @mention text).
4. **OAuth2 → URL Generator**: check the `bot` scope, then permissions **Send Messages**, **Read Message History**, **Add Reactions**. Open the generated URL and invite the bot to the CodeStarters server.
5. In Discord (with Developer Mode on in Settings → Advanced): right-click the server → **Copy Server ID** → `DISCORD_GUILD_ID`. Right-click the add-ons role → **Copy Role ID** → `ADDONS_ROLE_ID`.

## 2. Notion setup

1. Create an internal integration at <https://www.notion.so/my-integrations> → copy the secret into `NOTION_API_KEY`.
2. Open your tracker database → **⋯ → Connections → Connect to** → pick your integration.
3. The database ID is the 32-char hex string in the database URL (before any `?v=`) → `NOTION_DATABASE_ID`.
4. Verify the property mapping:
   ```bash
   npm run notion:inspect
   ```
   This prints every property name + type in your database. Edit `src/notion/schema.ts` so the `property` values match exactly (case-sensitive). Set any field your database doesn't have to `null`.

## 3. Cursor SDK

- `CURSOR_API_KEY`: a user API key (Cursor Dashboard → Integrations) or a team service-account key (Team Settings → Service accounts).
- Model is pinned to `composer-2.5`; `CURSOR_MODEL` exists only for debugging.
- Every @mention costs one agent run against this key — that's the rate limit's other job.

## 4. Run it locally (first test)

```bash
cd codestarters-discord-bot
cp .env.example .env   # fill in every value
npm install
npm run dev
```

Then in Discord: `@CodeStarters Tracker test entry: verify the bot works, due tomorrow`.
Expected: ⏳ reaction → ✅ reaction → reply with a Notion link, and the page appears in the tracker.

## 5. Deploy on the friend's computer

Requirements: Node.js 20+, Git, and a machine that stays on and online (the bot goes offline when it sleeps).

```bash
git clone <repo-url>
cd nonprofit/codestarters-discord-bot
cp .env.example .env    # fill in tokens (get them from Smaran privately, not over Discord)
npm install
npm run build
npm install -g pm2
pm2 start ecosystem.config.cjs
pm2 startup             # run the command it prints
pm2 save
```

### Day-to-day ops

| What | Command |
| --- | --- |
| See logs | `pm2 logs codestarters-discord-bot` |
| Status | `pm2 status` |
| Update to latest code | `git pull && npm install && npm run build && pm2 restart codestarters-discord-bot` |
| Stop | `pm2 stop codestarters-discord-bot` |

### Things to know (for the friend)

- The bot is offline whenever this machine sleeps or loses internet — disable sleep-when-plugged-in if possible.
- `.env` holds live secrets on this disk; don't commit it or share the machine account.
- Each @mention spends Cursor API quota on Smaran's key.

## Behavior reference

- Only messages that @mention the bot in the configured server are handled; other bots are ignored.
- If `ADDONS_ROLE_ID` is set, users without that role get a polite denial and nothing is written.
- Empty mention → usage hint. Unparseable message → ⚠️ + a "try rephrasing" reply, no Notion write.
- Rate limit: one request per user per `RATE_LIMIT_SECONDS` (default 30).
- Reactions: ⏳ while parsing (Cursor runs can take 10–60s), ✅ on success, ⚠️ parse failure, ❌ Notion write failure.

## Test plan

- [ ] `@bot test entry` → Notion page appears with correct properties
- [ ] User without the role → denied, no write
- [ ] Gibberish message → helpful retry message, no write
- [ ] Long multi-sentence message → still parses and writes
- [ ] `pm2 restart` → bot reconnects to the gateway cleanly
- [ ] Reboot the machine → pm2 brings the bot back (after `pm2 startup` + `pm2 save`)
