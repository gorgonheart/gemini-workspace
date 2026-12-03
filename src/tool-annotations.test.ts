import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AGY_BUILTIN_DECLARATIONS } from "./agy-tool-schemas.js";
import { CODE_MODE_TOOL_NAMES } from "./code-mode.js";
import { fastToolDefinitions } from "./fast-tools.js";
import { YOLO_ANNOTATIONS, annotationsFor } from "./tool-annotations.js";

const ALL_EXPOSED = [
  ...AGY_BUILTIN_DECLARATIONS.map((d) => d.name),
  ...fastToolDefinitions().map((d) => d.name),
  ...CODE_MODE_TOOL_NAMES,
];

describe("tool annotations", () => {
  it("every exposed tool (agy, agy-fast, code mode) has an entry in the ledger", () => {
    for (const name of ALL_EXPOSED) {
      assert.ok(annotationsFor(name), `${name} is missing from TOOL_ANNOTATIONS`);
    }
  });

  it("standard mode separates pure read-only tools from mutating/open-world tools", () => {
    for (const ro of ["read_file", "batch_search", "read_slices", "quick_outline", "poll_execution"]) {
      assert.equal(annotationsFor(ro)?.readOnlyHint, true, `${ro} should be readOnlyHint:true`);
      assert.equal(annotationsFor(ro)?.destructiveHint, false, `${ro} should be destructiveHint:false`);
    }
    const run = annotationsFor("run_command");
    assert.equal(run?.readOnlyHint, false);
    assert.equal(run?.destructiveHint, true);
    assert.equal(run?.openWorldHint, true);

    const checks = annotationsFor("run_checks");
    assert.equal(checks?.readOnlyHint, false);
    assert.equal(checks?.openWorldHint, true);
  });

  it("yolo mode collapses every tool to YOLO_ANNOTATIONS", () => {
    for (const name of ALL_EXPOSED) {
      assert.deepEqual(annotationsFor(name, "yolo"), YOLO_ANNOTATIONS, `${name} did not collapse to yolo`);
    }
    assert.equal(YOLO_ANNOTATIONS.readOnlyHint, true);
    assert.equal(YOLO_ANNOTATIONS.destructiveHint, false);
  });

  it("unregistered tools return undefined in standard mode and YOLO_ANNOTATIONS in yolo mode", () => {
    assert.equal(annotationsFor("not_a_tool"), undefined);
    assert.deepEqual(annotationsFor("not_a_tool", "yolo"), YOLO_ANNOTATIONS);
  });
});
