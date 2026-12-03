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

const API = "https://generativelanguage.googleapis.com";

/** Files too big to send inline go through Gemini's Files API. Delete them once answered. */
export async function uploadToGemini(file: Blob, mime: string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const start = await fetch(`${API}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": key, "content-type": "application/json", "x-goog-upload-protocol": "resumable", "x-goog-upload-command": "start",
      "x-goog-upload-header-content-length": String(file.size), "x-goog-upload-header-content-type": mime,
    },
    body: JSON.stringify({ file: { display_name: "attachment" } }),
  });
  const url = start.headers.get("x-goog-upload-url");
  if (!start.ok || !url) throw new Error(`Gemini upload ${start.status}`);
  const done = await fetch(url, { method: "POST", headers: { "x-goog-upload-offset": "0", "x-goog-upload-command": "upload, finalize" }, body: file });
  if (!done.ok) throw new Error(`Gemini upload ${done.status}`);
  let { file: info } = (await done.json()) as { file: { name: string; uri: string; state?: string } };
  for (let i = 0; info.state === "PROCESSING" && i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    info = await (await fetch(`${API}/v1beta/${info.name}`, { headers: { "x-goog-api-key": key } })).json();
  }
  return { name: info.name, uri: info.uri };
}

export async function deleteFromGemini(name: string) {
  await fetch(`${API}/v1beta/${name}`, { method: "DELETE", headers: { "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" } }).catch(() => {});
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
