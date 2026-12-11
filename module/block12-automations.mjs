/**
 * Eldritch Arts — Block 12 (0.19.0): what the twelve earth spells of book
 * v1.8 do that is not data. The spells are tools/content/block12-spells.mjs;
 * their numbers are module/block12-rules.mjs. Each is found by its
 * `eaGrimoire` key.
 *
 * Built from docs/ELDRITCH_ARTS_BLOCK12_AUDIT.md §3 (Graham, 11 December
 * 2026: "Yes please build Eldritch Arts 1.8"), on TRG Prime 3.721.42 with no
 * new core seam.
 *
 *   Settled cast   Boulder Lance (the saves in order, the stone stopping);
 *                  Dune Current and Silt Vortex (their Regions stamped);
 *                  Graven Clutch (its warp dice kept on the target's mark);
 *                  Mantle of the Deep (the Discharge's DC and dice);
 *                  Deep Listening (the sense's range named)
 *   Combat turn    Dune Current's and Silt Vortex's turn-start saves (once a round)
 *   Sustain        Graven Clutch's repeated save; the reminders to move
 *                  Dune Current's and Silt Vortex's areas
 *   Use            Mantle of the Deep: Discharge
 */
import { MODULE_ID, SYSTEM_ID } from "./effects-clock.mjs";
import { norm, int, esc, h, line, card, warn, tokenOf, tokenCentre, spendAP, feetBetween } from "./block1-automations.mjs";
import { actsFor } from "./block3-automations.mjs";
import { writeOn } from "./block7-automations.mjs";
import * as R from "./block12-rules.mjs";

const items = (actor) => Array.from(actor?.items ?? []);
const effects = (actor) => Array.from(actor?.effects ?? []);
const tokens = () => Array.from(globalThis.canvas?.tokens?.placeables ?? []).filter((t) => t?.actor);
const within = (a, b, feet) => { const d = feetBetween(a, b); return d !== null && d <= feet; };
const castIdOf = (effect) => String(effect?.flags?.[SYSTEM_ID]?.castId ?? "");
const sourceActor = (uuid) => {
  if (!uuid) return null;
  try { const d = globalThis.fromUuidSync?.(uuid); return d?.actor ?? d ?? null; } catch { return null; }
};
const combatNow = () => globalThis.game?.combat ?? null;
const roundNow = () => int(combatNow()?.round);
const turnKeyNow = () => { const c = combatNow(); return c ? `${int(c.round)}:${String(c.combatant?.id ?? "")}` : ""; };

/** The flag a Dune Current or Silt Vortex Region carries. */
export const REGION_FLAG = "eaGrimoire12";
/** Mantle of the Deep's record on the caster, by cast. */
export const MANTLE_FLAG = "mantleOfTheDeep";
/** Graven Clutch's warp dice, kept beside the core's mark on the target. */
export const CLUTCH_FLAG = "gravenClutchDice";

/* ================================================================== */
/* Regions                                                               */
/* ================================================================== */

function regionNamedFor(regionName, spellName) {
  const n = norm(regionName), s = norm(spellName);
  return Boolean(s) && (n === norm(`${spellName} Area`) || n.startsWith(`${s} (`) || n === s);
}
function newestRegionOf(spellName) {
  const regions = Array.from(globalThis.canvas?.scene?.regions ?? []).filter((r) => regionNamedFor(r.name, spellName) && !r.flags?.[MODULE_ID]?.[REGION_FLAG]);
  return regions.at(-1) ?? null;
}
export function block12Regions(key) {
  return Array.from(globalThis.canvas?.scene?.regions ?? []).filter((r) => r.flags?.[MODULE_ID]?.[REGION_FLAG]?.key === key);
}
async function stampRegion(ctx, key) {
  const region = newestRegionOf(ctx.spell?.name);
  if (!region) return null;
  await region.setFlag(MODULE_ID, REGION_FLAG, {
    key, casterUuid: ctx.actor?.uuid ?? "", dc: int(ctx.saveDC), damageDice: String(ctx.warpMods?.damageDice ?? ""), baseDiceBonus: int(ctx.warpMods?.baseDiceBonus),
    castId: activeCastId(ctx.actor, ctx.spell?.name), spellName: ctx.spell?.name ?? "",
    // THE CAST'S OWN SAVES COUNT FOR THIS ROUND (once a round, Q12-4).
    saved: Object.fromEntries((ctx.saveResults ?? []).map((r) => [r.target?.uuid, roundNow()]).filter(([u]) => u))
  });
  return region;
}
async function inside(region, token) {
  if (!region || !token) return false;
  return Boolean(await h().regionContains(region, tokenCentre(token)));
}
function activeCastId(actor, spellName) {
  const fx = effects(actor).filter((e) => norm(e.name).startsWith(norm(spellName)) && castIdOf(e));
  return castIdOf(fx.at(-1));
}

