import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A name used but never defined, caught before it reaches a player.
//
// `npm run build` is Vite, and Vite does not typecheck. So a dropped import
// compiles cleanly, ships, and throws a ReferenceError the first time the line
// runs. It has now happened twice on the path Ruby takes every turn: once a
// call with the wrong arity, and once when adding the rival profiles import
// overwrote the cognition import beside it — which crashed every turn for Ruby
// and all three rivals while the build stayed green.
//
// This is deliberately narrow. The server has other type errors that predate it
// and are a separate cleanup; failing on all of them would make this test red
// forever and therefore ignored. It fails only on the error that is guaranteed
// to crash at runtime: a name that does not exist.
//
// `process` is excluded because @types/node is not installed, so tsc cannot see
// it — it does exist at runtime.

const server = readdirSync("server")
  .filter(name => name.endsWith(".ts"))
  .map(name => `server/${name}`);

const undefinedNames = (): string[] => {
  let output = "";
  try {
    execFileSync(
      "npx",
      ["tsc", "--noEmit", "--module", "esnext", "--moduleResolution", "bundler",
        "--target", "es2022", "--skipLibCheck", "--allowImportingTsExtensions", ...server],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch (failure) {
    // tsc exits non-zero whenever it reports anything, including the older
    // errors this test ignores, so the report is read from the failure.
    output = String((failure as { stdout?: string }).stdout ?? "");
  }
  return output
    .split("\n")
    // TS2304 is "Cannot find name"; TS2552 is the same with a "did you mean".
    .filter(line => /error TS(2304|2552):/.test(line))
    .filter(line => !/'process'/.test(line));
};

describe("the server", () => {
  it("never uses a name it does not define or import", () => {
    expect(undefinedNames().join("\n")).toBe("");
  }, 120_000);
});
