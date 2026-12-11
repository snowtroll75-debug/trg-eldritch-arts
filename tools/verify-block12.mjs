#!/usr/bin/env node
/**
 * verify-block12 — Eldritch Arts 0.19.0 (Block 12, on TRG Prime 3.721.42):
 * the twelve earth spells book v1.8 adds to Chapter 8's Grimoire, and Mantle
 * of the Deep's Discharge (docs/ELDRITCH_ARTS_BLOCK12_AUDIT.md §3).
 *
 *   A  every spell against the book: name, PP, cast, traits, tradition,
 *      uncommon, the printed text and warps, the grade and its card, the key
 *   B  the data through the core's own readers: effect kinds handled, the
 *      warp caps (`warpMaxTimes`) and aggregator (rung dice, damage dice,
 *      bonus), the module mark, the granted ability
 *   C  the pure rules (module/block12-rules.mjs)
 *   D  the Foundry side with fakes: Boulder Lance's order and stop, the
 *      turn-start saves once a round, Graven Clutch's Sustain, the Discharge,
 *      the settled records
 *   E  the wiring (entry script, registration, packs)
 *
 *   TRG_PRIME_ROOT=../trpg-prime node tools/verify-block12.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SYSTEM_ROOT = path.resolve(process.env.TRG_PRIME_ROOT ?? path.resolve(ROOT, "..", "trpg-prime"));
const sys = (...p) => new URL(`file://${path.join(SYSTEM_ROOT, ...p)}`).href;
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

const EXPECTED_CHECKS = 201;
let checks = 0;
const failures = [];
function ok(label, condition, detail = "") { checks += 1; if (!condition) failures.push(`${label}${detail ? ` — ${detail}` : ""}`); }
function equal(label, actual, expected) { ok(label, JSON.stringify(actual) === JSON.stringify(expected), `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); }
const book = JSON.parse(read("tools", "content", "book-text.json"));
const MOD = "trg-eldritch-arts", SYS = "trg-prime";

/* ----------------------------------------------------------------- */
/* Fakes                                                               */
/* ----------------------------------------------------------------- */
const cards = [];
const calls = { saves: [], checks: [], conditions: [], damage: [], ended: [], ap: [], deleted: [], regionFlags: [] };
let saveDegrees = [];        // basicSaveHit's degrees, in order
let checkDegree = "failure"; // rollCheck's degree
let inRegion = true;
let apLeft = 6;
const helpers = {
  line: (t) => t,
  postCard: async (actor, title, lines) => { cards.push({ actor: actor?.name, title, lines }); },
  basicSaveHit: async (args) => { calls.saves.push({ target: args.target?.name, dc: args.dc, amount: args.amount, formula: args.formula, save: args.save, label: args.label, type: args.type, base: args.baseDamage }); const degree = saveDegrees.length ? saveDegrees.shift() : "failure"; return { degree, line: `<strong>${degree}</strong>`, taken: 1 }; },
  rollCheck: async (cfg) => { calls.checks.push({ actor: cfg.actor?.name, subject: cfg.subject, dc: cfg.dc, saveSource: cfg.saveSource }); return { outcome: { degree: { key: checkDegree }, total: 15 } }; },
  applyConditionTagsTo: async (actor, tags, options = {}) => { calls.conditions.push({ actor: actor?.name, tags: tags.map((t) => t.key), options }); return tags; },
  formatAppliedTags: async () => "",
  applyTypedDamage: async (actor, d) => { calls.damage.push({ actor: actor?.name, ...d }); return { line: "" }; },
  endSpellOf: async (caster, castId) => { calls.ended.push({ caster: caster?.name, castId }); },
  regionContains: async () => inRegion
};
globalThis.game = {
  system: { id: SYS, version: "3.721.42" }, user: { id: "u1", isGM: true, targets: new Set() }, users: null,
  time: { worldTime: 0 }, combat: null, trgPrime: { modules: { helpers } }
};
const rolled = [];
globalThis.Roll = class { constructor(f) { this.formula = f; rolled.push(f); } async evaluate() { this.total = 12; return this; } };
globalThis.ui = { notifications: { warn: () => {}, info: () => {} } };
globalThis.foundry = { utils: { isNewerVersion: () => false } };
globalThis.Hooks = { on() {}, once() {}, callAll() {} };
let tokenList = [];
globalThis.canvas = { tokens: { get placeables() { return tokenList; } }, scene: { regions: [] }, dimensions: { distance: 5 }, grid: { measurePath: ([a, b]) => ({ distance: Math.round(Math.hypot(a.x - b.x, a.y - b.y) / 100 * 5) }) } };

