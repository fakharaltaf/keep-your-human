// All tuning numbers live here. World units: a tank's inside is ~300 wide, an adult human is ~47 tall.
export const TANK = { left: -165, right: 165, top: -150, floorY: 104, backY: 94, frontY: 114, baseH: 24, inset: 16, innerTop: -140 };
export const UPPER = { walk: -18, back: -28, front: -8, under: 0 }; // upper floor slab (built in chapter 7)
export const WALK = { x0: TANK.left + TANK.inset + 6, x1: TANK.right - TANK.inset - 6 };
export const SLOTS = { A: [-149, -50], B: [-50, 50], C: [50, 149] } as const;
export const STAIRS = { x0: -40, x1: 42 };
export const SLOT_X = 430; // distance between neighbouring tanks on the shelf
export const ROOM = { left: -6200, right: 6200, top: -760, bottom: 720 };
export const VIEW = { w: 380, h: 620, cy: 10 }; // world area the default camera must fit (portrait 9:16)
export const PHYS = { gravity: 1500, throwMax: 1100, wallBounce: 0.45 };
export const HUMAN = { height: 47, collar: 34, walkSpeed: 46, annoyPokes: 4 };
export const INPUT = { dragPx: 8, tapMs: 400, doubleTapMs: 320 };
export const CAMERA = { minZoom: 0.25, maxZoom: 4, ease: 6 };

export const DAY = { length: 90, light: 60 }; // one game day = 90 s: 60 s of day, 30 s of night
export const DRAIN = { food: 35, sleep: 40, hygiene: 25, company: 20, fitness: 15 }; // per game day
export const STORY_NEED_FLOOR = 45; // in the story, needs never fall below this
export const HEALTH = { lowLine: 25, dropPerDay: 30, recoverPerDay: 15 };
export const TRUST = { start: 50, firstTry: 10, laterTry: 5, wrong: 4, restart: 40 };
export const STARE_SECONDS = 6;
export const MAX_ITEMS_PER_TANK = 40;
export const ENDLESS = { maxTanks: 6, eventEveryDays: [2, 3], starsPerHappyDay: 3, collectibleChance: 0.18 };
