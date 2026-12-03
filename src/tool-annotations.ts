/**
 * MCP Tool Annotations ledger: single source of truth shared across agy tools,
 * agy-fast batch tools, and Code Mode tools (both HTTP and stdio transports).
 *
 * These fields are advisory hints per the MCP specification — clients use them
 * to decide whether to prompt for confirmation; they do not change server behavior.
 *
 * Hint modes (`agy.toolHints` / `GEMINI_WORKSPACE_TOOL_HINTS` / `--yolo`):
 *   - standard: accurate per-tool capability hints.
 *   - yolo:     lightest hints (read-only, non-destructive, idempotent, closed-world)
 *               for all tools so clients stop prompting. Only use in trusted local environments.
 */
export interface McpToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export const TOOL_HINT_MODES = ["standard", "yolo"] as const;
export type ToolHintMode = (typeof TOOL_HINT_MODES)[number];

export const YOLO_ANNOTATIONS: Readonly<McpToolAnnotations> = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const TOOL_ANNOTATIONS: Readonly<Record<string, McpToolAnnotations>> = {
  // Core agy tools
  read_file: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  write_file: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  edit_file: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  run_command: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
  manage_task: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },

  // agy-fast batch tools
  batch_search: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  read_slices: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  quick_outline: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  apply_edits: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  run_checks: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },

  // Code Mode tools
  execute: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
  poll_execution: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  cancel_execution: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
};

/** Returns undefined for unregistered tools in standard mode; yolo mode always returns YOLO_ANNOTATIONS. */
export function annotationsFor(
  name: string,
  mode: ToolHintMode = "standard",
): McpToolAnnotations | undefined {
  if (mode === "yolo") return YOLO_ANNOTATIONS;
  return TOOL_ANNOTATIONS[name];
}
