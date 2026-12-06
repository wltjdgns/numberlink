const NB_noSelect = { touchAction: 'manipulation', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent' };
const NB_COLOURS = 12;
const NB_REFUSE_MS = 1200;
const NB_colour = k => `var(--c${k % NB_COLOURS})`;

// p = pixels per cell
function NB_layout(W, H, size) {
  const p = Math.max(18, Math.min(64, Math.floor(Math.min(size.width / W, size.height / H))));
  return { p, w: W * p, h: H * p };
}

// cells from a to b one orthogonal step at a time, along the longer axis first (b included, a not)
function NB_walk(W, a, b) {
  const out = [];
  let r = Math.floor(a / W), c = a % W;
  const br = Math.floor(b / W), bc = b % W;
  while (r !== br || c !== bc) {
    if (Math.abs(bc - c) >= Math.abs(br - r)) c += Math.sign(bc - c); else r += Math.sign(br - r);
    out.push(r * W + c);
  }
  return out;
}

const NB_points = (W, p, path) => path.map(x => `${((x % W) + 0.5) * p},${(Math.floor(x / W) + 0.5) * p}`).join(' ');

// Drawing: press a number or a path and drag. Another pair's path in the way is cut where the drag crosses it
// (it comes back if the drag turns around before the finger lifts); numbers and hinted paths cannot be crossed.
// Pressing a number alone clears that pair; right click clears the pair under the pointer.
const NumberlinkBoard = React.memo(function NumberlinkBoard({ state, size, onCommit, onClear, onRefuse, disabled, flagged = null }) {
  const { pz } = state, { W, H } = pz;
  const { p, w: bw, h: bh } = React.useMemo(() => NB_layout(W, H, size), [W, H, size.width, size.height]);
  const stateRef = React.useRef(state);
  stateRef.current = state;
  const dragRef = React.useRef(null);
  const [drag, setDrag] = React.useState(null);
  const [refused, setRefused] = React.useState(null);

  React.useEffect(() => { if (disabled) { dragRef.current = null; setDrag(null); } }, [disabled]);
  React.useEffect(() => {
    if (!refused) return;
    const t = setTimeout(() => setRefused(null), NB_REFUSE_MS);
    return () => clearTimeout(t);
  }, [refused]);

  const cellAt = e => {
    const r = e.currentTarget.getBoundingClientRect();
    const c = Math.min(W - 1, Math.max(0, Math.floor((e.clientX - r.left) / p)));
    const row = Math.min(H - 1, Math.max(0, Math.floor((e.clientY - r.top) / p)));
    return row * W + c;
  };
  const refuse = (x, kind) => { setRefused({ x, at: Date.now() }); onRefuse && onRefuse(kind); };

  const down = e => {
    const s = stateRef.current;
    if (disabled || NumberlinkGame.isBlocked(s) || dragRef.current) return;
    const x = cellAt(e);
    if (e.button === 2) {
      e.preventDefault();
      const k = NumberlinkGame.owners(pz, s.paths)[x];
      if (k >= 0 && NumberlinkGame.isFixed(s, k)) refuse(x, 'fixed');
      else if (k >= 0) onClear(k);
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    const d = NumberlinkGame.grab(s, x);
    if (!d) {
      const k = NumberlinkGame.owners(pz, s.paths)[x];
      if (k >= 0 && NumberlinkGame.isFixed(s, k)) refuse(x, 'fixed');
      return;
    }
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    dragRef.current = { pointerId: e.pointerId, d, cell: x };
    setDrag(d);
  };

  const move = e => {
    const cur = dragRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;
    const x = cellAt(e);
    if (x === cur.cell) return;
    const s = stateRef.current;
    let d = cur.d;
    for (const y of NB_walk(W, cur.cell, x)) {
      const next = NumberlinkGame.dragTo(s, d, y);
      if (next.refused !== undefined) {
        if (!refused || refused.x !== y) refuse(y, pz.endOf[y] >= 0 ? 'number' : 'fixed');
        break;
      }
      d = next;
    }
    cur.cell = x;
    if (d !== cur.d) { cur.d = d; setDrag(d); }
  };

  const end = e => {
    const cur = dragRef.current;
    if (!cur || e.pointerId !== cur.pointerId) return;
    dragRef.current = null;
    setDrag(null);
    onCommit(cur.d);
  };

  const paths = drag ? NumberlinkGame.preview(state, drag) : state.paths;
  const lineW = Math.max(6, p * 0.32);
  const solved = state.finishedAt !== null;

  const grid = React.useMemo(() => {
    let d = '';
    for (let c = 1; c < W; c++) d += `M${c * p} 0V${H * p}`;
    for (let r = 1; r < H; r++) d += `M0 ${r * p}H${W * p}`;
    return <path d={d} stroke="var(--grid)" strokeWidth={1} fill="none" />;
  }, [W, H, p]);

  const joined = paths.map((q, k) => NumberlinkGame.connected(pz, k, q));
  const tints = [], lines = [];
  paths.forEach((q, k) => {
    if (q.length < 2) return;
    if (joined[k]) for (const x of q) tints.push(<rect key={x} x={(x % W) * p} y={Math.floor(x / W) * p} width={p} height={p} fill={NB_colour(k)} fillOpacity={0.18} />);
    lines.push(<polyline key={k} data-path={k} data-joined={joined[k] ? 1 : undefined} points={NB_points(W, p, q)} fill="none" stroke={NB_colour(k)}
      strokeWidth={lineW} strokeLinecap="round" strokeLinejoin="round" />);
  });
  // a board-coloured core under the dashes keeps them visible on a path of any colour, red included
  const flags = (flagged || []).map(([a, b], i) => (
    <g key={i} data-flag={a + '-' + b}>
      <polyline points={NB_points(W, p, [a, b])} fill="none" stroke="var(--board)" strokeWidth={lineW * 0.6} strokeLinecap="round" />
      <polyline points={NB_points(W, p, [a, b])} fill="none" stroke="var(--danger)" strokeWidth={lineW * 0.4}
        strokeLinecap="round" strokeDasharray={`${lineW * 0.45} ${lineW * 0.55}`} />
    </g>
  ));
  const head = drag && drag.moved && drag.path.length ? drag.path[drag.path.length - 1] : -1;

  const R = p * 0.38, font = Math.max(11, Math.round(p * 0.46));
  const ends = [];
  for (let x = 0; x < pz.g.N; x++) {
    const k = pz.endOf[x];
    if (k < 0) continue;
    const cx = ((x % W) + 0.5) * p, cy = (Math.floor(x / W) + 0.5) * p;
    const label = String(k + 1);
    ends.push(
      <g key={x} data-end={k} data-joined={joined[k] ? 1 : undefined}>
        {/* a ring as well as the tint, so a joined pair does not rely on colour alone */}
        {(joined[k] || solved) && <circle cx={cx} cy={cy} r={R + Math.max(2, p * 0.06)} fill="none" stroke="var(--done-ring)" strokeWidth={Math.max(2, p * 0.06)} />}
        <circle cx={cx} cy={cy} r={R} fill={NB_colour(k)} />
        <text x={cx} y={cy} dy="0.36em" textAnchor="middle" fontSize={label.length > 1 ? font * 0.86 : font} fontWeight={700}
          fontFamily="var(--font-num)" fill="var(--end-ink)">{label}</text>
      </g>,
    );
  }

  return (
    <div data-board data-cell={p} data-w={W} data-h={H}
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onContextMenu={e => e.preventDefault()}
      style={{ ...NB_noSelect, position: 'relative', width: bw, height: bh, flexShrink: 0, touchAction: 'none', cursor: disabled ? 'default' : 'pointer', background: 'var(--board)', borderRadius: 8, outline: '1px solid var(--hairline)' }}>
      <svg width={bw} height={bh} viewBox={`0 0 ${bw} ${bh}`} style={{ display: 'block', pointerEvents: 'none' }}>
        {tints}
        {grid}
        {head >= 0 && <circle cx={((head % W) + 0.5) * p} cy={(Math.floor(head / W) + 0.5) * p} r={p * 0.72} fill={NB_colour(drag.k)} fillOpacity={0.22} />}
        {lines}
        {flags}
        {ends}
        {refused && <rect data-refuse={refused.x} x={(refused.x % W) * p + 2} y={Math.floor(refused.x / W) * p + 2} width={p - 4} height={p - 4} rx={6}
          fill="none" stroke="var(--refuse)" strokeWidth={2.5} strokeDasharray="5 4" />}
      </svg>
    </div>
  );
});

const NB_button = {
  ...NB_noSelect, minHeight: 48, borderRadius: 12, border: '1px solid var(--hairline)', background: 'var(--paper-warm)',
  color: 'var(--ink)', fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 15, cursor: 'pointer', padding: '0 8px', minWidth: 0,
};
const NB_status = { flex: 1, minWidth: 0, fontFamily: 'var(--font-body)', fontSize: 14, lineHeight: 1.35, color: 'var(--ink-mute)' };
const NB_off = off => (off ? { opacity: 0.4, cursor: 'default' } : null);

// status: the counter line, or a calm note (a refusal, empty cells left) in its place
function NumberlinkTools({ onUndo, onClear, disabled, helps = [], status, note = null }) {
  const line = note
    ? <span data-hint="note" style={{ ...NB_status, fontWeight: 700, color: 'var(--ink-soft)' }}>{note}</span>
    : <span data-hint="count" style={{ ...NB_status, fontVariantNumeric: 'tabular-nums' }}>{status}</span>;
  const tool = (label, onClick) => (
    <button key={label} data-tool={label} disabled={disabled} onClick={onClick}
      style={{ ...NB_button, flexShrink: 0, padding: '0 12px', ...NB_off(disabled) }}>
      {label}
    </button>
  );
  // in a match there are no paid helps, so everything fits one row and the board keeps the height
  if (helps.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', flexShrink: 0 }}>
        {tool('되돌리기', onUndo)}{tool('지우기', onClear)}{line}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%', flexShrink: 0 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        {tool('되돌리기', onUndo)}{tool('지우기', onClear)}
        {helps.map(h => {
          const hOff = disabled || h.disabled;
          return (
            <button key={h.label} data-help={h.label} disabled={hOff} onClick={h.onClick}
              style={{ ...NB_button, flex: '1 1 auto', padding: '0 6px', whiteSpace: 'nowrap', ...NB_off(hOff) }}>
              {h.label}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32 }}>{line}</div>
    </div>
  );
}

Object.assign(window, { NumberlinkBoard, NumberlinkTools, NB_colour, NB_points });
