import "server-only";

/**
 * Hiro runs on Gemini only.
 *  - "fast"     → Q&A, parsing help, short replies, summaries   (gemini-3.5-flash-lite)
 *  - "decision" → only when reasoning pays off: triage, prioritising, rescheduling
 *                 several tasks, "what should I focus on", weekly review   (GEMINI_DECISION_MODEL)
 * Callers pick the tier by task kind — no extra LLM call spent on routing.
 */
export type Tier = "fast" | "decision";

const MODELS: Record<Tier, string> = {
  fast: process.env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite",
  decision: process.env.GEMINI_DECISION_MODEL || "gemini-3-flash-preview",
};

export type GContent = { role: "user" | "model"; parts: Record<string, unknown>[] };
export type GTool = { name: string; description: string; parameters: Record<string, unknown> };

async function call(model: string, opts: {
  tier?: Tier;
  system?: string;
  contents: GContent[];
  tools?: GTool[];
  json?: boolean;
  signal?: AbortSignal;
}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    signal: opts.signal,
    body: JSON.stringify({
      systemInstruction: opts.system ? { parts: [{ text: opts.system }] } : undefined,
      contents: opts.contents,
      tools: opts.tools?.length ? [{ functionDeclarations: opts.tools }] : undefined,
      generationConfig: opts.json ? { responseMimeType: "application/json" } : undefined,
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${model} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const parts: Record<string, unknown>[] = data.candidates?.[0]?.content?.parts ?? [];
  return {
    model,
    parts,
    text: parts.map((p) => (typeof p.text === "string" ? p.text : "")).join(""),
    calls: parts.filter((p) => p.functionCall).map((p) => p.functionCall as { name: string; args: Record<string, unknown> }),
  };
}

/** Tries the tier's model, then falls back (quota 429 / overload 503 / gone 404) so Hiro never just errors. */
export async function gemini(opts: Parameters<typeof call>[1]) {
  const tier = opts.tier ?? "fast";
  const chain = [...new Set([MODELS[tier], ...(tier === "decision" ? ["gemini-3-flash-preview"] : []), MODELS.fast])];
  let last: unknown;
  for (const m of chain) {
    try {
      return await call(m, opts);
    } catch (e) {
      last = e;
      if (!/Gemini \S+ (429|503|404|500)/.test(String(e))) throw e;
    }
  }
  throw last;
}