/** Delete this cast's Boulder Lance marks from every creature carrying one. */
export async function sweepLineMarks(caster, castId) {
  for (const t of tokens()) {
    const ids = effects(t.actor).filter((e) => e?.flags?.[MODULE_ID]?.[R.KEYS.boulderLance] && castIdOf(e) === String(castId)).map((e) => e.id);
    if (ids.length) await writeOn(t.actor, { kind: "deleteEffects", ids });
  }
}

/**
 * The creatures the core marked as caught in this caster's newest Boulder Lance
 * line (its `moduleMark` row, applied to the area's creatures), and that cast's id.
 */
export function lineMarked(caster) {
  const found = [];
  for (const t of tokens()) {
    if (t.actor === caster) continue;
    for (const e of effects(t.actor)) {
      const rec = e?.flags?.[MODULE_ID]?.[R.KEYS.boulderLance];
      if (!rec || e.disabled || (rec.casterUuid && rec.casterUuid !== caster?.uuid)) continue;
      found.push({ token: t, castId: castIdOf(e) || String(rec.castId ?? ""), at: Number(e?._stats?.createdTime ?? 0) });
    }
  }
  // THE NEWEST CAST'S MARKS: an older line's are normally gone, as each cast ends its own.
  const castId = [...found].sort((a, b) => a.at - b.at).map((f) => f.castId).filter(Boolean).at(-1) ?? "";
  return { tokens: found.filter((f) => !castId || f.castId === castId).map((f) => f.token), castId };
}

/* ================================================================== */
/* Boulder Lance                                                         */
/* ================================================================== */

/**
 * The saves in order, nearest first; the first that is not a Critical (or
 * Heroic) takes the damage and stops the stone. One damage roll for all.
 */
export async function resolveBoulderLance(actor, ctx, targets) {
  const me = tokenOf(actor);
  const dc = int(ctx.saveDC);
  if (!targets.length) return card(actor, "Boulder Lance", [line("No creature was targeted in the line: the stone flies its 30 feet and falls (an obstruction struck is the GM's).")]);
  if (!dc) return warn("Boulder Lance: the cast settled with no Save DC; roll the saves by hand.");
  const ordered = R.lanceOrder(targets.map((t) => ({ token: t, feet: me ? int(feetBetween(me, t)) : 0 })));
  const formula = R.withDice(R.BOULDER_DICE, ctx.warpMods?.damageDice);
  const roll = await new Roll(formula).evaluate();
  const lines = [line(`The stone: <strong>${esc(formula)} = ${int(roll.total)} bludgeoning</strong>, basic Reflex at DC ${dc}, nearest first.`)];
  let stoppedAt = -1;
  for (let i = 0; i < ordered.length; i += 1) {
    const target = ordered[i].token.actor;
    const hit = await h().basicSaveHit({ caster: actor, target, save: "reflex", dc, label: "Boulder Lance", amount: int(roll.total), type: R.BOULDER_TYPE, baseDamage: R.grownBase("1d6", ctx.warpMods?.baseDiceBonus) });
    if (R.avoided(hit?.degree)) { lines.push(line(`${esc(target.name)} avoids it completely; the stone flies on.`)); continue; }
    lines.push(line(`${esc(target.name)} is struck: ${hit?.line ?? ""} The stone falls.`));
    stoppedAt = i;
    break;
  }
  const spared = stoppedAt >= 0 ? ordered.slice(stoppedAt + 1).map((o) => o.token.actor.name) : [];
  if (spared.length) lines.push(line(`Beyond it, untouched: ${spared.map(esc).join(", ")}.`));
  return card(actor, "Boulder Lance", lines);
}

/* ================================================================== */
/* Turn-start saves: Dune Current and Silt Vortex                       */
/* ================================================================== */

