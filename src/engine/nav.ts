// Side-view navigation: floors are horizontal walk lines, split by walls.
// A wall with a door can be walked through; stairs join two floors. Gated stairs stop toddlers.
export interface Wall { x: number; door: boolean }
export interface Floor { y: number; x0: number; x1: number; walls: Wall[] }
export interface Spot { floor: number; x: number }
export interface Stair { a: Spot; b: Spot; gated?: boolean }
export interface NavMap { floors: Floor[]; stairs: Stair[] }

const segment = (f: Floor, x: number) => f.walls.filter((w) => !w.door && w.x < x).length;
const key = (s: Spot, map: NavMap) => `${s.floor}:${segment(map.floors[s.floor], s.x)}`;

export function clampSpot(map: NavMap, s: Spot): Spot {
  const floor = Math.min(map.floors.length - 1, Math.max(0, s.floor));
  const f = map.floors[floor];
  return { floor, x: Math.min(f.x1, Math.max(f.x0, s.x)) };
}

/** Waypoints from `from` to `to` (inclusive of `to`), or null if walls or gates make it unreachable. */
export function findPath(map: NavMap, from: Spot, to: Spot, opts: { avoidGates?: boolean } = {}): Spot[] | null {
  from = clampSpot(map, from);
  to = clampSpot(map, to);
  const goal = key(to, map);
  const prev = new Map<string, { k: string; enter: Spot; exit: Spot } | null>([[key(from, map), null]]);
  const queue = [key(from, map)];
  while (queue.length) {
    const k = queue.shift()!;
    if (k === goal) break;
    for (const s of map.stairs) {
      if (opts.avoidGates && s.gated) continue;
      for (const [p, q] of [[s.a, s.b], [s.b, s.a]] as const) {
        if (key(p, map) !== k) continue;
        const nk = key(q, map);
        if (!prev.has(nk)) { prev.set(nk, { k, enter: p, exit: q }); queue.push(nk); }
      }
    }
  }
  if (!prev.has(goal)) return null;
  const out: Spot[] = [to];
  for (let step = prev.get(goal); step; step = prev.get(step.k)) out.unshift(step.enter, step.exit);
  return out;
}
