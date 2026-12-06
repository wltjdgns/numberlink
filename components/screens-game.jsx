const GS_formatClock = sec => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

const GS_smallButton = {
  minHeight: 44, padding: '0 14px', borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)',
  color: 'var(--ink)', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 14, cursor: 'pointer',
  touchAction: 'manipulation', userSelect: 'none',
};

const GS_DONE = { finished: true, gaveup: true };
const GS_savedMatches = new Set();
const GS_ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };
const GS_REFUSE = { number: '다른 숫자는 지나갈 수 없어요', fixed: '힌트로 그린 선은 그대로 둬요' };
const GS_status = c => `이은 쌍 ${c.joined}/${c.pairs} · 빈 칸 ${c.empty}`;
const GS_emptyNote = n => `모두 이었는데 빈 칸이 ${n}개 남았어요`;
const GS_CHECK_MS = 3000;

function GS_Opponents({ players, userId, layout }) {
  const list = Object.entries(players || {}).filter(([uid, p]) => uid !== userId && p.displayName).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  if (list.length === 0) return null;
  const row = layout === 'row';
  return (
    <div data-opponents style={row
      ? { display: 'flex', gap: 6, overflowX: 'auto', flexShrink: 0 }
      : { display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', flex: '0 1 auto', minHeight: 46 }}>
      {list.map(([uid, p]) => {
        const done = p.status === 'finished';
        const label = done ? '완료' : p.status === 'gaveup' ? '그만둠' : `${p.progress || 0}%`;
        return (
          <div key={uid} data-opponent style={{ flex: row ? '0 0 116px' : 'none', minWidth: 0, boxSizing: 'border-box', padding: '4px 8px', borderRadius: 10, border: '1px solid var(--hairline)', background: 'var(--paper-warm)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12, lineHeight: '16px' }}>
              <span style={{ ...GS_ellipsis, fontWeight: 600, color: 'var(--ink)' }}>{p.displayName}</span>
              <span style={{ flexShrink: 0, color: 'var(--ink-mute)' }}>채운 칸</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--paper-dark)', overflow: 'hidden' }}>
                <div style={{ width: `${done ? 100 : p.progress || 0}%`, height: '100%', background: done ? 'var(--accent)' : 'var(--mark-light)' }} />
              </div>
              <span style={{ flexShrink: 0, fontSize: 12, lineHeight: '16px', fontWeight: 700, color: 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums' }}>{label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function GameScreen({ puzzle: soloPuzzle, multi = null, onFinish, onQuit, breakpoint }) {
  const [game, setGame] = React.useState(null);
  const [now, setNow] = React.useState(Date.now());
  const [pausedAt, setPausedAt] = React.useState(null);
  const [area, setArea] = React.useState({ width: 0, height: 0 });
  const boardAreaRef = React.useRef(null);
  const { isMobile, isShortScreen, isLandscape: horizontal, isWide } = breakpoint;
  const finishedRef = React.useRef(false);
  const gameRef = React.useRef(null);
  gameRef.current = game;
  const mountedRef = React.useRef(true);
  React.useEffect(() => () => { mountedRef.current = false; }, []);
  const room = multi && multi.room;
  const userId = multi && multi.userId;
  const chat = (multi && multi.chat) || [];
  const lastChatId = chat.length ? chat[chat.length - 1].id : null;
  const chatSide = !!multi && horizontal && isWide && !isShortScreen;
  const [chatOpen, setChatOpen] = React.useState(chatSide);
  const [seenChatId, setSeenChatId] = React.useState(lastChatId);
  const [gaveUp, setGaveUp] = React.useState(false);
  const [toast, setToast] = React.useState(null);
  const [spending, setSpending] = React.useState(false);
  const spendingRef = React.useRef(false);
  const [refuse, setRefuse] = React.useState(null);
  const coins = useCoins();
  const sentRef = React.useRef(0);
  const [flag, setFlag] = React.useState(null);
  const prevPlayersRef = React.useRef(room ? room.players : null);
  const puzzle = multi ? (Numberlink.validBoard(room.boardData) ? { size: room.boardData.size, level: room.boardData.level } : roomPuzzle(room.config)) : soloPuzzle;
  const entryOf = (g, time, helped) => GameRecords.historyEntry({ ...puzzle, ends: g.ends }, NumberlinkGame.colouring(g), time, helped, Date.now());
  const coinDetail = Numberlink.coinDetail(puzzle);

  const badBoard = !!multi && !Numberlink.validBoard(room.boardData);
  React.useEffect(() => {
    if (multi) {
      const b = room.boardData;
      if (!badBoard) setGame(NumberlinkGame.create(b, room.startTime - window.getServerTimeOffset()));
      return;
    }
    let alive = true;
    Numberlink.generateAsync(soloPuzzle.size, soloPuzzle.level).then(p => {
      if (alive) setGame(NumberlinkGame.create(p, Date.now()));
    });
    return () => { alive = false; };
  }, [soloPuzzle]);

  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  React.useEffect(() => {
    if (window.__numberlinkHarness) window.__state = game;
    if (!game || finishedRef.current) return;
    if (game.finishedAt === null) return;
    finishedRef.current = true;
    if (multi) {
      const finishTime = Math.floor((game.finishedAt + window.getServerTimeOffset() - room.startTime) / 1000);
      window.finishMultiPlayer(multi.roomId, userId, finishTime).catch(e => console.error('finish failed:', e));
      const key = multi.roomId + ':' + room.startTime;
      if (!GS_savedMatches.has(key)) {
        GS_savedMatches.add(key);
        window.saveNumberlinkRecord(puzzle, finishTime, false, entryOf(game, finishTime, false));
      }
      grantCoins(key, '완료', earnCoins(CoinRules.reward('numberlink', coinDetail), 'numberlink-match-clear'));
      grantCoins(key, '오늘의 첫 판', claimDailyCoins);
      return;
    }
    const time = NumberlinkGame.elapsedSeconds(game, game.finishedAt);
    onFinish && onFinish({ time, puzzle, helped: game.helped, entry: entryOf(game, time, game.helped) });
  }, [game]);

  React.useEffect(() => {
    const el = boardAreaRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      setArea({ width: Math.max(0, Math.floor(r.width)), height: Math.max(0, Math.floor(r.height)) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [game !== null, horizontal]);

  React.useEffect(() => {
    if (!multi || !game || game.finishedAt !== null) return;
    const progress = NumberlinkGame.progress(game);
    if (progress === sentRef.current) return;
    sentRef.current = progress;
    window.updateMultiProgress(multi.roomId, userId, progress).catch(e => console.error('progress failed:', e));
  }, [game]);

  React.useEffect(() => {
    if (!multi) return;
    const check = () => {
      if (room.status === 'playing' && RoomRules.shouldFinishRoom(room.players, room.deadlineAt, Date.now() + window.getServerTimeOffset())) {
        window.finishRoom(multi.roomId).catch(() => {});
      }
    };
    check();
    const t = setInterval(check, 1000);
    return () => clearInterval(t);
  }, [room]);

  React.useEffect(() => {
    if (!multi) return;
    const prev = prevPlayersRef.current || {};
    const names = Object.entries(room.players || {})
      .filter(([uid, p]) => uid !== userId && p.status === 'finished' && (!prev[uid] || prev[uid].status !== 'finished'))
      .map(([, p]) => p.displayName);
    prevPlayersRef.current = room.players;
    if (names.length) setToast(names.join(', ') + ' 완료');
  }, [room]);

  React.useEffect(() => {
    if (!flag) return;
    const t = setTimeout(() => setFlag(null), GS_CHECK_MS);
    return () => clearTimeout(t);
  }, [flag]);

  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const chatShown = !!multi && chatOpen;
  React.useEffect(() => { if (chatShown) setSeenChatId(lastChatId); }, [chatShown, lastChatId]);

  const myStatus = multi && room.players && room.players[userId] ? room.players[userId].status : null;
  const watching = !!multi && (GS_DONE[myStatus] || gaveUp || (game !== null && game.finishedAt !== null));
  const chatCoversBoard = chatShown && !chatSide;
  const active = game !== null && pausedAt === null && !watching && !chatCoversBoard && game.finishedAt === null && !spending;
  const activeRef = React.useRef(active);
  activeRef.current = active;
  const commitDrag = React.useCallback(d => { if (activeRef.current) setGame(s => NumberlinkGame.commit(s, d, Date.now())); }, []);
  const clearPair = React.useCallback(k => { if (activeRef.current) setGame(s => NumberlinkGame.clearPair(s, k, Date.now())); }, []);
  const refused = React.useCallback(kind => setRefuse({ kind, at: Date.now() }), []);
  const undoStep = () => {
    if (!active) return;
    setGame(s => NumberlinkGame.undo(s));
  };
  const clearBoard = () => {
    if (!active) return;
    setGame(s => NumberlinkGame.clearAll(s, Date.now()));
  };
  React.useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !BP_isTyping(document.activeElement)) {
        e.preventDefault();
        if (activeRef.current) setGame(s => NumberlinkGame.undo(s));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  React.useEffect(() => {
    if (!refuse) return;
    const t = setTimeout(() => setRefuse(null), 1800);
    return () => clearTimeout(t);
  }, [refuse]);

  const buyHelp = async (item, apply) => {
    if (multi || !active || spendingRef.current) return;
    spendingRef.current = true;
    setSpending(true);
    const price = CoinRules.price('numberlink', item);
    try {
      const { value: paid, ok } = await coinStatus(Coins.spend(price, 'numberlink-' + item));
      if (!paid) {
        if (!ok && mountedRef.current) setToast('코인을 쓰지 못했어요. 잠시 뒤에 다시 해 주세요.');
        return;
      }
      const cur = gameRef.current;
      const next = mountedRef.current ? apply(cur, Date.now()) : cur;
      if (next === cur) Coins.earn(price, 'refund');
      else setGame(next);
    } finally {
      spendingRef.current = false;
      if (mountedRef.current) setSpending(false);
    }
  };
  // paid check: always charged, since "nothing is wrong" is also what is bought; the answer is read only after paying
  const checkWrong = () => {
    if (!active) return;
    if (!window.confirm(`틀린 선 확인에 ${CoinRules.price('numberlink', 'check')}코인을 써요. 틀린 선이 없어도 코인이 들어요.`)) return;
    buyHelp('check', s => {
      const segments = NumberlinkGame.wrongSegments(s);
      if (segments.length) setFlag({ segments }); else setToast('틀린 선이 없어요');
      return { ...s, helped: true };
    });
  };
  const hintPath = () => {
    if (!active) return;
    buyHelp('hint', (s, t) => NumberlinkGame.revealPair(s, NumberlinkGame.hintPair(s), t));
  };

  const pause = () => {
    if (!active) return;
    setPausedAt(Date.now());
  };
  const resume = () => {
    const d = Date.now() - pausedAt;
    setGame(s => ({ ...s, startedAt: s.startedAt + d }));
    setPausedAt(null);
  };
  const quit = () => {
    const ask = !multi ? '그만 나갈까요? 이번 판 기록은 남지 않아요.' : watching ? '방에서 나갈까요?' : '방에서 나갈까요? 이번 판 결과에서 빠져요.';
    if (!window.confirm(ask)) return;
    onQuit && onQuit();
  };
  const giveUp = () => {
    if (!window.confirm('그만두고 순위를 볼까요?')) return;
    setGaveUp(true);
    window.giveUpMulti(multi.roomId, userId).catch(e => console.error('give up failed:', e));
  };

  const compact = isMobile || isShortScreen;
  const pad = compact ? 8 : 16;

  if (!game) {
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-body)', fontSize: 18, color: 'var(--ink-mute)' }}>
        {badBoard ? '퍼즐을 불러오지 못했어요.' : '판을 만드는 중'}
        {badBoard && <button style={GS_smallButton} onClick={() => onQuit && onQuit()}>나가기</button>}
      </div>
    );
  }

  const elapsed = Math.max(0, NumberlinkGame.elapsedSeconds(game, pausedAt ?? now));
  const remaining = multi ? RoomRules.remainingSeconds(room.deadlineAt, window.getServerTimeOffset(), now) : null;
  const chatIndex = chat.findIndex(m => m.id === seenChatId);
  const unread = chatShown ? 0 : chat.slice(chatIndex + 1).filter(m => m.userId !== userId).length;
  const multiButton = { ...GS_smallButton, padding: '0 10px' };
  const hudButton = multi || compact ? multiButton : GS_smallButton;

  const chatPanel = style => (
    <RoomChat roomId={multi.roomId} userId={userId} displayName={multi.displayName} messages={chat}
      onClose={watching ? null : () => setChatOpen(false)} emptyText="푸는 중에도 채팅할 수 있어요." style={style} />
  );
  const chatToggle = multi && !(chatSide && chatOpen) && (
    <button data-chat="toggle" style={{ ...multiButton, position: 'relative' }} onClick={() => setChatOpen(o => !o)}>
      채팅
      {unread > 0 && (
        <span data-chat="unread" style={{
          position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, padding: '0 5px', boxSizing: 'border-box', borderRadius: 10,
          background: 'var(--accent)', color: 'var(--paper)', fontSize: 12, lineHeight: '20px', textAlign: 'center',
        }}>{unread > 9 ? '9+' : unread}</span>
      )}
    </button>
  );
  const deadlineLine = remaining !== null && (
    <div data-hud="deadline" style={{ flexShrink: 0, fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15, color: 'var(--danger)', fontVariantNumeric: 'tabular-nums' }}>
      남은 시간 {GS_formatClock(remaining)}
    </div>
  );
  const toastBox = toast && (
    <div data-toast style={{ position: 'absolute', left: 0, right: 0, top: pad + 52, zIndex: 20, display: 'flex', justifyContent: 'center', pointerEvents: 'none', padding: '0 16px' }}>
      <div style={{ ...GS_ellipsis, maxWidth: '100%', padding: '10px 16px', borderRadius: 12, background: 'var(--ink)', color: 'var(--paper)', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15 }}>{toast}</div>
    </div>
  );

  if (watching) {
    const ranked = RoomRules.rankPlayers(room.players);
    const me = ranked.find(p => p.uid === userId);
    const mine = me && me.status === 'finished' ? `내 기록 ${GS_formatClock(me.finishTime)}` : '그만뒀어요';
    return (
      <div style={{ height: '100%', overflow: 'hidden', boxSizing: 'border-box', padding: pad, display: 'flex', flexDirection: horizontal ? 'row' : 'column', gap: pad, background: 'var(--paper)', position: 'relative', fontFamily: 'var(--font-body)' }}>
        {toastBox}
        <div style={{ flex: horizontal ? 1 : '1 1 55%', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 560, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 20, color: 'var(--ink)' }}>실시간 순위</div>
              <div style={{ ...GS_ellipsis, fontSize: 14, color: 'var(--ink-mute)', fontVariantNumeric: 'tabular-nums' }}>{mine}</div>
            </div>
            <button style={multiButton} onClick={quit}>나가기</button>
          </div>
          {deadlineLine || <div style={{ flexShrink: 0, fontSize: 14, color: 'var(--ink-mute)' }}>다른 사람이 끝내기를 기다리는 중</div>}
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <RoomStandings ranked={ranked} userId={userId} live />
          </div>
        </div>
        {chatPanel(horizontal ? { width: 'min(340px, 45%)', flexShrink: 0 } : { flex: '1 1 45%', width: '100%', maxWidth: 560, margin: '0 auto' })}
      </div>
    );
  }

  const topBar = (
    <div style={{ display: 'flex', alignItems: 'center', gap: multi || compact ? 6 : 8, flexWrap: 'wrap', flexShrink: 0 }}>
      <span data-hud="time" style={{ fontFamily: 'var(--font-num)', fontWeight: 700, fontSize: compact ? 22 : 28, color: 'var(--ink)', minWidth: multi || compact ? 0 : 64 }}>{GS_formatClock(elapsed)}</span>
      <span style={{ flex: 1 }} />
      {!multi && <CoinPill />}
      {!multi && <button style={hudButton} onClick={pause} disabled={pausedAt !== null}>멈춤</button>}
      {chatToggle}
      {multi && <button style={multiButton} onClick={giveUp}>그만하기</button>}
      <button style={hudButton} onClick={quit}>나가기</button>
    </div>
  );

  const pausedCover = (
    <div style={{ width: Math.min(area.width, area.height), height: Math.min(area.width, area.height), background: 'var(--paper-warm)', border: '2px solid var(--ink)', boxSizing: 'border-box', borderRadius: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 24, color: 'var(--ink)' }}>잠깐 멈췄어요</span>
      <button style={{ ...GS_smallButton, background: 'var(--mark)', color: 'var(--paper)', borderColor: 'var(--mark)', padding: '0 24px', fontSize: 16 }} onClick={resume}>계속하기</button>
    </div>
  );

  const boardArea = (
    <div ref={boardAreaRef} style={{ position: 'relative', flex: horizontal ? '0 1 640px' : 1, alignSelf: 'stretch', minWidth: 0, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {area.width > 0 && area.height > 0 && (pausedAt !== null ? pausedCover : (
        <NumberlinkBoard state={game} size={area} onCommit={commitDrag} onClear={clearPair} onRefuse={refused}
          flagged={flag && flag.segments} disabled={!active} />
      ))}
      {chatCoversBoard && chatPanel({ position: 'absolute', inset: 0, zIndex: 10 })}
    </div>
  );

  const hintPrice = CoinRules.price('numberlink', 'hint');
  const checkPrice = CoinRules.price('numberlink', 'check');
  const helps = multi ? [] : [
    { label: `힌트 ${hintPrice}`, disabled: !active || coins < hintPrice, onClick: hintPath },
    { label: `틀린 선 ${checkPrice}`, disabled: !active || coins < checkPrice || !game.paths.some(q => q.length >= 2), onClick: checkWrong },
  ];
  const tally = NumberlinkGame.counts(game);
  const note = refuse ? GS_REFUSE[refuse.kind] : tally.joined === tally.pairs && tally.empty > 0 ? GS_emptyNote(tally.empty) : null;
  const tools = (
    <NumberlinkTools onUndo={undoStep} onClear={clearBoard} disabled={pausedAt !== null || chatCoversBoard} helps={helps}
      status={GS_status(tally)} note={note} />
  );

  return (
    <div style={{ height: '100%', overflow: 'hidden', boxSizing: 'border-box', padding: pad, display: 'flex', background: 'var(--paper)', position: 'relative' }}>
      {toastBox}
      {horizontal ? (
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: pad * 2 }}>
          {boardArea}
          <div style={{ width: multi ? 'min(340px, 45%)' : 'min(420px, 45%)', flexShrink: 0, alignSelf: multi ? 'stretch' : 'auto', minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: compact ? 10 : 20 }}>
            {topBar}
            {deadlineLine}
            {multi && <GS_Opponents players={room.players} userId={userId} layout="list" />}
            {tools}
          </div>
          {chatSide && chatOpen && chatPanel({ width: 300, flexShrink: 0, height: 'min(640px, 100%)' })}
        </div>
      ) : (
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: compact ? 8 : 16, margin: '0 auto', maxWidth: 640 }}>
          {topBar}
          {deadlineLine}
          {multi && <GS_Opponents players={room.players} userId={userId} layout="row" />}
          {boardArea}
          {tools}
        </div>
      )}
    </div>
  );
}

Object.assign(window, { GameScreen, formatClock: GS_formatClock });