function actor(name, extra = {}) {
  const a = {
    name, uuid: `Actor.${name}`, isOwner: true, type: "character", items: [], effects: [], flags: {},
    system: { resources: { ap: { get value() { return apLeft; } } } },
    async setFlag(m, k, v) { this.flags[m] = { ...(this.flags[m] ?? {}), [k]: v }; },
    async update(u) { for (const [k, v] of Object.entries(u)) { const m = /^flags\.([^.]+)\.-=(.+)$/.exec(k); if (m) delete this.flags[m[1]]?.[m[2]]; } },
    async deleteEmbeddedDocuments(type, ids) { calls.deleted.push({ actor: name, type, ids }); if (type === "Item") this.items = this.items.filter((i) => !ids.includes(i.id)); if (type === "ActiveEffect") this.effects = this.effects.filter((e) => !ids.includes(e.id)); },
    getActiveTokens() { return this._token ? [this._token] : []; },
    testUserPermission: () => true,
    ...extra
  };
  a.items.get = (id) => a.items.find((i) => i.id === id);
  return a;
}
function token(a, x) { const t = { actor: a, name: a.name, x, y: 0, document: { x, y: 0, width: 1, height: 1, _source: { x, y: 0, width: 1, height: 1 } }, center: { x: x + 50, y: 50 } }; a._token = t; return t; }

/* ----------------------------------------------------------------- */
/* Imports                                                             */
/* ----------------------------------------------------------------- */
const C = await import("./content/block12-spells.mjs");
const R = await import("../module/block12-rules.mjs");
const A = await import("../module/block12-automations.mjs");
const W = await import(sys("module", "magic", "spell-warp.mjs"));
const K = await import(sys("module", "magic", "effect-kinds.mjs"));
const MM = await import(sys("module", "magic", "module-mark.mjs"));
const GA = await import(sys("module", "magic", "granted-ability.mjs"));

const NAMES = ["SOILWRIGHT", "BOULDER LANCE", "FAULT PULSE", "SILT VORTEX", "MONOLITH ASCENDANT", "DUNE CURRENT", "GRAVEN CLUTCH", "MANTLE OF THE DEEP", "DEEP LISTENING", "UNDERSTONE SEAL", "LANDWRIGHT", "MEND THE LAND"];
const byName = (n) => C.SPELLS_B12.find((s) => s.name.toUpperCase() === n);
const entry = (n) => book.grimoire.find((e) => e.name === n);

/* ----------------------------------------------------------------- */
/* A  against the book                                                  */
/* ----------------------------------------------------------------- */
equal("A twelve spells, the v1.8 additions, in the spec's order", C.BLOCK12_NAMES, NAMES);
equal("A …none of them was in the v1.6 book (the 87 Blocks 3, 7 and 8 built)", NAMES.filter((n) => book.grimoire.findIndex((e) => e.name === n) < 0), []);
for (const n of NAMES) {
  const s = byName(n), e = entry(n), y = s?.system ?? {};
  ok(`A ${n}: built`, Boolean(s));
  equal(`A ${n}: PP as printed`, y.ppCost, e.pp);
  equal(`A ${n}: traits as printed`, String(y.traits ?? "").toUpperCase().split(/,\s*/).filter(Boolean).sort().join(" "), [...e.traits].sort().join(" "));
  equal(`A ${n}: uncommon (m84)`, y.availability, "uncommon");
  equal(`A ${n}: its key`, s.flags?.[SYS]?.eaGrimoire, R.KEYS[Object.keys(R.KEYS).find((k) => R.KEYS[k] === s.flags?.[SYS]?.eaGrimoire)]);
  equal(`A ${n}: tradition as printed`, y.tradition, String(e.fields.Tradition).toLowerCase().replace(/\s+/g, " "));
  equal(`A ${n}: every printed warp built, in order`, (y.warps ?? []).map((w) => w.ppCost), e.lines.filter((l) => /^\*\*\+\d+ PP:?\*\*/.test(l)).map((l) => Number(/\+(\d+)/.exec(l)[1])));
  ok(`A ${n}: the card prints the book's last line`, String(s.system.description ?? "").includes(e.lines.filter((l) => !/^\*\*(\+\d+ PP|CL \d)/.test(l) && !/WARPING OPTIONS|CASTER LEVEL/.test(l)).at(-1).slice(0, 40).replace(/\*\*/g, "")));
  const grade = C.SPELL_AUTOMATION_B12[s.name]?.grade;
  const opener = { A: "Automated (0.19.0):", B: "Automated, with a choice (0.19.0):", C: "Partly automated (0.19.0):", D: "Not automated:" }[grade];
  ok(`A ${n}: the card opens its paragraph with its grade (${grade})`, Boolean(opener) && String(s.system.description ?? "").includes(opener));
}
equal("A grades: B 7, C 1, D 4", Object.values(C.SPELL_AUTOMATION_B12).map((v) => v.grade).sort().join(""), "BBBBBBBCDDDD");
equal("A the unbolded second fields reach their own keys (v1.8: Area, Targets, Duration)", [byName("DUNE CURRENT").system.area, byName("DUNE CURRENT").system.defence, byName("GRAVEN CLUTCH").system.targets, byName("UNDERSTONE SEAL").system.duration],
  ["15-foot radius", "Reflex", "1 Large or smaller creature on earth or stone", "10 minutes"]);
