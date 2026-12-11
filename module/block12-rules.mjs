/**
 * Eldritch Arts — Block 12 (0.19.0): the pure rules and numbers of the twelve
 * earth spells Eldritch Arts v1.8 adds to Chapter 8's Grimoire. No Foundry.
 * The content build (tools/content/block12-spells.mjs) and the automations
 * (module/block12-automations.mjs) both read them, so a number lives once.
 *
 * Built from docs/ELDRITCH_ARTS_BLOCK12_AUDIT.md. Where the book needs a
 * ruling the audit names it (Q12-n) and the reading built is the one it
 * proposes; each is a constant here, so a different ruling is one change.
 */

export const MODULE_ID = "trg-eldritch-arts";
export const SYSTEM_ID = "trg-prime";

const int = (v) => Math.trunc(Number(v) || 0);
const norm = (v) => String(v ?? "").trim().toLowerCase();
const freeze = (o) => Object.freeze(o);

/** The spells' automation keys (`flags.trg-prime.eaGrimoire`). */
export const KEYS = freeze({
  boulderLance: "boulderLance",
  deepListening: "deepListening",
  duneCurrent: "duneCurrent",
  faultPulse: "faultPulse",
  gravenClutch: "gravenClutch",
  landwright: "landwright",
  mantleOfTheDeep: "mantleOfTheDeep",
  mendTheLand: "mendTheLand",
  monolithAscendant: "monolithAscendant",
  siltVortex: "siltVortex",
  soilwright: "soilwright",
  understoneSeal: "understoneSeal"
});
export const keyOf = (spell) => String(spell?.flags?.[SYSTEM_ID]?.eaGrimoire ?? "");

/** The degrees, best first; a Critical (or Heroic) is the one Boulder Lance passes. */
export const DEGREES = freeze(["heroic", "critical", "success", "partial", "failure", "fumble", "blunder"]);
const AVOIDS = freeze(["heroic", "critical"]);
const FAILED = freeze(["failure", "fumble", "blunder"]);
export const avoided = (degree) => AVOIDS.includes(norm(degree));
export const failed = (degree) => FAILED.includes(norm(degree));

/** Dice: "3d6" plus a warp's aggregated dice ("2d6"), as one formula. */
export function withDice(base, extra = "") {
  const e = String(extra ?? "").trim();
  return e ? `${base} + ${e}` : base;
}

/**
 * THE BASE DAMAGE AS THE CAST GREW IT (TRG Prime 3.721.43, R-0104: Graham's
 * ruling on Intensified Spell): "1d6" with Intensified's `baseDiceBonus` dice
 * added. A critical multiplies this base. On an older core the bonus is
 * absent and the printed die stands.
 */
export function grownBase(base = "1d6", extra = 0) {
  const n = Math.max(0, int(extra));
  const m = /^(\d*)d(\d+)$/i.exec(String(base ?? "").trim());
  if (!m || !n) return String(base ?? "");
  return `${Math.max(1, int(m[1] || 1)) + n}d${m[2]}`;
}

/* ------------------------------ Boulder Lance ------------------------------ */

/** "against 3d6 bludgeoning damage" (L6604); +1d6 a +2 PP option, three at most (40 lbs). */
export const BOULDER_DICE = "3d6";
export const BOULDER_WARP_MAX = 3;
export const BOULDER_TYPE = "bludgeoning";

/**
 * "Each creature in the path of the projectile, starting with the closest to
 * its point of origin": the targets nearest first (Q12-1: measured from the
 * caster, the line running away from the caster through the object). Ties
 * keep the order they were given.
 */
export function lanceOrder(entries = []) {
  return Array.from(entries).map((e, i) => ({ ...e, i })).sort((a, b) => (int(a.feet) - int(b.feet)) || (a.i - b.i)).map(({ i, ...e }) => e);
}

/**
 * "On a Critical saving throw, the creature completely avoids the projectile,
 * allowing it to continue along its path. On any other saving throw result,
 * the projectile strikes the creature … and falls to the ground."
 * Given each save in order, which are struck and where it stops.
 */
export function lancePath(degrees = []) {
  const out = [];
  for (const d of degrees) {
    const hit = !avoided(d);
    out.push({ degree: norm(d), hit });
    if (hit) break;
  }
  return out;
}

/* ------------------------------ Deep Listening ----------------------------- */

/**
 * Tremorsense as a TERTIARY sense, its range the core's Wisdom-based one
 * (Graham, 11 December 2026, Q12-2: "should be tertiary and wisdom based";
 * the printed 30 feet is removed). Each +2 PP range option adds 15 feet to
 * it, twice at most, as the core's declared sense bonus (`senseRangeBonus`).
 */
export const DEEP_LISTENING_SENSE = "(Tremorsense)";
export const DEEP_LISTENING_STEP = 15;
export const DEEP_LISTENING_WARP_MAX = 2;
export const deepListeningBonusFeet = (bonusValue = 0) => Math.min(DEEP_LISTENING_STEP * DEEP_LISTENING_WARP_MAX, Math.max(0, int(bonusValue)));

/* ------------------------------ Dune Current ------------------------------- */

