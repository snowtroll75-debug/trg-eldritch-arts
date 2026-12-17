#!/usr/bin/env node
/**
 * mutate-packs-compiled — the mutation half of verify-packs-compiled (17
 * December 2026). Each mutation makes packs-source/ say something the
 * compiled LevelDB packs do not (or points the manifest at the wrong pack);
 * verify-packs-compiled must fail on every one, as it would on a zip built
 * after `build-packs --json` alone. Files are restored after each run, and on
 * any exit.
 *
 *   node tools/mutate-packs-compiled.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const f = (...p) => path.join(ROOT, ...p);
const SPELL = f("packs-source", "ea-spells", "Absorbent-Beard_AF1vtVFbPBVSHP4Q.json");
const FEAT = f("packs-source", "ea-feats", "Absolute-Denial_hxfP5hifq75NCPSK.json");
const MANIFEST = f("module.json");

const MUTATIONS = [
  { name: "a spell renamed in packs-source only", file: SPELL, from: '  "name": "Absorbent Beard",', to: '  "name": "Absorbent Beards",' },
  { name: "a spell's PP changed in packs-source only", file: SPELL, from: '    "ppCost": 3,\n    "castAP"', to: '    "ppCost": 4,\n    "castAP"' },
  { name: "a spell's icon changed in packs-source only", file: SPELL, from: '  "img": "icons/svg/book.svg",', to: '  "img": "icons/svg/mystery-man.svg",' },
  { name: "a feat's id changed in packs-source only (a document the compiled pack lacks)", file: FEAT, from: '  "_id": "hxfP5hifq75NCPSK",', to: '  "_id": "hxfP5hifq75NCPSX",' },
  { name: "a feat gains a flag in packs-source only", file: FEAT, from: '  "flags": {\n', to: '  "flags": {\n    "mutated": true,\n' },
  { name: "the manifest points the feats at the spells pack", file: MANIFEST, from: '"path": "packs/ea-feats"', to: '"path": "packs/ea-spells"' }
];

const originals = new Map();
for (const m of MUTATIONS) if (!originals.has(m.file)) originals.set(m.file, fs.readFileSync(m.file, "utf8"));
const restore = () => { for (const [file, text] of originals) fs.writeFileSync(file, text); };
process.on("SIGINT", () => { restore(); process.exit(130); });
process.on("SIGTERM", () => { restore(); process.exit(143); });
process.on("exit", restore);

function run() {
  try { execFileSync(process.execPath, [f("tools", "verify-packs-compiled.mjs")], { stdio: ["ignore", "pipe", "pipe"], env: process.env }); return true; }
  catch { return false; }
}

const results = [];
try {
  if (!run()) { console.error("mutate-packs-compiled: verify-packs-compiled already fails on an unmodified tree."); process.exit(2); }
  for (const m of MUTATIONS) {
    const original = originals.get(m.file);
    const n = original.split(m.from).length - 1;
    if (n !== 1) { results.push({ name: m.name, state: n ? `ANCHOR AMBIGUOUS (${n})` : "ANCHOR MISSING" }); continue; }
    fs.writeFileSync(m.file, original.replace(m.from, m.to));
    const survived = run();
    fs.writeFileSync(m.file, original);
    results.push({ name: m.name, state: survived ? "SURVIVED" : "caught" });
  }
} finally { restore(); }
const bad = results.filter((r) => r.state !== "caught");
for (const r of results) console.log(`  ${r.state === "caught" ? "caught  " : r.state.padEnd(8)}  ${r.name}`);
console.log(bad.length ? `\nmutate-packs-compiled: FAILED — ${bad.length} of ${results.length} not caught.` : `\nmutate-packs-compiled: OK — all ${results.length} mutations caught, tree restored.`);
if (bad.length) process.exitCode = 1;
