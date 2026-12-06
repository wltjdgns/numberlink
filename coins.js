// 이 파일은 jikeho.com 게임들이 같은 내용으로 복사해 쓴다. 고칠 때는 모든 게임에 똑같이 반영한다.
(function () {
  const R = window.CoinRules;
  const subs = new Set();
  let wallet = R.newWallet();
  let key = 'none';
  let failed = false;
  let tail = Promise.resolve();

  const user = () => (typeof currentUser !== 'undefined' ? currentUser : null);
  const persistent = () => !!(window.FIREBASE_READY && typeof db !== 'undefined' && db && user() && user().uid && !isGuest && !user().isAnonymous);
  const identity = () => (persistent() ? 'u:' + user().uid : user() && user().uid ? 'g:' + user().uid : 'none');

  function setWallet(next) {
    const changed = next.coins !== wallet.coins;
    wallet = next;
    if (changed) subs.forEach(cb => cb(wallet.coins));
  }

  function sync() {
    const k = identity();
    if (k !== key) {
      key = k;
      setWallet(persistent() ? { ...R.newWallet(), coins: 0 } : R.newWallet());
    }
    return k;
  }

  // mutate(wallet) → { wallet: next | null, value }; null wallet means nothing to write
  async function runInner(k, mutate, fallback, reason) {
    if (sync() !== k) return { ok: false, value: fallback() };
    if (!persistent()) {
      const out = mutate(wallet);
      if (out.wallet) setWallet(out.wallet);
      console.debug('coins', reason, out.value);
      return { ok: true, value: out.value };
    }
    const ref = db.collection('users').doc(user().uid);
    try {
      const out = await db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const stored = snap.exists ? snap.data().wallet : undefined;
        const cur = stored ? R.normalize(stored) : R.newWallet();
        const res = mutate(cur);
        if (res.wallet || !stored) tx.set(ref, { wallet: res.wallet || cur }, { merge: true });
        return { wallet: res.wallet || cur, value: res.value };
      });
      if (identity() === k) setWallet(out.wallet);
      console.debug('coins', reason, out.value);
      return { ok: true, value: out.value };
    } catch (e) {
      console.error('coins failed:', reason, e);
      return { ok: false, value: fallback() };
    }
  }

  // one operation at a time, for the identity it was called under; lastError() is set just before the caller's promise resolves
  function run(mutate, fallback, reason) {
    const k = identity();
    const op = tail.then(() => runInner(k, mutate, fallback, reason));
    const result = op.then(r => { failed = !r.ok; return r.value; });
    tail = op.then(() => {}, () => {});
    return result;
  }

  async function refresh() {
    sync();
    if (persistent()) await run(w => ({ wallet: null, value: w.coins }), () => wallet.coins, 'refresh');
  }

  window.Coins = {
    balance: () => wallet.coins,
    subscribe(cb) { subs.add(cb); cb(wallet.coins); return () => subs.delete(cb); },
    refresh,
    persistent,
    lastError: () => failed,
    earn: (amount, reason) => run(w => { const next = R.applyEarn(w, amount); return { wallet: next, value: next.coins }; }, () => wallet.coins, reason),
    spend: (amount, reason) => run(w => { const next = R.applySpend(w, amount); return { wallet: next, value: !!next }; }, () => false, reason),
    claimDaily: () => run(w => { const r = R.claimDaily(w, Date.now()); return { wallet: r.granted ? r.wallet : null, value: r.granted }; }, () => 0, 'daily'),
  };
})();
