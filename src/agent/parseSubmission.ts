import { Agent, CursorAgentError } from "@cursor/sdk";
import { z } from "zod";
import { config } from "../config.js";
import { NOTION_SCHEMA, STATUS_OPTIONS } from "../notion/schema.js";

const submissionSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  status: z.string().max(100).optional(),
  assignee: z.string().max(200).optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "dueDate must be YYYY-MM-DD")
    .optional(),
});

export type ParsedSubmission = z.infer<typeof submissionSchema>;

export type ParseResult =
  | { ok: true; data: ParsedSubmission }
  | { ok: false; reason: "unparseable" | "agent_error" | "startup_error"; detail: string };

function buildPrompt(authorName: string, messageText: string): string {
  const fields: string[] = [
    `"title" (string, required): a short imperative task title`,
  ];
  if (NOTION_SCHEMA.description) {
    fields.push(`"description" (string, optional): extra details beyond the title`);
  }
  if (NOTION_SCHEMA.status) {
    const opts = STATUS_OPTIONS.length
      ? ` Must be one of: ${STATUS_OPTIONS.join(", ")}.`
      : "";
    fields.push(`"status" (string, optional): task status if the message states one.${opts}`);
  }
  if (NOTION_SCHEMA.assignee) {
    fields.push(
      `"assignee" (string, optional): person the task is for, only if the message names someone`,
    );
  }
  if (NOTION_SCHEMA.dueDate) {
    fields.push(
      `"dueDate" (string, optional): due date as YYYY-MM-DD, resolved relative to today (${new Date().toISOString().slice(0, 10)})`,
    );
  }

  return [
    `You are a parser. Convert one Discord message into a JSON object for a task tracker.`,
    ``,
    `Discord user: ${authorName}`,
    `Message: ${JSON.stringify(messageText)}`,
    ``,
    `Output ONLY a single JSON object — no markdown fences, no commentary — with these fields:`,
    ...fields.map((f) => `- ${f}`),
    ``,
    `Omit optional fields the message doesn't mention. Never invent a due date or assignee.`,
    `If the message contains no actionable request at all, output {"title": ""}.`,
  ].join("\n");
}

/** Pull the first JSON object out of the agent's reply, tolerating fences/prose. */
function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("no JSON object found in agent output");
    return JSON.parse(match[0]);
  }
}

export async function parseSubmission(
  authorName: string,
  messageText: string,
): Promise<ParseResult> {
  try {
    const result = await Agent.prompt(buildPrompt(authorName, messageText), {
      apiKey: config.CURSOR_API_KEY,
      model: { id: config.CURSOR_MODEL },
      local: { cwd: process.cwd() },
    });

    if (result.status === "error") {
      // The run executed and failed mid-flight.
      console.error(`[parseSubmission] run failed: ${result.id ?? "unknown id"}`);
      return { ok: false, reason: "agent_error", detail: "the parsing run failed" };
    }

    const raw = extractJson(String(result.result ?? ""));
    const validated = submissionSchema.safeParse(raw);
    if (!validated.success || !validated.data.title.trim()) {
      return {
        ok: false,
        reason: "unparseable",
        detail: validated.success
          ? "no actionable task found in the message"
          : validated.error.issues.map((i) => i.message).join("; "),
      };
    }
    return { ok: true, data: validated.data };
  } catch (err) {
    if (err instanceof CursorAgentError) {
      // The run never started — auth, config, or network.
      console.error(
        `[parseSubmission] startup failed: ${err.message}, retryable=${err.isRetryable}`,
      );
      return { ok: false, reason: "startup_error", detail: err.message };
    }
    if (err instanceof SyntaxError || (err instanceof Error && /JSON/.test(err.message))) {
      return { ok: false, reason: "unparseable", detail: "agent returned malformed JSON" };
    }
    throw err;
  }
}
