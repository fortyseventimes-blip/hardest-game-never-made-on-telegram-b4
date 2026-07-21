# hardest-game-never-made-on-telegram-b4
this is the toughest game mini-app for telegram

## Structure
- `bot/` — Telegram bot (grammY) that opens the mini app
- `webapp/` — the game itself (static files, deployed to GitHub Pages)
- `.env.example` — template for local environment variables

## Local setup
1. Copy `.env.example` to `.env` and set `BOT_TOKEN` (from @BotFather) and `WEBAPP_URL`.
2. Install and run the bot:
   ```sh
   cd bot
   npm install
   npm run dev
   ```
3. Send `/start` to your bot in Telegram.

## Always-on deployment

The app has two parts, each hosted for free:

### Webapp — GitHub Pages
Pushed automatically by `.github/workflows/deploy-pages.yml` on every push
to `main` that touches `webapp/`. Live at:
https://fortyseventimes-blip.github.io/hardest-game-never-made-on-telegram-b4/

If it 404s: repo Settings → Pages → Source: **GitHub Actions**, then re-run
the "Deploy webapp to GitHub Pages" workflow.

### Make the game open inside Telegram
Add the Mini App launcher (menu button) and command list to your bot in one
command — run it from a network that can reach `api.telegram.org` with
`BOT_TOKEN` and `WEBAPP_URL` set in `.env`:
```sh
cd bot
npm install
npm run setup
```
This registers the **Play** menu button (pointing at the Pages URL above) and
the `/play` + `/help` commands. Open `t.me/<yourbot>` and the Play button
launches the game. Re-run it whenever `WEBAPP_URL` changes. (Equivalent to
doing it by hand in @BotFather → Bot Settings → Menu Button.)

### Bot — Cloudflare Workers (webhook mode)
The bot runs 24/7 as a Cloudflare Worker (`bot/src/worker.js`), no server
needed. Local `npm run dev` still uses long polling (`bot/src/index.js`).

One-time setup (needs a free Cloudflare account):
```sh
cd bot
npx wrangler login                 # opens browser to authorize
npx wrangler secret put BOT_TOKEN  # paste the token from @BotFather
npx wrangler deploy                # prints your worker URL
```

Then point Telegram at the worker (replace both placeholders):
```sh
curl "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=<WORKER_URL>"
```

Note: webhook mode and local polling are mutually exclusive. To develop
locally again, remove the webhook first:
```sh
curl "https://api.telegram.org/bot<BOT_TOKEN>/deleteWebhook"
```
and re-run setWebhook when you're done.

## Secrets
- Locally: `.env` (gitignored, never committed).
- GitHub Actions: `BOT_TOKEN` secret in the `dev` environment
  (Settings → Environments → dev). Workflows access it via
  `environment: dev` + `${{ secrets.BOT_TOKEN }}`.
