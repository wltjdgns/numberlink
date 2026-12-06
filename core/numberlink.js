(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const SIZE_STEPS = [1, 2, 3, 4];
  const SIZE_LABELS = { 1: '작음', 2: '보통', 3: '큼', 4: '아주 큼' };
  // [cols, rows]; 10x13 fits a 344x450 px board area (360x640 phone) at 34 px per cell
  const DIMS = { 1: [5, 5], 2: [7, 7], 3: [8, 10], 4: [10, 13] };
  const LEVELS = [1, 2, 3, 4, 5];
  const LEVEL_LABELS = { 1: '아주 쉬움', 2: '쉬움', 3: '보통', 4: '어려움', 5: '아주 어려움' };
  const BASIC = 1, REGION = 2, LOOKAHEAD = 3;
  // colour sets are 32-bit masks, and one base-36 character names a pair
  const MAX_PAIRS = 30;
  const CH = '0123456789abcdefghijklmnopqrstuvwxyz';

  // ---------- geometry ----------
  // cells row-major; nb[x] lists [neighbour, edge] pairs, edge e joins ea[e] and eb[e]
  const gridCache = new Map();
  function grid(W, H) {
    const key = W + 'x' + H;
    if (gridCache.has(key)) return gridCache.get(key);
    const N = W * H, ea = [], eb = [], nb = Array.from({ length: N }, () => []);
    const link = (a, b) => { const e = ea.length; ea.push(a); eb.push(b); nb[a].push([b, e]); nb[b].push([a, e]); };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      if (c + 1 < W) link(r * W + c, r * W + c + 1);
      if (r + 1 < H) link(r * W + c, (r + 1) * W + c);
    }
    const g = { W, H, N, E: ea.length, ea, eb, nb };
    gridCache.set(key, g);
    return g;
  }
  const adjacent = (g, a, b) => g.nb[a].some(([y]) => y === b);

  // ends: W*H characters, '.' or the base-36 index of the pair whose endpoint sits there
  function parse(W, H, ends) {
    const g = grid(W, H), endOf = new Int16Array(g.N).fill(-1), endA = [], endB = [];
    for (let x = 0; x < g.N; x++) {
      if (ends[x] === '.') continue;
      const k = CH.indexOf(ends[x]);
      endOf[x] = k;
      if (endA[k] === undefined) endA[k] = x; else endB[k] = x;
    }
    return { g, W, H, ends, P: endA.length, endOf, endA, endB };
  }
  const puzzleOf = p => { const [W, H] = DIMS[p.size]; return parse(W, H, p.ends); };

  // ---------- rules on a full colouring ----------
  // solution: one base-36 pair index per cell. A path never touches itself, so neighbours of one colour are joined.
  function isSolution(pz, solution) {
    const { g, endOf } = pz;
    if (typeof solution !== 'string' || solution.length !== g.N) return false;
    const col = Array.from(solution, ch => CH.indexOf(ch));
    for (let x = 0; x < g.N; x++) {
      if (col[x] < 0 || col[x] >= pz.P) return false;
      if (endOf[x] >= 0 && endOf[x] !== col[x]) return false;
      const same = g.nb[x].filter(([y]) => col[y] === col[x]).length;
      if (same !== (endOf[x] >= 0 ? 1 : 2)) return false;
    }
    // every colour is one piece (no separate loop)
    const seen = new Uint8Array(g.N);
    for (let k = 0; k < pz.P; k++) {
      const stack = [pz.endA[k]];
      seen[pz.endA[k]] = 1;
      while (stack.length) for (const [y] of g.nb[stack.pop()]) if (!seen[y] && col[y] === k) { seen[y] = 1; stack.push(y); }
    }
    return seen.every(v => v === 1);
  }

  // ---------- exact counter ----------
  // plain search over path heads, independent of the logical solver: every head walks into a free cell or meets its partner.
  // prunes only with facts that hold for every solution: a free cell needs two ways in, and every free region must be
  // reachable by both heads of one colour. Returns the count up to limit, or -1 when the node budget runs out.
  function countSolutions(pz, limit = 2, budget = 2e6) {
    const { g, P, endA, endB } = pz, N = g.N;
    const col = new Int16Array(N).fill(-1), head = new Int32Array(2 * P), done = new Uint8Array(P);
    for (let k = 0; k < P; k++) { col[endA[k]] = k; col[endB[k]] = k; head[2 * k] = endA[k]; head[2 * k + 1] = endB[k]; }
    const isHead = new Int16Array(N).fill(-1);
    for (let k = 0; k < P; k++) { isHead[endA[k]] = k; isHead[endB[k]] = k; }
    const region = new Int32Array(N);
    let count = 0, nodes = 0, out = false;

    function ok() {
      for (let x = 0; x < N; x++) {
        if (col[x] >= 0) continue;
        let a = 0;
        for (const [y] of g.nb[x]) if (col[y] < 0 || isHead[y] >= 0) a++;
        if (a < 2) return false;
      }
      region.fill(-1);
      let R = 0;
      const stack = [];
      for (let x = 0; x < N; x++) {
        if (col[x] >= 0 || region[x] >= 0) continue;
        region[x] = R; stack.push(x);
        while (stack.length) for (const [y] of g.nb[stack.pop()]) if (col[y] < 0 && region[y] < 0) { region[y] = R; stack.push(y); }
        R++;
      }
      const fed = new Uint8Array(R);
      for (let k = 0; k < P; k++) {
        if (done[k]) continue;
        const a = head[2 * k], b = head[2 * k + 1];
        let meet = adjacent(g, a, b);
        for (const [y] of g.nb[a]) {
          if (col[y] >= 0) continue;
          if (g.nb[b].some(([z]) => col[z] < 0 && region[z] === region[y])) { meet = true; fed[region[y]] = 1; }
        }
        if (!meet) return false;
      }
      for (let r = 0; r < R; r++) if (!fed[r]) return false;
      return true;
    }

    function dfs() {
      if (count >= limit || out) return;
      if (++nodes > budget) { out = true; return; }
      if (!ok()) return;
      let best = -1, bestN = 9;
      for (let k = 0; k < P; k++) {
        if (done[k]) continue;
        for (const s of [0, 1]) {
          const h = head[2 * k + s], o = head[2 * k + 1 - s];
          let n = adjacent(g, h, o) ? 1 : 0;
          for (const [y] of g.nb[h]) if (col[y] < 0) n++;
          if (n < bestN) { bestN = n; best = 2 * k + s; }
        }
      }
      if (best < 0) { count++; return; }
      if (bestN === 0) return;
      const k = best >> 1, h = head[best], o = head[best ^ 1];
      if (adjacent(g, h, o)) {
        done[k] = 1; isHead[h] = -1; isHead[o] = -1;
        dfs();
        done[k] = 0; isHead[h] = k; isHead[o] = k;
      }
      for (const [y] of g.nb[h]) {
        if (col[y] >= 0 || count >= limit || out) continue;
        col[y] = k; head[best] = y; isHead[h] = -1; isHead[y] = k;
        dfs();
        col[y] = -1; head[best] = h; isHead[h] = k; isHead[y] = -1;
      }
    }
    dfs();
    return out ? -1 : count;
  }

  // ---------- logical solver ----------
  // state per edge: 0 unknown, 1 path, 2 no path. Cells joined by path edges form chains (union-find);
  // each chain keeps the set of pair colours it can still take on its root.
  function newState(pz) {
    const N = pz.g.N, full = pz.P >= 32 ? -1 : (1 << pz.P) - 1;
    const dom = new Int32Array(N), par = new Int32Array(N), on = new Int8Array(N), need = new Int8Array(N);
    for (let x = 0; x < N; x++) {
      par[x] = x;
      need[x] = pz.endOf[x] >= 0 ? 1 : 2;
      dom[x] = pz.endOf[x] >= 0 ? 1 << pz.endOf[x] : full;
    }
    return { pz, es: new Int8Array(pz.g.E), dom, par, on, need, bad: false };
  }
  const clone = st => ({ pz: st.pz, es: st.es.slice(), dom: st.dom.slice(), par: st.par.slice(), on: st.on.slice(), need: st.need, bad: st.bad });
  function find(st, x) {
    const par = st.par;
    while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; }
    return x;
  }
  function setOn(st, e) {
    const { ea, eb } = st.pz.g, a = ea[e], b = eb[e], ra = find(st, a), rb = find(st, b);
    st.es[e] = 1;
    if (ra === rb) { st.bad = true; return; }
    const d = st.dom[ra] & st.dom[rb];
    st.par[ra] = rb; st.dom[rb] = d;
    if (!d || ++st.on[a] > st.need[a] || ++st.on[b] > st.need[b]) st.bad = true;
  }
  const setOff = (st, e) => { st.es[e] = 2; };

  // tier 1: a cell takes exactly its number of path edges (corners and corridors), and no edge may close a loop
  // or join two colours. Returns the number of deductions.
  // near: optional mask of cells; only those cells and the edges between them are looked at
  function basic(st, near = null) {
    const { g } = st.pz;
    let count = 0, changed = true;
    while (changed && !st.bad) {
      changed = false;
      for (let x = 0; x < g.N && !st.bad; x++) {
        if (near && !near[x]) continue;
        let unk = 0;
        for (const [, e] of g.nb[x]) if (st.es[e] === 0) unk++;
        const on = st.on[x], need = st.need[x];
        if (on > need || on + unk < need) { st.bad = true; break; }
        if (!unk) continue;
        if (on === need) { for (const [, e] of g.nb[x]) if (st.es[e] === 0) setOff(st, e); }
        else if (on + unk === need) { for (const [, e] of g.nb[x]) if (st.es[e] === 0) setOn(st, e); }
        else continue;
        count++; changed = true;
      }
      for (let e = 0; e < g.E && !st.bad; e++) {
        if (st.es[e] !== 0 || (near && !(near[g.ea[e]] && near[g.eb[e]]))) continue;
        const ra = find(st, g.ea[e]), rb = find(st, g.eb[e]);
        if (ra === rb || !(st.dom[ra] & st.dom[rb])) { setOff(st, e); count++; changed = true; }
      }
    }
    return count;
  }

  // cells a walk from s can reach while staying on colour k: path edges freely, open edges only between cells with room
  function reach(st, s, k) {
    const { g } = st.pz, seen = new Uint8Array(g.N), stack = [s], bit = 1 << k;
    seen[s] = 1;
    while (stack.length) {
      const x = stack.pop();
      for (const [y, e] of g.nb[x]) {
        if (seen[y] || st.es[e] === 2 || !(st.dom[find(st, y)] & bit)) continue;
        if (st.es[e] === 0 && (st.on[x] >= st.need[x] || st.on[y] >= st.need[y])) continue;
        seen[y] = 1; stack.push(y);
      }
    }
    return seen;
  }

  // tier 2: a cell can carry colour k only if both ends of k can reach it; a pair whose ends cannot meet is a contradiction
  function regionStep(st) {
    const { pz } = st, { g } = pz;
    let count = 0;
    for (let k = 0; k < pz.P && !st.bad; k++) {
      const A = pz.endA[k], B = pz.endB[k];
      if (find(st, A) === find(st, B)) continue;
      const ra = reach(st, A, k);
      if (!ra[B]) { st.bad = true; break; }
      const rb = reach(st, B, k), bit = 1 << k;
      for (let x = 0; x < g.N; x++) {
        const r = find(st, x);
        if ((st.dom[r] & bit) && !(ra[x] && rb[x])) {
          st.dom[r] &= ~bit; count++;
          if (!st.dom[r]) { st.bad = true; break; }
        }
      }
    }
    return count;
  }

  function settle(st, maxTier) {
    for (;;) {
      basic(st);
      if (st.bad || maxTier < REGION || !regionStep(st)) return;
    }
  }

  // cells within Manhattan distance LOCAL of either end of edge e
  const LOCAL = 2;
  function nearEdge(g, e) {
    const m = new Uint8Array(g.N), a = g.ea[e], b = g.eb[e];
    const ar = Math.floor(a / g.W), ac = a % g.W, br = Math.floor(b / g.W), bc = b % g.W;
    for (let x = 0; x < g.N; x++) {
      const r = Math.floor(x / g.W), c = x % g.W;
      if (Math.min(Math.abs(r - ar) + Math.abs(c - ac), Math.abs(r - br) + Math.abs(c - bc)) <= LOCAL) m[x] = 1;
    }
    return m;
  }

  // suppose one step of a path head (a cell with an open slot that already carries a path or a number) goes one way;
  // if what follows breaks a rule, it goes the other way. Tier 2 looks only at tier 1 within two cells of the step
  // (it runs straight into a dead end or a loop); tier 3 follows tiers 1 and 2 over the whole board.
  function* suppose(st, deep) {
    const { g } = st.pz;
    let tried = 0;
    const open = x => st.on[x] < st.need[x] && (st.on[x] > 0 || st.need[x] === 1);
    for (let e = 0; e < g.E; e++) {
      if (st.es[e] !== 0 || !(open(g.ea[e]) || open(g.eb[e]))) continue;
      if (++tried % 8 === 0) yield;
      const near = deep ? null : nearEdge(g, e);
      for (const v of [1, 2]) {
        const t = clone(st);
        if (v === 1) setOn(t, e); else setOff(t, e);
        if (!t.bad) { if (deep) settle(t, REGION); else basic(t, near); }
        if (t.bad) {
          if (v === 1) setOff(st, e); else setOn(st, e);
          return true;
        }
      }
    }
    return false;
  }

  const decided = st => st.es.every(v => v !== 0);

  function colours(st) {
    let s = '';
    for (let x = 0; x < st.pz.g.N; x++) s += CH[31 - Math.clz32(st.dom[find(st, x)])];
    return s;
  }

  // share of cells whose path is plain at first sight: from the empty board, after only cutting the edges between
  // two different numbers, the cell has exactly as many ways out as it needs (corners, cells boxed in by numbers)
  function openingShare(pz) {
    const { g, endOf } = pz;
    let k = 0;
    for (let x = 0; x < g.N; x++) {
      const ways = g.nb[x].filter(([y]) => endOf[x] < 0 || endOf[y] < 0 || endOf[x] === endOf[y]).length;
      if (ways === (endOf[x] >= 0 ? 1 : 2)) k++;
    }
    return k / g.N;
  }

  const WEIGHT = { 1: 1, 2: 8, 3: 30 };

  // used[1] counts tier-1 deductions, used[2] and used[3] count the tier-2 and tier-3 steps that moved the solve on.
  // A generator so that generation can pause between suppositions; runSolver drains it.
  function* solving(pz, maxTier = LOOKAHEAD) {
    const st = newState(pz), used = { 1: 0, 2: 0, 3: 0 };
    let tier = BASIC;
    const fail = () => ({ solved: false, st, used, tier });
    for (;;) {
      used[1] += basic(st);
      if (st.bad) return fail();
      if (decided(st)) break;
      if (maxTier >= REGION) {
        const n = regionStep(st);
        if (st.bad) return fail();
        if (n || (yield* suppose(st, false))) { used[2]++; tier = Math.max(tier, REGION); continue; }
      }
      if (maxTier >= LOOKAHEAD && (yield* suppose(st, true))) { used[3]++; tier = LOOKAHEAD; continue; }
      return fail();
    }
    const solution = colours(st);
    if (!isSolution(pz, solution)) return fail();
    const effort = used[1] * WEIGHT[1] + used[2] * WEIGHT[2] + used[3] * WEIGHT[3];
    return { solved: true, st, used, tier, effort, solution };
  }
  const drain = it => { for (;;) { const s = it.next(); if (s.done) return s.value; } };
  const runSolver = (pz, maxTier = LOOKAHEAD) => drain(solving(pz, maxTier));

  // ---------- structure ----------
  // each pair's cells in order from endA to endB, read from a solution colouring
  function pathsOf(pz, solution) {
    const { g } = pz;
    return pz.endA.map((a, k) => {
      const ch = CH[k], path = [a];
      let prev = -1, x = a;
      while (x !== pz.endB[k]) {
        const next = g.nb[x].find(([y]) => y !== prev && solution[y] === ch);
        if (!next) break;
        prev = x; x = next[0]; path.push(x);
      }
      return path;
    });
  }
  function bends(W, path) {
    let n = 0;
    for (let i = 2; i < path.length; i++) if (path[i] - path[i - 1] !== path[i - 1] - path[i - 2]) n++;
    return n;
  }
  // structural measures shown with the level table: pairs, mean path length, mean bends per path, opening share
  function measure(pz, solution) {
    const paths = pathsOf(pz, solution);
    const avg = f => paths.reduce((s, p) => s + f(p), 0) / paths.length;
    return { pairs: pz.P, length: avg(p => p.length), bends: avg(p => bends(pz.W, p)), opening: openingShare(pz) };
  }

  // ---------- rating ----------
  // by the hardest tier needed and how many numbers are given (mean path length = cells / pairs):
  // 1: tier 1 alone, many numbers. 2: tier 1 alone, fewer numbers. 3: tier 2 a few times.
  // 4: tier 2 many times or tier 3 a few times. 5: tier 3 many times. Harder levels also give fewer numbers.
  // "Many" grows with the board; tuned with tests/tools/measure.cjs. null: the board fits no level.
  const LENGTH = { 1: [0, 5.5], 2: [5.5, 6.6], 3: [6, 99], 4: [6.4, 99], 5: [6.8, 99] };
  const MANY2 = { 1: 3, 2: 4, 3: 5, 4: 6 };
  const MANY3 = { 1: 1, 2: 2, 3: 3, 4: 4 };
  function levelOf(r, pz, size) {
    if (!r || !r.solved) return null;
    const len = pz.g.N / pz.P;
    const level = r.tier === LOOKAHEAD ? (r.used[3] >= MANY3[size] ? 5 : 4)
      : r.tier === REGION ? (r.used[2] >= MANY2[size] ? 4 : 3)
        : len <= LENGTH[1][1] ? 1 : 2;
    return len > LENGTH[level][0] - 1e-9 && len <= LENGTH[level][1] + 1e-9 ? level : null;
  }

  // ---------- generation ----------
  // per level: path length the growth aims for (min..max cells), weight for turning instead of going straight,
  // share of paths merged end to end afterwards, and how many splits may repair a board the solver cannot finish
  const PARAMS = {
    1: { len: [3, 6], turn: 1, merge: 0, repairs: 6 },
    2: { len: [5, 12], turn: 2.5, merge: 0.4, repairs: 6 },
    3: { len: [4, 9], turn: 2, merge: 0.25, repairs: 6 },
    4: { len: [6, 16], turn: 3, merge: 0.6, repairs: 4 },
    5: { len: [10, 30], turn: 2, merge: 1, repairs: 4 },
  };

  function pick(rng, items, weight) {
    let total = 0;
    for (const it of items) total += weight(it);
    let r = rng() * total;
    for (const it of items) { r -= weight(it); if (r < 0) return it; }
    return items[items.length - 1];
  }

  // a cell may join path id at end h only if it touches no other cell of that path (no self-touching, so no 2x2 block)
  const fits = (g, col, id, h, y) => g.nb[y].every(([z]) => z === h || col[z] !== id);

  // fills the board with paths grown from the tightest free cell, then merges some neighbouring ends; null if it fails
  function makePartition(W, H, p, rng) {
    const g = grid(W, H), N = g.N, col = new Int32Array(N).fill(-1), paths = [];
    const freeDeg = x => g.nb[x].reduce((s, [y]) => s + (col[y] < 0 ? 1 : 0), 0);
    let left = N;
    while (left > 0) {
      let start = -1, bd = 9;
      for (let x = 0; x < N; x++) {
        if (col[x] >= 0) continue;
        const d = freeDeg(x) + rng() * 0.9;
        if (d < bd) { bd = d; start = x; }
      }
      const id = paths.length, path = [start];
      col[start] = id; left--;
      const target = p.len[0] + Math.floor(rng() * (p.len[1] - p.len[0] + 1));
      for (const side of [1, 0]) {
        while (path.length < target) {
          const h = side ? path[path.length - 1] : path[0];
          const before = path.length > 1 ? (side ? path[path.length - 2] : path[1]) : -1;
          const cands = g.nb[h].filter(([y]) => col[y] < 0 && fits(g, col, id, h, y)).map(([y]) => y);
          if (!cands.length) break;
          const y = pick(rng, cands, c => {
            const d = freeDeg(c);
            const straight = before >= 0 && c - h === h - before;
            return (d === 0 ? 12 : d === 1 ? 4 : 1) * (straight ? 1 : p.turn);
          });
          col[y] = id; left--;
          if (side) path.push(y); else path.unshift(y);
        }
      }
      paths.push(path);
    }
    const merge = (i, j, ai, aj) => {
      const A = ai ? paths[i] : paths[i].slice().reverse();
      const B = aj ? paths[j].slice().reverse() : paths[j];
      const ea = A[A.length - 1], eb = B[0];
      if (!adjacent(g, ea, eb)) return false;
      for (const x of A) for (const [y] of g.nb[x]) if (col[y] === j && !(x === ea && y === eb)) return false;
      for (const x of B) col[x] = i;
      paths[i] = A.concat(B); paths[j] = null;
      return true;
    };
    const ends = i => [paths[i][0], paths[i][paths[i].length - 1]];
    const tryJoin = (i, cap) => {
      const opts = [];
      for (const [ai, x] of ends(i).entries()) for (const [y] of g.nb[x]) {
        const j = col[y];
        if (j === i || j < 0 || !paths[j]) continue;
        const [s, t] = ends(j);
        if (y !== s && y !== t) continue;
        if (paths[i].length + paths[j].length > cap) continue;
        opts.push([j, ai === 1, y === t]);
      }
      while (opts.length) {
        const [j, ai, aj] = opts.splice(Math.floor(rng() * opts.length), 1)[0];
        if (merge(i, j, ai, aj)) return true;
      }
      return false;
    };
    // a short path next to the middle of path j: cut j there and hang the short path on one half;
    // the other half may become short in turn and is fixed the same way
    const tryCut = i => {
      const opts = [];
      for (const [ai, x] of ends(i).entries()) for (const [u] of g.nb[x]) {
        const j = col[u];
        if (j === i || j < 0) continue;
        const at = paths[j].indexOf(u);
        opts.push([ai === 1, j, at, true], [ai === 1, j, at, false]);
      }
      while (opts.length) {
        const [ai, j, at, front] = opts.splice(Math.floor(rng() * opts.length), 1)[0];
        const q = paths[j];
        const A = front ? q.slice(0, at + 1) : q.slice(at).reverse();
        const rest = front ? q.slice(at + 1) : q.slice(0, at).reverse();
        const S = ai ? paths[i].slice().reverse() : paths[i];
        const u = A[A.length - 1], e = S[0];
        let ok = true;
        for (const x of S) for (const [y] of g.nb[x]) if (col[y] === j && A.includes(y) && !(x === e && y === u)) ok = false;
        if (!ok) continue;
        for (const x of S) col[x] = j;
        paths[j] = A.concat(S);
        paths[i] = rest.length ? rest : null;
        for (const x of rest) col[x] = i;
        return true;
      }
      return false;
    };
    for (let guard = 0; guard < 4 * N; guard++) {
      const i = paths.findIndex(q => q && q.length < 3);
      if (i < 0) break;
      if (!tryJoin(i, N) && !tryCut(i)) return null;
    }
    if (paths.some(q => q && q.length < 3)) return null;
    const live = () => paths.map((q, i) => i).filter(i => paths[i]);
    const merges = Math.round(live().length * p.merge);
    for (let m = 0, tries = 0; m < merges && tries < merges * 6; tries++) {
      const ids = live();
      if (tryJoin(ids[Math.floor(rng() * ids.length)], Math.max(p.len[1] * 2, 6))) m++;
    }
    const out = paths.filter(Boolean);
    if (out.length > MAX_PAIRS || out.length < 2) return null;
    // a board where many paths run dead straight is dull
    if (out.filter(q => bends(W, q) === 0).length > Math.max(1, Math.floor(out.length / 4))) return null;
    return out;
  }

  // pairs numbered in reading order of their first endpoint
  function boardOf(W, H, paths) {
    const N = W * H;
    const order = paths.map(q => [Math.min(q[0], q[q.length - 1]), q]).sort((a, b) => a[0] - b[0]).map(([, q]) => q);
    const ends = new Array(N).fill('.'), sol = new Array(N).fill('.');
    order.forEach((q, k) => { ends[q[0]] = ends[q[q.length - 1]] = CH[k]; for (const x of q) sol[x] = CH[k]; });
    return { ends: ends.join(''), solution: sol.join('') };
  }

  // the solver stalled: cut the path through an undecided cell into two (both at least 3 cells), adding a pair
  function split(W, paths, st, rng) {
    const N = st.pz.g.N, cells = [];
    for (let x = 0; x < N; x++) if (st.on[x] < st.need[x]) cells.push(x);
    while (cells.length) {
      const x = cells.splice(Math.floor(rng() * cells.length), 1)[0];
      const i = paths.findIndex(q => q.includes(x));
      const q = paths[i], at = q.indexOf(x);
      const cut = at >= 2 && q.length - at >= 3 ? at : at + 1 >= 3 && q.length - at - 1 >= 3 ? at + 1 : -1;
      if (cut < 0) continue;
      if (paths.length >= MAX_PAIRS) return false;
      paths.splice(i, 1, q.slice(0, cut), q.slice(cut));
      return true;
    }
    return false;
  }

  function* steps(size, level, rng) {
    if (!SIZE_STEPS.includes(size) || !LEVELS.includes(level)) throw new Error('bad size or level: ' + size + ' ' + level);
    const [W, H] = DIMS[size], p = PARAMS[level];
    for (;;) {
      const paths = makePartition(W, H, p, rng);
      yield;
      if (!paths) continue;
      for (let rep = 0; rep <= p.repairs; rep++) {
        const b = boardOf(W, H, paths), pz = parse(W, H, b.ends);
        const r = yield* solving(pz);
        yield;
        if (r.solved) {
          if (r.solution === b.solution && levelOf(r, pz, size) === level) return { size, level, ends: b.ends, solution: b.solution };
          break;
        }
        if (!split(W, paths, r.st, rng)) break;
      }
    }
  }

  function generate(size, level, rng = Math.random) {
    const it = steps(size, level, rng);
    for (;;) { const s = it.next(); if (s.done) return s.value; }
  }

  // same puzzle as generate with the same rng, built in slices so the page keeps answering
  function generateAsync(size, level, rng = Math.random, sliceMs = 12) {
    return new Promise((resolve, reject) => {
      let it;
      const run = () => {
        try {
          it = it || steps(size, level, rng);
          const until = Date.now() + sliceMs;
          for (;;) {
            const s = it.next();
            if (s.done) return resolve(s.value);
            if (Date.now() >= until) return setTimeout(run, 0);
          }
        } catch (e) { reject(e); }
      };
      setTimeout(run, 0);
    });
  }

  // shape check for puzzles that arrive from the room database
  function validBoard(b) {
    if (!b || !SIZE_STEPS.includes(b.size) || !LEVELS.includes(b.level)) return false;
    const [W, H] = DIMS[b.size], N = W * H;
    if (typeof b.ends !== 'string' || b.ends.length !== N || !/^[.0-9a-z]+$/.test(b.ends)) return false;
    if (typeof b.solution !== 'string' || b.solution.length !== N) return false;
    const pz = parse(W, H, b.ends);
    if (pz.P < 2 || pz.P > MAX_PAIRS) return false;
    for (let k = 0; k < pz.P; k++) if (pz.endA[k] === undefined || pz.endB[k] === undefined) return false;
    if (Array.from(b.ends).filter(c => c !== '.').length !== 2 * pz.P) return false;
    return isSolution(pz, b.solution);
  }

  const coinDetail = p => ({ size: p.size, difficulty: p.level });
  const dimsLabel = size => DIMS[size].join('×');

  const api = {
    SIZE_STEPS, SIZE_LABELS, DIMS, LEVELS, LEVEL_LABELS, TIERS: { BASIC, REGION, LOOKAHEAD }, PARAMS, LENGTH, MANY2, MANY3, MAX_PAIRS, CH,
    grid, parse, puzzleOf, isSolution, countSolutions, runSolver, openingShare, levelOf, pathsOf, bends, measure,
    makePartition, boardOf, generate, generateAsync, validBoard, coinDetail, dimsLabel,
  };
  if (isNode) module.exports = api;
  else root.Numberlink = api;
})(typeof window !== 'undefined' ? window : globalThis);
