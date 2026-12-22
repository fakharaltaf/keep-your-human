import assert from 'node:assert/strict';
import { findPath, type NavMap } from './nav.ts';

const map: NavMap = {
  floors: [
    { y: 100, x0: -100, x1: 100, walls: [{ x: 0, door: false }] },
    { y: 0, x0: -100, x1: 100, walls: [] },
  ],
  stairs: [{ a: { floor: 0, x: -80 }, b: { floor: 1, x: -60 } }],
};

// same segment: straight walk
assert.deepEqual(findPath(map, { floor: 0, x: -90 }, { floor: 0, x: -10 }), [{ floor: 0, x: -10 }]);
// upstairs via the stair
assert.deepEqual(findPath(map, { floor: 0, x: -50 }, { floor: 1, x: 50 }), [
  { floor: 0, x: -80 }, { floor: 1, x: -60 }, { floor: 1, x: 50 },
]);
// right half is walled off with no door and no stair
assert.equal(findPath(map, { floor: 0, x: -50 }, { floor: 0, x: 50 }), null);
// add a door: reachable
map.floors[0].walls[0].door = true;
assert.deepEqual(findPath(map, { floor: 0, x: -50 }, { floor: 0, x: 50 }), [{ floor: 0, x: 50 }]);
// targets outside the floor are clamped, never through the glass
assert.deepEqual(findPath(map, { floor: 0, x: 0 }, { floor: 0, x: 999 }), [{ floor: 0, x: 100 }]);
console.log('nav ok');
// gated stairs block toddlers but not adults
map.stairs[0].gated = true;
assert.equal(findPath(map, { floor: 0, x: -50 }, { floor: 1, x: 50 }, { avoidGates: true }), null);
assert.ok(findPath(map, { floor: 0, x: -50 }, { floor: 1, x: 50 }));
console.log('nav gates ok');
