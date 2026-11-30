#!/usr/bin/env node

import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/check-commit-message.mjs <commit-message-file>");
  process.exit(2);
}

const message = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const header = message.split("\n", 1)[0].trim();
const allowedTypes = [
  "feat", "fix", "refactor", "style", "perf",
  "test", "docs", "build", "ci", "chore", "revert",
];
const typePattern = allowedTypes.join("|");
const match = header.match(new RegExp(`^(?:${typePattern})\\(([a-z0-9][a-z0-9._/-]*)\\)(?:!)?: (.+)$`));

const errors = [];
if (header.length > 72) errors.push(`Header is ${header.length} characters; maximum is 72.`);
if (!match) {
  errors.push("Expected: type(scope): lowercase summary (scope is required).");
} else {
  const summary = match[2];
  if (summary !== summary.toLowerCase()) errors.push("Summary must be lowercase.");
  if (!/^[a-z0-9]/.test(summary)) errors.push("Summary must start with a lowercase letter or number.");
  if (summary.endsWith(".")) errors.push("Do not end the summary with a period.");
}

if (errors.length) {
  console.error("\nInvalid commit message:");
  console.error(`  ${header}\n`);
  for (const error of errors) console.error(`- ${error}`);
  console.error("\nExamples:");
  console.error("  feat(hub): add provider health strip");
  console.error("  fix(bagi-hasil): count refunds once");
  console.error("  chore(deps): bump next\n");
  process.exit(1);
}
