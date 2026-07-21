import { InlineKeyboard } from "grammy";

// Shared command handlers, used by both the local polling bot (index.js)
// and the Cloudflare Worker webhook bot (worker.js). Must stay runtime-agnostic:
// no dotenv, no node:* imports.
export function setupHandlers(bot, webappUrl) {
  const openGame = async (ctx) => {
    const keyboard = webappUrl
      ? new InlineKeyboard().webApp("🎰 Play the hardest game", webappUrl)
      : undefined;

    await ctx.reply(
      "Welcome to The Hardest Game Never Made!\nTap the button below to open the mini app.",
      { reply_markup: keyboard }
    );
  };

  bot.command("start", openGame);
  bot.command("play", openGame);

  bot.command("help", (ctx) =>
    ctx.reply("Commands:\n/play - open the game\n/help - this message")
  );

  bot.catch((err) => {
    console.error("Bot error:", err.error);
  });
}
