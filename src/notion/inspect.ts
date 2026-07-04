/**
 * Prints your Notion database's property names and types so you can fill in
 * src/notion/schema.ts with exact values.
 *
 * Usage: npm run notion:inspect
 */
import { Client } from "@notionhq/client";
import { config } from "../config.js";

const notion = new Client({ auth: config.NOTION_API_KEY });

const db = await notion.databases.retrieve({ database_id: config.NOTION_DATABASE_ID });

const title =
  "title" in db ? db.title.map((t) => t.plain_text).join("") : "(untitled database)";
console.log(`Database: ${title}`);
console.log(`ID: ${db.id}\n`);
console.log("Properties:");

if ("properties" in db) {
  for (const [name, prop] of Object.entries(db.properties)) {
    let extra = "";
    if (prop.type === "select" && "select" in prop) {
      extra = ` — options: ${prop.select.options.map((o) => o.name).join(", ") || "(none)"}`;
    }
    if (prop.type === "status" && "status" in prop) {
      extra = ` — options: ${prop.status.options.map((o) => o.name).join(", ") || "(none)"}`;
    }
    console.log(`  ${name}: ${prop.type}${extra}`);
  }
}

console.log("\nCopy these names into src/notion/schema.ts (property values are case-sensitive).");
