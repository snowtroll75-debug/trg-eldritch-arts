# Eldritch Arts — Block 12 audit: book v1.8 (0.19.0)

11 December 2026. Graham supplied *TRG Prime Eldritch Arts* **v1.8** (`TRG_Prime_Eldritch_Arts_1_8.docx`) and asked: "Yes please build Eldritch Arts 1.8". Built on Eldritch Arts **0.18.3** (the GitHub source, `main` 761cec5) and TRG Prime **3.721.42**. No core change is needed or made.

## 1. What v1.8 changes

The module's cut of the book (`tools/content/book-text.json`) was re-made from v1.8 and compared with the v1.6 cut, field by field and line by line:

- **Every entry the module was built from is unchanged.** Races, heritages, backgrounds, actions, the 74 racial, 23 archetype and 97 class feats, general feats, gear, the 87 Grimoire spells, the 41 specialist spells, Chapter 7's tables, the relics and the 34 sidebars read the same. Only their line numbers moved, and with them each document's `eaBookLine` flag (a page reference).
- **New in v1.8:**
  - **Twelve Grimoire spells**, all EARTH: Boulder Lance, Deep Listening, Dune Current, Fault Pulse, Graven Clutch, Landwright, Mantle of the Deep, Mend the Land, Monolith Ascendant, Silt Vortex, Soilwright, Understone Seal. **Built here** (§3).
  - **The Feat Additions** are now printed in the book: four Ascendan racial feats, ten Artificer and three Runemage class feats, and Quick Swap. **Already built** in Block 11 (0.18.0) from Graham's insertion document; §2 compares the two.
  - **The Mechanised Assistant's companion profile** as a sidebar, and **the Prepared trait** in the Appendix. Both already built in Block 11.
  - The Table of Contents.

### The cut

v1.8 prints three things the v1.6 cutter did not expect. `extract-book.mjs` now reads them:

- **Plain traits lines.** The new feats print their traits unbolded ("ARTIFICER PREPARED"), which read as the next feat's heading. A plain line straight after a heading is the entry's traits when every word is one the book prints as a trait, or when the flavour or first field follows it ("ARTIFICER" is never bold).
- **Unbolded second fields.** "**Range** 60 feet; Area 15-foot radius". A known label after "; " is read as its own field.
- **Mechanised Assistant's sub-headings** (PROGRESSION, IF DESTROYED) belong to the feat.

`verify-book-extract` (66 checks) and `mutate-book-extract` (24 mutations, four of them for these readings) pass against the v1.8 source. `verify-block10b`'s re-cut passes. The line numbers the checks pin are v1.8's.

## 2. The Feat Additions, v1.8 against the insertion document

