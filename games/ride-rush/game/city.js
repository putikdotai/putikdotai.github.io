/* Ride Rush — the city.
   A fictional miniature city: a road graph (nodes + edges), city blocks with a district
   type, landmarks, and curbside stops where passengers wait and get dropped off.
   Pure data + geometry helpers; no DOM. Shared by the engine, the UI and the simulator. */
(function (root) {
  'use strict';

  const W = 400, H = 520;
  const X = [40, 130, 220, 300, 370];
  const Y = [78, 166, 254, 342, 430];
  const ROWS = 'ABCDE';

  const nodes = [];
  const nodeIndex = {};
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const id = ROWS[r] + (c + 1);
    nodeIndex[id] = nodes.length;
    nodes.push({ id, x: X[c], y: Y[r] });
  }

  // Roads. Two links are left out so that the park can span two blocks.
  const pairs = [
    'A1-A2', 'A2-A3', 'A3-A4', 'A4-A5',
    'B1-B2', 'B2-B3', 'B3-B4', 'B4-B5',
    'C1-C2', 'C2-C3', 'C3-C4', 'C4-C5',
    'D1-D2', 'D3-D4', 'D4-D5',
    'E1-E2', 'E2-E3', 'E3-E4', 'E4-E5',
    'A1-B1', 'B1-C1', 'C1-D1', 'D1-E1',
    'A2-B2', 'B2-C2', 'C2-D2', 'D2-E2',
    'A3-B3', 'B3-C3', 'C3-D3', 'D3-E3',
    'A4-B4', 'B4-C4', 'C4-D4', 'D4-E4',
    'A5-B5', 'B5-C5', 'C5-D5', 'D5-E5'
  ];
  const edges = pairs.map((p, i) => {
    const [a, b] = p.split('-');
    const u = nodeIndex[a], v = nodeIndex[b];
    const dx = nodes[v].x - nodes[u].x, dy = nodes[v].y - nodes[u].y;
    return { id: i, key: p, u, v, len: Math.hypot(dx, dy) };
  });
  const adj = nodes.map(() => []);
  edges.forEach(e => { adj[e.u].push({ e: e.id, to: e.v }); adj[e.v].push({ e: e.id, to: e.u }); });

  // City blocks: [col, row, type]. Columns 0–3 between X lines, rows 0–3 between Y lines.
  const blockTypes = [
    ['homes', 'tower', 'offices', 'homes'],
    ['bazaar', 'shops', 'offices', 'food'],
    ['homes', 'park', 'gate', 'stadium'],
    ['homes', 'park', 'nightlife', 'offices']
  ];
  const blocks = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const type = blockTypes[r][c];
    if (type === 'park' && r === 3) continue; // merged into the park above
    const y1 = type === 'park' ? Y[r + 2] : Y[r + 1];
    blocks.push({ c, r, type, x0: X[c], y0: Y[r], x1: X[c + 1], y1 });
  }
  // Edge regions outside the grid
  const regions = {
    mountains: { x0: 0, y0: 0, x1: W, y1: 52 },
    airport: { x0: 214, y0: 446, x1: W, y1: H },
    southHomes: { x0: 0, y0: 446, x1: 206, y1: H },
    westStrip: { x0: 0, y0: 52, x1: 26, y1: 446 },
    eastStrip: { x0: 384, y0: 52, x1: W, y1: 446 }
  };
  // Lanes in the middle of the long avenue get busy in a traffic jam
  const jamCandidates = ['C2-C3', 'C3-C4', 'B2-B3', 'B3-C3', 'C3-D3', 'B3-B4', 'C4-D4', 'D3-D4'].map(k => edges.find(e => e.key === k).id);

  function edgePoint(e, t) {
    const a = nodes[e.u], b = nodes[e.v];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  function inRect(p, r) { return p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1; }
  function districtAt(p) {
    if (inRect(p, regions.airport)) return 'airport';
    for (const b of blocks) if (inRect(p, b)) return b.type;
    return 'edge';
  }

  // Curbside stops: two per road, staggered on opposite sides.
  const CURB = 15, LANE = 5;
  const stops = [];
  edges.forEach(e => {
    const a = nodes[e.u], b = nodes[e.v];
    const dx = (b.x - a.x) / e.len, dy = (b.y - a.y) / e.len;
    const nx = -dy, ny = dx; // normal (right of travel from u to v when drawn with y down: +y = south for eastward roads)
    [[0.3, 1], [0.7, -1]].forEach(([t, side]) => {
      const m = edgePoint(e, t);
      const curb = { x: m.x + nx * CURB * side, y: m.y + ny * CURB * side };
      if (curb.y < 60 || curb.y > H - 12 || curb.x < 12 || curb.x > W - 12) return;
      // probe a little further into the block to name the district the passenger stands in
      const probe = { x: m.x + nx * (CURB + 10) * side, y: m.y + ny * (CURB + 10) * side };
      stops.push({
        id: stops.length, e: e.id, t,
        x: curb.x, y: curb.y,                                       // where the passenger stands
        rx: m.x + nx * LANE * side, ry: m.y + ny * LANE * side,      // where the car stops
        district: districtAt(probe)
      });
    });
  });

  /* ---------- routing ---------- */
  // Shortest path from a location on an edge to another location on an edge.
  // loc = { e, t } where t runs from edge.u (0) to edge.v (1). `cost(e)` scales edge weights (traffic).
  function route(from, to, cost) {
    cost = cost || (() => 1);
    const ef = edges[from.e], et = edges[to.e];
    if (ef.id === et.id) {
      return buildPath(from, to, null, null);
    }
    const n = nodes.length;
    const dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), prevEdge = new Array(n).fill(-1);
    const done = new Array(n).fill(false);
    dist[ef.u] = from.t * ef.len * cost(ef.id);
    dist[ef.v] = (1 - from.t) * ef.len * cost(ef.id);
    for (;;) {
      let k = -1, best = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; k = i; }
      if (k < 0) break;
      done[k] = true;
      for (const { e, to: j } of adj[k]) {
        const d = dist[k] + edges[e].len * cost(e);
        if (d < dist[j]) { dist[j] = d; prev[j] = k; prevEdge[j] = e; }
      }
    }
    const viaU = dist[et.u] + to.t * et.len * cost(et.id);
    const viaV = dist[et.v] + (1 - to.t) * et.len * cost(et.id);
    const endNode = viaU <= viaV ? et.u : et.v;
    if (!isFinite(Math.min(viaU, viaV))) return null;
    const chain = [];
    for (let k = endNode; k !== -1; k = prev[k]) chain.unshift(k);
    return buildPath(from, to, chain, prevEdge);
  }

  // Turn a node chain into drivable segments: [{ e, t0, t1, ax, ay, bx, by, len }]
  function buildPath(from, to, chain, prevEdge) {
    const segs = [];
    const push = (e, t0, t1) => {
      if (Math.abs(t1 - t0) < 1e-6) return;
      const a = edgePoint(edges[e], t0), b = edgePoint(edges[e], t1);
      segs.push({ e, t0, t1, ax: a.x, ay: a.y, bx: b.x, by: b.y, len: Math.abs(t1 - t0) * edges[e].len });
    };
    if (!chain) { push(from.e, from.t, to.t); return finish(segs); }
    const ef = edges[from.e], et = edges[to.e];
    push(from.e, from.t, chain[0] === ef.u ? 0 : 1);
    for (let i = 1; i < chain.length; i++) {
      const e = prevEdge[chain[i]];
      push(e, edges[e].u === chain[i - 1] ? 0 : 1, edges[e].u === chain[i - 1] ? 1 : 0);
    }
    const last = chain[chain.length - 1];
    push(to.e, last === et.u ? 0 : 1, to.t);
    return finish(segs);
  }
  function finish(segs) {
    let len = 0;
    for (const s of segs) len += s.len;
    return { segs, len };
  }

  // All-pairs stop distances (plain road length), used to pick sensible destinations.
  const stopDist = stops.map(a => stops.map(b => {
    if (a.id === b.id) return 0;
    const p = route({ e: a.e, t: a.t }, { e: b.e, t: b.t });
    return p ? p.len : Infinity;
  }));

  const api = { W, H, X, Y, nodes, edges, adj, blocks, regions, stops, stopDist, jamCandidates, edgePoint, route, districtAt };
  root.RideRushCity = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
