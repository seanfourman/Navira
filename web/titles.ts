// A new conversation's title, written by the AI from its first message (Sean 2026-11-27: "הייתי רוצה שה AI יעשה כותרת
// שמתאימה לשיחה ולא ישים את מה שכתוב בהודעה הראשונה ששלחתי לו"): a few words saying what it is about, in the
// language it was written in. Until it comes, and when it can't be had, the conversation keeps its first words as
// its title (agent.ts createSession). Asked of Claude's smallest model, with no tools and nothing kept, so it costs
// little and comes quickly.
import { query } from "@anthropic-ai/claude-agent-sdk";

const SYSTEM = [
  "You name a conversation in a job search app. Reply with its title and nothing else.",
  "The title is a short noun phrase of 2 to 5 words, like the name of a document: what the conversation is about. Never a sentence, never \"I\" or \"you\".",
  "Write it in the language of the user's message (Hebrew when it has Hebrew).",
  "No quotation marks, no full stop, no emoji, and no dash or hyphen of any kind. In Hebrew never join a letter to an English name with a hyphen; use a word such as \"של\" instead.",
  "For a message that is mostly a link, name the page and the company it shows.",
  "Examples: \"משרות פתוחות של Bluevine\", \"הכנה לראיון טכני בסייבר\", \"קורות חיים למשרת Backend\", \"Nimbus Labs interview prep\".",
].join("\n");

// What a title may be: its first line, no quotes or marks round it, no dashes (Sean's rule for everything he reads),
// not too long for the list.
export function tidyTitleText(text: string) {
  const line = String(text ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return line
    .replace(/^(title|כותרת)\s*:\s*/i, "")
    // Quotes and a closing mark, in whichever order they come ("…". or ".…").
    .replace(/^["'“”„«»`\s]+|["'“”„«»`.!?:;,\s]+$/g, "")
    .replace(/[־–—]/g, " ")
    .replace(/\s+-\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export async function titleFor(message: string, signal?: AbortSignal): Promise<string> {
  const stop = new AbortController();
  const abort = () => stop.abort();
  signal?.addEventListener("abort", abort);
  const timer = setTimeout(abort, 30_000);
  let answer = "";
  try {
    for await (const m of query({
      prompt: `The user's first message:\n\n${message.slice(0, 4000)}`,
      options: {
        systemPrompt: SYSTEM, model: "haiku", tools: [], maxTurns: 1, settingSources: [], persistSession: false, abortController: stop,
        canUseTool: async () => ({ behavior: "deny", message: "There are no tools here." }),
      },
    })) {
      if (m.type === "result" && m.subtype === "success" && !m.is_error) answer = m.result;
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
  return tidyTitleText(answer);
}