/** Hooks.on("updateCombat"): a creature beginning its turn in the churning ground or the vortex. */
export async function onCombatTurnB12(combat, change = {}) {
  if (!("turn" in (change ?? {})) && !("round" in (change ?? {}))) return;
  const actor = combat?.combatant?.actor;
  const token = combat?.combatant?.token?.object ?? tokenOf(actor);
  if (!actor || !token || !actor.isOwner || !actsFor(actor)) return;
  for (const key of [R.KEYS.duneCurrent, R.KEYS.siltVortex]) {
    for (const region of block12Regions(key)) {
      if (!(await inside(region, token))) continue;
      const rec = region.flags[MODULE_ID][REGION_FLAG];
      const next = R.saveOnceThisRound(rec.saved, actor.uuid, int(combat.round));
      if (!next) continue;
      await region.setFlag(MODULE_ID, REGION_FLAG, { ...rec, saved: next });
      if (key === R.KEYS.duneCurrent) await duneSave(actor, rec);
      else await siltSave(actor, rec);
    }
  }
}

async function duneSave(actor, rec) {
  const check = await h().rollCheck({ actor, type: "save", subject: "reflex", dc: int(rec.dc), label: `${actor.name} — Reflex Save`, saveSource: "Dune Current", sourceUuid: rec.casterUuid });
  const degree = String(check?.outcome?.degree?.key ?? "failure");
  const rung = R.duneRung(degree);
  const lines = [line(`${esc(actor.name)} begins its turn in the churning ground: Reflex ${int(check?.outcome?.total)} against DC ${int(rec.dc)} — <strong>${esc(degree)}</strong>: it ${esc(rung.text)}.`)];
  if (rung.tags.length) {
    await h().applyConditionTagsTo(actor, rung.tags.map((t) => ({ ...t })), { castId: rec.castId || null, endsAtTurnEndOf: { of: actor.uuid, castTurn: "" } });
  }
  return card(actor, "Dune Current", lines);
}

async function siltSave(actor, rec) {
  const formula = R.withDice(R.SILT_DICE, rec.damageDice);
  const hit = await h().basicSaveHit({ caster: sourceActor(rec.casterUuid), target: actor, save: "fortitude", dc: int(rec.dc), label: "Silt Vortex", formula, type: R.SILT_TYPE, baseDamage: R.grownBase(R.SILT_DICE, rec.baseDiceBonus) });
  const lines = [line(`${esc(actor.name)} begins its turn in the vortex: ${esc(formula)} bludgeoning (basic Fortitude, DC ${int(rec.dc)}). ${hit?.line ?? ""}`)];
  const push = R.siltPushFeet(hit?.degree);
  if (push) lines.push(line(`<strong>Pushed ${push} feet</strong> away from the vortex's centre — move the token.`));
  return card(actor, "Silt Vortex", lines);
}

/* ================================================================== */
/* Graven Clutch's Sustain                                               */
/* ================================================================== */

/** The target still held by this cast: its mark (the core's moduleMark) carries the cast id and DC. */
function clutchedBy(castId) {
  for (const t of tokens()) {
    const markFx = effects(t.actor).find((e) => !e.disabled && e.flags?.[MODULE_ID]?.[R.KEYS.gravenClutch] && castIdOf(e) === castId);
    if (markFx) return { actor: t.actor, mark: markFx, rec: markFx.flags[MODULE_ID][R.KEYS.gravenClutch] };
  }
  return null;
}
const heldConditions = (actor, castId) => effects(actor).filter((e) => castIdOf(e) === castId && Array.from(e.statuses ?? []).some((s) => ["grabbed", "immobilised"].includes(norm(s))));

/** Hooks.on("trgPrimeSpellSustained"). */
export async function onSpellSustainedB12(ctx = {}) {
  const actor = ctx.actor;
  if (!actor?.isOwner) return null;
  const spell = items(actor).find((i) => i.type === "spell" && norm(i.name) === norm(ctx.spellName));
  const key = R.keyOf(spell);
  if (key === R.KEYS.duneCurrent) return card(actor, "Dune Current", [line(`Sustained: the first time this round, you may shift the area up to ${R.DUNE_SHIFT_FEET} feet along connected loose ground within range — drag its Region.`)]);
  if (key === R.KEYS.siltVortex) return card(actor, "Silt Vortex", [line(`Sustained: the first time this round, you may move the vortex up to ${R.SILT_SHIFT_FEET} feet along the ground within range — drag its Region.`)]);
  if (key !== R.KEYS.gravenClutch) return null;
  const castId = String(ctx.castId ?? "");
  const held = clutchedBy(castId);
  if (!held || !heldConditions(held.actor, castId).length) return card(actor, "Graven Clutch", [line("Sustained, but no creature is still held by it: no save is rolled.")]);
  const once = R.saveOnceThisRound(actor.flags?.[MODULE_ID]?.gravenClutchRound ?? {}, castId, roundNow());
  if (!once) return card(actor, "Graven Clutch", [line("Already repeated this round: only the first Sustain each round asks for the save.")]);
  await actor.setFlag(MODULE_ID, "gravenClutchRound", once);
  return repeatClutch(actor, held, castId);
}

