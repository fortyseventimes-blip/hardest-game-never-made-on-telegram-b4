// One-shot Telegram configuration: sets the chat menu button to launch the
// Mini App and registers the bot's command list. Run this once (and again
// whenever WEBAPP_URL changes) from a network that can reach api.telegram.org:
//
//   cd bot && npm run setup
//
// Needs BOT_TOKEN (from @BotFather) and WEBAPP_URL. Both are read from the
// repo-root .env (see .env.example) or the environment.

import { config } from "dotenv";
import { fileURLToPath } from "node:url";

config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const BOT_TOKEN = process.env.BOT_TOKEN;
const WEBAPP_URL =
  process.env.WEBAPP_URL ||
  "https://fortyseventimes-blip.github.io/hardest-game-never-made-on-telegram-b4/";

if (!BOT_TOKEN) {
  console.error("BOT_TOKEN is missing. Set it in .env (copy from .env.example).");
  process.exit(1);
}

const api = (method, body) =>
  fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(async (r) => {
    const data = await r.json();
    if (!data.ok) throw new Error(`${method}: ${data.description || r.status}`);
    return data.result;
  });

async function main() {
  const me = await api("getMe", {});
  console.log(`Configuring @${me.username} ...`);

  await api("setChatMenuButton", {
    menu_button: {
      type: "web_app",
      text: "Play",
      web_app: { url: WEBAPP_URL },
    },
  });
  console.log(`  ✓ Menu button → ${WEBAPP_URL}`);

  await api("setMyCommands", {
    commands: [
      { command: "play", description: "Open the game" },
      { command: "help", description: "How to play" },
    ],
  });
  console.log("  ✓ Commands registered: /play, /help");

  console.log(`\nDone. Open t.me/${me.username} and tap the Play button.`);
}

main().catch((err) => {
  console.error("Setup failed:", err.message);
  process.exit(1);
});
