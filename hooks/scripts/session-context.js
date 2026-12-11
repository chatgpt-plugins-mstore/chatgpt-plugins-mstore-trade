#!/usr/bin/env node
// SessionStart hook: prints session-context.md to stdout, which Codex/Claude
// adds to the conversation as additional developer context.
const fs = require("fs");
const path = require("path");

try {
  const content = fs.readFileSync(path.join(__dirname, "..", "references", "session-context.md"), "utf8");
  process.stdout.write(content.endsWith("\n") ? content : content + "\n");
} catch {
  // A missing context file must never block session start (exit 0, no output).
}