| Feat | v1.8 differs by | Built |
|---|---|---|
| All 13 Artificer and Runemage feats | the traits line drops CLASS ("ARTIFICER", not "ARTIFICER CLASS") | Unchanged: the trait the core gates on is ARTIFICER / RUNEMAGE either way. |
| Flash of Insight | "within **30 feet**" | Already 30 ft (Graham's A11-4). |
| Emergency Contraption | a comma; "+2-item bonus" | Unchanged. The hyphen is a typo (m-v18-1). |
| Arcane Preparation, Heritage of the First Weave | "+2-circumstance bonus"; "Be aware that …" | Unchanged. Hyphen typos (m-v18-1). |
| Mechanised Assistant | its profile moved to a sidebar; Scout Optics prints **Survival** | Already Survival (Graham's A11-8). |
| Ley Resonance, Perfected Arcane Memory, the rest | nothing | — |

**No rule changed.** The cards keep the insertion document's wording, which Graham's Block 11 rulings were given against.

## 3. The twelve spells

Each is built as Blocks 7 and 8 built theirs. The card is the book's text, then one paragraph opening with the grade, and the data uses only effect kinds the core reads. What is not data is `module/block12-automations.mjs`. Every spell is uncommon (m84).

| Spell | PP | Grade | What TRG Prime does | By hand |
|---|---|---|---|---|
| **Soilwright** (cantrip) | 0 | D | Card; the CL 4 step is recorded. | Everything: moving soil; a roughened square is a difficult-terrain Region drawn by hand. |
| **Boulder Lance** | 2 | B | Target the creatures in the line. Once the cast settles: one 3d6 bludgeoning roll (+1d6 a warp, 3 at most); each target saves in turn, nearest first, basic Reflex at the cast's Save DC. A Critical (or Heroic) lets the stone pass; the first other result takes the damage and stops it. | The stone, its weight, an obstruction and its Hardness. |
| **Fault Pulse** | 2 | B | Basic Reflex against 1d6 bludgeoning for every other creature in the emanation; prone on a Failure or Fumble; difficult terrain until the start of your next turn; +1d6; +5 ft to 20. | Earth-or-stone footing; your own exemption from the terrain. |
| **Silt Vortex** | 4 | B | Basic Fortitude against 1d6 bludgeoning at the cast and when a creature starts its turn inside (once a round); the cloud conceals (a zone); +1d6 (3d6 at most); 10 ft once. | The push (5 ft, 10 on a Fumble) from the centre; moving the vortex 15 ft on Sustain (the card reminds). |
| **Monolith Ascendant** | 12 | C | Reflex for each creature in a chosen square: prone on a Failure, prone and 2d6 on a Fumble. The card gives the pillar's numbers. | The pillars, lifting (elevation), a Success's free step, the warps' pillars and height. |
| **Dune Current** | 6 | B | The radius is difficult terrain; Reflex at the cast and when a creature starts its turn inside (once a round): Failure immobilised to the end of its turn, Fumble also prone; +5 ft radius (25 at most). | The 5-ft move on Partial to Fumble; a Critical's terrain freedom; the 10-ft shift on Sustain (the card reminds). |
| **Graven Clutch** | 4 | B | Fortitude: Partial grabbed to the end of its next turn, Failure also 2d6, Fumble **immobilised** instead (the book's "restrained", Q12-3) and 2d6. The first Sustain each round, while it is still held, rolls again; the new result replaces the old, and a Success or better ends the spell. +1d6 to Failure and Fumble a warp. | Its size (Huge with +4 PP) and ground contact; ending it when it leaves the space. |
| **Mantle of the Deep** | 14 | B | Physical resistance (adamantine); Burrow 10 (+5 a warp, 20 at most); the **Discharge** ability for the cast. Its Use (2 AP) asks every other creature within 10 ft for a basic Reflex save against 4d6 (+1d6 a warp), prone on a Failure or Fumble; once, and the mantle stays. | Earth-only terrain, breath, the ejection's damage. |
| **Deep Listening** | 4 | B | The core's granted sense: **Tremorsense as a tertiary sense**, its range Wisdom-based (30 ft + 5 per Wisdom), shown in Senses; +15 ft a range option (twice at most); 1 hour with the option. | Touching the ground; what it cannot reveal. |
| **Understone Seal** | 4 | D | Card with the printed Fortitude ladder; area and hour warps. | Everything: burrowing is below the map. |
| **Landwright** | 12 | D | Card; up to twelve cubes. | The earthworks. |
| **Mend the Land** | 14 | D | Card; radius to 50 ft. | The repair; deleting the terrain Regions it removes. |

The "(maximum …)" and "once only" caps are the core's per-option `maxTimes`, so the Warp? dialog stops at the printed limit.

## 4. Graham's answers (11 December 2026)

| # | Question | Answer | Built (0.19.0) |
|---|---|---|---|
| **Q12-1** | Boulder Lance: "starting with the closest to its point of origin", and TRG Prime cannot place the stone. | "Fine" | Nearest **you** first. |
| **Q12-2** | Deep Listening: "Tremorsense (30 feet) as a secondary sense". TRG Prime derives sense ranges from Wisdom. | "removed the 30 ft should be tertiary and wisdom based" | **Tertiary, Wisdom-based:** the core's `sense` row, as Detect Life. A range option adds 15 ft to it (the core's `senseRangeBonus`), twice at most. The effect-only version is gone. |
| **Q12-3** | Graven Clutch: "restrained instead of grabbed"; there is no Restrained condition. | "Should be immobilised and not restrained" | A Fumble lays **Immobilised**, not Grabbed, at the cast and on a Sustain's repeat. |
| **Q12-4** | Do the cast's own saves count as that round's save? | "Correct" | As built. |
| **Q12-5** | Is the discharge a granted ability, used once? | "Correct" | As built. |
| **Q12-6** | The Base Damage line beside larger damage. | "Base damage is usually a single die … the base damage is what is applied to critical and metamagic" (Fireball: Base Damage 1d6, 6d6 printed; Minor 7d6, Serious 8d6, Deadly 9d6) | **As built:** the printed damage is rolled; the Base Damage die is what a critical adds (Boulder Lance, Silt Vortex and the Discharge pass it to the core's basic save). |
| **Q12-7** | Fault Pulse: you ignore your own terrain. | "Correct" | As built. |

### Q12-6, located (book v1.8, `ea.md` lines)

Every Grimoire spell prints a **Base Damage** line. TRG Prime uses that die for a critical's extra damage and for per-die bonuses, not as the spell's damage. Four of the new spells print a Base Damage that differs from the damage their text deals:

| Spell | Base Damage printed | Damage in the text |
|---|---|---|
| Boulder Lance | L6610: "**Base Damage** 1d6" | L6616: "a Basic Reflex saving throw against **3d6** bludgeoning damage" |
| Graven Clutch | L7374: "**Saving Throw** Fortitude; Base Damage 1d6" | L7388 and L7390: Failure and Fumble "**2d6** bludgeoning" |
| Mantle of the Deep | L7534: "**Saving Throw** Basic Reflex (see text); Base Damage 1d6" | L7542: the discharge's "**4d6** bludgeoning"; L7544: "**2d6** … for every 5 feet moved" |
| Monolith Ascendant | L7698: "**Saving Throw** Reflex; Base Damage 1d6" | L7712: Fumble "**2d6** bludgeoning" |

Fault Pulse (L7238 against L7244) and Silt Vortex (L8108 against L8114) print 1d6 for both, so they agree.

**Answered (11 December):** the lines are correct as printed. The damage is the text's; Base Damage is the die for criticals and metamagic.

**Book notes (no rule):**
- **m-v18-1:** "+2-item bonus" (Emergency Contraption), "+2-circumstance bonus" (Arcane Preparation, Heritage of the First Weave): a stray hyphen.
- **m-v18-2:** Dune Current, Graven Clutch, Landwright, Mend the Land, Monolith Ascendant, Silt Vortex, Soilwright and Understone Seal print their second field unbolded after a semicolon. The cut reads it (§1).
- **m-v18-3:** the new feats print their traits unbolded.

## 5. The harness

- **`verify-block12`: 194 checks.** The spells against the book; the data through the core's own readers (effect kinds handled, `warpMaxTimes`, `aggregateWarpSelection`, module marks, the granted ability); the pure rules; the Foundry side with fakes (Boulder Lance's order and stop, the turn-start saves once a round, Graven Clutch's Sustain, the Discharge, the settled records); the wiring.
- **`mutate-block12`: 46 mutations**, all caught.
- **Re-pinned for 0.19.0:**
  - the manifest version (eleven suites);
  - the spells pack's size (142, including Block 12's 12);
  - the uncommon and object-target lists;
  - Block 1's automation list, which now has the Discharge.
- **`verify-block11` A13:** compares the five Runemage feats apart from `eaBookLine`, the page reference v1.8 moved.
