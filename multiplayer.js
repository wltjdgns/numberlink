const MP_ROOT = 'numberlink-rooms';
const MP_MAX_PLAYERS = 10;
const MP_DEADLINE_MS = 180000;
const MP_db = path => {
  if (!FIREBASE_READY) throw FB_offline();
  return rtdb.ref(path);
};
const MP_ref = path => MP_db(MP_ROOT + '/' + path);
let MP_serverOffset = 0;
if (FIREBASE_READY) rtdb.ref('.info/serverTimeOffset').on('value', s => { MP_serverOffset = s.val() || 0; });

function MP_fail(message, code) {
  const e = new Error(message);
  e.userFacing = true;
  e.code = code;
  return e;
}

const MP_newPlayer = displayName => ({ displayName, status: 'waiting', ready: false, joinedAt: Date.now(), progress: 0, finishTime: null });

function MP_nextHost(players) {
  return Object.entries(players)
    .sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0) || (a[0] < b[0] ? -1 : 1))[0][0];
}

window.getServerTimeOffset = () => MP_serverOffset;

window.createRoom = async function (config, isPublic, userId, displayName, password, title) {
  const roomId = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, '0');
  await MP_ref(roomId).set({
    host: userId, status: 'waiting', config: { size: config.size, difficulty: config.difficulty, timeLimit: config.timeLimit !== false }, startTime: null,
    isPublic: !!isPublic, boardData: null, password: password || null, title: title || null,
    deadlineAt: null, players: { [userId]: MP_newPlayer(displayName) },
  });
  MP_ref(roomId + '/players/' + userId).onDisconnect().remove();
  return { roomId };
};

window.joinRoom = async function (roomId, userId, displayName, password) {
  let fail = null;
  const res = await MP_ref(roomId).transaction(r => {
    fail = null;
    if (!r) return r;
    const players = r.players || {};
    if (!r.players) fail = MP_fail('없는 방이에요.');
    else if (r.status !== 'waiting') fail = MP_fail('벌써 시작한 방이에요.');
    else if (r.countdown) fail = MP_fail('곧 시작하는 방이에요.');
    else if (r.password && r.password !== password) fail = MP_fail(password ? '비밀번호가 달라요.' : '비밀번호가 필요해요.', 'password');
    else if (!players[userId] && Object.keys(players).length >= MP_MAX_PLAYERS) fail = MP_fail('방이 꽉 찼어요.');
    if (fail) return;
    players[userId] = MP_newPlayer(displayName);
    if (r.kicked) delete r.kicked[userId];
    return r;
  });
  if (fail) throw fail;
  const room = res.snapshot.val();
  if (!res.committed || !room) throw MP_fail('없는 방이에요.');
  MP_ref(roomId + '/players/' + userId).onDisconnect().remove();
  return { config: room.config };
};

const MP_wait = ms => new Promise(r => setTimeout(r, ms));
async function MP_retry(fn, tries = 6) {
  for (let i = 0; ; i++) {
    try { return await fn(); } catch (e) {
      if (i >= tries - 1) throw e;
      await MP_wait(Math.min(8000, 500 * 2 ** i));
    }
  }
}

const MP_playerTx = (roomId, userId, change) => MP_ref(roomId + '/players/' + userId).transaction(p => {
  if (!p) return;
  change(p);
  return p;
});

const MP_settleRoom = roomId => MP_ref(roomId).transaction(r => {
  if (!r) return r;
  const players = Object.keys(r.players || {});
  if (players.length === 0) return null;
  if (r.players[r.host]) return;
  r.host = MP_nextHost(r.players);
  return r;
});

window.settleRoom = MP_settleRoom;

window.leaveRoom = async function (roomId, userId) {
  const playerRef = MP_ref(roomId + '/players/' + userId);
  await MP_retry(() => playerRef.remove());
  playerRef.onDisconnect().cancel();
  await MP_retry(() => MP_settleRoom(roomId));
};

window.watchPresence = function (roomId, userId) {
  const ref = MP_db('.info/connected');
  const handler = snap => { if (snap.val() === true) MP_ref(roomId + '/players/' + userId).onDisconnect().remove(); };
  ref.on('value', handler);
  return () => ref.off('value', handler);
};

window.listenRoom = function (roomId, callback) {
  const ref = MP_ref(roomId);
  const handler = snap => callback(snap.exists() ? snap.val() : null);
  ref.on('value', handler);
  return () => ref.off('value', handler);
};

