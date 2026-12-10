// 이 파일은 jikeho.com 게임들이 같은 내용으로 복사해 쓴다. 고칠 때는 모든 게임에 똑같이 반영한다.
(function (root) {
  const START = 50, DAILY = 20, MATCH_WIN = 10;
  const KST_MS = 9 * 3600 * 1000;

  const count = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const pick = (table, key, what) => {
    if (!Object.prototype.hasOwnProperty.call(table, key)) throw new Error('unknown ' + what + ': ' + key);
    return table[key];
  };

  const num = (table, key, what) => {
    if (typeof key !== 'number') throw new Error('unknown ' + what + ': ' + key);
    return pick(table, key, what);
  };
  const MULT = { 1: 0.5, 2: 0.75, 3: 1, 4: 1.5, 5: 2 };
  const sized = bases => d => Math.max(1, Math.round(num(bases, d.size, 'size') * num(MULT, d.difficulty, 'difficulty')));

  // sports: score thresholds (highest first) per sport; golf compares total strokes with par instead
  const SPORT_TIERS = {
    kick: [[1500, 8], [1100, 6], [800, 5], [500, 3], [250, 2]],
    hoop: [[180, 8], [120, 6], [75, 5], [35, 3], [15, 2]],
    bat: [[1100, 8], [800, 6], [550, 5], [300, 3], [120, 2]],
  };
  function sportsReward(d) {
    if (d.sport === 'golf') {
      if (!Number.isFinite(d.score) || !Number.isFinite(d.par)) throw new Error('bad golf result');
      return d.score <= d.par ? 8 : d.score <= d.par + 5 ? 5 : 2;
    }
    const tiers = pick(SPORT_TIERS, d.sport, 'sport');
    const score = count(d.score);
    for (const [min, coins] of tiers) if (score >= min) return coins;
    return 1;
  }

  const REWARDS = {
    sudoku: sized({ 4: 2, 6: 5, 9: 10, 16: 25 }),
    nonogram: sized({ 5: 3, 10: 10, 15: 20, 20: 30 }),
    slitherlink: sized({ 5: 3, 7: 6, 10: 12, 15: 25 }),
    // size here is the size step 1..4 (smallest to largest board)
    minesweeper: sized({ 1: 3, 2: 8, 3: 15, 4: 25 }),
    hashi: sized({ 1: 3, 2: 8, 3: 15, 4: 25 }),
    kakuro: sized({ 1: 3, 2: 8, 3: 15, 4: 25 }),
    killersudoku: sized({ 1: 3, 2: 8, 3: 15, 4: 25 }),
    numberlink: sized({ 1: 3, 2: 8, 3: 15, 4: 25 }),
    numbaseball: d => (d.won === true ? 8 : 2),
    secretbid: d => (d.won === true ? 8 : 2),
    targetnumber: d => Math.min(20, Math.floor(count(d.score) / 10)),
    gaterun: d => (d.won === true ? 2 : 0),
    apple: d => Math.min(15, Math.floor(count(d.score) / 20)),
    pixelclear: d => (d.won === true ? 3 : 0),
    colorstop: d => (d.won === true ? 3 : 0),
    yarnpull: d => (d.won === true ? 3 : 0),
    mergedrop: d => Math.min(20, Math.floor(count(d.score) / 100)),
    merge2048: d => Math.min(20, Math.floor(count(d.score) / 500)),
    solitaire: d => num({ 1: 10, 3: 15 }, d.draw, 'draw'),
    sports: sportsReward,
    digdeep: d => (d.kind === 'layer' ? 3 : d.kind === 'ending' ? 20 : 0),
    marblerun: d => (d.kind === 'clear' ? 2 : d.kind === 'stars' ? 1 : 0),
    hillride: d => (d.kind === 'best' ? 2 : d.kind === 'milestone' ? 3 : 0),
  };

  const PRICES = {
    sudoku: { hint: () => 15, mistake: () => 20 },
    nonogram: { hint: d => num({ 5: 8, 10: 15, 15: 15, 20: 20 }, d.size, 'size'), mistake: () => 20 },
    slitherlink: { hint: () => 15, mistake: () => 20 },
    minesweeper: { hint: () => 15, shield: () => 20 },
    hashi: { hint: () => 15, check: () => 20 },
    kakuro: { hint: () => 15, check: () => 20 },
    killersudoku: { hint: () => 15, check: () => 20 },
    numberlink: { hint: () => 15, check: () => 20 },
    gaterun: { double: () => 30 },
    apple: { time: () => 15 },
    pixelclear: { tray: () => 20, undo: () => 10 },
    colorstop: { slot: () => 20, undo: () => 10, shuffle: () => 15, peek: () => 5 },
    yarnpull: { slot: () => 20, undo: () => 10, shuffle: () => 15 },
    mergedrop: { shake: () => 15, clear: () => 25 },
    merge2048: { undo: () => 10, clear: () => 25 },
    solitaire: { hint: () => 5, rescue: () => 30 },
    sports: { golf: () => 15, kick: () => 15, hoop: () => 15, bat: () => 15 },
    digdeep: { owl: () => 15, light: () => 10 },
    marblerun: { hint: () => 10, solve: () => 30 },
    hillride: { continue: () => 15, double: () => 20 },
  };

  const reward = (game, detail = {}) => pick(REWARDS, game, 'game')(detail);
  const price = (game, item, detail = {}) => pick(pick(PRICES, game, 'game'), item, 'item')(detail);

  const kstDay = nowMs => new Date(nowMs + KST_MS).toISOString().slice(0, 10);
  const dailyDue = (lastDaily, nowMs) => lastDaily !== kstDay(nowMs);

  function normalize(w) {
    const p = w || {};
    return { coins: count(p.coins), earned: count(p.earned), spent: count(p.spent), lastDaily: typeof p.lastDaily === 'string' ? p.lastDaily : null };
  }

  function checkAmount(amount) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error('bad amount: ' + amount);
  }

  function applyEarn(wallet, amount) {
    checkAmount(amount);
    const w = normalize(wallet);
    return { ...w, coins: w.coins + amount, earned: w.earned + amount };
  }

  function applySpend(wallet, amount) {
    checkAmount(amount);
    const w = normalize(wallet);
    if (w.coins < amount) return null;
    return { ...w, coins: w.coins - amount, spent: w.spent + amount };
  }

  function claimDaily(wallet, nowMs) {
    if (!dailyDue(wallet && wallet.lastDaily, nowMs)) return { wallet, granted: 0 };
    return { wallet: { ...applyEarn(wallet, DAILY), lastDaily: kstDay(nowMs) }, granted: DAILY };
  }

  const newWallet = () => ({ coins: START, earned: START, spent: 0, lastDaily: null });

  const api = { START, DAILY, MATCH_WIN, reward, price, kstDay, dailyDue, normalize, applyEarn, applySpend, claimDaily, newWallet };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CoinRules = api;
})(typeof window !== 'undefined' ? window : globalThis);
