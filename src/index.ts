import { Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { config } from "./config.js";
import { handleMention } from "./handlers/mention.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    // Requires "Message Content Intent" toggled on in the Discord Developer Portal.
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Message, Partials.Channel],
});

client.once(Events.ClientReady, (ready) => {
  console.log(`Logged in as ${ready.user.tag} — watching guild ${config.DISCORD_GUILD_ID}`);
});

client.on(Events.MessageCreate, (message) => {
  handleMention(message).catch((err) => {
    console.error("[messageCreate] handler crashed:", err);
  });
});

client.on(Events.Error, (err) => {
  console.error("[discord] client error:", err);
});

process.on("unhandledRejection", (reason) => {
  console.error("[process] unhandled rejection:", reason);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    console.log(`Received ${signal}, shutting down.`);
    client.destroy();
    process.exit(0);
  });
}

await client.login(config.DISCORD_BOT_TOKEN);
