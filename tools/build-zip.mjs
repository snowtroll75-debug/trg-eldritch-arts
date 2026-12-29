#!/usr/bin/env node
/**
 * build-zip — the shippable module: module.json, scripts/, module/,
 * packs/ (compiled), packs-source/ (reviewable), tools/ (the harness),
 * docs/, README, CHANGELOG. Never node_modules, .git, .github or incoming/
 * (the publish workflow's uploads: 0.19.0 shipped two older zips inside it). Output:
 * ../trg-eldritch-arts-<version>.zip, whose ROOT is the module folder
 * (Foundry installs a zip into a folder named for the module id).
 *
 * After zipping, the archive is read back: the first entry must be the
 * module folder, every declared pack must be present, and nothing
 * excluded may have leaked in. (Copied from TRG Prime's own build-zip
 * read-back check; Pillars of Faith's zip has no read-back.)
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NAME = path.basename(ROOT);
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8"));
if (NAME !== manifest.id) throw new Error(`build-zip: folder "${NAME}" must be named for the module id "${manifest.id}"`);
const outDir = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : path.dirname(ROOT);
const out = path.join(outDir, `${manifest.id}-${manifest.version}.zip`);

// THE FEAT ART (0.18.0): Block 11's cards point at these four medallions.
const required = ["module.json", "README.md", "CHANGELOG.md", ...manifest.esmodules, ...manifest.packs.map((p) => `${p.path}/CURRENT`),
  ...["class", "racial", "general", "archetype"].map((n) => `assets/feats/${n}.png`)];
for (const file of required) {
  if (!fs.existsSync(path.join(ROOT, file))) throw new Error(`build-zip: ${file} is missing`);
}

// THE COMPILED PACKS ARE THE BUILD (0.12.0's live test): a zip from packs that
// lag packs-source ships the old content while every harness passes.
try { execFileSync(process.execPath, [path.join(ROOT, "tools", "verify-packs-compiled.mjs")], { stdio: "inherit" }); }
catch { throw new Error("build-zip: the compiled packs do not match packs-source — run `node tools/build-packs.mjs`"); }
const EXCLUDE = ["node_modules", ".git", ".github", ".DS_Store", "LOCK", "incoming", ".harness.lock", ".harness.snapshot.json"];
fs.rmSync(out, { force: true });
execFileSync("zip", ["-qr", out, NAME,
  "-x", `${NAME}/node_modules/*`, `${NAME}/.git/*`, `${NAME}/.github/*`, `${NAME}/incoming/*`, "*/.DS_Store", "*/packs/*/LOCK",
  `${NAME}/tools/.harness.lock`, `${NAME}/tools/.harness.snapshot.json`], { cwd: path.dirname(ROOT) });

const entries = execFileSync("unzip", ["-Z1", out], { encoding: "utf8" }).split("\n").filter(Boolean);
if (entries[0] !== `${NAME}/`) throw new Error(`build-zip: archive root is "${entries[0]}", expected "${NAME}/"`);
for (const file of required) {
  if (!entries.includes(`${NAME}/${file}`)) throw new Error(`build-zip: ${file} did not make it into the archive`);
}
const leaked = entries.filter((e) => EXCLUDE.some((x) => e.split("/").includes(x)));
if (leaked.length) throw new Error(`build-zip: excluded files leaked in: ${leaked.slice(0, 5).join(", ")}`);
console.log(`build-zip: ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${entries.length} entries, root ${NAME}/)`);
