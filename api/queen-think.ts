import { runQueenTurn, type QueenProvider } from "../server/queen-turn.js";

// The Vercel entry point. Everything Ruby actually does lives in queen-turn.ts,
// shared with the dev middleware in vite.config.ts.
type VercelRequest = {
  method?: string;
  body?: unknown;
  on: (
    event: "data" | "end" | "error",
    listener: (...args: any[]) => void,
  ) => void;
};

type VercelResponse = {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
};

const readBody = (request: VercelRequest) =>
  new Promise<unknown>((resolve, reject) => {
    if (request.body !== undefined) {
      resolve(request.body);
      return;
    }
    const chunks: string[] = [];
    request.on("data", (chunk) => chunks.push(String(chunk)));
    request.on("end", () => {
      try {
        resolve(JSON.parse(chunks.join("")));
      } catch (error) {
        reject(error);
      }
    });
    request.on("error", reject);
  });

export default async function queenThink(
  request: VercelRequest,
  response: VercelResponse,
) {
  if (request.method !== "POST") {
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const apiKey = env?.DEEPSEEK_API_KEY
    ? {
        apiKey: env.DEEPSEEK_API_KEY,
        endpoint: "https://api.deepseek.com/chat/completions",
        model: env.DEEPSEEK_MODEL || "deepseek-v4-flash",
        thinking: { type: "disabled" },
      } satisfies QueenProvider
    : env?.GROQ_API_KEY
    ? {
        apiKey: env.GROQ_API_KEY,
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        model: env.GROQ_MODEL || "openai/gpt-oss-120b",
      } satisfies QueenProvider
    : env?.OPENROUTER_API_KEY
    ? {
        apiKey: env.OPENROUTER_API_KEY,
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        model: env.OPENROUTER_MODEL || "openrouter/free",
        chatModel: env.OPENROUTER_CHAT_MODEL,
        headers: { "HTTP-Referer": "https://skirmish.game", "X-Title": "Skirmish" },
      } satisfies QueenProvider
    : env?.DEEPSEEK_API_KEY;

  try {
    const { status, body } = await runQueenTurn(await readBody(request), apiKey);
    response.setHeader("Content-Type", "application/json");
    response.status(status).end(JSON.stringify(body));
  } catch (error) {
    response.status(500).json({
      error: error instanceof Error ? error.message : "Queen agent request failed.",
    });
  }
}
