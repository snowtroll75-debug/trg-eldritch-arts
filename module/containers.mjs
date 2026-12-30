/**
 * This book's containers (TRG Prime 3.721.132, R-0210; Graham, 30 December
 * 2026). What each holds, by name, as registerContainer takes it: see the top
 * of the core's module/containers.mjs. An older core has no such call, and
 * they are plain gear there.
 */
export const CONTAINERS = Object.freeze({
  "Crystal Phials": { lbs: null, only: { label: "liquids and components", types: ["consumable", "gear"], size: "tiny" } },
  // "quickly access ritual trinkets as a 0 AP action"
  "Talisman Pouch": { lbs: null, only: { label: "Tiny items", size: "tiny" }, quick: true },
  "Leyline Satchel": { lbs: 25 },
  // "one small non-weapon item (such as a potion or scroll), which can be drawn as a Free action (0 AP)"
  "Camel Pouch": { takes: [{ label: "Small item that is not a weapon", count: 1, types: ["gear", "consumable", "ammunition"], size: "small" }], quick: true }
});

export function registerContainers(api, moduleId) {
  for (const [name, spec] of Object.entries(CONTAINERS)) api.registerContainer?.(name, spec, moduleId);
}
