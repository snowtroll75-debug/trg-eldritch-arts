/**
 * Eldritch Arts — Block 12 (0.19.0): the twelve earth spells Eldritch Arts
 * v1.8 adds to Chapter 8's Grimoire (ea.md L6596–8460).
 *
 * THE SPEC IS docs/ELDRITCH_ARTS_BLOCK12_AUDIT.md §3. Graham asked for v1.8
 * to be built on 11 December 2026; where the book needs a ruling the audit
 * names it (Q12-1 to Q12-7) and this builds the reading it proposes.
 *
 * THE PRINTED TEXT IS THE BOOK'S, read from tools/content/book-text.json
 * (`book.grimoire`, cut from v1.8 by extract-book.mjs), never retyped. Each
 * card is that text followed by one paragraph saying what TRG Prime does with
 * it, opening with its grade: *Automated* (A), *Automated, with a choice*
 * (B), *Partly automated* (C: the clause left to the table is named), *Not
 * automated* (D: a card).
 *
 * THE SHAPE IS THE CORE SPELLS PACK'S, as Blocks 7 and 8: each spell uses only
 * effect kinds and warp `mods` the core reads (the nearest core spell is named
 * in each text). What is not data is module/block12-automations.mjs, found by
 * the item's `flags.trg-prime.eaGrimoire` key; the numbers are
 * module/block12-rules.mjs. Every Chapter 8 spell is uncommon (m84, Q166).
 */
import fs from "node:fs";
import { ability, stableId } from "./builders.mjs";
import { md } from "./markdown.mjs";
import { build } from "./block3-spells.mjs";
import { GRIMOIRE_AVAILABILITY } from "../../module/block7-rules.mjs";
import * as R from "../../module/block12-rules.mjs";

const BOOK = JSON.parse(fs.readFileSync(new URL("./book-text.json", import.meta.url), "utf8"));
const GRIM = new Map(BOOK.grimoire.map((e) => [e.name, e]));

export const SINCE_12 = "0.19.0";
const AUTO = `*Automated (${SINCE_12}):*`;
const CHOICE = `*Automated, with a choice (${SINCE_12}):*`;
const PARTLY = `*Partly automated (${SINCE_12}):*`;
const NOT = "*Not automated:*";
const note = (text, extra = {}) => ({ kind: "note", text, ...extra });
const cond = (condition, extra = {}) => ({ kind: "condition", target: "targets", condition, ...extra });
const mark = (key, label, extra = {}) => ({ kind: "moduleMark", target: "targets", module: R.MODULE_ID, key, label, ...extra });
const GROUND = "Only creatures standing on earth or stone are affected: the GM leaves a flying or swimming creature untargeted.";

/** The Discharge ability Mantle of the Deep grants for its minute (Q12-5). */
const DISCHARGE_ID = stableId(`abilities:${R.MANTLE_DISCHARGE_ABILITY}`);
export const DISCHARGE_UUID = `Compendium.${R.MODULE_ID}.ea-abilities.Item.${DISCHARGE_ID}`;

