#!/usr/bin/env node
// Builds T3 Code's web app with captains added, from the official source of your installed version.
// Usage: node install.mjs [T3 Code version]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const here = import.meta.dirname;
const home = path.join(os.homedir(), ".captains");
const source = path.join(home, "source");
const app = path.join(home, "app");

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: source,
    stdio: "inherit",
    shell: process.platform === "win32" && command === "npx",
    ...options,
  });
}

function installedVersions() {
  if (process.platform !== "darwin") return [];
  return ["/Applications", path.join(os.homedir(), "Applications")]
    .filter((folder) => fs.existsSync(folder))
    .flatMap((folder) =>
      fs
        .readdirSync(folder)
        .filter((name) => /^T3 Code.*\.app$/.test(name))
        .map((name) => path.join(folder, name, "Contents/Info.plist")),
    )
    .map((plist) =>
      execFileSync("plutil", ["-extract", "CFBundleShortVersionString", "raw", plist], {
        encoding: "utf8",
      }).trim(),
    );
}

const found = process.argv[2] ? [process.argv[2].replace(/^v/, "")] : [...new Set(installedVersions())];
if (found.length !== 1) {
  fail(
    found.length === 0
      ? "Could not find your T3 Code version. Copy it from About T3 Code, then run:\n  node install.mjs <version>"
      : `Found several T3 Code versions. Run one of:\n${found.map((v) => `  node install.mjs ${v}`).join("\n")}`,
  );
}
const version = found[0];
if (!/^\d+\.\d+\.\d+[\w.-]*$/.test(version)) fail(`"${version}" is not a T3 Code version.`);

const patches = fs
  .readdirSync(path.join(here, "patches"))
  .map((name) => name.replace(/\.patch$/, ""))
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const patch = patches.includes(version) ? version : patches.at(-1);

console.log(`Adding captains to T3 Code ${version}\n`);
fs.mkdirSync(source, { recursive: true });
if (!fs.existsSync(path.join(source, ".git"))) run("git", ["init", "--quiet"]);
try {
  run("git", ["fetch", "--quiet", "--depth", "1", "https://github.com/pingdotgg/t3code.git", `refs/tags/v${version}`]);
} catch {
  fail(`Could not download the source of T3 Code ${version}.`);
}
run("git", ["checkout", "--quiet", "--force", "--detach", "FETCH_HEAD"]);
run("git", ["clean", "--quiet", "-fd"]);

try {
  run("git", ["apply", path.join(here, "patches", `${patch}.patch`)]);
} catch {
  fail(
    `Captains does not support T3 Code ${version} yet. The newest supported version is ${patches.at(-1)}.\nYour T3 Code app is unchanged.`,
  );
}
fs.cpSync(path.join(here, "src"), source, { recursive: true });

const { packageManager } = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"));
run("npx", [
  "--yes",
  packageManager,
  "install",
  "--frozen-lockfile",
  "--filter=.",
  "--filter=@t3tools/web...",
]);
run(process.execPath, [path.join(source, "node_modules/vite-plus/bin/vp"), "build"], {
  cwd: path.join(source, "apps/web"),
});

// T3 Code reloads when index.html changes, so the files it needs go first.
const built = path.join(source, "apps/web/dist");
const index = path.join(built, "index.html");
fs.cpSync(built, app, { recursive: true, filter: (file) => file !== index });
fs.copyFileSync(index, path.join(app, "index.html"));
for (const file of fs.readdirSync(path.join(app, "assets"))) {
  if (!fs.existsSync(path.join(built, "assets", file))) fs.rmSync(path.join(app, "assets", file));
}

console.log(`
Done. If this is your first install:
  1. In T3 Code, open View > Use Custom Frontend…
  2. Paste this path and choose Trust and Use:
     ${app}
`);
