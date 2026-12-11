#!/usr/bin/env node
/**
 * mutate-block12 — each mutation is a plausible wrong reading of book v1.8's
 * earth spells or a broken step, and each must turn verify-block12 red.
 *
 *   TRG_PRIME_ROOT=../trpg-prime node tools/mutate-block12.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = path.join(ROOT, "tools", "verify-block12.mjs");
const RULES = path.join(ROOT, "module", "block12-rules.mjs");
const AUTO = path.join(ROOT, "module", "block12-automations.mjs");
const SPELLS = path.join(ROOT, "tools", "content", "block12-spells.mjs");
const ENTRY = path.join(ROOT, "scripts", "eldritch-arts.mjs");
const REG = path.join(ROOT, "module", "registration.mjs");

const MUTATIONS = [
  // The rules
  { name: "Boulder Lance passes on a Success too", file: RULES, from: 'const AVOIDS = freeze(["heroic", "critical"]);', to: 'const AVOIDS = freeze(["heroic", "critical", "success"]);' },
  { name: "Boulder Lance strikes everyone in the line (never stops)", file: RULES, from: "    if (hit) break;\n", to: "" },
  { name: "Boulder Lance is ordered farthest first", file: RULES, from: "(int(a.feet) - int(b.feet)) || (a.i - b.i)", to: "(int(b.feet) - int(a.feet)) || (a.i - b.i)" },
  { name: "Boulder Lance allows four damage options", file: RULES, from: "export const BOULDER_WARP_MAX = 3;", to: "export const BOULDER_WARP_MAX = 4;" },
  { name: "Dune Current's Failure leaves it free to move", file: RULES, from: 'tags: freeze([freeze({ key: "immobilised" })]) }),\n  fumble:', to: 'tags: freeze([]) }),\n  fumble:' },
  { name: "Dune Current's Fumble is not prone", file: RULES, from: 'tags: freeze([freeze({ key: "immobilised" }), freeze({ key: "prone" })]) })', to: 'tags: freeze([freeze({ key: "immobilised" })]) })' },
  { name: "a Blunder in the dunes reads as a Failure", file: RULES, from: 'DUNE_LADDER[norm(degree) === "blunder" ? "fumble" : norm(degree)]', to: 'DUNE_LADDER[norm(degree) === "blunder" ? "failure" : norm(degree)]' },
  { name: "Silt Vortex pushes on a Partial", file: RULES, from: 'norm(degree) === "failure" ? 5 : 0', to: '["failure", "partial"].includes(norm(degree)) ? 5 : 0' },
  { name: "Graven Clutch's Partial deals damage", file: RULES, from: 'if (d === "partial") return freeze({ ends: false, tags: [{ key: "grabbed" }], dice: "" });', to: 'if (d === "partial") return freeze({ ends: false, tags: [{ key: "grabbed" }], dice: GRAVEN_DICE });' },
  { name: "Graven Clutch's Success holds the target", file: RULES, from: 'if (["heroic", "critical", "success"].includes(d)) return', to: 'if (["heroic", "critical"].includes(d)) return' },
  { name: "the once-a-round record ignores the round", file: RULES, from: "if (seen !== undefined && int(seen) === int(round)) return null;", to: "if (seen !== undefined) return null;" },
  { name: "the ejection is 1d6 a 5 feet", file: RULES, from: "Math.min(10, 2 * Math.ceil(", to: "Math.min(10, 1 * Math.ceil(" },
  { name: "the pillar's Hardness is 10", file: RULES, from: "hardness: 14,", to: "hardness: 10," },
  { name: "Deep Listening's range options are uncapped", file: RULES, from: "Math.min(DEEP_LISTENING_STEP * DEEP_LISTENING_WARP_MAX, Math.max(0, int(bonusValue)))", to: "Math.max(0, int(bonusValue))" },
  { name: "Graven Clutch's Fumble grabs again (Q12-3 undone)", file: RULES, from: 'export const RESTRAINED_AS = "immobilised";', to: 'export const RESTRAINED_AS = "grabbed";' },
  { name: "Deep Listening's sense is secondary", file: SPELLS, from: 'category: "tertiary", detects: "creatures and objects in contact with the ground"', to: 'category: "secondary", detects: "creatures and objects in contact with the ground"' },
  { name: "Graven Clutch's Fumble also grabbed (both rows)", file: SPELLS, from: 'cond("grabbed", { onSave: ["partial", "failure"]', to: 'cond("grabbed", { onSave: ["partial", "failure", "fumble"]' },
  { name: "Deep Listening's range option is never written", file: AUTO, from: '      if (granted && feet) await granted.setFlag(SYSTEM_ID, "senseRangeBonus", { sense: granted.name, feet });\n', to: "" },
  { name: "Deep Listening writes a bonus with no option", file: AUTO, from: "if (granted && feet) await", to: "if (granted) await" },
  { name: "Intensified's dice never reach the base", file: RULES, from: "  if (!m || !n) return String(base ?? \"\");", to: "  return String(base ?? \"\");" },
  { name: "Boulder Lance's critical ignores Intensified", file: AUTO, from: 'baseDamage: R.grownBase("1d6", ctx.warpMods?.baseDiceBonus) });', to: 'baseDamage: "1d6" });' },
  // The data
  { name: "Fault Pulse lays prone on a Partial", file: SPELLS, from: 'cond("prone", { onSave: ["failure", "fumble"] }),\n      { kind: "difficultTerrain", target: "area", label: "Fault Pulse" },', to: 'cond("prone", { onSave: ["partial", "failure", "fumble"] }),\n      { kind: "difficultTerrain", target: "area", label: "Fault Pulse" },' },
  { name: "Fault Pulse's area grows to 25", file: SPELLS, from: "{ areaGrowth: 5, areaMax: 20 }", to: "{ areaGrowth: 5, areaMax: 25 }" },
  { name: "Graven Clutch's warp adds to every rung", file: SPELLS, from: '{ rungDice: { failure: "1d6", fumble: "1d6" } }', to: '{ damageDice: "1d6" }' },
  { name: "Graven Clutch's grab on a Success", file: SPELLS, from: 'cond("grabbed", { onSave: ["partial", "failure"]', to: 'cond("grabbed", { onSave: ["success", "partial", "failure"]' },
  { name: "Silt Vortex's radius option loses its \"once only\"", file: SPELLS, from: "{ areaGrowth: 5, areaMax: 10, maxTimes: 1 }", to: "{ areaGrowth: 5, areaMax: 10 }" },
  { name: "Mantle's resistance is plain physical", file: SPELLS, from: 'value: "physical (adamantine)" },\n      { kind: "speedGrant"', to: 'value: "physical" },\n      { kind: "speedGrant"' },
  { name: "Mantle's burrow is 5 ft", file: RULES, from: "export const MANTLE_BURROW_FEET = 10;", to: "export const MANTLE_BURROW_FEET = 5;" },
  { name: "Boulder Lance rolls a core save as well", file: SPELLS, from: 'key: R.KEYS.boulderLance, grade: "B", category: "utility", defence: ""', to: 'key: R.KEYS.boulderLance, grade: "B", category: "save", defence: "Basic Reflex"' },
  { name: "Dune Current's immobilised on a Partial", file: SPELLS, from: 'cond("immobilised", { onSave: ["failure", "fumble"]', to: 'cond("immobilised", { onSave: ["partial", "failure", "fumble"]' },
  { name: "Deep Listening's hour bought twice", file: SPELLS, from: '{ durationText: "1 hour", maxTimes: 1 }],\n    what: "Tremorsense', to: '{ durationText: "1 hour" }],\n    what: "Tremorsense' },
  // The automations
  { name: "Boulder Lance rolls the damage for each target", file: AUTO, from: 'label: "Boulder Lance", amount: int(roll.total),', to: 'label: "Boulder Lance", formula,' },
  { name: "Boulder Lance's saves at a fixed DC 10", file: AUTO, from: "  const dc = int(ctx.saveDC);\n  if (!targets.length)", to: "  const dc = 10;\n  if (!targets.length)" },
  { name: "the turn-start save ignores the once-a-round record", file: AUTO, from: "      if (!next) continue;\n", to: "" },
  { name: "the cast's own saves do not count for the round", file: AUTO, from: "saved: Object.fromEntries((ctx.saveResults ?? []).map((r) => [r.target?.uuid, roundNow()]).filter(([u]) => u))", to: "saved: {}" },
  { name: "Dune Current's turn-start condition lasts to its next turn's end", file: AUTO, from: "endsAtTurnEndOf: { of: actor.uuid, castTurn: \"\" }", to: "endsAtTurnEndOf: { of: actor.uuid, castTurn: turnKeyNow() }" },
  { name: "Silt Vortex forgets its warp dice", file: AUTO, from: "const formula = R.withDice(R.SILT_DICE, rec.damageDice);", to: "const formula = R.SILT_DICE;" },
  { name: "Graven Clutch's repeat leaves the old grab", file: AUTO, from: '  if (old.length && target.isOwner) await target.deleteEmbeddedDocuments("ActiveEffect", old);\n', to: "" },
  { name: "Graven Clutch's Success does not end the spell", file: AUTO, from: "    await h().endSpellOf(caster, castId);\n", to: "" },
  { name: "Graven Clutch repeats on every Sustain", file: AUTO, from: "  if (!once) return card(actor, \"Graven Clutch\"", to: "  if (false) return card(actor, \"Graven Clutch\"" },
  { name: "Graven Clutch's repeat damage forgets its warp", file: AUTO, from: "R.withDice(rung.dice, held.mark.flags?.[MODULE_ID]?.[CLUTCH_FLAG] ?? \"\")", to: "rung.dice" },
  { name: "the Discharge catches you too", file: AUTO, from: "tokens().filter((t) => t.actor !== actor && within(me, t, R.MANTLE_FEET))", to: "tokens().filter((t) => within(me, t, R.MANTLE_FEET))" },
  { name: "the Discharge can be used again", file: AUTO, from: '    if (item?.id && actor.items.get(item.id)) await actor.deleteEmbeddedDocuments("Item", [item.id]);\n', to: "" },
  { name: "the Discharge never lays prone", file: AUTO, from: '        await h().applyConditionTagsTo(t.actor, [{ key: "prone" }]);\n', to: "" },
  { name: "the Discharge costs no AP", file: AUTO, from: "    if (!(await spendAP(actor, \"Mantle of the Deep: Discharge\", R.MANTLE_DISCHARGE_AP))) return false;\n", to: "" },
  { name: "a refunded cast still throws the stone", file: AUTO, from: "!ctx.cast || ctx.refunded || !actor?.isOwner) return;", to: "!ctx.cast || !actor?.isOwner) return;" },
  // Found in the 0.19.0 live test
  { name: "Boulder Lance escapes the core's save line", file: AUTO, from: "lines.push(line(`${esc(target.name)} is struck: ${hit?.line ?? \"\"} The stone falls.`));", to: "lines.push(line(`${esc(target.name)} is struck: ${esc(hit?.line ?? \"\")} The stone falls.`));" },
  { name: "the Discharge names each creature twice and escapes its line", file: AUTO, from: "lines.push(line(String(hit?.line ?? esc(t.actor.name))));", to: "lines.push(line(`${esc(t.actor.name)}: ${esc(hit?.line ?? \"\")}`));" },
  { name: "the repeat prints the condition writer's result", file: AUTO, from: "until the end of its next turn or until it Escapes.`));", to: "until the end of its next turn or until it Escapes. ${undefined}`));" },
  { name: "Boulder Lance ignores the placed line", file: AUTO, from: "const out = await resolveBoulderLance(actor, ctx, inLine.length ? inLine : targets);", to: "const out = await resolveBoulderLance(actor, ctx, targets);" },
  { name: "the line's marks outlive the cast", file: AUTO, from: "      if (castId) await sweepLineMarks(actor, castId);\n", to: "" },
  { name: "the sweep takes every line's marks", file: AUTO, from: "e?.flags?.[MODULE_ID]?.[R.KEYS.boulderLance] && castIdOf(e) === String(castId)", to: "e?.flags?.[MODULE_ID]?.[R.KEYS.boulderLance]" },
  { name: "the relay refuses the line's marks", file: "module/block7-automations.mjs", from: "      if (SWEPT_MARKS.includes(String(e.flags?.[SYSTEM_ID]?.moduleMark ?? \"\"))) return true;\n", to: "" },
  { name: "an older line's marks join the path", file: AUTO, from: "tokens: found.filter((f) => !castId || f.castId === castId).map((f) => f.token)", to: "tokens: found.map((f) => f.token)" },
  { name: "the line's cast is the last listed, not the newest", file: AUTO, from: "const castId = [...found].sort((a, b) => a.at - b.at).map((f) => f.castId)", to: "const castId = [...found].map((f) => f.castId)" },
  // The wiring
  { name: "the entry script does not hook the turn", file: ENTRY, from: 'Hooks.on("updateCombat", (combat, change) => { onCombatTurnB12(combat, change)', to: 'Hooks.on("updateCombatX", (combat, change) => { onCombatTurnB12(combat, change)' },
  { name: "Block 12 is never registered", file: REG, from: "  registerBlock12(api, moduleId);\n", to: "" }
];

const run = () => { try { execFileSync(process.execPath, [CHECK], { stdio: "pipe", env: process.env }); return true; } catch { return false; } };
if (!run()) { process.stderr.write("mutate-block12: verify-block12 fails on an unmodified tree.\n"); process.exit(2); }
const results = [];
for (const m of MUTATIONS) {
  const original = fs.readFileSync(m.file, "utf8");
  if (original.split(m.from).length !== 2) { results.push([m.name, "ANCHOR"]); continue; }
  try { fs.writeFileSync(m.file, original.replace(m.from, m.to)); results.push([m.name, run() ? "SURVIVED" : "caught"]); }
  finally { fs.writeFileSync(m.file, original); }
}
for (const [n, s] of results) process.stdout.write(`  ${s.padEnd(8)}  ${n}\n`);
const bad = results.filter(([, s]) => s !== "caught").length;
process.stdout.write(bad ? `\nmutate-block12: FAILED — ${bad} of ${results.length} not caught.\n` : `\nmutate-block12: OK — all ${results.length} caught, tree restored.\n`);
process.exit(bad ? 1 : 0);