const SPEC = {
  /* ============================== Cantrip ============================== */
  SOILWRIGHT: {
    key: R.KEYS.soilwright, grade: "D", category: "utility", defence: "", targetsObject: true,
    effects: [note("Move up to 5 cubic feet of loose earth 5 feet, smooth or roughen one 5-foot square, or mark unworked earth or stone. Two effects at once; the oldest ends when a third is made. The table's.")],
    casterLevelMods: [{ threshold: 4, recurring: true, damageDice: "", saveDC: 0, attack: 0, text: "the volume moved increases by 5 cubic feet (maximum 30 cubic feet)." }],
    what: "card only: moving, smoothing or roughening loose soil is the table's (difficult terrain drawn by hand)",
    text: `${NOT} what the soil does is the table's. A roughened square is difficult terrain: draw it as a Region with the core's Difficult Terrain behaviour, and delete it after 10 minutes or when a third effect replaces it. At CL 4 and every 4 levels after, 5 cubic feet more (30 at most).`
  },

  /* ======================== Attack and area spells ======================== */
  "BOULDER LANCE": {
    key: R.KEYS.boulderLance, grade: "B", category: "utility", defence: "", area: "30-foot line",
    targets: "creatures in the line",
    effects: [mark(R.KEYS.boulderLance, "Boulder Lance: in the line"), note("Rolled once the cast settles: each creature in the line in turn, nearest you first, a basic Reflex save against the same 3d6 bludgeoning roll. A Critical lets the stone pass; the first creature that does not roll one is struck and the stone falls.")],
    warpMods: [{ damageDice: "1d6", maxTimes: R.BOULDER_WARP_MAX }],
    what: "the creatures in the placed line (or those you target, with no line); once cast, one 3d6 bludgeoning roll (+1d6 a warp, three at most), and each target in turn, nearest you first, rolls a basic Reflex save at your Save DC: a Critical (or Heroic) lets the stone pass, the first other result takes the damage and stops it; an obstruction and the stone's weight by hand",
    text: `${CHOICE} place the line: the creatures inside it are the stone's path (with no line placed, the creatures you target). Once the cast settles, the damage is rolled once — 3d6 bludgeoning, +1d6 for each +2 PP option (three at most, the 40 lbs cap) — and the targets save in turn, nearest you first (Q12-1: the line runs away from you through the stone), each a basic Reflex save at your Save DC against that roll. A **Critical** (or Heroic) avoids the stone, which flies on to the next; the first creature that rolls anything else takes the damage by the basic save rules and the stone falls, so no one beyond it is struck. *By hand:* the stone itself (2–10 lbs, unattended, within 30 feet, the line within 60 feet of you), and a solid obstruction struck — its damage, less Hardness, is the GM's.`
  },
  "FAULT PULSE": {
    key: R.KEYS.faultPulse, grade: "B", category: "save",
    damage: { formula: "1d6", type: "bludgeoning" },
    effects: [
      cond("prone", { onSave: ["failure", "fumble"] }),
      { kind: "difficultTerrain", target: "area", label: "Fault Pulse" },
      note(GROUND)
    ],
    warpMods: [{ damageDice: "1d6" }, { areaGrowth: 5, areaMax: 20 }],
    what: "basic Reflex against 1d6 bludgeoning for every other creature in the 10-ft emanation, prone on a Failure or Fumble; the ground difficult terrain until the start of your next turn; +1d6, +5 ft (20 at most) by warp; ground-standing and your own exemption by hand",
    text: `${CHOICE} every other creature in the 10-foot emanation rolls a basic Reflex save at your Save DC against 1d6 bludgeoning (Localised Quake's shape; the core leaves the caster out of an emanation it centres), and a Failure or Fumble also knocks it **prone**. The emanation is difficult terrain until the start of your next turn. Each damage option adds 1d6; each area option 5 feet (20 at most). *By hand:* ${GROUND.charAt(0).toLowerCase()}${GROUND.slice(1)} You are exempt from the difficult terrain: the core's Region slows everyone in it, so you ignore it yourself. It damages no structure and opens no fissure.`
  },
  "SILT VORTEX": {
    key: R.KEYS.siltVortex, grade: "B", category: "save",
    damage: { formula: R.SILT_DICE, type: R.SILT_TYPE },
    effects: [
      { kind: "zone", target: "area", label: "Silt Vortex", condition: "concealed", obscuresOutward: true },
      note("A creature that Fails is pushed 5 feet from the centre (10 on a Fumble): move the token. A creature that starts its turn in the vortex saves again (once a round). On your first Sustain each round, move the vortex up to 15 feet along the ground.")
    ],
    warpMods: [{ damageDice: "1d6", maxTimes: R.SILT_WARP_MAX }, { areaGrowth: 5, areaMax: 10, maxTimes: 1 }],
    what: "basic Fortitude against 1d6 bludgeoning in the 5-ft radius, at the cast and when a creature starts its turn inside (once a round); concealment in and out of the cloud; the push (5 ft, 10 on a Fumble) and the vortex's move named on the card, made by hand; +1d6 (3d6 at most), radius 10 ft once",
    text: `${CHOICE} at the cast every creature in the 5-foot radius rolls a basic Fortitude save at your Save DC against 1d6 bludgeoning, and a creature that begins its turn inside rolls it again — once a round at most (Primal Snap's shape). The cloud **conceals** those inside it and those seen from within (Solid Fog's zone); it does not block line of effect. *By hand:* a creature that Fails is pushed 5 feet away from the centre (10 feet on a Fumble) — the card names it, you move the token, because the core pushes only away from the caster; and on your first Sustain each round you may drag the vortex's Region up to 15 feet along the ground within range (the card reminds you). The damage option adds 1d6 (3d6 at most); the radius option makes it 10 feet, once.`
  },
  "MONOLITH ASCENDANT": {
    key: R.KEYS.monolithAscendant, grade: "C", category: "save",
    targets: "creatures wholly within the chosen squares",
    effects: [
      cond("prone", { onSave: ["failure", "fumble"] }),
      { kind: "saveLadder", target: "targets", damageType: "bludgeoning", ladder: { critical: "", success: "", partial: "", failure: "", fumble: R.MONOLITH_FUMBLE_DICE } },
      note(`Each pillar: up to 15 feet tall, DB ${R.PILLAR.db}, Hardness ${R.PILLAR.hardness}, ${R.PILLAR.hp} HP, immune to critical hits and precision damage, provides cover, Climb DC ${R.PILLAR.climbDC}. A creature lifted stands atop it (raise its token's elevation). When the spell ends, the pillars sink 15 feet a round, lowering their occupants safely.`)
    ],
    warpMods: [{ maxTimes: 3 }, { maxTimes: 2 }],
    what: "Reflex for each creature wholly in a chosen square: Critical or Success may step to an adjacent empty square at no AP cost, Partial lifted, Failure lifted and prone, Fumble also 2d6 bludgeoning; the pillars (DB 0, Hardness 14, 50 HP, Climb DC 20), the lifting and the warps' extra pillars and height by hand",
    text: `${PARTLY} target the creatures wholly within the squares you chose: each rolls a Reflex save at your Save DC. A **Failure** leaves it **prone** atop the pillar, a **Fumble** prone and 2d6 bludgeoning (Shape Stone's shape). *By hand:* raising the pillars (draw each as a 5-foot wall section: DB ${R.PILLAR.db}, Hardness ${R.PILLAR.hardness}, ${R.PILLAR.hp} HP, immune to critical hits and precision damage, cover, Climb DC ${R.PILLAR.climbDC}); lifting a creature (its token's elevation, 15 feet); a Critical or Success's free move to an adjacent empty square; a creature too large for the square, which stops the pillar forming; and the options' extra pillars (5 at most) and height (35 feet at most). When the spell ends the pillars sink 15 feet a round and lower their occupants safely.`
  },

  /* ============================ Alteration ============================ */
  "DUNE CURRENT": {
    key: R.KEYS.duneCurrent, grade: "B", category: "save",
    effects: [
      { kind: "difficultTerrain", target: "area", label: "Dune Current" },
      cond("immobilised", { onSave: ["failure", "fumble"], duration: "until the end of its next turn" }),
      cond("prone", { onSave: ["fumble"] }),
      note("Partial, Failure and Fumble: the caster moves the creature 5 feet within the churning ground (move the token). A Critical ignores the difficult terrain until the end of its turn. A creature that starts its turn in the area saves again (once a round). On your first Sustain each round, shift the area up to 10 feet along connected loose ground.")
    ],
    warpMods: [{ areaGrowth: 5, areaMax: 25 }],
    what: "the 15-ft radius difficult terrain; Reflex at the cast and when a creature starts its turn inside (once a round): Partial moved 5 ft (by hand), Failure also immobilised to the end of its turn, Fumble also prone; the area's 10-ft shift on Sustain by hand; +5 ft radius a warp (25 at most)",
    text: `${CHOICE} the 15-foot radius is difficult terrain (the core's Region), and every creature standing in it at the cast rolls a Reflex save at your Save DC; a creature that begins its turn in it rolls again, once a round at most. **Failure** (and Fumble): **immobilised** until the end of its turn or until it Escapes; **Fumble**: also **prone**. *By hand:* on a Partial, Failure or Fumble you move the creature 5 feet within the churning ground (move the token; never into an occupied space or over a drop — if there is nowhere, it stays); a Critical ignores the difficult terrain until the end of its turn; and on your first Sustain each round you may drag the Region up to 10 feet along connected loose ground (the card reminds you). Each option adds 5 feet of radius (25 at most).`
  },
  "GRAVEN CLUTCH": {
    key: R.KEYS.gravenClutch, grade: "B", category: "save",
    effects: [
      cond("grabbed", { onSave: ["partial", "failure"], duration: "until the end of its next turn" }),
      cond(R.RESTRAINED_AS, { onSave: ["fumble"], duration: "until the end of its next turn" }),
      { kind: "saveLadder", target: "targets", damageType: R.GRAVEN_TYPE, ladder: { critical: "", success: "", partial: "", failure: R.GRAVEN_DICE, fumble: R.GRAVEN_DICE } },
      mark(R.KEYS.gravenClutch, "Graven Clutch", { onSave: ["partial", "failure", "fumble"] }),
      note("On a Fumble the target is immobilised instead of grabbed (the book's \"restrained\"; Graham's ruling, Q12-3). The spell ends if the creature Escapes, leaves its space or loses contact with the ground.")
    ],
    warpMods: [{ rungDice: { failure: "1d6", fumble: "1d6" } }, { maxTimes: 1 }],
    what: "Fortitude: Partial grabbed to the end of its next turn, Failure also 2d6 bludgeoning, Fumble immobilised instead (the book's 'restrained', Q12-3) and 2d6; your first Sustain each round, while it is still held, rolls the save again (the new result replaces the old; a Success or better ends the spell); +1d6 a warp; Large-or-smaller and its ground contact by hand",
    text: `${CHOICE} the target rolls a Fortitude save at your Save DC. **Critical** or **Success**: the spell ends. **Partial**: **grabbed** until the end of its next turn or until it Escapes. **Failure**: grabbed and 2d6 bludgeoning. **Fumble**: **immobilised** instead of grabbed and 2d6 bludgeoning (the book's "restrained": TRG Prime has no such condition, and Graham ruled it Immobilised, Q12-3). The first time each round you Sustain the Spell while it is still grabbed, it rolls the save again: the new result replaces the last (its grab is laid afresh), damage is dealt on each Failure or Fumble, and a Critical or Success ends the spell. Each damage option adds 1d6 to the Failure and Fumble. *By hand:* that the target is Large or smaller (Huge with the +4 PP option) and on earth or stone, and the spell's end when it leaves the space or the ground (end the spell from your sheet).`
  },
  "MANTLE OF THE DEEP": {
    key: R.KEYS.mantleOfTheDeep, grade: "B", category: "utility", defence: "",
    effects: [
      { kind: "defence", target: "self", field: "resistance", value: "physical (adamantine)" },
      { kind: "speedGrant", target: "self", key: "burrow", feet: R.MANTLE_BURROW_FEET },
      { kind: "grantAbility", target: "self", uuid: DISCHARGE_UUID, label: R.MANTLE_DISCHARGE_ABILITY },
      note("You ignore difficult terrain made by natural earth, stone or rubble, leave no tunnel, and must hold your breath underground. If the spell ends while you are inside solid material you are moved to the nearest open space on the surface, taking 2d6 bludgeoning for every 5 feet moved (10d6 at most).")
    ],
    warpMods: [{ bonusValue: 5, maxTimes: R.MANTLE_BURROW_WARP_MAX }, { damageDice: "1d6" }],
    what: "for the minute: physical resistance (adamantine), Burrow 10 ft (+5 a warp, 20 at most), and the Discharge Use once (2 AP, concentrate): every other creature within 10 ft rolls a basic Reflex save at the cast's Save DC against 4d6 bludgeoning (+1d6 a warp), prone on a Failure or Fumble; earth-only terrain, breath and the ejection by hand",
    text: `${CHOICE} for the minute you have physical resistance (adamantine) (Stoneskin's) and a Burrow Speed of 10 feet (Earth Glide's; +5 feet each option, 20 at most). You gain the **${R.MANTLE_DISCHARGE_ABILITY}** ability for the cast: its Use (2 AP, concentrate) asks every other creature within 10 feet of you for a basic Reflex save at the Save DC the spell was cast with, against 4d6 bludgeoning (+1d6 each damage option); a Failure or Fumble also knocks it **prone**. It can be used once; the mantle stays. *By hand:* that you and they stand on earth or stone; ignoring difficult terrain made by natural earth, stone or rubble (the core does not tell it from other difficult terrain); holding your breath underground; and, if the spell ends while you are inside solid material, the move to the surface and its 2d6 bludgeoning per 5 feet (10d6 at most).`
  },

  /* ============================ Utility ============================ */
  "DEEP LISTENING": {
    key: R.KEYS.deepListening, grade: "B", category: "utility", defence: "",
    effects: [
      { kind: "sense", target: "self", category: "tertiary", detects: "creatures and objects in contact with the ground", note: R.DEEP_LISTENING_SENSE },
      note("You must touch the ground. It reveals no colour, inscriptions or creatures taking no physical actions, and does not see through solid material.")
    ],
    warpMods: [{ bonusValue: R.DEEP_LISTENING_STEP, maxTimes: R.DEEP_LISTENING_WARP_MAX }, { durationText: "1 hour", maxTimes: 1 }],
    what: "Tremorsense as a tertiary sense for the duration (the core's: 30 ft + 5 per Wisdom), +15 ft a range option (twice at most); 1 hour with the duration option; touching the ground and what it cannot reveal by hand",
    text: `${CHOICE} for the duration you have **Tremorsense** as a tertiary sense — the core's granted sense (Detect Life's shape), its range a tertiary sense's, 30 feet plus 5 per Wisdom (Graham's ruling: the printed 30 feet is removed, Q12-2). It shows in your sheet's Senses. Each range option adds 15 feet to it (twice at most); the duration option makes it 1 hour, once. *By hand:* you must touch the ground, and it reveals no colour, inscriptions or motionless creatures, nor sees through solid material.`
  },
  "UNDERSTONE SEAL": {
    key: R.KEYS.understoneSeal, grade: "D", category: "utility", defence: "",
    effects: [note("A creature that Burrows or Earth Glides into the ward rolls a Fortitude save at your Save DC before its first such movement each turn: Critical normal; Success double cost; Partial cannot enter; Failure also Burrow 0 until the start of its next turn; Fumble also no Burrow until the end of its next turn. The GM rolls it.")],
    warpMods: [{ areaGrowth: 5, areaMax: 25 }, { durationText: "1 hour", maxTimes: 1 }],
    what: "card only: underground movement is not on the map, so the Fortitude ladder against Burrow and Earth Glide is the GM's; radius and depth +5 ft (25 at most), 1 hour, by warp",
    text: `${NOT} burrowing happens below the map, which the core does not track, so the ward is the GM's: a creature that Burrows or Earth Glides through it rolls a Fortitude save at your Save DC before its first such movement each turn, as printed. Creatures inside when it is cast may leave by the nearest exit without saving; tunnels, ordinary movement, teleportation and incorporeal movement are unaffected. Each area option adds 5 feet of radius and depth (25 at most); the duration option makes it 1 hour, once.`
  },
  LANDWRIGHT: {
    key: R.KEYS.landwright, grade: "D", category: "utility", defence: "",
    effects: [note("Reshape loose soil in the cubes into embankments, trenches, terraces or slopes (up to 10 feet up or down); its volume is kept. The GM decides stability, terrain and cover.")],
    warpMods: [{ maxTimes: 4 }],
    what: "card only: the earthworks are the GM's (two more 10-ft cubes a warp, twelve at most)",
    text: `${NOT} the earthworks are the table's: the GM draws any new terrain, walls or cover. It cannot touch solid rock, foundations, masonry, metal, magical terrain or occupied spaces, or undermine a structure. Each option adds two adjacent 10-foot cubes (twelve at most).`
  },
  "MEND THE LAND": {
    key: R.KEYS.mendTheLand, grade: "D", category: "utility", defence: "",
    effects: [note("Fill cracks up to 5 feet wide and 10 feet deep, consolidate rubble and remove difficult terrain left by the damage. Delete those Regions by hand.")],
    warpMods: [{ maxTimes: 3 }],
    what: "card only: repairing the ground is the GM's (delete the difficult terrain it removes); +10 ft radius a warp (50 at most)",
    text: `${NOT} the repair is the table's: delete any difficult-terrain Region the damage left inside the area. It restores no building, conjures nothing missing, restores no vegetation and removes no active magical hazard, and it never alters an occupied space or buries a creature. Each option adds 10 feet of radius (50 at most).`
  }
};

