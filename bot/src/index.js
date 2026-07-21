import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { Bot, InlineKeyboard } from "grammy";

// Load .env from the repo root regardless of where the bot is started from
config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const { BOT_TOKEN, WEBAPP_URL } = process.env;

if (!BOT_TOKEN) {
  console.error("BOT_TOKEN is missing. Copy .env.example to .env and set it.");
  process.exit(1);
}

const bot = new Bot(BOT_TOKEN);

bot.command("start", async (ctx) => {
  const keyboard = WEBAPP_URL
    ? new InlineKeyboard().webApp("Play the hardest game", WEBAPP_URL)
    : undefined;

  await ctx.reply(
    "Welcome to The Hardest Game Never Made!\nTap the button below to open the mini app.",
    { reply_markup: keyboard }
  );
});

bot.command("help", (ctx) =>
  ctx.reply("Commands:\n/start - open the game\n/help - this message")
);

bot.catch((err) => {
  console.error("Bot error:", err.error);
});

bot.start({
  onStart: (me) => console.log(`Bot @${me.username} is running`),
});
