import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseToolHintArgs } from "./config.js";

describe("parseToolHintArgs", () => {
  it("returns undefined hints when no flags are passed", () => {
    assert.deepEqual(parseToolHintArgs([]), { hints: undefined, errors: [], help: false });
  });

  it("handles --yolo and --no-yolo", () => {
    assert.equal(parseToolHintArgs(["--yolo"]).hints, "yolo");
    assert.equal(parseToolHintArgs(["--no-yolo"]).hints, "standard");
  });

  it("handles --tool-hints=<mode> and reports invalid values", () => {
    assert.equal(parseToolHintArgs(["--tool-hints=yolo"]).hints, "yolo");
    assert.equal(parseToolHintArgs(["--tool-hints=standard"]).hints, "standard");
    assert.equal(parseToolHintArgs(["--tool-hints=YOLO"]).hints, "yolo");
    const bad = parseToolHintArgs(["--tool-hints=bogus"]);
    assert.equal(bad.hints, undefined);
    assert.equal(bad.errors.length, 1);
    assert.match(bad.errors[0]!, /invalid --tool-hints value: bogus/);
    assert.match(parseToolHintArgs(["--tool-hints="]).errors[0]!, /\(empty\)/);
  });

  it("reports unknown flags without dropping valid ones", () => {
    const parsed = parseToolHintArgs(["--yoloo", "--yolo"]);
    assert.equal(parsed.hints, "yolo");
    assert.deepEqual(parsed.errors, ["unknown argument: --yoloo"]);
  });

  it("detects -h and --help", () => {
    assert.equal(parseToolHintArgs(["--help"]).help, true);
    assert.equal(parseToolHintArgs(["-h"]).help, true);
    assert.equal(parseToolHintArgs(["--yolo"]).help, false);
  });
});
