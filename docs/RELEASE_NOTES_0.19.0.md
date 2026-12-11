# Eldritch Arts 0.19.0: book v1.8 (Block 12)

11 December 2026. **Previous version: 0.18.3.** Every existing document keeps its id.

## What you need

- **TRG Prime 3.694.0** or later; verified on **3.721.42**.
- On a core older than 3.721.11, the Warp? dialog does not stop at the printed "once only" and "(maximum …)" limits; everything else works.
- No core change is needed.

## The book

`tools/content/book-text.json` is re-cut from *Eldritch Arts* v1.8.
- Everything the module was built from (v1.6) reads the same.
- Only the `eaBookLine` page reference on 233 documents moved.
- v1.8 also prints the Feat Additions. They were built in 0.18.0, and v1.8 changes no rule in them.

## The twelve spells

All twelve are EARTH spells and uncommon. The audit, `docs/ELDRITCH_ARTS_BLOCK12_AUDIT.md` §3, lists what each one does.

- **Boulder Lance (B).** The creatures inside the placed line are its path (or those you target, with no line).
  - Target the creatures in the line. Once cast, the stone is rolled once.
  - Each creature saves in turn, nearest you first. A Critical lets the stone pass; the first creature that doesn't roll one is struck, and the stone falls.
- **Fault Pulse (B).**
  - Basic Reflex against 1d6 bludgeoning; a Failure or Fumble also knocks the creature prone.
  - The ground is difficult terrain until your next turn.
- **Silt Vortex (B).**
  - Basic Fortitude at the cast, and again when a creature starts its turn inside (once a round).
  - The cloud conceals.
  - The card names the push. On a Sustain, the card reminds you to move the vortex.
- **Dune Current (B).**
  - Difficult terrain. A Reflex save at the cast, and again when a creature starts its turn inside (once a round).
  - Failure: immobilised. Fumble: immobilised and prone.
  - On a Sustain, the card reminds you to shift the area.
- **Graven Clutch (B).**
  - Fortitude: grabbed (a Fumble immobilised instead), with 2d6 damage on a Failure or Fumble.
  - Your first Sustain each round re-rolls the save; a Success ends the spell.
- **Mantle of the Deep (B).**
  - Physical resistance (adamantine) and Burrow 10.
  - The **Discharge** ability: once, 2 AP, a basic Reflex save against 4d6 for everyone within 10 feet, who fall prone on a Failure or Fumble.
- **Monolith Ascendant (C).** The saves and their prone and damage. You place the pillars and lift creatures yourself.
- **Deep Listening (B).** Tremorsense as a tertiary sense, its range Wisdom-based, +15 ft for each range option.
- **Soilwright, Understone Seal, Landwright, Mend the Land (D).** Cards only.

## Graham's rulings (11 December 2026)

- **Q12-1** (Boulder Lance from you), **Q12-4**, **Q12-5** and **Q12-7:** confirmed as built.
- **Q12-2 Deep Listening:** Tremorsense as a **tertiary, Wisdom-based** sense (the printed 30 ft removed). It is now the core's granted sense, shown in Senses; each range option adds 15 ft.
- **Q12-3 Graven Clutch:** a Fumble is **Immobilised**, not restrained or grabbed.
- **Q12-6 Base Damage:** correct as printed. Base Damage is the die for criticals and metamagic, not the damage, as built.

## Checked

- Every verify suite passes on TRG Prime 3.721.42, the book checks included, against v1.8.
- **Mutation suites:** `mutate-block12` 52/52 and `mutate-book-extract` 24/24.
- **Not yet live-tested in Foundry.** Install and test it in the Test world on request.

## With TRG Prime 3.721.43 (R-0104)

Graham ruled Intensified Spell: one base die per +4 PP, which criticals multiply. When the core's settled cast reports Intensified's dice (`warpMods.baseDiceBonus`), Boulder Lance, Silt Vortex's turn-start save and Mantle of the Deep's Discharge pass the grown base (2d6, 3d6, …) to their criticals. On an older core the printed 1d6 stands. Empower is not offered on any of the twelve that has a damage warp.
