import { Client } from "@notionhq/client";
import { config } from "../config.js";
import { NOTION_SCHEMA, type FieldMapping } from "./schema.js";
import type { ParsedSubmission } from "../agent/parseSubmission.js";

export const notion = new Client({ auth: config.NOTION_API_KEY });

function propertyValue(mapping: FieldMapping, value: string) {
  switch (mapping.type) {
    case "title":
      return { title: [{ text: { content: value } }] };
    case "rich_text":
      return { rich_text: [{ text: { content: value } }] };
    case "select":
      return { select: { name: value } };
    case "date":
      return { date: { start: value } };
    case "people":
      // People values require Notion user IDs; map assignee to rich_text
      // in schema.ts unless you add an ID lookup.
      throw new Error(
        `Property "${mapping.property}" is type "people" — the bot cannot set it from a Discord name. Use rich_text instead.`,
      );
  }
}

export interface CreatedPage {
  id: string;
  url: string;
}

export async function createPage(
  parsed: ParsedSubmission,
  submittedBy: string,
): Promise<CreatedPage> {
  const properties: Record<string, ReturnType<typeof propertyValue>> = {
    [NOTION_SCHEMA.title.property]: propertyValue(NOTION_SCHEMA.title, parsed.title),
  };

  if (NOTION_SCHEMA.description && parsed.description) {
    properties[NOTION_SCHEMA.description.property] = propertyValue(
      NOTION_SCHEMA.description,
      parsed.description,
    );
  }
  if (NOTION_SCHEMA.status && parsed.status) {
    properties[NOTION_SCHEMA.status.property] = propertyValue(NOTION_SCHEMA.status, parsed.status);
  }
  if (NOTION_SCHEMA.assignee) {
    properties[NOTION_SCHEMA.assignee.property] = propertyValue(
      NOTION_SCHEMA.assignee,
      parsed.assignee ?? submittedBy,
    );
  }
  if (NOTION_SCHEMA.dueDate && parsed.dueDate) {
    properties[NOTION_SCHEMA.dueDate.property] = propertyValue(
      NOTION_SCHEMA.dueDate,
      parsed.dueDate,
    );
  }
  if (NOTION_SCHEMA.source) {
    properties[NOTION_SCHEMA.source.property] = propertyValue(NOTION_SCHEMA.source, "Discord");
  }

  const page = await notion.pages.create({
    parent: { database_id: config.NOTION_DATABASE_ID },
    properties: properties as Parameters<typeof notion.pages.create>[0]["properties"],
  });

  const url = "url" in page ? page.url : `https://notion.so/${page.id.replace(/-/g, "")}`;
  return { id: page.id, url };
}
