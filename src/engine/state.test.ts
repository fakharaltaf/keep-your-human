import assert from 'node:assert/strict';
import { migrate, newSave } from './state.ts';

// garbage
assert.equal(migrate(null), null);
assert.equal(migrate({ v: 99 }), null);
assert.equal(migrate('x'), null);

// v1 toy save: items survive as toys, story not started
const v1 = migrate({ v: 1, items: [{ id: 'chair', x: 20 }, { id: 'bed', x: 'bad' }], human: { x: 3 } })!;
assert.equal(v1.v, 3);
assert.equal(v1.started, false);
assert.deepEqual(v1.tanks[0].items, [{ id: 'chair', x: 20, floor: 0 }]);

// v2 mid Part 1 save: keeps chapter, gains Part 2 fields
const mid = { ...newSave(), v: 2, chapter: 7, phase: 'free', started: true, trust: 66 } as Record<string, unknown>;
delete mid.independence; delete mid.power;
const m = migrate(mid)!;
assert.equal(m.chapter, 7);
assert.equal(m.trust, 66);
assert.equal(m.independence, 0);
assert.equal(m.power.on, true);
assert.equal(m.part2Unlocked, false);

// v2 finished Part 1 save: goes to chapter 15, nothing lost
const done = { ...newSave(), v: 2, chapter: 14, phase: 'free', started: true, part1Done: true, endless: true, stars: 120,
  humans: [{ id: 'h1', name: 'Bob', look: { skin: 1, hair: 2, shirt: 3, pants: 4, shoe: 5, hairStyle: 'short' }, stage: 'adult', age: 30, needs: {}, tank: 0, x: 10, floor: 0, traits: [], role: 'main', outfit: 'basic', gen: 1 }],
  manual: { facts: ['a', 'b'], mistakes: ['c'] } } as Record<string, unknown>;
const d = migrate(done)!;
assert.equal(d.chapter, 15);
assert.equal(d.phase, 'intro');
assert.equal(d.part2Unlocked, true);
assert.equal(d.stars, 120);
assert.equal(d.humans[0].name, 'Bob');
assert.equal(d.humans[0].needs.food, 80);
assert.deepEqual(d.manual.facts, ['a', 'b']);

// clamps
const c = migrate({ ...newSave(), trust: 999, chapter: -4, tanks: [] })!;
assert.equal(c.trust, 100);
assert.equal(c.chapter, 1);
assert.equal(c.tanks[0].slot, 0);
console.log('state ok');