window.listenRooms = function (callback) {
  const ref = MP_db(MP_ROOT);
  const handler = snap => {
    const rooms = [];
    snap.forEach(child => {
      const data = child.val();
      const players = Object.entries(data.players || {});
      if (players.length === 0) {
        Promise.resolve().then(() => MP_settleRoom(child.key)).catch(() => {});
        return;
      }
      if (data.status !== 'waiting' || data.isPublic !== true) return;
      const host = players.find(([uid]) => uid === data.host);
      rooms.push({
        roomId: child.key, title: data.title || null, hostName: host ? host[1].displayName : '알 수 없음',
        playerCount: players.length, config: data.config || {}, hasPassword: !!data.password,
      });
    });
    callback(rooms.reverse());
  };
  ref.on('value', handler);
  return () => ref.off('value', handler);
};

window.setPlayerReady = (roomId, userId, ready) => MP_playerTx(roomId, userId, p => { p.ready = ready; });

window.setRoomCountdown = (roomId, count) => MP_ref(roomId + '/countdown').set(count > 0 ? count : null);

window.kickPlayer = (roomId, targetUserId) => MP_ref(roomId).update({ ['kicked/' + targetUserId]: true, ['players/' + targetUserId]: null });

function MP_updatePlayers(roomId, fields, minPlayers = 0) {
  return MP_ref(roomId + '/players').transaction(ps => {
    if (!ps) return ps;
    for (const uid of Object.keys(ps)) if (!ps[uid].displayName) delete ps[uid];
    if (Object.keys(ps).length < minPlayers) return;
    for (const uid of Object.keys(ps)) Object.assign(ps[uid], fields);
    return ps;
  });
}

window.startMultiGame = async function (roomId, boardData) {
  if (!Numberlink.validBoard(boardData)) throw MP_fail('퍼즐을 만들지 못했어요.');
  const res = await MP_updatePlayers(roomId, { status: 'playing', progress: 0, finishTime: null }, 2);
  if (!res.committed || !res.snapshot.exists()) throw MP_fail('두 명 이상이어야 시작할 수 있어요.');
  await MP_ref(roomId).update({
    status: 'playing', startTime: firebase.database.ServerValue.TIMESTAMP, boardData,
    deadlineAt: null, countdown: null,
  });
};

// progress = share of cells on drawn paths (0-100), 100 once finished
window.updateMultiProgress = (roomId, userId, progress) =>
  MP_retry(() => MP_playerTx(roomId, userId, p => { p.progress = progress; }), 3);

window.finishMultiPlayer = async function (roomId, userId, finishTime) {
  const res = await MP_retry(() => MP_playerTx(roomId, userId, p => { Object.assign(p, { status: 'finished', finishTime, progress: 100 }); }));
  if (!res.committed) return false;
  const limit = await MP_retry(() => MP_ref(roomId + '/config/timeLimit').once('value'));
  if (limit.val() === false) return true;
  await MP_retry(() => MP_ref(roomId + '/deadlineAt').transaction(cur => (cur ? undefined : Date.now() + MP_serverOffset + MP_DEADLINE_MS)));
  return true;
};

window.giveUpMulti = (roomId, userId) => MP_retry(() => MP_playerTx(roomId, userId, p => { p.status = 'gaveup'; }));

window.finishRoom = roomId => MP_ref(roomId + '/status').transaction(cur => (cur === 'playing' ? 'finished' : cur === null ? null : undefined));

window.resetRoomForRematch = async function (roomId) {
  await MP_ref(roomId).update({ status: 'waiting', startTime: null, boardData: null, countdown: null, deadlineAt: null });
  await MP_updatePlayers(roomId, { status: 'waiting', ready: false, progress: 0, finishTime: null });
};

window.sendChatMessage = async function (roomId, userId, displayName, text) {
  if (!text || !text.trim()) return;
  await MP_ref(roomId + '/chat').push({ userId, displayName, text: text.trim().slice(0, 120), timestamp: Date.now() });
};

window.listenChat = function (roomId, callback) {
  const ref = MP_ref(roomId + '/chat').limitToLast(60);
  const handler = snap => {
    const msgs = [];
    snap.forEach(child => { msgs.push({ id: child.key, ...child.val() }); });
    callback(msgs);
  };
  ref.on('value', handler);
  return () => ref.off('value', handler);
};
