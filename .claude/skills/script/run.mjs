// Runs a third-party skill's tool from GitHub, so its code is not kept in this repo.
// Usage, from the repo root: node .claude/skills/script/run.mjs <skill> [arguments for the tool]
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

// Pinned to a commit so upstream cannot change what runs here. To update: review the new commit, then change it.
const SKILLS = {
  "ui-ux-pro-max": {
    repo: "nextlevelbuilder/ui-ux-pro-max-skill",
    commit: "96cb393334889490f551333ebbc0257852df712e",
    path: ".claude/skills/ui-ux-pro-max",
    entry: "scripts/search.py",
    findInterpreter: findPython,
  },
  impeccable: {
    repo: "pbakaus/impeccable",
    commit: "3c761b60f7ef4c27c8254692b7138b63ff9a90df",
    path: ".claude/skills/impeccable",
    entry: "scripts/impeccable",
    findInterpreter: findSh,
  },
};

function fail(message) {
  console.error(message);
  process.exit(1);
}

function findPython() {
  // Running it is the only reliable test: Windows ships a "python" that just opens the Store.
  const found = ["python3", "python", "py"].find((name) => spawnSync(name, ["--version"]).status === 0);
  return found ?? fail("This skill needs Python 3. Install it from https://www.python.org/downloads/ and try again.");
}

function findSh() {
  if (process.platform !== "win32") return "sh";
  // Git for Windows ships sh but does not always put it on PATH.
  const gitCore = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
  return resolve(gitCore, "../../../bin/sh.exe");
}

function download({ repo, commit, path }, target) {
  const partial = `${target}.${process.pid}`;
  const git = (...args) => execFileSync("git", ["-C", partial, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  mkdirSync(partial, { recursive: true });
  try {
    git("init", "--quiet");
    git("config", "core.autocrlf", "false");
    git("remote", "add", "origin", `https://github.com/${repo}.git`);
    git("sparse-checkout", "set", "--no-cone", `/${path}/`);
    git("fetch", "--quiet", "--depth=1", "--filter=blob:none", "origin", commit);
    git("checkout", "--quiet", "FETCH_HEAD");
    renameSync(partial, target);
  } catch {
    rmSync(partial, { recursive: true, force: true });
    fail(`Could not download ${repo} from GitHub. Check the connection and try again.`);
  }
}

const [name, ...args] = process.argv.slice(2);
if (!Object.hasOwn(SKILLS, name ?? "")) fail(`Usage: run.mjs <${Object.keys(SKILLS).join(" | ")}> [arguments]`);
const skill = SKILLS[name];
const interpreter = skill.findInterpreter();

// node_modules is ignored by git and safe to delete; the next run downloads again.
const cache = resolve(import.meta.dirname, "../../../node_modules/.cache/skills", `${name}-${skill.commit}`);
if (!existsSync(cache)) download(skill, cache);

const result = spawnSync(interpreter, [join(cache, skill.path, skill.entry), ...args], { stdio: "inherit" });
if (result.error) fail(`Could not start ${name}: ${result.error.message}`);
process.exit(result.status ?? 1);
