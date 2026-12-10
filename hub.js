// 이 파일은 jikeho.com 게임들이 같은 내용으로 복사해 쓴다. 고칠 때는 모든 게임에 똑같이 반영한다.
(function () {
  if (window.GameHub) return;

  var GAMES = [
    { id: 'appleapple', name: '멀티 사과게임', path: '/appleapple/', blurb: '숫자 사과를 묶어 10 만들기' },
    { id: 'sudoku', name: '스도쿠', path: '/sudoku/', blurb: '혼자 풀어도, 친구랑 붙어도 되는 스도쿠' },
    { id: 'nonogram', name: '노노그램', path: '/nonogram/', blurb: '숫자만 보고 칸을 칠해요' },
    { id: 'slitherlink', name: '슬리더링크', path: '/slitherlink/', blurb: '선을 이어 고리 하나를 만들어요' },
    { id: 'minesweeper', name: '지뢰찾기', path: '/minesweeper/', blurb: '찍을 일 없는 지뢰찾기' },
    { id: 'hashi', name: '다리 놓기', path: '/hashi/', blurb: '섬과 섬을 다리로 잇기' },
    { id: 'killersudoku', name: '킬러 스도쿠', path: '/killersudoku/', blurb: '묶음의 합까지 맞추는 스도쿠' },
    { id: 'kakuro', name: '가쿠로', path: '/kakuro/', blurb: '합이 맞게 숫자 채우기' },
    { id: 'numberlink', name: '숫자 잇기', path: '/numberlink/', blurb: '같은 숫자끼리 선으로 잇기' },
    { id: 'numbaseball', name: '숫자야구 대결', path: '/numbaseball/', blurb: '숨긴 숫자를 먼저 맞히면 이겨요' },
    { id: 'secretbid', name: '비밀 입찰', path: '/secretbid/', blurb: '몰래 걸고, 겹치면 지워져요' },
    { id: 'targetnumber', name: '목표 숫자 만들기', path: '/targetnumber/', blurb: '숫자 타일을 합쳐 목표를 만들어요' },
    { id: 'colorstop', name: '등굣길 마차', path: '/colorstop/', blurb: '같은 색 마차에 학생을 태워 보내요' },
    { id: 'mergedrop', name: '행성 합치기', path: '/mergedrop/', blurb: '떨어뜨리고 합쳐서 태양까지' },
    { id: 'solitaire', name: '솔리테어', path: '/solitaire/', blurb: '어느 판이든 끝까지 풀려요' },
    { id: 'sports', name: '마법 운동회', path: '/sports/', blurb: '골프, 승부차기, 농구, 야구 한 판씩' },
    { id: 'digdeep', name: '광부 시뮬레이터', path: '/digdeep/', blurb: '등불이 꺼지기 전에 캐고 올라와요' },
  ];

  // 색과 모양은 페이지 :root 의 --hub-* 변수를 따른다. 정의하지 않은 변수는 아래 중립 값을 쓴다.
  var THEME = {
    backdrop: 'rgba(18,18,24,.55)', surface: '#ffffff', 'surface-alt': '#f3f3f6', text: '#1c1c22', 'text-mute': '#6a6a75',
    line: '#e4e4ea', accent: '#2f63d6', 'accent-text': '#fff', 'button-bg': '#f3f3f6', 'button-text': '#1c1c22', radius: '12px',
    font: 'system-ui,-apple-system,"Segoe UI","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif',
  };
  function v(k) { return 'var(--hub-' + k + ',' + THEME[k] + ')'; }

  var STORE_KEY = 'jikeho-hub-y';
  var THEME_KEY = 'theme';
  var BOX_H = 72;
  var EDGE = 8;
  var MOVE = 8;
  var TAP_MS = 300;
  var FADE_MS = 180;
  var SWIPE_CLOSE = 72;
  var SWALLOW = ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'mousedown', 'mouseup', 'mousemove',
    'touchstart', 'touchmove', 'touchend', 'click', 'dblclick', 'contextmenu', 'wheel'];
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var CSS =
    '[data-hub-handle]{position:fixed;top:40%;right:env(safe-area-inset-right,0px);z-index:2147482999;width:44px;height:' + BOX_H + 'px;' +
    'margin:0;padding:0;border:0;background:none;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;' +
    '-webkit-user-select:none;user-select:none;outline:none;}' +
    '[data-hub-handle][hidden]{display:none;}' +
    '[data-hub-handle]>span{position:absolute;top:4px;right:0;width:28px;height:64px;box-sizing:border-box;display:flex;' +
    'align-items:center;justify-content:center;background:' + v('surface') + ';color:' + v('text') + ';border:1px solid ' + v('line') + ';' +
    'border-right:0;border-radius:14px 0 0 14px;box-shadow:-1px 2px 10px rgba(0,0,0,.18);opacity:.8;' +
    'transition:opacity .15s ease,width .18s ease,height .18s ease,top .18s ease,border-radius .18s ease;}' +
    '[data-hub-handle] svg{display:block;width:12px;height:18px;transition:opacity .15s ease;}' +
    '@media (hover:hover){[data-hub-handle]:hover>span{opacity:1;}}' +
    '[data-hub-handle]:focus-visible>span{opacity:1;box-shadow:0 0 0 2px ' + v('accent') + ';}' +
    '[data-hub-handle][data-dragging]{cursor:grabbing;}' +
    '[data-hub-handle][data-dragging]>span{opacity:1;}' +
    '[data-hub-handle][data-playing]{width:10px;}' +
    '[data-hub-handle][data-playing]>span{top:8px;width:10px;height:56px;border-radius:5px 0 0 5px;opacity:.6;box-shadow:0 0 0 1px rgba(0,0,0,.1),-1px 1px 4px rgba(0,0,0,.18);}' +
    '[data-hub-handle][data-playing] svg{opacity:0;}' +
    '[data-hub]{position:fixed;inset:0;z-index:2147483000;font:16px/1.4 ' + v('font') + ';color:' + v('text') + ';text-align:left;}' +
    '[data-hub][data-closing]{pointer-events:none;}' +
    '[data-hub-backdrop]{position:absolute;inset:0;background:' + v('backdrop') + ';opacity:0;transition:opacity ' + FADE_MS + 'ms ease-out;}' +
    '[data-hub] [role=dialog]{position:absolute;top:0;right:0;bottom:0;width:min(320px,86vw);display:flex;flex-direction:column;' +
    'box-sizing:border-box;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) 0;' +
    'background:' + v('surface') + ';border-left:1px solid ' + v('line') + ';border-radius:' + v('radius') + ' 0 0 ' + v('radius') + ';' +
    'box-shadow:-8px 0 28px rgba(0,0,0,.2);outline:none;overflow:hidden;touch-action:pan-y;transform:translateX(100%);opacity:0;' +
    'transition:transform ' + FADE_MS + 'ms ease-out,opacity ' + FADE_MS + 'ms ease-out;}' +
    '[data-hub][data-open] [data-hub-backdrop]{opacity:1;}' +
    '[data-hub][data-open] [role=dialog]{transform:none;opacity:1;}' +
    '[data-hub] [role=dialog][data-swiping]{transition:none;}' +
    '[data-hub-head]{display:flex;align-items:flex-start;gap:8px;padding:14px 8px 12px 18px;border-bottom:1px solid ' + v('line') + ';}' +
    '[data-hub-head]>div{flex:1 1 auto;min-width:0;padding-top:8px;}' +
    '[data-hub] h2{margin:0;font-size:20px;font-weight:700;line-height:1.3;}' +
    '[data-hub-coins]{margin:6px 0 0;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;}' +
    '[data-hub-note]{margin:2px 0 0;font-size:13px;word-break:keep-all;color:' + v('text-mute') + ';}' +
    '[data-hub-close]{flex-shrink:0;display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:0;padding:0;' +
    'border:0;border-radius:' + v('radius') + ';background:none;color:' + v('text-mute') + ';cursor:pointer;}' +
    '[data-hub-close] svg{width:18px;height:18px;}' +
    '[data-hub-theme]{flex-shrink:0;display:flex;align-items:center;gap:6px;min-width:44px;min-height:44px;margin:0;padding:0 10px;' +
    'box-sizing:border-box;border:1px solid ' + v('line') + ';border-radius:' + v('radius') + ';background:' + v('button-bg') + ';' +
    'color:' + v('button-text') + ';font:inherit;font-size:14px;font-weight:600;cursor:pointer;}' +
    '[data-hub-theme] svg{width:16px;height:16px;}' +
    '[data-hub-list]{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:6px 0 10px;}' +
    '[data-hub] [data-game]{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:56px;box-sizing:border-box;' +
    'padding:8px 18px;color:' + v('text') + ';text-decoration:none;outline:none;transition:background-color .12s ease;}' +
    '[data-hub] [data-game]+[data-game]{border-top:1px solid ' + v('line') + ';}' +
    '[data-hub] [data-game="home"]{margin-top:6px;}' +
    '[data-hub] [data-game][aria-current]{background:' + v('surface-alt') + ';box-shadow:inset 3px 0 0 ' + v('accent') + ';}' +
    '@media (hover:hover){[data-hub] a[data-game]:hover{background:' + v('surface-alt') + ';}}' +
    '[data-hub] [data-game]:focus-visible,[data-hub-close]:focus-visible,[data-hub-theme]:focus-visible{box-shadow:inset 0 0 0 2px ' + v('accent') + ';}' +
    '[data-hub-name]{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:16px;font-weight:700;}' +
    '[data-hub-tag]{flex-shrink:0;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;background:' + v('accent') + ';color:' + v('accent-text') + ';}' +
    '[data-hub-blurb]{font-size:14px;color:' + v('text-mute') + ';}' +
    '@media (prefers-reduced-motion:reduce){[data-hub-handle]>span,[data-hub-handle] svg,[data-hub-backdrop],[data-hub] [role=dialog]{transition:none;}}';

  function clampY(center, viewH, boxH) {
    var lo = EDGE + boxH / 2, hi = viewH - EDGE - boxH / 2;
    if (!(hi >= lo) || !(center === center)) return viewH / 2;
    return Math.min(hi, Math.max(lo, center));
  }

  // 놀이 중에는 손잡이에서 시작해 손잡이에서 끝나고, 움직이지 않은 짧은 탭만 연다.
  function tapOpens(g, playing) {
    if (!g.startOn || g.moved > MOVE) return false;
    return !playing || (g.endOn && g.dt <= TAP_MS);
  }

  var state = null;
  var handle = null;
  var cfg = { defaultY: 0.4 };
  var script = typeof document !== 'undefined' && document.currentScript;
  var scriptY = script && script.getAttribute ? parseFloat(script.getAttribute('data-default-y')) : NaN;
  if (scriptY >= 0 && scriptY <= 1) cfg.defaultY = scriptY;
  var playing = false;
  var visible = true;
  var grab = null;
  var ownUntil = 0;
  var handleY = 0;

  function current() {
    var p = (window.location && window.location.pathname) || '';
    for (var i = 0; i < GAMES.length; i++) if ((p + '/').indexOf(GAMES[i].path) === 0) return GAMES[i].id;
    return null;
  }

  function el(tag, attr, text) {
    var n = document.createElement(tag);
    if (attr) n.setAttribute(attr, '');
    if (text != null) n.textContent = text;
    return n;
  }

  function svg(w, h, shapes) {
    if (!document.createElementNS) return el('span');
    var s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    shapes.forEach(function (d) {
      var n = document.createElementNS(SVG_NS, d[0]);
      for (var k in d[1]) n.setAttribute(k, d[1][k]);
      s.appendChild(n);
    });
    return s;
  }

  function ensureStyle() {
    if (document.querySelector && document.querySelector('style[data-hub-style]')) return;
    var s = el('style', 'data-hub-style', CSS);
    (document.head || document.body).appendChild(s);
  }

  function readY() {
    try {
      var y = parseFloat(window.localStorage.getItem(STORE_KEY));
      if (y >= 0 && y <= 1) return y;
    } catch (e) {}
    return cfg.defaultY;
  }

  function writeY(frac) {
    try { window.localStorage.setItem(STORE_KEY, String(Math.round(frac * 1000) / 1000)); } catch (e) {}
  }

  function viewH() { return window.innerHeight || 0; }

  function place(y) {
    if (!handle) return;
    var top = Math.round(clampY(y, viewH(), BOX_H) - BOX_H / 2);
    handle.style.top = top + 'px';
    handle.style.top = 'clamp(calc(env(safe-area-inset-top,0px) + ' + EDGE + 'px),' + top + 'px,calc(100% - env(safe-area-inset-bottom,0px) - ' + (BOX_H + EDGE) + 'px))';
    handleY = top + BOX_H / 2;
  }

  function refresh() {
    if (!handle) return;
    if (playing) handle.setAttribute('data-playing', ''); else handle.removeAttribute('data-playing');
    handle.hidden = !visible;
    if (!grab) place(readY() * viewH());
  }

  function inside(n, x, y) {
    var r = n.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function stamp(e) { return e.timeStamp || Date.now(); }

  function onHandleDown(e) {
    if (e.button > 0) return;
    e.stopPropagation();
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: stamp(e), c: handleY, moved: 0 };
    if (e.pointerType === 'mouse') e.preventDefault();
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
  }

  function onHandleMove(e) {
    if (!grab || e.pointerId !== grab.id) return;
    e.stopPropagation();
    var dy = e.clientY - grab.y;
    grab.moved = Math.max(grab.moved, Math.abs(dy), Math.abs(e.clientX - grab.x));
    if (grab.moved <= MOVE) return;
    handle.setAttribute('data-dragging', '');
    place(grab.c + dy);
  }

  function onHandleUp(e) {
    if (!grab || e.pointerId !== grab.id) return;
    e.stopPropagation();
    var g = grab;
    grab = null;
    ownUntil = stamp(e) + 500;
    handle.removeAttribute('data-dragging');
    if (g.moved > MOVE) { if (viewH()) writeY(handleY / viewH()); return; }
    if (e.type !== 'pointerup') return;
    if (tapOpens({ startOn: true, endOn: inside(handle, e.clientX, e.clientY), moved: g.moved, dt: stamp(e) - g.t }, playing)) openFrom(handle);
  }

  function inject() {
    if (handle || !document.body) return;
    ensureStyle();
    handle = el('button', 'data-hub-handle');
    handle.setAttribute('type', 'button');
    handle.setAttribute('data-nodrag', '');
    handle.setAttribute('aria-label', '다른 게임');
    handle.setAttribute('title', '다른 게임');
    handle.setAttribute('aria-haspopup', 'dialog');
    handle.setAttribute('aria-expanded', 'false');
    var pill = el('span');
    var dots = [];
    for (var r = 0; r < 3; r++) for (var c = 0; c < 2; c++) dots.push(['circle', { cx: 3 + c * 6, cy: 3 + r * 6, r: 1.6, fill: 'currentColor' }]);
    pill.appendChild(svg(12, 18, dots));
    handle.appendChild(pill);
    handle.addEventListener('pointerdown', onHandleDown);
    handle.addEventListener('pointermove', onHandleMove);
    handle.addEventListener('pointerup', onHandleUp);
    handle.addEventListener('pointercancel', onHandleUp);
    handle.addEventListener('lostpointercapture', onHandleUp);
    ['touchstart', 'touchmove', 'mousedown', 'dblclick', 'contextmenu'].forEach(function (t) {
      handle.addEventListener(t, function (e) { e.stopPropagation(); });
    });
    ['mousemove', 'mouseup'].forEach(function (t) {
      handle.addEventListener(t, function (e) { if (grab || stamp(e) < ownUntil) e.stopPropagation(); });
    });
    handle.addEventListener('touchend', function (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); });
    handle.addEventListener('click', function (e) { e.stopPropagation(); if (e.detail === 0) openFrom(handle); });
    document.body.appendChild(handle);
    refresh();
    window.addEventListener('resize', refresh);
  }

  // 화면 모드: localStorage 'theme'(사이트 홈과 같은 키), 값이 없으면 어둡게. <html data-theme> 로 적용한다.
  function norm(t) { return t === 'light' ? 'light' : 'dark'; }

  function storedTheme() {
    try { return norm(window.localStorage.getItem(THEME_KEY)); } catch (e) { return 'dark'; }
  }

  function theme() {
    var r = document.documentElement;
    var t = r && r.getAttribute('data-theme');
    return t === 'light' || t === 'dark' ? t : storedTheme();
  }

  var SUN = [['circle', { cx: 8, cy: 8, r: 3, fill: 'currentColor' }],
    ['path', { d: 'M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', fill: 'none' }]];
  var MOON = [['path', { d: 'M13.5 10.2A6 6 0 0 1 5.8 2.5a6 6 0 1 0 7.7 7.7z', fill: 'currentColor' }]];

  function paintToggle(b) {
    var to = theme() === 'dark' ? 'light' : 'dark';
    var label = to === 'light' ? '밝게' : '어둡게';
    while (b.firstChild) b.removeChild(b.firstChild);
    b.appendChild(svg(16, 16, to === 'light' ? SUN : MOON));
    b.appendChild(el('span', null, label));
    b.setAttribute('aria-label', label + ' 보기');
    b.setAttribute('title', label + ' 보기');
  }

  function applyTheme(t) {
    t = norm(t);
    if (document.documentElement) document.documentElement.setAttribute('data-theme', t);
    if (state && state.themeBtn) paintToggle(state.themeBtn);
    if (window.dispatchEvent && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('jikeho-theme', { detail: { theme: t } }));
    }
    return t;
  }

  function setTheme(mode) {
    var t = norm(mode);
    try { window.localStorage.setItem(THEME_KEY, t); } catch (e) {}
    applyTheme(t);
  }

  function onStorage(e) {
    if (e.key === THEME_KEY || e.key === null) applyTheme(storedTheme());
  }

  function onKey(e) {
    if (!state) return;
    e.stopPropagation();
    if (e.type !== 'keydown') return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var f = state.panel.querySelectorAll('a[href], button');
    var first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (!state.root.contains(at) || (e.shiftKey ? at === first || at === state.panel : at === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }

  function row(g, here) {
    var r = el(g.id === here ? 'div' : 'a', 'data-game');
    r.setAttribute('data-game', g.id);
    var top = el('span', 'data-hub-name');
    top.appendChild(el('span', null, g.name));
    if (g.id === here) {
      r.setAttribute('aria-current', 'page');
      top.appendChild(el('span', 'data-hub-tag', '지금 하는 게임'));
    } else r.setAttribute('href', g.path);
    r.appendChild(top);
    if (g.blurb) r.appendChild(el('span', 'data-hub-blurb', g.blurb));
    return r;
  }

  function swipe(panel) {
    var s = null;
    var until = 0;
    panel.addEventListener('pointerdown', function (e) {
      s = e.button > 0 ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false };
      if (s && e.pointerType === 'mouse') e.preventDefault();
    });
    panel.addEventListener('pointermove', function (e) {
      if (!s || e.pointerId !== s.id) return;
      var dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.on) {
        if (Math.abs(dy) > MOVE && Math.abs(dy) >= Math.abs(dx)) { s = null; return; }
        if (dx <= MOVE) return;
        s.on = true;
        panel.setAttribute('data-swiping', '');
        try { panel.setPointerCapture(e.pointerId); } catch (err) {}
      }
      s.dx = Math.max(0, dx);
      panel.style.transform = 'translateX(' + s.dx + 'px)';
    });
    var end = function (e) {
      if (!s || e.pointerId !== s.id) return;
      var g = s;
      s = null;
      if (!g.on) return;
      until = stamp(e) + 400;
      panel.removeAttribute('data-swiping');
      if (g.dx > SWIPE_CLOSE && e.type === 'pointerup') { panel.style.transform = 'translateX(100%)'; close(); }
      else panel.style.transform = '';
    };
    var t0 = null;
    panel.addEventListener('touchstart', function (e) { var t = e.touches && e.touches[0]; t0 = t ? [t.clientX, t.clientY] : null; }, { passive: true });
    panel.addEventListener('touchmove', function (e) {
      var t = e.touches && e.touches[0];
      if (t0 && t && e.cancelable && Math.abs(t.clientX - t0[0]) > Math.abs(t.clientY - t0[1])) e.preventDefault();
    }, { passive: false });
    panel.addEventListener('pointerup', end);
    panel.addEventListener('pointercancel', end);
    panel.addEventListener('click', function (e) { if (stamp(e) < until) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  function openFrom(opener) {
    if (state) { state.panel.focus(); return; }
    if (!document.body) return;
    ensureStyle();
    var here = current();
    var root = el('div', 'data-hub');
    root.setAttribute('data-nodrag', '');
    var backdrop = el('div', 'data-hub-backdrop');
    var panel = el('div');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'hub-title');
    panel.setAttribute('tabindex', '-1');

    var head = el('div', 'data-hub-head');
    var text = el('div');
    var title = el('h2', null, '다른 게임');
    title.id = 'hub-title';
    text.appendChild(title);
    var unsubscribe = null;
    var C = window.Coins;
    if (C) {
      var coins = el('p', 'data-hub-coins');
      var show = function (n) { coins.textContent = '코인 ' + n; };
      show(C.balance());
      text.appendChild(coins);
      if (C.subscribe) unsubscribe = C.subscribe(show);
      if (C.persistent && !C.persistent()) text.appendChild(el('p', 'data-hub-note', '로그인하면 코인이 저장됩니다'));
    }
    head.appendChild(text);
    var themeBtn = el('button', 'data-hub-theme');
    themeBtn.setAttribute('type', 'button');
    paintToggle(themeBtn);
    themeBtn.addEventListener('click', function () { setTheme(theme() === 'dark' ? 'light' : 'dark'); });
    head.appendChild(themeBtn);
    var shut = el('button', 'data-hub-close');
    shut.setAttribute('type', 'button');
    shut.setAttribute('aria-label', '닫기');
    shut.appendChild(svg(18, 18, [['path', { d: 'M4 4l10 10M14 4L4 14', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', fill: 'none' }]]));
    shut.addEventListener('click', close);
    head.appendChild(shut);
    panel.appendChild(head);

    var list = el('nav', 'data-hub-list');
    list.setAttribute('aria-label', '게임 목록');
    var mine = null;
    GAMES.forEach(function (g) {
      var r = row(g, here);
      if (g.id === here) mine = r;
      list.appendChild(r);
    });
    list.appendChild(row({ id: 'home', name: 'jikeho.com 홈', path: '/' }, here));
    panel.appendChild(list);
    root.appendChild(backdrop);
    root.appendChild(panel);

    SWALLOW.forEach(function (t) { root.addEventListener(t, function (e) { e.stopPropagation(); }); });
    var openedAt = Date.now();
    backdrop.addEventListener('click', function () { if (Date.now() - openedAt > 250) close(); });
    swipe(panel);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);

    var body = document.body;
    state = { root: root, panel: panel, themeBtn: themeBtn, unsubscribe: unsubscribe, opener: opener, overflow: body.style.overflow };
    body.style.overflow = 'hidden';
    body.appendChild(root);
    if (handle) handle.setAttribute('aria-expanded', 'true');
    void panel.offsetWidth;
    root.setAttribute('data-open', '');
    if (mine && mine.scrollIntoView) mine.scrollIntoView({ block: 'nearest' });
    panel.focus({ preventScroll: true });
  }

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function close() {
    if (!state) return;
    var s = state;
    state = null;
    if (typeof s.unsubscribe === 'function') s.unsubscribe();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    s.root.removeAttribute('data-open');
    s.root.setAttribute('data-closing', '');
    var detach = function () { if (s.root.parentNode) s.root.parentNode.removeChild(s.root); };
    if (window.setTimeout && !reducedMotion()) window.setTimeout(detach, FADE_MS + 20); else detach();
    document.body.style.overflow = s.overflow;
    if (handle) handle.setAttribute('aria-expanded', 'false');
    if (s.opener && s.opener.focus) s.opener.focus({ preventScroll: true });
  }

  function open() { openFrom(document.activeElement); }

  function setPlaying(on) { playing = !!on; refresh(); }

  function setHandleVisible(on) { visible = !!on; refresh(); }

  function configure(o) {
    if (o && o.defaultY >= 0 && o.defaultY <= 1) cfg.defaultY = o.defaultY;
    refresh();
  }

  window.GameHub = {
    GAMES: GAMES, current: current, open: open, close: close,
    setPlaying: setPlaying, setHandleVisible: setHandleVisible, configure: configure,
    clampY: clampY, tapOpens: tapOpens, theme: theme, setTheme: setTheme,
  };

  if (typeof document === 'undefined' || !document.createElement) return;
  if (document.documentElement) document.documentElement.setAttribute('data-theme', theme());
  window.addEventListener('storage', onStorage);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject);
  else inject();
})();
