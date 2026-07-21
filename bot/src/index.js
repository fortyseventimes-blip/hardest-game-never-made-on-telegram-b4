import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { Bot } from "grammy";
import { setupHandlers } from "./handlers.js";

// Local development entry point (long polling).
// Load .env from the repo root regardless of where the bot is started from
config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const { BOT_TOKEN, WEBAPP_URL } = process.env;

if (!BOT_TOKEN) {
  console.error("BOT_TOKEN is missing. Copy .env.example to .env and set it.");
  process.exit(1);
}

const bot = new Bot(BOT_TOKEN);
setupHandlers(bot, WEBAPP_URL);

bot.start({
  onStart: (me) => console.log(`Bot @${me.username} is running`),
});