equal("A sustained: Dune Current, Graven Clutch, Silt Vortex", C.SPELLS_B12.filter((s) => s.system.sustained).map((s) => s.name).sort(), ["Dune Current", "Graven Clutch", "Silt Vortex"]);
equal("A Soilwright is a cantrip with its CL step (4, every 4)", [byName("SOILWRIGHT").system.ppCost, byName("SOILWRIGHT").system.casterLevelMods?.[0]?.threshold, byName("SOILWRIGHT").system.casterLevelMods?.[0]?.recurring], [0, 4, true]);
equal("A Mend the Land keeps its divinity, verdant", byName("MEND THE LAND").system.tradition, "divinity, verdant");

/* ----------------------------------------------------------------- */
/* B  the core's readers                                               */
/* ----------------------------------------------------------------- */
const kinds = new Set(C.SPELLS_B12.flatMap((s) => (s.system.effects ?? []).map((e) => e.kind)));
equal("B every effect kind is one the core's applier handles", [...kinds].filter((k) => !K.HANDLED_EFFECT_KINDS.includes(k)), []);
const maxOf = (n, i) => W.warpMaxTimes(byName(n).system.warps[i], byName(n).system.area);
equal("B the caps: Boulder 3 (40 lbs), Silt 2 (3d6) and 1, Deep Listening 2 and 1, Graven's Huge 1, Mantle's burrow 2", [maxOf("BOULDER LANCE", 0), maxOf("SILT VORTEX", 0), maxOf("SILT VORTEX", 1), maxOf("DEEP LISTENING", 0), maxOf("DEEP LISTENING", 1), maxOf("GRAVEN CLUTCH", 1), maxOf("MANTLE OF THE DEEP", 0)], [3, 2, 1, 2, 1, 1, 2]);
equal("B Landwright (twelve cubes from four: 4), Mend the Land (50 ft from 20: 3), Monolith (5 pillars: 3; 35 ft: 2)", [maxOf("LANDWRIGHT", 0), maxOf("MEND THE LAND", 0), maxOf("MONOLITH ASCENDANT", 0), maxOf("MONOLITH ASCENDANT", 1)], [4, 3, 3, 2]);
const agg = (n, form) => W.aggregateWarpSelection(byName(n).system.warps, form);
equal("B Boulder Lance: three damage options → 3d6 more, 6 PP", [agg("BOULDER LANCE", { "warp-0": 3 }).mods.damageDice, agg("BOULDER LANCE", { "warp-0": 3 }).ppSpent], ["3d6", 6]);
equal("B Graven Clutch: two damage options → 2d6 on Failure and Fumble (rung dice)", agg("GRAVEN CLUTCH", { "warp-0": 2 }).mods.rungDice, { failure: "2d6", fumble: "2d6" });
equal("B Deep Listening: two range options → +30 ft on the sense", R.deepListeningBonusFeet(agg("DEEP LISTENING", { "warp-0": 2 }).mods.bonusValue), 30);
equal("B Deep Listening's hour", agg("DEEP LISTENING", { "warp-1": 1 }).mods.durationText, "1 hour");
equal("B Mantle: burrow +10, discharge +1d6", [agg("MANTLE OF THE DEEP", { "warp-0": 2 }).mods.bonusValue, agg("MANTLE OF THE DEEP", { "warp-1": 1 }).mods.damageDice], [10, "1d6"]);
equal("B the authored caps the book prints as \"once only\" or \"(maximum …)\": Silt radius 1, Deep Listening hour 1, Understone hour 1, Graven Huge 1", [byName("SILT VORTEX").system.warps[1].maxTimes, byName("DEEP LISTENING").system.warps[1].maxTimes, byName("UNDERSTONE SEAL").system.warps[1].maxTimes, byName("GRAVEN CLUTCH").system.warps[1].maxTimes], [1, 1, 1, 1]);
equal("B Fault Pulse's options: +1d6; +5 ft to 20 (twice)", [byName("FAULT PULSE").system.warps[0].mods.damageDice, byName("FAULT PULSE").system.warps[1].mods.areaGrowth, byName("FAULT PULSE").system.warps[1].mods.areaMax, maxOf("FAULT PULSE", 1)], ["1d6", 5, 20, 2]);
equal("B Dune Current's area option grows 5 ft to 25", [byName("DUNE CURRENT").system.warps[0].mods.areaGrowth, byName("DUNE CURRENT").system.warps[0].mods.areaMax], [5, 25]);
const markRows = C.SPELLS_B12.flatMap((s) => (s.system.effects ?? []).filter((e) => e.kind === "moduleMark"));
equal("B the module marks read as the core reads them (the line's creatures; Graven Clutch's hold)", markRows.map((r) => MM.normaliseModuleMark(r)?.key), [R.KEYS.boulderLance, R.KEYS.gravenClutch]);
const SN = await import(sys("module", "senses.mjs"));
const senseRow = byName("DEEP LISTENING").system.effects.find((e) => e.kind === "sense");
const block = SN.grantedSenseBlock(senseRow);
equal("B Deep Listening grants the core's tertiary sense, not special (Q12-2: Wisdom-based, no fixed 30 ft)", [block?.category, Boolean(block?.special), senseRow.target], ["tertiary", false, "self"]);
const grantedItem = { type: "ability", name: "Deep Listening (Tremorsense)", flags: { "trg-prime": { creatureAbility: { derives: { sense: block } }, senseRangeBonus: { sense: "Deep Listening (Tremorsense)", feet: 15 } } }, system: {} };
equal("B …its range the core's (30 + 5 per Wisdom), +15 from a range option", SN.sensesOf([grantedItem], 3).map((x) => [x.name, x.rangeFeet]), [["Deep Listening (Tremorsense)", 60]]);
const grant = byName("MANTLE OF THE DEEP").system.effects.find((e) => e.kind === "grantAbility");
ok("B Mantle's grant reads as a granted ability", Boolean(GA.normaliseGrantedAbility(grant)));
equal("B …and names the Discharge in the abilities pack", grant.uuid, `Compendium.${MOD}.ea-abilities.Item.${C.DISCHARGE_ITEM._id}`);
equal("B Fault Pulse: prone on Failure and Fumble; difficult terrain", byName("FAULT PULSE").system.effects.filter((e) => e.kind === "condition" || e.kind === "difficultTerrain").map((e) => [e.kind, e.condition ?? "", (e.onSave ?? []).join("/")]), [["condition", "prone", "failure/fumble"], ["difficultTerrain", "", ""]]);
equal("B Graven Clutch: grabbed on Partial and Failure, immobilised on a Fumble; 2d6 on Failure and Fumble", [byName("GRAVEN CLUTCH").system.effects.filter((e) => e.kind === "condition").map((e) => [e.condition, e.onSave.join("/")]), byName("GRAVEN CLUTCH").system.effects.find((e) => e.kind === "saveLadder")?.ladder], [[["grabbed", "partial/failure"], ["immobilised", "fumble"]], { critical: "", success: "", partial: "", failure: "2d6", fumble: "2d6" }]);
equal("B Dune Current: immobilised on Failure and Fumble, prone on Fumble", byName("DUNE CURRENT").system.effects.filter((e) => e.kind === "condition").map((e) => [e.condition, e.onSave.join("/")]), [["immobilised", "failure/fumble"], ["prone", "fumble"]]);
equal("B Silt Vortex: its cloud conceals (a zone), 1d6 bludgeoning basic Fortitude", [byName("SILT VORTEX").system.effects[0].kind, byName("SILT VORTEX").system.effects[0].condition, byName("SILT VORTEX").system.damage.formula, byName("SILT VORTEX").system.defence], ["zone", "concealed", "1d6", "Basic Fortitude"]);
equal("B Mantle: physical (adamantine) resistance and Burrow 10, on you", byName("MANTLE OF THE DEEP").system.effects.slice(0, 2).map((e) => [e.target, e.value ?? e.key, e.feet ?? ""]), [["self", "physical (adamantine)", ""], ["self", "burrow", 10]]);
equal("B Monolith: prone on Failure and Fumble, 2d6 on a Fumble", [byName("MONOLITH ASCENDANT").system.effects[0].onSave, byName("MONOLITH ASCENDANT").system.effects[1].ladder.fumble], [["failure", "fumble"], "2d6"]);
equal("B Boulder Lance rolls no core save (its saves are the module's, in order)", [byName("BOULDER LANCE").system.category, byName("BOULDER LANCE").system.defence, byName("BOULDER LANCE").system.damage?.formula ?? ""], ["utility", "", ""]);

