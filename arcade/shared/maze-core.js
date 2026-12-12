/* Rescue Run — maze rules with no drawing, so they can be tested in Node.
   Grid cells: 0 = path, 1 = hedge/fence. */
(function (root, factory) {
  const MZ = factory();
  if (typeof module === 'object' && module.exports) module.exports = MZ;
  else root.MZ = MZ;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MZ = {};
  MZ.DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  MZ.DIR_NAMES = ['up', 'right', 'down', 'left'];

  /* Carve a maze of cw × ch rooms (grid is 2cw+1 × 2ch+1), then knock out some dead ends
     (braid 0..1) so there are loops: chases are fairer when you can run around a block. */
  MZ.generate = function (cw, ch, rnd, braid) {
    const W = cw * 2 + 1, H = ch * 2 + 1, g = [];
    for (let y = 0; y < H; y++) g.push(new Array(W).fill(1));
    const seen = new Set(), stack = [[0, 0]];
    seen.add('0,0'); g[1][1] = 0;
    while (stack.length) {
      const [x, y] = stack[stack.length - 1];
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
        const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen.has(nx + ',' + ny);
      });
      if (!opts.length) { stack.pop(); continue; }
      const [dx, dy] = opts[Math.floor(rnd() * opts.length)];
      const nx = x + dx, ny = y + dy;
      g[y * 2 + 1 + dy][x * 2 + 1 + dx] = 0; g[ny * 2 + 1][nx * 2 + 1] = 0;
      seen.add(nx + ',' + ny); stack.push([nx, ny]);
    }
    braid = braid == null ? 0.5 : braid;
    for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) {
      if (MZ.exits(g, x, y).length !== 1 || rnd() > braid) continue;
      const walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
        const wx = x + dx, wy = y + dy, bx = x + dx * 2, by = y + dy * 2;
        return g[wy][wx] === 1 && bx > 0 && by > 0 && bx < W - 1 && by < H - 1;
      });
      if (walls.length) { const [dx, dy] = walls[Math.floor(rnd() * walls.length)]; g[y + dy][x + dx] = 0; }
    }
    return g;
  };
  MZ.open = (g, x, y) => y >= 0 && y < g.length && x >= 0 && x < g[0].length && g[y][x] === 0;
  MZ.exits = (g, x, y) => MZ.DIR_NAMES.filter(d => MZ.open(g, x + MZ.DIRS[d][0], y + MZ.DIRS[d][1]));
  MZ.floor = g => { const out = []; g.forEach((r, y) => r.forEach((v, x) => { if (!v) out.push([x, y]); })); return out; };

  /* Steps from (x, y) to every reachable cell */
  MZ.distances = function (g, x, y) {
    const H = g.length, W = g[0].length, dist = new Int32Array(W * H).fill(-1), q = [[x, y]];
    dist[y * W + x] = 0;
    for (let i = 0; i < q.length; i++) {
      const [cx, cy] = q[i], dd = dist[cy * W + cx];
      for (const d of MZ.DIR_NAMES) {
        const nx = cx + MZ.DIRS[d][0], ny = cy + MZ.DIRS[d][1];
        if (MZ.open(g, nx, ny) && dist[ny * W + nx] < 0) { dist[ny * W + nx] = dd + 1; q.push([nx, ny]); }
      }
    }
    return { W, get: (a, b) => (MZ.open(g, a, b) ? dist[b * W + a] : -1) };
  };
  /* The first step on a shortest path from (x, y) toward (tx, ty) */
  MZ.stepToward = function (g, x, y, tx, ty, avoid) {
    const d = MZ.distances(g, tx, ty);
    let best = null, bd = Infinity;
    for (const dir of MZ.DIR_NAMES) {
      const nx = x + MZ.DIRS[dir][0], ny = y + MZ.DIRS[dir][1];
      if (!MZ.open(g, nx, ny) || (avoid && avoid(nx, ny))) continue;
      const v = d.get(nx, ny); if (v >= 0 && v < bd) { bd = v; best = dir; }
    }
    return best;
  };
  /* A step away from (tx, ty) (used by a thief who has just stolen and runs off) */
  MZ.stepAway = function (g, x, y, tx, ty, rnd) {
    const d = MZ.distances(g, tx, ty);
    const here = d.get(x, y);
    const opts = MZ.exits(g, x, y).filter(dir => d.get(x + MZ.DIRS[dir][0], y + MZ.DIRS[dir][1]) >= here);
    const list = opts.length ? opts : MZ.exits(g, x, y);
    return list[Math.floor(rnd() * list.length)] || null;
  };
  /* Wander: keep going the same way when possible, turn at junctions, never reverse unless stuck */
  MZ.wander = function (g, x, y, lastDir, rnd) {
    const back = { up: 'down', down: 'up', left: 'right', right: 'left' }[lastDir];
    const ex = MZ.exits(g, x, y);
    const fwd = ex.filter(d => d !== back);
    const list = fwd.length ? fwd : ex;
    if (lastDir && list.includes(lastDir) && rnd() < 0.6) return lastDir;
    return list[Math.floor(rnd() * list.length)] || null;
  };
  /* A random path cell at least minDist steps from (x, y) */
  MZ.farCell = function (g, x, y, minDist, rnd, taken) {
    const d = MZ.distances(g, x, y);
    let cells = MZ.floor(g).filter(([a, b]) => d.get(a, b) >= minDist && !(taken && taken(a, b)));
    if (!cells.length) cells = MZ.floor(g).filter(([a, b]) => !(taken && taken(a, b)) && !(a === x && b === y));
    return cells[Math.floor(rnd() * cells.length)] || [x, y];
  };
  /* Compass words for "where is it from me" */
  MZ.whereIs = function (fx, fy, tx, ty) {
    const dx = tx - fx, dy = ty - fy, parts = [];
    if (dy < 0) parts.push(-dy + ' up'); if (dy > 0) parts.push(dy + ' down');
    if (dx < 0) parts.push(-dx + ' left'); if (dx > 0) parts.push(dx + ' right');
    return parts.join(' and ') || 'right here';
  };

  /* Level settings: bigger maze, more and smarter enemies as you go */
  MZ.levelPlan = function (level) {
    const L = Math.max(1, level | 0);
    return {
      cw: Math.min(6 + L, 13), ch: Math.min(5 + L, 10),
      officers: Math.min(1 + Math.floor((L - 1) / 2), 4),
      thieves: Math.min(1 + Math.floor((L - 1) / 3), 2),
      chaseRange: Math.min(5 + L, 12),
      toys: 2 + Math.min(L, 4),
      collars: L >= 2 ? 2 : 1
    };
  };
  return MZ;
});