async function repeatClutch(caster, held, castId) {
  const target = held.actor;
  const dc = int(held.rec?.dc);
  const check = await h().rollCheck({ actor: target, type: "save", subject: "fortitude", dc, label: `${target.name} — Fortitude Save`, saveSource: "Graven Clutch", sourceUuid: caster.uuid });
  const degree = String(check?.outcome?.degree?.key ?? "failure");
  const rung = R.gravenRung(degree);
  const lines = [line(`${esc(target.name)} strains against the clutch: Fortitude ${int(check?.outcome?.total)} against DC ${dc} — <strong>${esc(degree)}</strong>.`)];
  // THE NEW RESULT REPLACES THE PREVIOUS ONE: this cast's grab comes off first.
  const old = heldConditions(target, castId).map((e) => e.id);
  // On a creature this client does not own, the new grab is laid beside the old through the GM relay; both carry the cast id and end with it.
  if (old.length && target.isOwner) await target.deleteEmbeddedDocuments("ActiveEffect", old);
  if (rung.ends) {
    await h().endSpellOf(caster, castId);
    lines.push(line("It breaks free: the spell ends."));
    return card(caster, "Graven Clutch", lines);
  }
  await h().applyConditionTagsTo(target, rung.tags.map((t) => ({ ...t })), { castId, endsAtTurnEndOf: { of: target.uuid, castTurn: turnKeyNow() } });
  lines.push(line(`${rung.restrained ? "<strong>Immobilised</strong> (the book's \"restrained\", Q12-3)" : "<strong>Grabbed</strong>"} until the end of its next turn or until it Escapes.`));
  if (rung.dice) {
    const dice = R.withDice(rung.dice, held.mark.flags?.[MODULE_ID]?.[CLUTCH_FLAG] ?? "");
    const roll = await new Roll(dice).evaluate();
    const dealt = await h().applyTypedDamage(target, { amount: int(roll.total), type: R.GRAVEN_TYPE, sourceName: "Graven Clutch", sourceUuid: caster.uuid });
    lines.push(line(`${esc(dice)} = ${int(roll.total)} bludgeoning.${dealt?.line ? ` ${dealt.line}` : ""}`));
  }
  return card(caster, "Graven Clutch", lines);
}

/* ================================================================== */
/* Mantle of the Deep: Discharge                                         */
/* ================================================================== */

const dischargeUse = {
  hint: `${R.MANTLE_DISCHARGE_AP} AP, once a casting: every other creature within ${R.MANTLE_FEET} ft rolls a basic Reflex save against 4d6 bludgeoning; prone on a Failure or Fumble.`,
  async use(actor, item) {
    const rec = actor?.flags?.[MODULE_ID]?.[MANTLE_FLAG];
    if (!rec?.dc) return warn("Mantle of the Deep: cast the spell first — the Discharge's Save DC is fixed at the cast.");
    const me = tokenOf(actor);
    if (!me) return warn("Mantle of the Deep: place your token first.");
    if (!(await spendAP(actor, "Mantle of the Deep: Discharge", R.MANTLE_DISCHARGE_AP))) return false;
    const caught = tokens().filter((t) => t.actor !== actor && within(me, t, R.MANTLE_FEET));
    const formula = R.withDice(R.MANTLE_DICE, rec.damageDice);
    const roll = await new Roll(formula).evaluate();
    const lines = [line(`The mantle discharges: <strong>${esc(formula)} = ${int(roll.total)} bludgeoning</strong>, basic Reflex at DC ${int(rec.dc)}, to every other creature within ${R.MANTLE_FEET} feet standing on the ground.`)];
    for (const t of caught) {
      const hit = await h().basicSaveHit({ caster: actor, target: t.actor, save: "reflex", dc: int(rec.dc), label: "Mantle of the Deep", amount: int(roll.total), type: "bludgeoning", baseDamage: R.grownBase("1d6", rec.baseDiceBonus) });
      lines.push(line(String(hit?.line ?? esc(t.actor.name))));
      if (R.failed(hit?.degree)) {
        await h().applyConditionTagsTo(t.actor, [{ key: "prone" }]);
        lines.push(line(`${esc(t.actor.name)} falls <strong>prone</strong>.`));
      }
    }
    if (!caught.length) lines.push(line("No other creature is within 10 feet."));
    lines.push(line("<em>By hand:</em> a creature not standing on earth or stone takes nothing — the GM reverses it. The mantle remains."));
    await actor.update({ [`flags.${MODULE_ID}.-=${MANTLE_FLAG}`]: null });
    if (item?.id && actor.items.get(item.id)) await actor.deleteEmbeddedDocuments("Item", [item.id]);
    return card(actor, "Mantle of the Deep: Discharge", lines);
  }
};

