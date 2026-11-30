#!/usr/bin/env node

import { execFileSync } from "node:child_process";

try {
  execFileSync("git", ["rev-parse", "--show-toplevel"], { stdio: "ignore" });
  execFileSync("git", ["config", "--local", "core.hooksPath", ".githooks"], { stdio: "inherit" });
  console.log("Git hooks enabled: .githooks");
} catch {
  // Vercel builds and source archives may not have a .git directory.
  console.log("Git hooks skipped: this directory is not a Git working tree.");
}
