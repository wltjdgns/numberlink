const LB_ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };
const LB_title = { fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--ink)', margin: 0 };
const LB_note = { fontSize: 14, color: 'var(--ink-mute)', margin: 0, lineHeight: 1.5 };
const LB_noLimit = config => (config && config.timeLimit === false ? ' · 시간제한 없음' : '');
const LB_label = { fontSize: 13, fontWeight: 600, color: 'var(--ink-soft)', marginBottom: 6, display: 'block' };
const LB_input = {
  width: '100%', minWidth: 0, minHeight: 48, padding: '12px 14px', borderRadius: 12, border: '1px solid var(--hairline)',
  fontFamily: 'var(--font-body)', fontSize: 16, background: 'var(--paper)', color: 'var(--ink)', boxSizing: 'border-box',
};
const LB_card = {
  width: 'min(440px, 100%)', boxSizing: 'border-box', background: 'var(--paper)', borderRadius: 16, border: '1px solid var(--hairline)',
  padding: 'clamp(16px, 4vw, 24px)', display: 'flex', flexDirection: 'column', gap: 16,
};
const LB_smallButton = {
  minHeight: 44, padding: '0 14px', borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)', color: 'var(--ink)',
  fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 14, cursor: 'pointer', flexShrink: 0,
};
const LB_badge = { fontSize: 12, fontWeight: 600, borderRadius: 6, padding: '3px 8px', flexShrink: 0, background: 'var(--paper-dark)', color: 'var(--ink-soft)' };
const LB_errorText = e => (e && e.userFacing ? e.message : '연결하지 못했어요. 잠시 뒤에 다시 해 주세요.');
const LB_clock = ts => {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function LB_Error({ children }) {
  if (!children) return null;
  return <div role="alert" style={{ padding: '10px 14px', borderRadius: 12, border: '1px solid var(--danger)', background: 'var(--paper)', color: 'var(--danger)', fontSize: 14 }}>{children}</div>;
}

function LB_Segment({ label, options, value, onChange }) {
  return (
    <div>
      <span style={LB_label}>{label}</span>
      <div style={{ display: 'flex', gap: 8 }}>
        {options.map(([v, text]) => (
          <button key={v} onClick={() => onChange(v)} style={{
            ...LB_smallButton, flex: '1 1 0', minWidth: 0, padding: '0 6px',
            background: value === v ? 'var(--ink)' : 'var(--paper)', color: value === v ? 'var(--paper)' : 'var(--ink)',
            borderColor: value === v ? 'var(--ink)' : 'var(--hairline)',
          }}>{text}</button>
        ))}
      </div>
    </div>
  );
}

function RoomChat({ roomId, userId, displayName, messages, onClose, emptyText = '아직 조용해요.', style }) {
  const [text, setText] = React.useState('');
  const listRef = React.useRef(null);
  React.useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = () => {
    if (!text.trim()) return;
    const t = text;
    setText('');
    window.sendChatMessage(roomId, userId, displayName, t).catch(e => console.error('chat send failed:', e));
  };

  return (
    <div data-chat="panel" style={{
      display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0, boxSizing: 'border-box', overflow: 'hidden',
      background: 'var(--paper)', border: '1px solid var(--hairline)', borderRadius: 16, ...style,
    }}>
      <div style={{ minHeight: 44, padding: '0 4px 0 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--hairline)', flexShrink: 0 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, color: 'var(--ink)' }}>채팅</span>
        {onClose && <button onClick={onClose} style={{ ...LB_smallButton, border: 'none', background: 'transparent', color: 'var(--ink-soft)' }}>닫기</button>}
      </div>
      <div ref={listRef} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {messages.length === 0 && <div style={{ ...LB_note, fontSize: 13, textAlign: 'center', marginTop: 16 }}>{emptyText}</div>}
        {messages.map(m => {
          const mine = m.userId === userId;
          return (
            <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start', minWidth: 0 }}>
              {!mine && <span style={{ ...LB_ellipsis, maxWidth: '85%', fontSize: 12, color: 'var(--ink-mute)', marginBottom: 3, paddingLeft: 4 }}>{m.displayName}</span>}
              <div style={{
                maxWidth: '85%', padding: '8px 12px', borderRadius: 14, fontSize: 14, lineHeight: 1.4, overflowWrap: 'anywhere',
                background: mine ? 'var(--mark)' : 'var(--paper-warm)', color: mine ? 'var(--paper)' : 'var(--ink)',
                border: mine ? '1px solid var(--mark)' : '1px solid var(--hairline)',
              }}>{m.text}</div>
              <span style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 3, padding: '0 4px', fontVariantNumeric: 'tabular-nums' }}>{LB_clock(m.timestamp)}</span>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid var(--hairline)', flexShrink: 0 }}>
        <input
          data-chat="input" style={{ ...LB_input, flex: 1, minHeight: 44, padding: '8px 12px' }} type="text" maxLength={120}
          placeholder="메시지 입력" value={text} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
        />
        <button data-chat="send" onClick={send} disabled={!text.trim()} style={{
          ...LB_smallButton, border: 'none', background: text.trim() ? 'var(--mark)' : 'var(--hairline)', color: text.trim() ? 'var(--paper)' : 'var(--ink-soft)',
          cursor: text.trim() ? 'pointer' : 'default',
        }}>전송</button>
      </div>
    </div>
  );
}

function RoomStandings({ ranked, userId, live = false }) {
  return (
    <div data-standings style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {ranked.map(p => {
        const done = p.status === 'finished';
        const state = done ? null : p.status === 'gaveup' ? '그만둠' : live ? '푸는 중' : null;
        return (
          <div key={p.uid} style={{
            display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '6px 14px', boxSizing: 'border-box', borderRadius: 12,
            border: '1px solid var(--hairline)', background: p.uid === userId ? 'var(--paper-warm)' : 'var(--paper)',
          }}>
            <span style={{ width: 30, flexShrink: 0, fontFamily: 'var(--font-num)', fontWeight: 700, fontSize: 18, color: done ? 'var(--accent)' : 'var(--ink-soft)', fontVariantNumeric: 'tabular-nums' }}>{p.rank}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
                <span style={{ ...LB_ellipsis, fontWeight: p.uid === userId ? 700 : 500, fontSize: 15, color: 'var(--ink)' }}>{p.displayName}</span>
                {p.uid === userId && <span style={{ fontSize: 12, color: 'var(--ink-mute)', flexShrink: 0 }}>(나)</span>}
              </div>
              {!done && (
                <div style={{ marginTop: 4, height: 6, borderRadius: 3, background: 'var(--paper-dark)', overflow: 'hidden' }}>
                  <div style={{ width: `${p.progress}%`, height: '100%', background: 'var(--mark-light)' }} />
                </div>
              )}
            </div>
            <div style={{ flexShrink: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>{done ? formatClock(p.finishTime) : `${p.progress}%`}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>{done ? '완료' : `${state ? `${state} · ` : ''}채운 칸`}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LB_PasswordModal({ roomId, error, busy, onJoin, onCancel }) {
  const [pw, setPw] = React.useState('');
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', opacity: 0.7 }} />
      <div style={{ ...LB_card, position: 'relative', width: 'min(400px, calc(100% - 32px))', maxHeight: 'calc(100% - 32px)', overflowY: 'auto' }}>
        <h2 style={{ ...LB_title, fontSize: 20 }}>비공개 방</h2>
        <p style={LB_note}>방 코드 {roomId}</p>
        <LB_Error>{error}</LB_Error>
        <input autoFocus style={LB_input} type="text" placeholder="비밀번호" value={pw}
          onChange={e => setPw(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && pw.trim()) onJoin(pw); }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <PrimaryButton onClick={() => onJoin(pw)} disabled={busy || !pw.trim()}>참가</PrimaryButton>
          <PrimaryButton variant="secondary" onClick={onCancel}>취소</PrimaryButton>
        </div>
      </div>
    </div>
  );
}

function LobbyScreen({ user, notice = '', onJoined, onBack }) {
  const [step, setStep] = React.useState('menu');
  const [error, setError] = React.useState(notice);
  const [busy, setBusy] = React.useState(false);
  const [code, setCode] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [isPublic, setIsPublic] = React.useState(true);
  const [timeLimit, setTimeLimit] = React.useState(true);
  const [password, setPassword] = React.useState('');
  const [puzzle, setPuzzle] = React.useState(DEFAULT_PUZZLE);
  const [rooms, setRooms] = React.useState(null);
  const [prompt, setPrompt] = React.useState(null);

  React.useEffect(() => (step === 'browse' ? window.listenRooms(setRooms) : undefined), [step]);

  const go = s => { setError(''); setStep(s); };
  const run = async fn => {
    setBusy(true);
    setError('');
    try { await fn(); } finally { setBusy(false); }
  };

  const join = (roomId, pw) => run(async () => {
    try {
      await window.joinRoom(roomId, user.uid, user.name, pw || null);
      onJoined(roomId);
    } catch (e) {
      if (e.code === 'password') {
        setPrompt(roomId);
        if (pw) setError(e.message);
      } else {
        setError(LB_errorText(e));
      }
    }
  });

  const joinByCode = () => {
    const rid = code.trim().toUpperCase();
    if (rid.length !== 6) return setError('방 코드 6자리를 적어 주세요.');
    join(rid);
  };

  const create = () => {
    const pw = password.trim();
    if (!isPublic && !pw) return setError('비공개 방은 비밀번호가 필요해요.');
    run(async () => {
      try {
        const { roomId } = await window.createRoom({ size: puzzle.size, difficulty: puzzle.level, timeLimit }, isPublic, user.uid, user.name, isPublic ? null : pw, title.trim() || `${user.name}의 방`);
        onJoined(roomId);
      } catch (e) {
        setError(LB_errorText(e));
      }
    });
  };

  if (step === 'create') {
    return (
      <ScreenPage width={440}>
        <h1 style={LB_title}>방 만들기</h1>
        <LB_Error>{error}</LB_Error>
        <div>
          <span style={LB_label}>방 제목</span>
          <input style={LB_input} type="text" maxLength={30} placeholder={`${user.name}의 방`} value={title} onChange={e => setTitle(e.target.value)} />
        </div>
        <PuzzlePicker value={puzzle} onChange={setPuzzle} />
        <LB_Segment label="시간제한" options={[[true, '첫 완주 후 3분'], [false, '없음']]} value={timeLimit} onChange={setTimeLimit} />
        <LB_Segment label="공개 여부" options={[[true, '공개'], [false, '비공개']]} value={isPublic} onChange={setIsPublic} />
        {!isPublic && (
          <div>
            <span style={LB_label}>비밀번호</span>
            <input style={LB_input} type="text" maxLength={20} placeholder="참가할 때 입력할 비밀번호" value={password} onChange={e => setPassword(e.target.value)} />
          </div>
        )}
        <PrimaryButton onClick={create} disabled={busy}>{busy ? '만드는 중' : '방 만들기'}</PrimaryButton>
        <PrimaryButton variant="ghost" onClick={() => go('menu')}>뒤로</PrimaryButton>
      </ScreenPage>
    );
  }

  if (step === 'browse') {
    return (
      <ScreenPage width={560}>
        <h1 style={LB_title}>방 목록</h1>
        <LB_Error>{!prompt && error}</LB_Error>
        {rooms === null ? <p style={{ ...LB_note, textAlign: 'center', padding: '24px 0' }}>불러오는 중</p>
          : rooms.length === 0 ? <p style={{ ...LB_note, textAlign: 'center', padding: '24px 0' }}>지금 기다리는 방이 없어요. 방을 만들어 볼까요?</p>
          : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {rooms.map(r => {
                const full = r.playerCount >= 10;
                return (
                  <div key={r.roomId} data-room={r.roomId} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 12, background: 'var(--paper)', border: '1px solid var(--hairline)' }}>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <span style={{ ...LB_ellipsis, fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>{r.title || `${r.hostName}의 방`}</span>
                      </div>
                      <div style={{ ...LB_ellipsis, fontSize: 13, color: 'var(--ink-mute)', fontVariantNumeric: 'tabular-nums' }}>
                        {r.roomId} · {puzzleLabel(roomPuzzle(r.config))}{LB_noLimit(r.config)} · {r.playerCount}/10명 · 방장 {r.hostName}
                      </div>
                    </div>
                    <button disabled={busy || full} onClick={() => join(r.roomId)} style={{
                      ...LB_smallButton, border: 'none', background: full ? 'var(--hairline)' : 'var(--accent)', color: full ? 'var(--ink-soft)' : 'var(--paper)', cursor: full ? 'default' : 'pointer',
                    }}>{full ? '꽉 참' : '참가'}</button>
                  </div>
                );
              })}
            </div>
          )}
        <PrimaryButton variant="ghost" onClick={() => go('menu')}>뒤로</PrimaryButton>
        {prompt && <LB_PasswordModal roomId={prompt} error={error} busy={busy} onJoin={pw => join(prompt, pw)} onCancel={() => { setPrompt(null); setError(''); }} />}
      </ScreenPage>
    );
  }

  return (
    <ScreenPage>
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <h1 style={{ ...LB_title, fontSize: 26 }}>멀티플레이</h1>
        <p style={{ ...LB_note, marginTop: 6 }}>같은 퍼즐을 먼저 다 이으면 이겨요.</p>
      </div>
      <LB_Error>{!prompt && error}</LB_Error>
      <PrimaryButton onClick={() => go('create')}>방 만들기</PrimaryButton>
      <PrimaryButton variant="secondary" onClick={() => { setRooms(null); go('browse'); }}>방 목록</PrimaryButton>
      <div style={{ display: 'flex', gap: 8 }}>
        <input style={{ ...LB_input, flex: 1, textAlign: 'center', letterSpacing: '0.1em', textTransform: 'uppercase' }} type="text" maxLength={6}
          placeholder="방 코드 6자리" value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') joinByCode(); }} />
        <button onClick={joinByCode} disabled={busy} style={{ ...LB_smallButton, minHeight: 48 }}>참가</button>
      </div>
      <PrimaryButton variant="ghost" onClick={onBack}>처음으로</PrimaryButton>
      {prompt && <LB_PasswordModal roomId={prompt} error={error} busy={busy} onJoin={pw => join(prompt, pw)} onCancel={() => { setPrompt(null); setError(''); }} />}
    </ScreenPage>
  );
}

function WaitingRoom({ roomId, room, user, chat, breakpoint, onLeave }) {
  const { isDesktop, isShortScreen } = breakpoint || {};
  const [tab, setTab] = React.useState('room');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const aliveRef = React.useRef(true);
  const runningRef = React.useRef(false);
  React.useEffect(() => () => { aliveRef.current = false; }, []);

  const isHost = room.host === user.uid;
  const players = Object.entries(room.players || {}).filter(([, p]) => p.displayName).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  const others = players.filter(([uid]) => uid !== room.host);
  const allReady = others.length > 0 && others.every(([, p]) => p.ready);
  const me = room.players[user.uid] || {};

  React.useEffect(() => {
    if (isHost && room.countdown && !runningRef.current) window.setRoomCountdown(roomId, null).catch(() => {});
  }, [isHost, room.countdown]);

  const latestRef = React.useRef(room);
  latestRef.current = room;
  const canStart = r => {
    const ps = Object.entries(r.players || {}).filter(([, p]) => p.displayName);
    return r.host === user.uid && ps.length >= 2 && ps.every(([uid, p]) => uid === r.host || p.ready);
  };

  const start = async () => {
    if (!isHost || !allReady || runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setError('');
    const cancel = message => {
      window.setRoomCountdown(roomId, null).catch(() => {});
      if (aliveRef.current) setError(message);
    };
    // the puzzle is built during the countdown so a large one does not hold up the start
    const { size, level } = roomPuzzle(room.config);
    const board = Numberlink.generateAsync(size, level);
    try {
      for (const n of [3, 2, 1]) {
        if (!aliveRef.current || !canStart(latestRef.current)) return cancel('누가 준비를 풀어서 시작을 멈췄어요.');
        await window.setRoomCountdown(roomId, n);
        await new Promise(r => setTimeout(r, 1000));
      }
      if (!aliveRef.current || !canStart(latestRef.current)) return cancel('누가 준비를 풀어서 시작을 멈췄어요.');
      await window.startMultiGame(roomId, await board);
    } catch (e) {
      console.error('start failed:', e);
      cancel(e && e.userFacing ? e.message : '시작하지 못했어요. 다시 눌러 주세요.');
    } finally {
      runningRef.current = false;
      if (aliveRef.current) setBusy(false);
    }
  };

  const toggleReady = () => window.setPlayerReady(roomId, user.uid, !me.ready).catch(e => console.error('ready failed:', e));
  const kick = uid => window.kickPlayer(roomId, uid).catch(e => console.error('kick failed:', e));

  const panel = (
    <>
      <div>
        <h1 style={LB_title}>대기실</h1>
        <p data-puzzle style={{ ...LB_note, ...LB_ellipsis, marginTop: 4 }}>{puzzleLabel(roomPuzzle(room.config))}{LB_noLimit(room.config)} · {room.title || '대결 방'}</p>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 16px', borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, color: 'var(--ink-mute)' }}>방 코드</div>
          <div data-room-code style={{ fontFamily: 'var(--font-num)', fontSize: 28, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' }}>{roomId}</div>
        </div>
        <button style={LB_smallButton} onClick={() => navigator.clipboard && navigator.clipboard.writeText(roomId).catch(() => {})}>복사</button>
      </div>
      <LB_Error>{error}</LB_Error>
      <div>
        <div style={{ ...LB_label, fontVariantNumeric: 'tabular-nums' }}>참가자 {players.length}/10</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {players.map(([uid, p]) => (
            <div key={uid} style={{
              display: 'flex', alignItems: 'center', gap: 8, minHeight: 52, padding: '4px 6px 4px 14px', boxSizing: 'border-box', borderRadius: 12,
              border: '1px solid var(--hairline)', background: uid === user.uid ? 'var(--paper-warm)' : 'var(--paper)',
            }}>
              <span style={{ ...LB_ellipsis, flex: 1, fontSize: 15, fontWeight: uid === user.uid ? 700 : 500, color: 'var(--ink)' }}>{p.displayName}</span>
              {uid === user.uid && <span style={{ fontSize: 12, color: 'var(--ink-mute)', flexShrink: 0 }}>(나)</span>}
              {uid === room.host ? <span style={LB_badge}>방장</span>
                : <span style={{ ...LB_badge, background: p.ready ? 'var(--mark)' : 'var(--paper-dark)', color: p.ready ? 'var(--paper)' : 'var(--ink-soft)' }}>{p.ready ? '준비' : '대기'}</span>}
              {isHost && uid !== user.uid && <button onClick={() => kick(uid)} style={{ ...LB_smallButton, padding: '0 10px', color: 'var(--danger)', background: 'var(--paper)' }}>강퇴</button>}
            </div>
          ))}
        </div>
      </div>
      {isHost
        ? <PrimaryButton onClick={start} disabled={busy || !allReady}>{busy ? '시작하는 중' : others.length === 0 ? '두 명부터 할 수 있어요' : !allReady ? '모두 준비하기를 기다려요' : '시작'}</PrimaryButton>
        : <PrimaryButton variant={me.ready ? 'secondary' : 'primary'} onClick={toggleReady}>{me.ready ? '준비 취소' : '준비'}</PrimaryButton>}
      <PrimaryButton variant="ghost" onClick={onLeave}>나가기</PrimaryButton>
    </>
  );

  const chatPanel = style => <RoomChat roomId={roomId} userId={user.uid} displayName={user.name} messages={chat} emptyText="기다리는 동안 이야기 나눠요." style={style} />;
  const overlay = room.countdown > 0 && (
    <div data-countdown style={{ position: 'fixed', inset: 0, zIndex: 300, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'var(--scrim)', opacity: 0.88 }} />
      <div style={{ position: 'relative', fontSize: 16, color: 'var(--ink-soft)', marginBottom: 16 }}>시작까지</div>
      <div style={{ position: 'relative', fontFamily: 'var(--font-num)', fontSize: 'clamp(88px, 28vmin, 140px)', fontWeight: 700, lineHeight: 1, color: 'var(--accent)' }}>{room.countdown}</div>
    </div>
  );

  if (isDesktop && !isShortScreen) {
    return (
      <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', padding: '24px 16px', boxSizing: 'border-box', background: 'var(--paper-warm)', fontFamily: 'var(--font-body)' }}>
        {overlay}
        <div style={{ margin: 'auto', width: 'min(780px, 100%)', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'center', gap: 20 }}>
          <div style={{ ...LB_card, width: 'min(420px, 100%)' }}>{panel}</div>
          {chatPanel({ width: 'min(320px, 100%)', height: 'min(560px, calc(100dvh - 48px))' })}
        </div>
      </div>
    );
  }

  const tabButton = (key, text) => (
    <button onClick={() => setTab(key)} style={{
      flex: 1, minHeight: 48, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: 15,
      color: tab === key ? 'var(--ink)' : 'var(--ink-mute)', borderBottom: `2px solid ${tab === key ? 'var(--accent)' : 'transparent'}`, marginBottom: -1,
    }}>{text}</button>
  );
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--paper-warm)', fontFamily: 'var(--font-body)' }}>
      {overlay}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--hairline)', background: 'var(--paper)', flexShrink: 0 }}>
        {tabButton('room', '대기실')}
        {tabButton('chat', '채팅')}
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: tab === 'room' ? 'auto' : 'hidden', padding: 12 }}>
        {tab === 'room'
          ? <div style={{ ...LB_card, margin: 'auto', flexShrink: 0 }}>{panel}</div>
          : chatPanel({ flex: 1, width: 'min(560px, 100%)', margin: '0 auto' })}
      </div>
    </div>
  );
}

Object.assign(window, { LobbyScreen, WaitingRoom, RoomChat, RoomStandings });
