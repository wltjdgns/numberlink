(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Numberlink = isNode ? require('./numberlink.js') : root.Numberlink;
  if (!Numberlink) throw new Error('game-state.js: load numberlink.js before game-state.js');

  // paths[k]: cells of pair k in drawing order, starting at one of its numbers; [] when nothing is drawn.
  // The stored solution is used only by paid help (hint, wrong-segment check), never by drawing or completion.
  function create(puzzle, startedAt) {
    const pz = Numberlink.puzzleOf(puzzle);
    return {
      pz, size: puzzle.size, level: puzzle.level, ends: puzzle.ends, solution: puzzle.solution,
      paths: Array.from({ length: pz.P }, () => []), fixed: [], history: [],
      startedAt, finishedAt: null, helped: false,
    };
  }

  const blocked = s => s.finishedAt !== null;
  const elapsedSeconds = (s, now) => Math.floor(((s.finishedAt ?? now) - s.startedAt) / 1000);
  const isFixed = (s, k) => s.fixed.includes(k);
  const other = (pz, k, x) => (pz.endA[k] === x ? pz.endB[k] : pz.endA[k]);
  const drawn = path => path.length >= 2;
  const connected = (pz, k, path) => drawn(path) && path[path.length - 1] === other(pz, k, path[0]);

  // pair index covering each cell (numbers always belong to their pair), -1 when empty
  function owners(pz, paths) {
    const own = new Int16Array(pz.g.N).fill(-1);
    for (let x = 0; x < pz.g.N; x++) if (pz.endOf[x] >= 0) own[x] = pz.endOf[x];
    paths.forEach((p, k) => { if (drawn(p)) for (const x of p) own[x] = k; });
    return own;
  }

  // solved by the rules alone: every pair joined by an orthogonal walk, no cell used twice, no cell left empty
  function isSolved(pz, paths) {
    const used = new Uint8Array(pz.g.N);
    for (let k = 0; k < pz.P; k++) {
      const p = paths[k];
      if (!p || !connected(pz, k, p) || (p[0] !== pz.endA[k] && p[0] !== pz.endB[k])) return false;
      for (let i = 0; i < p.length; i++) {
        if (used[p[i]]) return false;
        used[p[i]] = 1;
        if (i && !pz.g.nb[p[i - 1]].some(([y]) => y === p[i])) return false;
      }
    }
    return used.every(v => v === 1);
  }

  // what the board shows: pairs joined, cells neither a number nor on a path
  function counts(s) {
    const { pz } = s, own = owners(pz, s.paths);
    let empty = 0;
    for (let x = 0; x < pz.g.N; x++) if (own[x] < 0) empty++;
    return { joined: s.paths.filter((p, k) => connected(pz, k, p)).length, pairs: pz.P, empty };
  }

  // share of cells on drawn paths, 0-100, shown to opponents in a match
  function progress(s) {
    let n = 0;
    for (const p of s.paths) if (drawn(p)) n += p.length;
    return Math.floor((100 * n) / s.pz.g.N);
  }

  // ---------- drawing ----------
  // a drag holds the paths from before it (base) and the path being drawn; cutting other paths happens in preview,
  // so a path cut on the way comes back if the drag turns around before the finger lifts
  function grab(s, x) {
    if (blocked(s)) return null;
    const { pz } = s, k = pz.endOf[x];
    if (k >= 0) return isFixed(s, k) ? null : { k, base: s.paths, path: [x], moved: true };
    const j = s.paths.findIndex(p => drawn(p) && p.includes(x));
    if (j < 0 || isFixed(s, j)) return null;
    return { k: j, base: s.paths, path: s.paths[j].slice(0, s.paths[j].indexOf(x) + 1), moved: false };
  }

  // the drag enters cell x: shorten when x is already on the path, extend when x is next to the end.
  // Returns the new drag, the same drag when nothing changes, or { refused: cell } when x cannot be entered.
  function dragTo(s, d, x) {
    const { pz } = s, at = d.path.indexOf(x);
    if (at >= 0) return at === d.path.length - 1 ? d : { ...d, path: d.path.slice(0, at + 1), moved: true };
    const end = d.path[d.path.length - 1];
    if (!pz.g.nb[end].some(([y]) => y === x)) return d;
    if (connected(pz, d.k, d.path)) return d;
    const k = pz.endOf[x];
    if (k >= 0 && !(k === d.k && x === other(pz, d.k, d.path[0]))) return { refused: x };
    const j = d.base.findIndex((p, i) => i !== d.k && isFixed(s, i) && p.includes(x));
    if (j >= 0) return { refused: x };
    return { ...d, path: [...d.path, x], moved: true };
  }

  // paths with the drag applied: other paths stop just before the first cell the drag took
  function preview(s, d) {
    if (!d || !d.moved) return s.paths;
    const taken = new Set(d.path);
    return d.base.map((p, i) => {
      if (i === d.k) return d.path.length >= 2 ? d.path : [];
      const cut = p.findIndex(x => taken.has(x));
      return cut < 0 ? p : cut >= 2 ? p.slice(0, cut) : [];
    });
  }

  const samePaths = (a, b) => a.length === b.length && a.every((p, i) => p.length === b[i].length && p.every((x, j) => x === b[i][j]));
  const withPaths = (s, paths, now) => ({
    ...s, paths, history: [...s.history, s.paths], finishedAt: isSolved(s.pz, paths) ? now : null,
  });

  function commit(s, d, now) {
    if (blocked(s) || !d) return s;
    const paths = preview(s, d);
    return samePaths(paths, s.paths) ? s : withPaths(s, paths, now);
  }

  function clearPair(s, k, now) {
    if (blocked(s) || k < 0 || isFixed(s, k) || !s.paths[k].length) return s;
    return withPaths(s, s.paths.map((p, i) => (i === k ? [] : p)), now);
  }

  function clearAll(s, now) {
    if (blocked(s)) return s;
    const paths = s.paths.map((p, i) => (isFixed(s, i) ? p : []));
    return samePaths(paths, s.paths) ? s : withPaths(s, paths, now);
  }

  function undo(s) {
    if (blocked(s) || s.history.length === 0) return s;
    return { ...s, paths: s.history[s.history.length - 1], history: s.history.slice(0, -1) };
  }

  // ---------- paid help ----------
  const truePath = (s, k) => Numberlink.pathsOf(s.pz, s.solution)[k];
  const sameCells = (a, b) => a.length === b.length && (a.every((x, i) => x === b[i]) || a.every((x, i) => x === b[b.length - 1 - i]));

  // the pair a paid hint draws: one whose path is not yet the true one, preferring pairs with nothing drawn
  function hintPair(s, rng = Math.random) {
    const wrong = s.paths.map((p, k) => k).filter(k => !isFixed(s, k) && !sameCells(s.paths[k], truePath(s, k)));
    const bare = wrong.filter(k => !drawn(s.paths[k]));
    const pool = bare.length ? bare : wrong;
    return pool.length ? pool[Math.floor(rng() * pool.length)] : -1;
  }

  // paid hint: pair k gets its true path and keeps it; other paths stop before its cells, in every history snapshot too
  function revealPair(s, k, now) {
    if (blocked(s) || k < 0 || isFixed(s, k)) return s;
    const path = truePath(s, k), taken = new Set(path);
    const put = from => from.map((p, i) => {
      if (i === k) return path;
      const cut = p.findIndex(x => taken.has(x));
      return cut < 0 ? p : cut >= 2 ? p.slice(0, cut) : [];
    });
    const paths = put(s.paths);
    return {
      ...s, paths, fixed: [...s.fixed, k], history: s.history.map(put),
      finishedAt: isSolved(s.pz, paths) ? now : null, helped: true,
    };
  }

  // paid check: drawn steps [a, b] that are not in the true answer (the answer never touches itself,
  // so two neighbouring cells of one colour are always joined)
  function wrongSegments(s) {
    const out = [];
    s.paths.forEach((p, k) => {
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i];
        if (Numberlink.CH.indexOf(s.solution[a]) !== k || Numberlink.CH.indexOf(s.solution[b]) !== k) out.push([a, b]);
      }
    });
    return out;
  }

  // the colouring of a finished board, one base-36 pair index per cell
  function colouring(s) {
    const own = owners(s.pz, s.paths);
    return Array.from(own, k => (k >= 0 ? Numberlink.CH[k] : '.')).join('');
  }

  const api = {
    create, isSolved, isBlocked: blocked, isFixed, connected, owners, counts, progress,
    grab, dragTo, preview, commit, clearPair, clearAll, undo, hintPair, revealPair, wrongSegments, colouring, elapsedSeconds,
  };
  if (isNode) module.exports = api;
  else root.NumberlinkGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
