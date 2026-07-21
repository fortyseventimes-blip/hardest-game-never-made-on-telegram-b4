# hardest-game-never-made-on-telegram-b4
this is the toughest game mini-app for telegram

## Structure
- `bot/` — Telegram bot (grammY) that opens the mini app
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

## Secrets
- Locally: `.env` (gitignored, never committed).
- GitHub Actions: `BOT_TOKEN` secret in the `dev` environment
  (Settings → Environments → dev). Workflows access it via
  `environment: dev` + `${{ secrets.BOT_TOKEN }}`.
