(function (root) {
  const DONE = { finished: true, gaveup: true };
  const real = players => Object.entries(players || {}).filter(([, p]) => p && p.displayName);

  function shouldFinishRoom(players, deadlineAt, serverNow) {
    const list = real(players).map(([, p]) => p);
    if (list.length > 0 && list.every(p => DONE[p.status])) return true;
    return deadlineAt != null && serverNow >= deadlineAt;
  }

  function remainingSeconds(deadlineAt, offset, localNow) {
    if (deadlineAt == null) return null;
    return Math.max(0, Math.ceil((deadlineAt - (localNow + offset)) / 1000));
  }

  function rankPlayers(players) {
    const list = real(players).map(([uid, p]) => ({
      uid, displayName: p.displayName, status: p.status, finishTime: p.finishTime ?? null,
      progress: p.progress || 0,
    }));
    const done = p => p.status === 'finished';
    list.sort((a, b) => {
      if (done(a) !== done(b)) return done(a) ? -1 : 1;
      if (done(a)) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
    return list.map((p, i) => ({ ...p, rank: i + 1 }));
  }

  const api = { shouldFinishRoom, remainingSeconds, rankPlayers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RoomRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