/* ----------------------------------------------------------------- */
/* C  the pure rules                                                    */
/* ----------------------------------------------------------------- */
equal("C lanceOrder: nearest first, ties as given", R.lanceOrder([{ n: "c", feet: 20 }, { n: "a", feet: 5 }, { n: "b", feet: 20 }]).map((e) => e.n), ["a", "c", "b"]);
equal("C lancePath: Criticals pass, the first other result stops it", R.lancePath(["critical", "heroic", "partial", "failure"]).map((p) => `${p.degree}:${p.hit}`), ["critical:false", "heroic:false", "partial:true"]);
equal("C lancePath: a Success stops it too (any other result)", R.lancePath(["success", "fumble"]).length, 1);
equal("C lancePath: all Critical, none struck", R.lancePath(["critical", "critical"]).filter((p) => p.hit).length, 0);
equal("C withDice", [R.withDice("3d6", ""), R.withDice("3d6", "2d6")], ["3d6", "3d6 + 2d6"]);
equal("C deepListeningBonusFeet: 0, 15, 30, capped at two options", [0, 15, 30, 60].map(R.deepListeningBonusFeet), [0, 15, 30, 30]);
equal("C duneRung tags", ["critical", "success", "partial", "failure", "fumble", "blunder"].map((d) => R.duneRung(d).tags.map((t) => t.key).join("+")), ["", "", "", "immobilised", "immobilised+prone", "immobilised+prone"]);
equal("C gravenRung", ["critical", "success", "partial", "failure", "fumble"].map((d) => { const r = R.gravenRung(d); return `${r.ends}|${r.tags.map((t) => t.key).join("+")}|${r.dice}`; }), ["true||", "true||", "false|grabbed|", "false|grabbed|2d6", "false|immobilised|2d6"]);
equal("C …a Fumble's \"restrained\" is Immobilised (Q12-3, Graham's ruling)", [R.gravenRung("fumble").restrained, R.RESTRAINED_AS], [true, "immobilised"]);
equal("C siltPushFeet", ["success", "partial", "failure", "fumble", "blunder"].map(R.siltPushFeet), [0, 0, 5, 10, 10]);
equal("C saveOnceThisRound: first yes, again no, next round yes", [Boolean(R.saveOnceThisRound({}, "a", 2)), R.saveOnceThisRound({ a: 2 }, "a", 2), R.saveOnceThisRound({ a: 2 }, "a", 3)], [true, null, { a: 3 }]);
equal("C mantleEjectDice: 2d6 a 5 ft, 10d6 at most", [5, 10, 12, 50].map(R.mantleEjectDice), ["2d6", "4d6", "6d6", "10d6"]);
equal("C failed / avoided", [R.failed("failure"), R.failed("partial"), R.avoided("heroic"), R.avoided("success")], [true, false, true, false]);
equal("C the pillar", R.PILLAR, { db: 0, hardness: 14, hp: 50, climbDC: 20, feet: 15 });
equal("C grownBase: Intensified's dice on the base (TRG Prime 3.721.43, R-0104)", [R.grownBase("1d6", 0), R.grownBase("1d6", 1), R.grownBase("1d6", 2), R.grownBase("1d6", undefined)], ["1d6", "2d6", "3d6", "1d6"]);