/**
 * The Reflex ladder (L6950–6954), at the cast and at the start of each turn a
 * creature begins in the area. Rows are the core's condition tags; the
 * movement (Partial) and the terrain freedom (Critical) are the table's.
 *   Critical  ignores the difficult terrain until the end of its turn
 *   Success   only the difficult terrain
 *   Partial   as Success, and moved 5 feet in a direction you choose
 *   Failure   as Partial, and immobilised until the end of its turn (or Escapes)
 *   Fumble    as Failure, and prone
 */
export const DUNE_LADDER = freeze({
  heroic: freeze({ text: "ignores the difficult terrain until the end of its turn", tags: freeze([]) }),
  critical: freeze({ text: "ignores the difficult terrain until the end of its turn", tags: freeze([]) }),
  success: freeze({ text: "is affected only by the difficult terrain", tags: freeze([]) }),
  partial: freeze({ text: "is moved 5 feet in a direction the caster chooses within the churning ground (move the token)", tags: freeze([]) }),
  failure: freeze({ text: "is moved 5 feet (move the token) and is immobilised until the end of its turn or until it Escapes", tags: freeze([freeze({ key: "immobilised" })]) }),
  fumble: freeze({ text: "is moved 5 feet (move the token), immobilised until the end of its turn or until it Escapes, and falls prone", tags: freeze([freeze({ key: "immobilised" }), freeze({ key: "prone" })]) })
});
export const duneRung = (degree) => DUNE_LADDER[norm(degree) === "blunder" ? "fumble" : norm(degree)] ?? DUNE_LADDER.failure;
/** "The first time each round you Sustain the Spell, you may shift the centre of the area up to 10 feet." */
export const DUNE_SHIFT_FEET = 10;

/* ------------------------------ Silt Vortex -------------------------------- */

/** "1d6 bludgeoning damage (basic Fortitude)"; +1d6 a +2 PP option (maximum 3d6). */
export const SILT_DICE = "1d6";
export const SILT_WARP_MAX = 2;
export const SILT_TYPE = "bludgeoning";
/** "Push a creature that Fails 5 feet away from the centre (10 feet on a Fumble)." */
export const siltPushFeet = (degree) => (["fumble", "blunder"].includes(norm(degree)) ? 10 : norm(degree) === "failure" ? 5 : 0);
/** "On your first Sustain each round, move the vortex up to 15 feet along the ground within range." */
export const SILT_SHIFT_FEET = 15;

/* ------------------------------ Graven Clutch ------------------------------ */

/**
 * The Fortitude ladder (L7370–7374), at the cast and on the first Sustain each
 * round while the target is still held.
 *   Critical / Success  the spell ends
 *   Partial   grabbed until the end of its next turn (or Escapes)
 *   Failure   as Partial, and 2d6 bludgeoning
 *   Fumble    restrained instead of grabbed, and 2d6 bludgeoning
 * "Restrained" is no TRG Prime condition. Graham, 11 December 2026 (Q12-3):
 * "Should be immobilised and not restrained" — Immobilised, not Grabbed.
 */
export const GRAVEN_DICE = "2d6";
export const GRAVEN_TYPE = "bludgeoning";
export const RESTRAINED_AS = "immobilised";
export function gravenRung(degree) {
  const d = norm(degree);
  if (["heroic", "critical", "success"].includes(d)) return freeze({ ends: true, tags: [], dice: "" });
  if (d === "partial") return freeze({ ends: false, tags: [{ key: "grabbed" }], dice: "" });
  if (d === "failure") return freeze({ ends: false, tags: [{ key: "grabbed" }], dice: GRAVEN_DICE });
  return freeze({ ends: false, tags: [{ key: RESTRAINED_AS }], dice: GRAVEN_DICE, restrained: true });
}

/* ---------------------------- Mantle of the Deep --------------------------- */

/** "All other creatures standing on the ground in a 10-foot emanation take 4d6 bludgeoning damage (basic Reflex)." */
export const MANTLE_DICE = "4d6";
export const MANTLE_FEET = 10;
export const MANTLE_DISCHARGE_AP = 2;
export const MANTLE_DISCHARGE_ABILITY = "Mantle of the Deep: Discharge";
/** "Increase Burrow Speed by 5 feet (maximum 20 feet)": from 10, twice. */
export const MANTLE_BURROW_FEET = 10;
export const MANTLE_BURROW_WARP_MAX = 2;
/** "taking 2d6 bludgeoning damage for every 5 feet moved (maximum 10d6)". */
export const mantleEjectDice = (feet) => `${Math.min(10, 2 * Math.ceil(Math.max(0, int(feet)) / 5))}d6`;

/* --------------------------- Monolith Ascendant ---------------------------- */

/** "Each has DB 0, Hardness 14, 50 HP … Climb DC 20." */
export const PILLAR = freeze({ db: 0, hardness: 14, hp: 50, climbDC: 20, feet: 15 });
export const MONOLITH_FUMBLE_DICE = "2d6";

/* ------------------------------ Once a round ------------------------------- */

/**
 * "A creature saves no more than once per round against this casting" (Dune
 * Current), "once per round at most" (Silt Vortex): a Region's record of who
 * has saved in which round. Returns the record to store, or null when this
 * creature has already saved this round.
 */
export function saveOnceThisRound(record = {}, actorUuid = "", round = 0) {
  const seen = record?.[actorUuid];
  if (seen !== undefined && int(seen) === int(round)) return null;
  return { ...(record ?? {}), [actorUuid]: int(round) };
}