/** One spell, from its book entry and its spec, in Block 3a's `build()` (as Blocks 7 and 8). */
function buildGrimoire(name) {
  const entry = GRIM.get(name);
  if (!entry) throw new Error(`Block 12: no Grimoire spell "${name}" in the book`);
  const spec = SPEC[name];
  const doc = build(entry, { effects: [], ...spec }, { specialist: false });
  const sys = doc.system;
  if (spec.area !== undefined) sys.area = spec.area;
  if (spec.casterLevelMods) sys.casterLevelMods = spec.casterLevelMods;
  // "ONCE ONLY" AND "(MAXIMUM …)": the core's per-option cap (3.721.11, `maxTimes`).
  spec.warpMods?.forEach((m, i) => { if (m.maxTimes && sys.warps[i]) { sys.warps[i].maxTimes = m.maxTimes; delete sys.warps[i].mods.maxTimes; } });
  sys.availability = GRIMOIRE_AVAILABILITY;
  doc.flags = { ...doc.flags, "trg-prime": { ...(doc.flags?.["trg-prime"] ?? {}), eaGrimoire: spec.key, ...(spec.targetsObject ? { targetsObject: true } : {}) } };
  if (doc._id !== stableId(`spells:${doc.name}`)) throw new Error(`Block 12: ${doc.name}'s id drifted`);
  return doc;
}