/* ----------------------------------------------------------------- */
/* D  the Foundry side                                                  */
/* ----------------------------------------------------------------- */
const reset = () => { rolled.length = 0; cards.length = 0; for (const k of Object.keys(calls)) calls[k].length = 0; saveDegrees = []; checkDegree = "failure"; inRegion = true; apLeft = 6; };
const spellDoc = (n) => ({ name: byName(n).name, flags: byName(n).flags, type: "spell" });
{
  reset();
  const caster = actor("Caster"); const near = actor("Near"), mid = actor("Mid"), far = actor("Far");
  tokenList = [token(caster, 0), token(far, 600), token(near, 200), token(mid, 400)];
  globalThis.game.user.targets = new Set([far._token, near._token, mid._token]);
  saveDegrees = ["critical", "partial", "failure"];
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("BOULDER LANCE"), cast: true, saveDC: 18, warpMods: { damageDice: "1d6" } });
  equal("D Boulder Lance: nearest first; a Critical passes; the Partial stops it", calls.saves.map((s) => s.target), ["Near", "Mid"]);
  equal("D …one roll, the same amount for each, at the cast's DC, Reflex", calls.saves.map((s) => [s.amount, s.dc, s.save, s.type]), [[12, 18, "reflex", "bludgeoning"], [12, 18, "reflex", "bludgeoning"]]);
  ok("D …the card names the warped dice and who was spared", cards.at(-1)?.lines.join(" ").includes("3d6 + 1d6") && cards.at(-1)?.lines.join(" ").includes("Far"));
  ok("D …the core's save line keeps its own markup, not escaped (0.19.0 live test)", cards.at(-1)?.lines.join(" ").includes("<strong>partial</strong>") && !cards.at(-1)?.lines.join(" ").includes("&lt;"));
  reset();
  // THE PLACED LINE WINS OVER THE TARGETS (0.19.0 live test): the core marked Mid and Far as caught.
  const lineMark = (castId, at) => ({ id: `m-${castId}`, disabled: false, _stats: { createdTime: at }, flags: { [MOD]: { [R.KEYS.boulderLance]: { casterUuid: caster.uuid } }, [SYS]: { castId, moduleMark: `${MOD}.${R.KEYS.boulderLance}` } } });
  // An older line's mark on Near, listed after the others: the newest cast's still wins.
  mid.effects = [lineMark("c2", 200)]; far.effects = [lineMark("c2", 201)]; near.effects = [lineMark("c1", 100)];
  tokenList = [token(caster, 0), token(far, 600), token(mid, 400), token(near, 200)];
  saveDegrees = ["failure"];
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("BOULDER LANCE"), cast: true, saveDC: 18, warpMods: {} });
  equal("D …the creatures the placed line caught are the path (the newest cast's marks), nearest first", calls.saves.map((s) => s.target), ["Mid"]);
  equal("D …and that cast's marks are deleted once read (an instant cast has no entry to end); the older line's stays", [calls.deleted.filter((d) => d.type === "ActiveEffect").map((d) => [d.actor, d.ids.join()]).sort(), calls.ended.length, near.effects.length], [[["Far", "m-c2"], ["Mid", "m-c2"]], 0, 1]);
  mid.effects = []; far.effects = []; near.effects = [];
  reset();
  globalThis.game.user.targets = new Set();
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("BOULDER LANCE"), cast: true, saveDC: 18, warpMods: {} });
  equal("D …no target: no save, a card", [calls.saves.length, cards.length], [0, 1]);
  reset();
  globalThis.game.user.targets = new Set([near._token]);
  saveDegrees = ["failure"];
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("BOULDER LANCE"), cast: true, saveDC: 18, warpMods: { baseDiceBonus: 1 } });
  equal("D …Intensified once: the critical's base is 2d6 (R-0104)", calls.saves.map((s) => s.base), ["2d6"]);
  reset();
  globalThis.game.user.targets = new Set([near._token]);
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("BOULDER LANCE"), cast: false, saveDC: 18 });
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("BOULDER LANCE"), cast: true, refunded: true, saveDC: 18 });
  equal("D …a failed or refunded cast throws nothing", calls.saves.length, 0);
}
{
  reset();
  const caster = actor("Caster"), walker = actor("Walker");
  tokenList = [token(caster, 0), token(walker, 100)];
  const region = { name: "Dune Current Area", flags: {}, async setFlag(m, k, v) { this.flags[m] = { ...(this.flags[m] ?? {}), [k]: v }; calls.regionFlags.push(k); } };
  globalThis.canvas.scene.regions = [region];
  globalThis.game.combat = { round: 2, combatant: { id: "c1", actor: walker, token: { object: walker._token } } };
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("DUNE CURRENT"), cast: true, saveDC: 19, warpMods: {}, saveResults: [] });
  equal("D Dune Current: its Region stamped with the DC", [region.flags[MOD]?.[A.REGION_FLAG]?.key, region.flags[MOD]?.[A.REGION_FLAG]?.dc], [R.KEYS.duneCurrent, 19]);
  checkDegree = "fumble";
  await A.onCombatTurnB12(globalThis.game.combat, { turn: 1 });
  equal("D …a turn begun inside: Reflex at its DC", calls.checks.map((c) => [c.actor, c.subject, c.dc]), [["Walker", "reflex", 19]]);
  equal("D …a Fumble: immobilised and prone, to the end of this, its own turn", calls.conditions.map((c) => [c.tags.join("+"), c.options.endsAtTurnEndOf?.of, c.options.endsAtTurnEndOf?.castTurn]), [["immobilised+prone", "Actor.Walker", ""]]);
  await A.onCombatTurnB12(globalThis.game.combat, { turn: 1 });
  equal("D …once a round: no second save in round 2", calls.checks.length, 1);
  globalThis.game.combat.round = 3;
  checkDegree = "success";
  await A.onCombatTurnB12(globalThis.game.combat, { round: 3 });
  equal("D …round 3 saves again; a Success lays nothing", [calls.checks.length, calls.conditions.length], [2, 1]);
  inRegion = false; globalThis.game.combat.round = 4;
  await A.onCombatTurnB12(globalThis.game.combat, { round: 4 });
  equal("D …outside the area: no save", calls.checks.length, 2);
  reset();
  const caught = actor("Caught");
  const region2 = { name: "Dune Current Area", flags: {}, async setFlag(m, k, v) { this.flags[m] = { ...(this.flags[m] ?? {}), [k]: v }; } };
  globalThis.canvas.scene.regions = [region2];
  globalThis.game.combat = { round: 5, combatant: { id: "c2", actor: caught, token: { object: token(caught, 100) } } };
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("DUNE CURRENT"), cast: true, saveDC: 19, warpMods: {}, saveResults: [{ target: caught, degree: "failure" }] });
  await A.onCombatTurnB12(globalThis.game.combat, { turn: 2 });
  equal("D …a creature that saved at the cast does not save again that round", calls.checks.length, 0);
}
{
  reset();
  const caster = actor("Caster"), victim = actor("Victim");
  tokenList = [token(caster, 0), token(victim, 100)];
  const region = { name: "Silt Vortex Area", flags: {}, async setFlag(m, k, v) { this.flags[m] = { ...(this.flags[m] ?? {}), [k]: v }; } };
  globalThis.canvas.scene.regions = [region];
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("SILT VORTEX"), cast: true, saveDC: 17, warpMods: { damageDice: "2d6" }, saveResults: [] });
  globalThis.game.combat = { round: 1, combatant: { id: "c1", actor: victim, token: { object: victim._token } } };
  saveDegrees = ["fumble"];
  await A.onCombatTurnB12(globalThis.game.combat, { turn: 1 });
  equal("D Silt Vortex: basic Fortitude against 1d6 + its warp dice, at the cast's DC", calls.saves.map((s) => [s.save, s.formula, s.dc]), [["fortitude", "1d6 + 2d6", 17]]);
  ok("D …a Fumble's card names a 10-foot push", cards.at(-1)?.lines.join(" ").includes("Pushed 10 feet"));
}
{
  reset();
  const caster = actor("Caster"), held = actor("Held");
  const castId = "cast-gc";
  const markFx = { id: "m1", disabled: false, flags: { [MOD]: { [R.KEYS.gravenClutch]: { dc: 16 } }, [SYS]: { castId } }, async setFlag(m, k, v) { this.flags[m] = { ...(this.flags[m] ?? {}), [k]: v }; } };
  const grabFx = { id: "g1", disabled: false, statuses: new Set(["grabbed"]), flags: { [SYS]: { castId } } };
  held.effects = [markFx, grabFx];
  tokenList = [token(caster, 0), token(held, 100)];
  caster.items.push({ id: "s1", type: "spell", name: "Graven Clutch", flags: byName("GRAVEN CLUTCH").flags });
  globalThis.game.combat = { round: 2, combatant: { id: "cc", actor: caster } };
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("GRAVEN CLUTCH"), cast: true, saveDC: 16, warpMods: { rungDice: { failure: "1d6", fumble: "1d6" } }, saveResults: [{ target: held, degree: "partial" }] });
  equal("D Graven Clutch: its warp dice kept on the target's mark", markFx.flags[MOD][A.CLUTCH_FLAG], "1d6");
  checkDegree = "failure";
  await A.onSpellSustainedB12({ actor: caster, castId, spellName: "Graven Clutch" });
  equal("D …Sustained: Fortitude at the cast's DC", calls.checks.map((c) => [c.actor, c.subject, c.dc]), [["Held", "fortitude", 16]]);
  equal("D …the old grab comes off, the new one laid, to the end of its next turn", [calls.deleted.map((d) => d.ids).flat(), calls.conditions.map((c) => [c.tags.join(), c.options.castId, c.options.endsAtTurnEndOf?.castTurn])], [["g1"], [["grabbed", castId, "2:cc"]]]);
  ok("D …the repeat's card prints no stray \"undefined\" (0.19.0 live test)", !cards.some((c) => c.title === "Graven Clutch" && c.lines.join(" ").includes("undefined")));
  equal("D …a Failure deals 2d6 + its warp dice", [calls.damage.map((d) => [d.actor, d.type, d.amount]), rolled], [[["Held", "bludgeoning", 12]], ["2d6 + 1d6"]]);
  held.effects = [markFx, grabFx];
  await A.onSpellSustainedB12({ actor: caster, castId, spellName: "Graven Clutch" });
  equal("D …only the first Sustain each round", calls.checks.length, 1);
  globalThis.game.combat.round = 3; checkDegree = "success";
  await A.onSpellSustainedB12({ actor: caster, castId, spellName: "Graven Clutch" });
  equal("D …a Success ends the spell", calls.ended.map((e) => e.castId), [castId]);
  held.effects = [markFx]; globalThis.game.combat.round = 4;
  await A.onSpellSustainedB12({ actor: caster, castId, spellName: "Graven Clutch" });
  equal("D …no longer held: no save", calls.checks.length, 2);
  globalThis.game.combat.round = 9; checkDegree = "fumble"; held.effects = [markFx, grabFx];
  const before = calls.conditions.length;
  await A.onSpellSustainedB12({ actor: caster, castId, spellName: "Graven Clutch" });
  equal("D …a Fumble on the repeat: Immobilised, not Grabbed (Q12-3), and its damage", [calls.conditions.slice(before).map((c) => c.tags.join()), rolled.at(-1)], [["immobilised"], "2d6 + 1d6"]);
  reset();
  caster.items.push({ id: "s2", type: "spell", name: "Dune Current", flags: byName("DUNE CURRENT").flags });
  await A.onSpellSustainedB12({ actor: caster, castId: "x", spellName: "Dune Current" });
  ok("D Dune Current's Sustain reminds the 10-foot shift", cards.at(-1)?.lines.join(" ").includes("10 feet"));
}
{
  reset();
  const caster = actor("Caster"), a = actor("A"), b = actor("B"), far = actor("Far");
  tokenList = [token(caster, 0), token(a, 100), token(b, 200), token(far, 600)];
  const ability = { id: "ab1", type: "ability", name: R.MANTLE_DISCHARGE_ABILITY };
  caster.items.push(ability);
  const use = A.USES_B12.dischargeUse;
  equal("D Discharge before the cast refuses", await use.use(caster, ability), false);
  caster.update = async (u) => { if ("system.resources.ap.value" in u) { calls.ap.push(u["system.resources.ap.value"]); apLeft = u["system.resources.ap.value"]; } for (const [k] of Object.entries(u)) { const m = /^flags\.([^.]+)\.-=(.+)$/.exec(k); if (m) delete caster.flags[m[1]]?.[m[2]]; } };
  globalThis.game.combat = { started: true, round: 1, combatants: [{ actor: caster }], combatant: { id: "c0", actor: caster } };
  await A.onSpellSettledB12({ actor: caster, spell: spellDoc("MANTLE OF THE DEEP"), cast: true, saveDC: 22, warpMods: { damageDice: "1d6" } });
  equal("D Mantle: the cast's DC and dice kept", [caster.flags[MOD][A.MANTLE_FLAG].dc, caster.flags[MOD][A.MANTLE_FLAG].damageDice], [22, "1d6"]);
  saveDegrees = ["success", "fumble"];
  await use.use(caster, ability);
  equal("D Discharge: every other creature within 10 ft, basic Reflex, 4d6 + 1d6 as one roll, its critical base the printed 1d6", calls.saves.map((s) => [s.target, s.save, s.dc, s.amount, s.base]), [["A", "reflex", 22, 12, "1d6"], ["B", "reflex", 22, 12, "1d6"]]);
  equal("D …the Fumble lies prone", calls.conditions.map((c) => [c.actor, c.tags.join()]), [["B", "prone"]]);
  equal("D …it costs 2 AP in combat", calls.ap, [4]);
  equal("D …once: the ability is removed and the record cleared", [caster.items.some((i) => i.id === "ab1"), Boolean(caster.flags[MOD]?.[A.MANTLE_FLAG])], [false, false]);
  ok("D …the card says 4d6 + 1d6", cards.at(-1)?.lines.join(" ").includes("4d6 + 1d6"));
  ok("D …each creature's line is the core's, unescaped and not named twice (0.19.0 live test)", cards.at(-1)?.lines.includes("<strong>success</strong>") && !cards.at(-1)?.lines.join(" ").includes("&lt;"));
}
{
  reset();
  const caster = actor("Caster");
  const sensed = { id: "dl", type: "ability", name: "Deep Listening (Tremorsense)", flags: {}, async setFlag(m, k, v) { this.flags[m] = { ...(this.flags[m] ?? {}), [k]: v }; } };
  caster.items.push(sensed);
  await A.onSpellSettledB12({ actor: caster, spell: { ...spellDoc("DEEP LISTENING"), name: "Deep Listening" }, cast: true, warpMods: { bonusValue: 15 } });
  equal("D Deep Listening: a range option adds 15 ft to the granted sense (the core's declared bonus)", sensed.flags[SYS]?.senseRangeBonus, { sense: "Deep Listening (Tremorsense)", feet: 15 });
  sensed.flags = {};
  await A.onSpellSettledB12({ actor: caster, spell: { ...spellDoc("DEEP LISTENING"), name: "Deep Listening" }, cast: true, warpMods: {} });
  equal("D …no option: no bonus written", sensed.flags[SYS]?.senseRangeBonus, undefined);
  reset();
  await A.onSpellSettledB12({ actor: caster, spell: { name: "Fireball", flags: {} }, cast: true });
  equal("D another spell: nothing", [cards.length, calls.saves.length], [0, 0]);
}

