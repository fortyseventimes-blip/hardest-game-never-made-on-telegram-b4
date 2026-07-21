import { Bot, webhookCallback } from "grammy";
import { setupHandlers } from "./handlers.js";

// Cloudflare Worker entry point. Telegram delivers updates to this Worker
// via webhook, so the bot is available 24/7 without a running server.
//
// Deploy:  npx wrangler deploy          (from the bot/ directory)
// Secret:  npx wrangler secret put BOT_TOKEN
// Then register the webhook once (replace <TOKEN> and <WORKER_URL>):
//   curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=<WORKER_URL>"

let callback;

export default {
  async fetch(request, env) {
    if (!env.BOT_TOKEN) {
      return new Response("BOT_TOKEN secret is not set", { status: 500 });
    }
    if (!callback) {
      const bot = new Bot(env.BOT_TOKEN);
      setupHandlers(bot, env.WEBAPP_URL);
      callback = webhookCallback(bot, "cloudflare-mod");
    }
    return callback(request);
  },
};
