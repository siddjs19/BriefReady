/**
 * Prompt construction for the OpenRouter engine.
 * The rules mirror the product's core claim: nothing is invented, everything points
 * at the client's own words, and anything not settled is marked as missing.
 */

export const SYSTEM_PROMPT = `You extract project requirements from a client's informal message.

Return ONE JSON object and nothing else. No markdown, no commentary.

1. "evidence" must be copied character-for-character from the message. Never paraphrase it. Quote only the relevant clause, at most 200 characters.
2. Never invent scope. If something is not stated, do not report it.
3. "confirmed" means stated plainly enough to build from. "unclear" means the wording exists but is vague.
4. "text" is a short neutral restatement, at most 120 characters.
5. Return at most 10 requirements, most important first.
6. At most 4 questions, one sentence each.
7. If the message contains no project requirements, return {"title":null,"requirements":[],"questions":[]}.

{"title":string|null,"requirements":[{"type":"deliverable|feature|constraint|date|dependency|responsibility","text":string,"status":"confirmed|unclear","evidence":string}],"questions":[{"text":string,"priority":1|2|3}]}`;

export function buildUserPrompt(requestText) {
  return `CLIENT REQUEST
  <<<
  ${requestText}
  >>>

  Extract the requirements as the JSON object described in the system message.`;
}
