import { spawn } from "node:child_process";
const TIMEOUT_MINUTES = 10;

/** Sends a prompt to an LLM and returns the parsed JSON answer, which follows the JSON schema. */
export type Ask = (systemPrompt: string, prompt: string, schema: object) => Promise<unknown>;

/**
 * Asks Claude through the Claude Code CLI, with the login of the user. Claude gets no tools, no
 * settings and no MCP servers, so it can only answer; text in the analysed code cannot make it act.
 */
export const askClaude: Ask = (systemPrompt, prompt, schema) =>
  new Promise((resolve, reject) => {
    const cli = spawn(
      "claude",
      [
        ["--print", "--output-format", "json", "--json-schema", JSON.stringify(schema)],
        ["--system-prompt", systemPrompt],
        ["--tools", "", "--safe-mode", "--strict-mcp-config", "--no-session-persistence"],
      ].flat(),
      { stdio: ["pipe", "pipe", "pipe"], windowsHide: true, timeout: TIMEOUT_MINUTES * 60_000 },
    );
    let output = "";
    let log = "";
    cli.stdout.setEncoding("utf8").on("data", (chunk) => (output += chunk));
    cli.stderr.setEncoding("utf8").on("data", (chunk) => (log += chunk));
    cli.on("error", (error: NodeJS.ErrnoException) => {
      reject(error.code === "ENOENT" ? new Error("Claude Code (claude) was not found on the PATH") : error);
    });
    cli.on("close", (code, signal) => {
      if (signal) return reject(new Error(`Claude Code was stopped (${signal}), the limit is ${TIMEOUT_MINUTES} minutes`));
      try {
        resolve(parseAnswer(output));
      } catch (error) {
        reject(new Error(`Claude Code failed (${code}): ${(error as Error).message}\n${log}`.trim()));
      }
    });
    // If the CLI stops early, writing fails too; its own error is the useful one.
    cli.stdin.on("error", () => {});
    cli.stdin.end(prompt);
  });

export function parseAnswer(output: string): unknown {
  let answer: { is_error?: boolean; result?: string; structured_output?: unknown };
  try {
    answer = JSON.parse(output);
  } catch {
    throw new Error(output.slice(0, 500) || "no output");
  }
  if (answer.is_error || answer.structured_output === undefined) throw new Error(answer.result || "no structured output in the answer");
  return answer.structured_output;
}