export const BLOCK12_NAMES = Object.freeze(Object.keys(SPEC));
export const SPELLS_B12 = BLOCK12_NAMES.map(buildGrimoire);

/**
 * MANTLE OF THE DEEP'S DISCHARGE (Q12-5), copied onto the caster by the
 * spell's `grantAbility` row for its minute and taken back when it ends (or
 * once used). Its Use is module/block12-automations.mjs's.
 */
export const DISCHARGE_ITEM = ability({
  name: R.MANTLE_DISCHARGE_ABILITY,
  description: [
    md("**MANTLE OF THE DEEP: DISCHARGE** (granted by the spell for its minute)"),
    md("Once per casting, you may use 2 AP (concentrate) while standing on earth or stone to release the mantle’s stored force. All other creatures standing on the ground in a 10-foot emanation take 4d6 bludgeoning damage (basic Reflex); creatures that Fail or Fumble fall prone. The mantle remains active after this discharge."),
    md(`*Automated, with a choice (${SINCE_12}):* **Use** (2 AP) asks every other creature within 10 feet of you for a basic Reflex save at the Save DC the spell was cast with, against one roll of 4d6 bludgeoning (+1d6 for each damage option taken); a Failure or Fumble also lays **prone**. The ability is then removed; the mantle stays. *By hand:* that you and they stand on earth or stone — untick any that do not.`)
  ].join("\n"),
  traits: "Concentrate, Earth",
  flags: { eaGrimoireAbility: R.KEYS.mantleOfTheDeep }
});
DISCHARGE_ITEM.system.sourceRace = "";
DISCHARGE_ITEM.system.category = "Spell";
if (DISCHARGE_ITEM._id !== DISCHARGE_ID) throw new Error("Block 12: the Discharge ability's id drifted from its uuid");

export const ABILITIES_B12 = [DISCHARGE_ITEM];

/** What each of the 12 does in TRG Prime, for the docs and the harness. */
export const SPELL_AUTOMATION_B12 = Object.freeze(Object.fromEntries(BLOCK12_NAMES.map((n, i) => [SPELLS_B12[i].name, Object.freeze({ grade: SPEC[n].grade, what: SPEC[n].what, key: SPEC[n].key })])));

if (SPELLS_B12.length !== 12) throw new Error(`Block 12: ${SPELLS_B12.length} spells, expected 12`);