/* ================================================================== */
/* The settled cast                                                      */
/* ================================================================== */

/** Hooks.on("trgPrimeSpellSettled"). */
export async function onSpellSettledB12(ctx = {}) {
  const actor = ctx.actor;
  const key = R.keyOf(ctx.spell);
  if (!key || !Object.values(R.KEYS).includes(key) || !ctx.cast || ctx.refunded || !actor?.isOwner) return;
  const targets = Array.from(globalThis.game?.user?.targets ?? []).filter((t) => t?.actor && t.actor !== actor);
  switch (key) {
    case R.KEYS.boulderLance: {
      // THE LINE IS THE PATH (0.19.0 live test): the core marks every creature its
      // placed line caught (the spell's moduleMark row; an instant area's Region is
      // gone by now). Those are the path; with no line, the creatures you targeted.
      const { tokens: inLine, castId } = lineMarked(actor);
      const out = await resolveBoulderLance(actor, ctx, inLine.length ? inLine : targets);
      // THE MARKS GO ONCE READ: an instant cast has no active entry for endSpellOf to
      // end, so they are deleted here (through the GM relay for a creature this client
      // does not own).
      if (castId) await sweepLineMarks(actor, castId);
      return out;
    }
    case R.KEYS.duneCurrent:
    case R.KEYS.siltVortex: return stampRegion(ctx, key);
    case R.KEYS.gravenClutch: {
      const dice = String(ctx.warpMods?.rungDice?.failure ?? "");
      if (!dice) return;
      for (const r of ctx.saveResults ?? []) {
        const markFx = effects(r.target).filter((e) => e.flags?.[MODULE_ID]?.[R.KEYS.gravenClutch]).at(-1);
        if (markFx) await markFx.setFlag(MODULE_ID, CLUTCH_FLAG, dice);
      }
      return;
    }
    case R.KEYS.mantleOfTheDeep:
      return actor.setFlag(MODULE_ID, MANTLE_FLAG, { dc: int(ctx.saveDC), damageDice: String(ctx.warpMods?.damageDice ?? ""), baseDiceBonus: int(ctx.warpMods?.baseDiceBonus), castId: activeCastId(actor, ctx.spell?.name) });
    case R.KEYS.deepListening: {
      // THE CORE GRANTS THE SENSE (its `sense` row: tertiary, Wisdom-based);
      // a range option adds 15 feet to it as the core's declared sense bonus.
      const feet = R.deepListeningBonusFeet(ctx.warpMods?.bonusValue);
      const granted = items(actor).filter((i) => i.type === "ability" && norm(i.name) === norm(`${ctx.spell?.name} ${R.DEEP_LISTENING_SENSE}`)).at(-1);
      if (granted && feet) await granted.setFlag(SYSTEM_ID, "senseRangeBonus", { sense: granted.name, feet });
      return card(actor, "Deep Listening", [line(`You hear the ground: <strong>Tremorsense</strong> as a tertiary sense (its range from your Wisdom${feet ? `, +${feet} feet` : ""}), while you touch it.`)]);
    }
    default: return;
  }
}

/* ================================================================== */
/* Registration                                                          */
/* ================================================================== */

export function registerBlock12(api, moduleId) {
  api.registerFeatAutomation?.(R.MANTLE_DISCHARGE_ABILITY, dischargeUse, moduleId);
}

/** For the harness. */
export const USES_B12 = Object.freeze({ dischargeUse });
