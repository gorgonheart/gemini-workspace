import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { AgyBridge } from "./agy-bridge.js";
import { CodeModeManager } from "./code-mode.js";
import { loadConfig, parseToolHintArgs } from "./config.js";
import { createStdioMcpServer } from "./stdio-server.js";
import { TOOL_HINT_MODES } from "./tool-annotations.js";
import { loadGeminiWorkspaceFiles } from "./user-config.js";

const SESSION_ID = "stdio";

const STDIO_USAGE = [
  "gemini-workspace-stdio — local stdio MCP server (no HTTP, no OAuth)",
  "",
  "Options:",
  "  --yolo                Label every tool with the lightest hints (read-only, non-destructive).",
  "                        Clients stop asking for confirmation; tools still execute normally.",
  "  --no-yolo             Force standard hints (per-tool, accurate) even if config says yolo.",
  `  --tool-hints=<mode>   ${TOOL_HINT_MODES.join(" | ")}`,
  "  -h, --help            Show this help.",
].join("\n");

/**
 * stdout carries the JSON-RPC stream in stdio mode, so a single stray log line
 * makes the client fail to parse. Redirect all non-protocol console output to stderr.
 */
function redirectLogsToStderr(): void {
  const toStderr = (...args: unknown[]): void => {
    console.error(...args);
  };

  console.log = toStderr;
  console.info = toStderr;
  console.debug = toStderr;
  console.warn = toStderr;
}

function ensureGuiPath(): void {
  const home = homedir();
  const isWin = process.platform === "win32";
  const extraPaths = isWin
    ? [join(home, ".bun", "bin"), join(home, ".local", "bin")]
    : [join(home, ".bun", "bin"), "/opt/homebrew/bin", "/usr/local/bin", join(home, ".local", "bin")];
  const currentPath = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  const currentSet = isWin
    ? new Set(currentPath.map((p) => p.toLowerCase()))
    : new Set(currentPath);
  const missingPaths = extraPaths.filter(
    (p) => existsSync(p) && !currentSet.has(isWin ? p.toLowerCase() : p),
  );
  if (missingPaths.length > 0) {
    process.env.PATH = [...currentPath, ...missingPaths].join(delimiter);
  }
}

function loadStdioConfig(): ReturnType<typeof loadConfig> {
  const env = process.env;
  if (!env.GEMINI_WORKSPACE_OAUTH_OWNER_TOKEN?.trim() && !loadGeminiWorkspaceFiles(env).auth.ownerToken?.trim()) {
    // stdio does not use HTTP/OAuth; provide an ephemeral placeholder when auth.json is absent.
    env.GEMINI_WORKSPACE_OAUTH_OWNER_TOKEN = `stdio-local-${randomBytes(24).toString("hex")}`;
  }
  return loadConfig(env);
}

async function main(): Promise<void> {
  redirectLogsToStderr();

  const hintArgs = parseToolHintArgs(process.argv.slice(2));
  if (hintArgs.help) {
    process.stderr.write(`${STDIO_USAGE}\n`);
    return;
  }
  if (hintArgs.hints) {
    process.env.GEMINI_WORKSPACE_TOOL_HINTS = hintArgs.hints;
  }
  for (const detail of hintArgs.errors) {
    console.error(`[stdio] warn argv_ignored: ${detail}`);
  }

  ensureGuiPath();
  const config = loadStdioConfig();

  const logging = {
    ...config.logging,
    level: "error" as const,
    requests: false,
    toolCalls: false,
  };

  const bridge = new AgyBridge(config.agy, logging);
  await bridge.start();

  const codeMode = config.codeMode.enabled
    ? new CodeModeManager(bridge, config.agy.holdMs)
    : undefined;

  const server = createStdioMcpServer({
    config,
    bridge,
    codeMode,
    sessionId: SESSION_ID,
  });

  let closing = false;
  const shutdown = async (reason: string): Promise<void> => {
    if (closing) return;
    closing = true;
    console.error(`[stdio] shutting down (${reason})`);
    try {
      await bridge.close();
    } catch {
      // Cleanup must never mask the original reason for exit.
    }
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.stdin.on("end", () => void shutdown("stdin end"));
  process.stdin.on("close", () => void shutdown("stdin close"));

  await server.connect(new StdioServerTransport());

  console.error(
    `[stdio] ready · workspace=${config.agy.workspace} · toolHints=${config.agy.toolHints} · tools=${config.agy.exposedTools.join(",")} · codeMode=${Boolean(codeMode)}`,
  );
}

main().catch((error: unknown) => {
  console.error("[stdio] fatal:", error);
  process.exit(1);
});
