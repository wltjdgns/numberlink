function App() {
  const breakpoint = useBreakpoint();
  const [screen, setScreen] = React.useState('main');
  const [puzzle, setPuzzle] = React.useState(DEFAULT_PUZZLE);
  const [result, setResult] = React.useState(null);
  const [best, setBest] = React.useState(undefined);
  const [account, setAccount] = React.useState('none');
  const [saved, setSaved] = React.useState(undefined);
  const [earned, setEarned] = React.useState(undefined);
  const [round, setRound] = React.useState(0);
  const [user, setUser] = React.useState(null);
  const [roomId, setRoomId] = React.useState(null);
  const [room, setRoom] = React.useState(null);
  const [chat, setChat] = React.useState([]);
  const [lobbyNotice, setLobbyNotice] = React.useState('');
  const roomOffRef = React.useRef(null);

  React.useEffect(() => {
    if (!FIREBASE_READY) { Coins.refresh(); return; }
    return auth.onAuthStateChanged(async u => {
      Coins.refresh();
      if (u && !u.isAnonymous) {
        const name = await window.fetchUserNickname(u.uid);
        setUser({ uid: u.uid, name, guest: false });
      } else {
        setUser(isGuest && currentUser ? { uid: currentUser.uid, name: currentUser.displayName, guest: true } : null);
      }
    });
  }, []);

  const leaveGuarded = screen === 'game' || !!roomId;
  const inPlay = screen === 'game' || !!(roomId && room && room.status === 'playing');
  React.useEffect(() => { GameHub.setPlaying(inPlay); }, [inPlay]);
  React.useEffect(() => {
    if (!leaveGuarded) return;
    const confirmLeave = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', confirmLeave);
    return () => window.removeEventListener('beforeunload', confirmLeave);
  }, [leaveGuarded]);

  const startGame = p => { setPuzzle(p); setRound(r => r + 1); setScreen('game'); };

  const handleGuest = async name => {
    const nickname = name?.trim() || '게스트' + Math.floor(Math.random() * 9000 + 1000);
    window.resetGuestSession();
    isGuest = true;
    let uid = 'guest-' + Math.random().toString(36).slice(2, 10);
    try {
      uid = (await auth.signInAnonymously()).user.uid;
    } catch (e) {
      console.warn('익명 로그인 실패:', e.code || e.message);
    }
    currentUser = { uid, displayName: nickname };
    Coins.refresh();
    setUser({ uid, name: nickname, guest: true });
  };

  const handleLogout = async () => {
    await window.logout();
    Coins.refresh();
    setUser(null);
    setScreen('main');
  };

  const handleFinish = async r => {
    const who = !currentUser ? 'none' : isGuest ? 'guest' : 'google';
    setResult(r);
    setAccount(who);
    setSaved(undefined);
    setBest(undefined);
    setEarned(undefined);
    setScreen('result');
    const key = 'solo:' + round;
    grantCoins(key, '완료', earnCoins(CoinRules.reward('numberlink', Numberlink.coinDetail(r.puzzle)), 'numberlink-clear'));
    setEarned(await grantCoins(key, '오늘의 첫 판', claimDailyCoins));
    if (who === 'none') return;
    setSaved(await window.saveNumberlinkRecord(r.puzzle, r.time, r.helped, r.entry));
    const fetched = await window.fetchNumberlinkRecords();
    const mine = fetched && fetched.records[GameRecords.recordKey(r.puzzle)];
    setBest(mine ? mine.bestTime : null);
  };

  const toMain = () => setScreen('main');

  const exitRoom = notice => {
    const id = roomId;
    if (roomOffRef.current) roomOffRef.current();
    roomOffRef.current = null;
    setRoomId(null);
    setRoom(null);
    setChat([]);
    setLobbyNotice(notice);
    if (id) window.leaveRoom(id, user.uid).catch(e => console.error('leaveRoom failed:', e));
  };

  React.useEffect(() => {
    if (!roomId) return;
    const offRoom = window.listenRoom(roomId, data => {
      if (!data || !data.players) {
        if (data) Promise.resolve().then(() => window.settleRoom(roomId)).catch(() => {});
        return exitRoom('방이 없어졌어요.');
      }
      if (!data.players[user.uid]) return exitRoom(data.kicked && data.kicked[user.uid] ? '방장이 방에서 내보냈어요.' : '연결이 끊겨서 방에서 나왔어요.');
      setRoom(data);
      if (!data.players[data.host]) Promise.resolve().then(() => window.settleRoom(roomId)).catch(() => {});
    });
    const offChat = window.listenChat(roomId, setChat);
    const offPresence = window.watchPresence(roomId, user.uid);
    const off = () => { offRoom(); offChat(); offPresence(); };
    roomOffRef.current = off;
    return () => { if (roomOffRef.current === off) { off(); roomOffRef.current = null; } };
  }, [roomId]);

  const joined = id => { setLobbyNotice(''); setRoomId(id); };

  let content;
  if (screen === 'game') {
    content = <GameScreen key={round} puzzle={puzzle} breakpoint={breakpoint} onFinish={handleFinish} onQuit={toMain} />;
  } else if (screen === 'difficulty') {
    content = <DifficultyScreen value={puzzle} onChange={setPuzzle} onStart={() => startGame(puzzle)} onBack={toMain} />;
  } else if (screen === 'result' && result) {
    content = <ResultScreen result={result} account={account} saved={saved} best={best} earned={earned} onAgain={() => startGame(result.puzzle)} onMain={toMain} />;
  } else if (screen === 'records') {
    content = <RecordsScreen onMain={toMain} />;
  } else if (screen === 'lobby' && user && roomId && room) {
    const leave = () => exitRoom('');
    if (room.status === 'playing' && room.boardData && room.startTime) {
      content = (
        <GameScreen key={roomId} breakpoint={breakpoint} onQuit={leave}
          multi={{ roomId, userId: user.uid, room, chat, displayName: user.name }} />
      );
    } else if (room.status === 'finished') {
      content = <MultiResultScreen room={room} roomId={roomId} userId={user.uid} chat={chat} displayName={user.name} onRematch={() => window.resetRoomForRematch(roomId)} onLeave={leave} />;
    } else {
      content = <WaitingRoom roomId={roomId} room={room} user={user} chat={chat} breakpoint={breakpoint} onLeave={leave} />;
    }
  } else if (screen === 'lobby' && user && roomId) {
    content = <ScreenPage><p style={{ fontSize: 16, color: 'var(--ink-mute)', textAlign: 'center', margin: 0 }}>방에 들어가는 중이에요</p></ScreenPage>;
  } else if (screen === 'lobby' && user) {
    content = <LobbyScreen key={lobbyNotice} user={user} notice={lobbyNotice} onJoined={joined} onBack={() => { setLobbyNotice(''); toMain(); }} />;
  } else {
    content = (
      <MainScreen
        user={user}
        offline={!FIREBASE_READY}
        onSolo={() => setScreen('difficulty')}
        onMulti={() => setScreen('lobby')}
        onRecords={() => setScreen('records')}
        onLogin={() => window.login()}
        onLogout={handleLogout}
        onGuest={handleGuest}
        onNickname={name => setUser(u => ({ ...u, name }))}
      />
    );
  }

  return (
    <div style={{
      height: '100%', overflowX: 'hidden', overflowY: screen === 'game' || (roomId && room && room.status === 'playing') ? 'hidden' : 'auto',
      background: 'var(--paper)', color: 'var(--ink)', fontFamily: 'var(--font-body)',
    }}>
      {content}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
