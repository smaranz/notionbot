import type { Message } from "discord.js";
import { config } from "../config.js";
import { parseSubmission } from "../agent/parseSubmission.js";
import { createPage } from "../notion/client.js";

const USAGE = 'Usage: `@bot add task: design flyer, due Friday` — describe the task in plain English.';

const lastRequestAt = new Map<string, number>();

function isRateLimited(userId: string): number | null {
  const last = lastRequestAt.get(userId);
  const windowMs = config.RATE_LIMIT_SECONDS * 1000;
  if (last && Date.now() - last < windowMs) {
    return Math.ceil((last + windowMs - Date.now()) / 1000);
  }
  return null;
}

export async function handleMention(message: Message): Promise<void> {
  if (message.author.bot) return;
  if (!message.inGuild() || message.guildId !== config.DISCORD_GUILD_ID) return;
  if (!message.client.user || !message.mentions.has(message.client.user)) return;

  // Role gate: only the add-ons team may write to the tracker.
  if (config.ADDONS_ROLE_ID) {
    const member =
      message.member ?? (await message.guild.members.fetch(message.author.id).catch(() => null));
    if (!member?.roles.cache.has(config.ADDONS_ROLE_ID)) {
      await message.reply(
        "Sorry, only the add-ons team can log entries. Ask a lead if you think you should have access.",
      );
      return;
    }
  }

  const text = message.content
    .replaceAll(`<@${message.client.user.id}>`, "")
    .replaceAll(`<@!${message.client.user.id}>`, "")
    .trim();

  if (!text) {
    await message.reply(USAGE);
    return;
  }

  const retryIn = isRateLimited(message.author.id);
  if (retryIn !== null) {
    await message.reply(`Easy there — try again in ${retryIn}s.`);
    return;
  }
  lastRequestAt.set(message.author.id, Date.now());

  await message.react("⏳").catch(() => {});

  try {
    const parsed = await parseSubmission(message.author.displayName, text);

    if (!parsed.ok) {
      await message.reactions.cache.get("⏳")?.remove().catch(() => {});
      await message.react("⚠️").catch(() => {});
      if (parsed.reason === "unparseable") {
        await message.reply(
          `I couldn't turn that into a tracker entry (${parsed.detail}). Try rephrasing, e.g. \`@bot add task: order pizza for Fire Hacks, due 2026-06-05\`.`,
        );
      } else {
        await message.reply(
          "Something went wrong on my side while parsing — nothing was written to Notion. Try again in a minute.",
        );
      }
      return;
    }

    const page = await createPage(parsed.data, message.author.displayName);

    await message.reactions.cache.get("⏳")?.remove().catch(() => {});
    await message.react("✅").catch(() => {});

    const summary = [
      `**${parsed.data.title}**`,
      parsed.data.dueDate ? `Due: ${parsed.data.dueDate}` : null,
      parsed.data.status ? `Status: ${parsed.data.status}` : null,
      parsed.data.assignee ? `For: ${parsed.data.assignee}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    await message.reply(`Added to the tracker: ${summary}\n${page.url}`);
  } catch (err) {
    console.error("[mention] unhandled error:", err);
    await message.reactions.cache.get("⏳")?.remove().catch(() => {});
    await message.react("❌").catch(() => {});
    await message.reply(
      "That didn't make it into Notion — likely a Notion API or schema mismatch. Check the bot logs (`pm2 logs codestarters-discord-bot`).",
    );
  }
}