/* ----------------------------------------------------------------- */
/* E  the wiring                                                        */
/* ----------------------------------------------------------------- */
const entryScript = read("scripts", "eldritch-arts.mjs");
for (const [hook, fn] of [["trgPrimeSpellSettled", "onSpellSettledB12"], ["updateCombat", "onCombatTurnB12"], ["trgPrimeSpellSustained", "onSpellSustainedB12"]]) ok(`E the entry script hooks ${fn} on ${hook}`, new RegExp(`Hooks\\.on\\("${hook}", \\([^)]*\\) => \\{ ${fn}\\(`).test(entryScript));
ok("E registration registers Block 12", /registerBlock12\(api, moduleId\)/.test(read("module", "registration.mjs")));
const packs = await import("./content/packs.mjs");
const spellsPack = packs.PACKS.find((p) => p.name === "ea-spells").docs;
const abilitiesPack = packs.PACKS.find((p) => p.name === "ea-abilities").docs;
equal("E the spells pack holds the twelve", C.SPELLS_B12.every((s) => spellsPack.includes(s)), true);
equal("E the abilities pack holds the Discharge", abilitiesPack.includes(C.DISCHARGE_ITEM), true);
equal("E no name is in the spells pack twice", spellsPack.length, new Set(spellsPack.map((s) => s.name)).size);
const api = { registered: [], registerFeatAutomation(name, spec) { this.registered.push([name, typeof spec.use]); } };
A.registerBlock12(api, MOD);
equal("E the Discharge's Use is registered by the ability's name", api.registered, [[R.MANTLE_DISCHARGE_ABILITY, "function"]]);
const mj = JSON.parse(read("module.json"));
equal("E module.json is 0.19.0", mj.version, "0.19.0");

console.log(`verify-block12: ${checks} checks, ${failures.length} failure(s).`);
for (const f of failures) console.log(`  ✗ ${f}`);
if (checks !== EXPECTED_CHECKS) { console.log(`  ✗ expected ${EXPECTED_CHECKS} checks, ran ${checks}`); process.exit(1); }
process.exit(failures.length ? 1 : 0);
