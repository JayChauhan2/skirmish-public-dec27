import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { runQueenTurn, type QueenProvider } from "./server/queen-turn";
import { validateMapDraft } from "./src/mapArrangement";

const root = path.dirname(fileURLToPath(import.meta.url));
const readProvider = () => {
  try {
    const source = fs.readFileSync(path.join(root, ".env.local"), "utf8");
    const value = (name: string) => source.match(new RegExp(`^${name}=(.+)$`, "m"))?.[1].trim() || "";
    const deepSeekKey = value("DEEPSEEK_API_KEY");
    if (deepSeekKey) {
      return {
        apiKey: deepSeekKey,
        endpoint: "https://api.deepseek.com/chat/completions",
        model: value("DEEPSEEK_MODEL") || "deepseek-v4-flash",
        thinking: { type: "disabled" },
      } satisfies QueenProvider;
    }
    const groqKey = value("GROQ_API_KEY");
    if (groqKey) {
      return {
        apiKey: groqKey,
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        model: value("GROQ_MODEL") || "openai/gpt-oss-120b",
      } satisfies QueenProvider;
    }
    const openRouterKey = value("OPENROUTER_API_KEY");
    if (openRouterKey) {
      return {
        apiKey: openRouterKey,
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        model: value("OPENROUTER_MODEL") || "openrouter/free",
        chatModel: value("OPENROUTER_CHAT_MODEL") || undefined,
        headers: { "HTTP-Referer": "https://skirmish.game", "X-Title": "Skirmish" },
      } satisfies QueenProvider;
    }
    return "";
  } catch {
    return "";
  }
};

// Static hosts often send GLBs uncompressed. Hash packed copies for the
// cache-first service worker and retain the originals for older browsers.
function packedMapModels(): Plugin {
  const assets = new Map<string, Buffer>();
  return {
    name: "packed-map-models",
    apply: "build",
    config() {
      const models = path.join(root, "public/models");
      const urls: Record<string, string> = {};
      const kingdom = fs.readdirSync(path.join(models, "kingdom")).filter(name => name.endsWith(".glb"));
      for (const file of ["river-crossing.glb", "fiery-dragon.glb", ...kingdom.map(name => "kingdom/" + name)]) {
        const source = gzipSync(fs.readFileSync(path.join(models, file)), { level: 9 });
        const hash = createHash("sha256").update(source).digest("hex").slice(0, 16);
        // .gz can trigger automatic HTTP decoding on some hosts.
        const fileName = "assets/" + path.basename(file) + "-" + hash + ".bin";
        assets.set(fileName, source);
        urls["models/" + file] = fileName;
      }
      return { define: { __PACKED_MODELS__: JSON.stringify(urls) } };
    },
    generateBundle() {
      for (const [fileName, source] of assets) this.emitFile({ type: "asset", fileName, source });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    packedMapModels(),
    {
      name: "queen-agent-api",
      configureServer(server) {
        // Local editor handoff only. Published builds export a downloadable draft instead.
        server.middlewares.use('/api/map-arrangement', async (request, response) => {
          const host = request.headers.host ?? '';
          const origin = request.headers.origin;
          if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) || origin !== `http://${host}`) {
            response.statusCode=403; response.end(); return;
          }
          if (request.method !== 'POST') { response.statusCode=405;response.end();return; }
          try {
            const chunks: Buffer[] = []; let size=0;
            for await (const chunk of request) {
              size += chunk.length;
              if (size > 100_000) { response.statusCode=413;response.end();return; }
              chunks.push(Buffer.from(chunk));
            }
            const draft = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            if (!validateMapDraft(draft)) { response.statusCode=400;response.end();return; }
            const folder=path.join(root,'test-results');
            await fs.promises.mkdir(folder,{recursive:true});
            await fs.promises.writeFile(path.join(folder,'map-arrangement-draft.json'),JSON.stringify(draft,null,2),'utf8');
            response.setHeader('Content-Type','application/json'); response.end('{"saved":true}');
          } catch { response.statusCode=500;response.end(); }
        });
        server.middlewares.use(
          "/api/queen-think",
          async (request, response) => {
            if (request.method !== "POST") {
              response.statusCode = 405;
              response.end();
              return;
            }
            const chunks: Buffer[] = [];
            for await (const chunk of request) chunks.push(Buffer.from(chunk));
            response.setHeader("Content-Type", "application/json");
            try {
              // Same implementation the deployed function runs.
              const { status, body } = await runQueenTurn(
                Buffer.concat(chunks).toString("utf8"),
                readProvider(),
              );
              response.statusCode = status;
              response.end(JSON.stringify(body));
            } catch (error) {
              response.statusCode = 500;
              response.end(
                JSON.stringify({
                  error:
                    error instanceof Error
                      ? error.message
                      : "Queen agent request failed.",
                }),
              );
            }
          },
        );
      },
    },
  ],
});
