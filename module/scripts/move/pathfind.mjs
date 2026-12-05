// Path search on a square grid (A*, eight neighbours), pure: the world is described by the caller's functions.
// Ported from DAS · Core (same author, MIT). Foundry V14 has no pathfinder of its own:
// `Token#findMovementPath` returns the straight line, cut at the first wall.

const key = c => `${c.i},${c.j}`;
const NEIGHBOURS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];

/** Chebyshev distance between two cells: the number of eight-neighbour steps. */
export const cellDistance = (a, b) => Math.max(Math.abs(a.i - b.i), Math.abs(a.j - b.j));

/** Minimal binary heap on the priority `f`. */
class Heap {
  #items = [];
  get size() { return this.#items.length; }
  push(item) {
    const a = this.#items;
    a.push(item);
    let n = a.length - 1;
    while ( n > 0 ) {
      const p = (n - 1) >> 1;
      if ( a[p].f <= a[n].f ) break;
      [a[p], a[n]] = [a[n], a[p]];
      n = p;
    }
  }
  pop() {
    const a = this.#items;
    const top = a[0];
    const last = a.pop();
    if ( a.length ) {
      a[0] = last;
      let n = 0;
      for ( ;; ) {
        const l = (2 * n) + 1, r = l + 1;
        let m = n;
        if ( (l < a.length) && (a[l].f < a[m].f) ) m = l;
        if ( (r < a.length) && (a[r].f < a[m].f) ) m = r;
        if ( m === n ) break;
        [a[m], a[n]] = [a[n], a[m]];
        n = m;
      }
    }
    return top;
  }
}

/**
 * @param {object} query
 * @param {{i: number, j: number}} query.start
 * @param {{i: number, j: number}} query.goal
 * @param {(from, to) => boolean} query.canStep   May one step from `from` to its neighbour `to`? (walls)
 * @param {number} [query.maxNodes]               Safety net: number of cells explored.
 * @returns {{i: number, j: number}[]|null}       The path, start included, or null.
 */
export function findPath({ start, goal, canStep, maxNodes = 6000 }) {
  if ( key(start) === key(goal) ) return [{ ...start }];
  const open = new Heap();
  const best = new Map([[key(start), 0]]);
  const parent = new Map();
  open.push({ cell: start, g: 0, f: cellDistance(start, goal) });
  let explored = 0;
  while ( open.size ) {
    const { cell, g } = open.pop();
    const k = key(cell);
    if ( g > (best.get(k) ?? Infinity) ) continue;   // stale entry
    if ( k === key(goal) ) {
      const path = [cell];
      for ( let p = parent.get(k); p; p = parent.get(key(p)) ) path.unshift(p);
      return path;
    }
    if ( ++explored > maxNodes ) return null;
    for ( const [di, dj] of NEIGHBOURS ) {
      const next = { i: cell.i + di, j: cell.j + dj };
      // A diagonal costs a hair more: at equal cost the straighter path wins.
      const ng = g + 1 + ((di && dj) ? 0.001 : 0);
      const nk = key(next);
      if ( ng >= (best.get(nk) ?? Infinity) ) continue;   // cannot be beaten: spare the wall test
      if ( !canStep(cell, next) ) continue;
      best.set(nk, ng);
      parent.set(nk, cell);
      open.push({ cell: next, g: ng, f: ng + cellDistance(next, goal) });
    }
  }
  return null;
}

/** Drop aligned intermediate cells: only the start, the turns and the end remain. */
export function turningPoints(path) {
  if ( path.length <= 2 ) return path.slice();
  const out = [path[0]];
  for ( let n = 1; n < path.length - 1; n++ ) {
    const a = path[n - 1], b = path[n], c = path[n + 1];
    if ( ((b.i - a.i) !== (c.i - b.i)) || ((b.j - a.j) !== (c.j - b.j)) ) out.push(b);
  }
  out.push(path.at(-1));
  return out;
}
