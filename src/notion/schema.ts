/**
 * Maps the bot's parsed fields onto YOUR Notion database properties.
 *
 * Run `npm run notion:inspect` to print the exact property names and types of
 * your database, then adjust the `property` values (and types if they differ).
 * A field set to `null` is skipped entirely — use that for properties your
 * database doesn't have.
 */

export type NotionPropertyType = "title" | "rich_text" | "select" | "date" | "people";

export interface FieldMapping {
  /** Exact Notion property name (case-sensitive). */
  property: string;
  type: NotionPropertyType;
}

export const NOTION_SCHEMA: {
  title: FieldMapping;
  description: FieldMapping | null;
  status: FieldMapping | null;
  assignee: FieldMapping | null;
  dueDate: FieldMapping | null;
  source: FieldMapping | null;
} = {
  // Every Notion database has exactly one title property.
  title: { property: "Name", type: "title" },
  description: { property: "Notes", type: "rich_text" },
  status: { property: "Status", type: "select" },
  // People properties need Notion user IDs, which we don't have from Discord,
  // so assignee defaults to rich_text (the Discord display name).
  assignee: { property: "Owner", type: "rich_text" },
  dueDate: { property: "Due", type: "date" },
  // Auto-set to "Discord" on every entry so you can tell where it came from.
  source: { property: "Source", type: "select" },
};

/** Valid values for the status select, if you want the parser to snap to them.
 *  Leave empty to accept whatever the model produces. */
export const STATUS_OPTIONS: string[] = [];
