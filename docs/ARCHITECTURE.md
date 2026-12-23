# Keep Your Human: architecture notes

These notes are the map for whoever continues the build. Game data lives in `src/data`, engine code in `src/engine`, HTML UI in `src/ui`, and code-drawn art in `src/art`.

## Art
- Items and emotes are OpenMoji SVGs (CC BY-SA 4.0). Items OpenMoji lacks are hand-written SVGs in `art/custom/*.svg`, drawn in the same style (72×72 viewBox, 2px black outline, OpenMoji palette). `scripts/make-custom-art.py` generates them.
- `src/data/sprites.json` maps a sprite name to an OpenMoji hex code or `custom:<file>`. Run `npm run sprites` to crop them into `public/sprites/`.
- Humans are Kenney's Toon Characters (CC0): body parts imported with a baked black outline (`scripts/import-kenney.mjs` → `public/chars/`) and mounted on our pose skeleton in `art/rig.ts` (`drawFigure`), so every act/pose still works. `art/humanArt.ts` keeps the Pose/Face types (and the old vector human, unused). The alien hand, alien face, tank, house rooms and alien bedroom are drawn in code with the palette in `art/palette.ts`.

## World
- World units: a tank's inside is about 300 wide and 250 tall. An adult human is 47 tall.
- Tanks sit on one long shelf at `slot * SLOT_X`. New tanks take `game.freeSlot()`, the nearest free slot on either side:
  - Slot 0 is home.
  - Slot 1 is the friend's tank (ch12). In ch28 it is replaced by the child's own tank.
  - Slots 2–4 are the neighbourhood (ch13).
  - Slot -1 is the garden and -2 the practice road (Part 2).
  - Generations and endless tanks take the nearest free slot (never -1 or -2).
- A house has a ground floor (y=104) and an upper floor (y=-18, built in ch7), each with three room slots:
  - Ground: kitchen (A), living room with the stairs (B), bedroom (C).
  - Upper: bathroom (A), closet (B), nursery (C).
- Walls with doors are at x=±50. See `art/house.ts` and `engine/nav.ts` (gated stairs stop toddlers).

## Systems
- `engine/state.ts` defines the save schema and migrations: v1 toy → v2 Part 1 → v3 Part 2. A finished Part 1 save goes straight to chapter 15. Tested in `state.test.ts`.
- `engine/game.ts` holds world, camera, input, carry/throw, time of day, the stare rule, the HUD feed and saving. Story code takes over input through `game.hooks`. Mini-games take all input through `game.modal`.
- `engine/human.ts` + `engine/acts.ts` cover the state machine (idle, walk, act, held, fall) and the act library: idles per stage, reactions, symptoms, and item uses. Scripts can await `perform()` and `walkTo()`.
- `engine/needs.ts` holds the needs simulation. Drain rates are in `data/config.ts`; only introduced needs drain. In the story, needs can't drop below 45; in endless free time they are unclamped.
- `engine/story/runner.ts` is the chapter loop and the generic puzzle: symptom, clues, wrong items with gags, right items, fact card, side effect, free time and "1 week", Trust, return-to-store, birthdays.
  - Chapter data is in `data/chapters1.ts`, `data/chapters2.ts` and `data/generations.ts`.
  - Per-chapter scene code is in `engine/story/scripts1.ts`, `scripts2.ts` and `generations.ts`.
- `engine/gags.ts` plays data-driven gags (item motions + reactions) plus hand-made ones (hamster wheel, freezer…).
- `engine/minigames/*` holds the overlay mini-games: plate, treadmill rhythm, germs, bottle, toilet-roll tube, coin, dog walk, car, birthday candles. Each has a Skip button.
- `engine/endless.ts` covers events, Stars, collectibles, the secret scene, the shop and the family tree. The power system loop is in `main.ts`.
- `engine/music.ts` makes procedural music. Layers follow the room count; modes are baby, teen, quiet and final.
- `?debug` shows the debug menu (`ui/debug.ts`, `engine/debugPrep.ts` builds a save for any chapter) and runs the data check (`data/validate.ts`).

## Tests
- `npm test`: navigation and save migration.
- `scripts/smoke.mjs`: chapter 1 with real mouse input, plus reload.
- `scripts/interactive.mjs`: chapters with special mechanics (3, 4, 6, 17, 19, 20, 26, 28) with real input.
- `scripts/playthrough.mjs`: the whole game at high speed (`?auto`). Every wrong item is tried while Trust allows. It fails on any console error.
