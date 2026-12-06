import { useEffect, useMemo, useRef, useState } from 'react';
import { usePersistentState } from '../../lib/storage.js';
import { downloadBlob, downloadText } from '../../lib/export.js';
import { Button, Field, Input, Panel, Segmented, Select, ShareButton, Stat, Toggle, useSharedPayload } from '../ui/index.jsx';
import './pokemon-minecraft.css';

const TOOL_ID = 'minecraft-circle-generator';
const MIN_SIZE = 3;
const MAX_SIZE = 100;
const MIN_T = 1;
const MAX_T = 5;
const CELL_BASE = 12;
const EXPORT_CELL = 16;
const ZOOM_STEPS = [0.5, 0.75, 1, 1.5, 2, 3, 4];
const ZOOM_RESET_INDEX = ZOOM_STEPS.indexOf(1);
const AIR = '#15171c';
const LINE = 'rgba(255, 255, 255, 0.12)';

const SHAPES = [
  { value: 'circle', label: 'Circle' },
  { value: 'oval', label: 'Oval' },
];
const MODES = [
  { value: 'outline', label: 'Outline' },
  { value: 'filled', label: 'Filled' },
];
const PALETTES = [
  { name: 'Stone', color: '#7d7e80' },
  { name: 'Oak planks', color: '#b58b57' },
  { name: 'Wool (white)', color: '#e4e4e0' },
  { name: 'Gold block', color: '#e2b948' },
  { name: 'Diamond block', color: '#5fcdc4' },
];
const DEFAULTS = { shape: 'circle', w: 15, h: 9, mode: 'outline', thickness: 1, palette: 0, grid: true };

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function sanitize(s) {
  const int = (v, lo, hi, d) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? clamp(n, lo, hi) : d;
  };
  return {
    shape: s.shape === 'oval' ? 'oval' : 'circle',
    w: int(s.w, MIN_SIZE, MAX_SIZE, DEFAULTS.w),
    h: int(s.h, MIN_SIZE, MAX_SIZE, DEFAULTS.h),
    mode: s.mode === 'filled' ? 'filled' : 'outline',
    thickness: int(s.thickness, MIN_T, MAX_T, DEFAULTS.thickness),
    palette: int(s.palette, 0, PALETTES.length - 1, 0),
    grid: s.grid !== false,
  };
}

/**
 * Rasterizes an ellipse onto a W x H block grid using integer math.
 * Cell centers are tested in doubled coordinates (u = 2x + 1 - W, v = 2y + 1 - H), so the
 * grid center is exact for odd and even sizes and the mask is symmetric.
 * Outline rings are produced by eroding the solid mask `thickness` times with 4-neighbour
 * erosion. This guarantees an 8-connected ring with no gaps, including thin ovals.
 */
function rasterize(W, H, mode, thickness) {
  const A = W;
  const B = H;
  let solid = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const v = 2 * y + 1 - H;
    for (let x = 0; x < W; x++) {
      const u = 2 * x + 1 - W;
      if (u * u * B * B + v * v * A * A <= A * A * B * B) solid[y * W + x] = 1;
    }
  }
  let cells = solid;
  if (mode === 'outline') {
    let inner = solid;
    for (let k = 0; k < thickness; k++) inner = erodeOnce(inner, W, H);
    cells = solid.map((v, i) => (v && !inner[i] ? 1 : 0));
  }
  let count = 0;
  for (let i = 0; i < cells.length; i++) count += cells[i];
  return { cells, count, W, H };
}

/** Keeps a cell only if it and all four neighbours are inside the mask. Out-of-bounds counts as outside. */
function erodeOnce(mask, W, H) {
  const out = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (mask[i] && mask[i - 1] && mask[i + 1] && mask[i - W] && mask[i + W]) out[i] = 1;
    }
  }
  return out;
}

function paint(canvas, layout, cell, color, showLines) {
  const { cells, W, H } = layout;
  canvas.width = W * cell;
  canvas.height = H * cell;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = AIR;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (cells[y * W + x]) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  if (showLines && cell >= 3) {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x++) {
      const px = x * cell + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, canvas.height);
    }
    for (let y = 0; y <= H; y++) {
      const py = y * cell + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(canvas.width, py);
    }
    ctx.stroke();
  }
}

function toCsv({ cells, W, H }) {
  const rows = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) row.push(cells[y * W + x]);
    rows.push(row.join(','));
  }
  return rows.join('\n') + '\n';
}

function NumberField({ id, label, value, min, max, onChange }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  return (
    <Field label={label} htmlFor={id} hint={`${min} to ${max} blocks`}>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = Number.parseInt(e.target.value, 10);
          if (Number.isInteger(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => setDraft(String(value))}
      />
    </Field>
  );
}

export default function MinecraftCircleGenerator() {
  const [stored, setStored] = usePersistentState('mc.settings', DEFAULTS);
  const s = useMemo(() => sanitize(stored), [stored]);
  const shared = useSharedPayload(TOOL_ID);

  const [zoomIdx, setZoomIdx] = useState(ZOOM_RESET_INDEX);
  const [hover, setHover] = useState(null);
  const zoom = ZOOM_STEPS[zoomIdx];
  const cell = Math.max(2, Math.round(CELL_BASE * zoom));

  const canvasRef = useRef(null);
  const scrollRef = useRef(null);

  const W = s.w;
  const H = s.shape === 'circle' ? s.w : s.h;
  const color = PALETTES[s.palette].color;

  const layout = useMemo(() => rasterize(W, H, s.mode, s.thickness), [W, H, s.mode, s.thickness]);

  const update = (patch) => setStored((prev) => ({ ...sanitize(prev), ...patch }));

  // Hydrate from a share link on mount.
  useEffect(() => {
    if (!shared || typeof shared !== 'object') return;
    setStored((prev) =>
      sanitize({
        shape: shared.s ?? prev.shape,
        w: shared.w ?? prev.w,
        h: shared.h ?? prev.h,
        mode: shared.m ?? prev.mode,
        thickness: shared.t ?? prev.thickness,
        palette: shared.p ?? prev.palette,
        grid: prev.grid,
      }),
    );
  }, [shared, setStored]);

  // Ctrl+wheel zoom. Native listener so preventDefault works (React's wheel listener is passive).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    let acc = 0;
    const onWheel = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      acc += e.deltaY;
      if (Math.abs(acc) < 40) return;
      const dir = acc < 0 ? 1 : -1;
      acc = 0;
      setZoomIdx((i) => clamp(i + dir, 0, ZOOM_STEPS.length - 1));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    if (canvasRef.current) paint(canvasRef.current, layout, cell, color, s.grid);
  }, [layout, cell, color, s.grid]);

  const onCanvasMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = clamp(Math.floor(((e.clientX - rect.left) / rect.width) * W), 0, W - 1);
    const y = clamp(Math.floor(((e.clientY - rect.top) / rect.height) * H), 0, H - 1);
    setHover({ x, y });
  };

  const fileBase = `${s.shape}-${W}x${H}-${s.mode}${s.mode === 'outline' ? `-t${s.thickness}` : ''}`;

  const downloadPng = () => {
    const c = document.createElement('canvas');
    paint(c, layout, EXPORT_CELL, color, s.grid);
    c.toBlob((blob) => {
      if (blob) downloadBlob(`minecraft-${fileBase}.png`, blob);
    }, 'image/png');
  };

  const downloadCsv = () => {
    downloadText(`minecraft-${fileBase}.csv`, toCsv(layout), 'text/csv;charset=utf-8');
  };

  const shapeLabel = s.shape === 'circle' ? 'Circle' : 'Oval';

  return (
    <div className="stack mc-root">
      <div className="grid-2 mc-layout">
        <Panel title="Settings">
          <div className="stack">
            <Field label="Shape">
              <Segmented label="Shape" options={SHAPES} value={s.shape} onChange={(v) => update({ shape: v })} />
            </Field>

            {s.shape === 'circle' ? (
              <NumberField id="mc-diameter" label="Diameter" value={s.w} min={MIN_SIZE} max={MAX_SIZE} onChange={(v) => update({ w: v })} />
            ) : (
              <div className="mc-pair">
                <NumberField id="mc-width" label="Width" value={s.w} min={MIN_SIZE} max={MAX_SIZE} onChange={(v) => update({ w: v })} />
                <NumberField id="mc-height" label="Height" value={s.h} min={MIN_SIZE} max={MAX_SIZE} onChange={(v) => update({ h: v })} />
              </div>
            )}

            <Field label="Mode">
              <Segmented label="Mode" options={MODES} value={s.mode} onChange={(v) => update({ mode: v })} />
            </Field>

            {s.mode === 'outline' && (
              <NumberField id="mc-thickness" label="Ring thickness" value={s.thickness} min={MIN_T} max={MAX_T} onChange={(v) => update({ thickness: v })} />
            )}

            <Field label="Material" htmlFor="mc-palette">
              <div className="mc-palette">
                <span className="mc-swatch" style={{ background: color }} aria-hidden="true" />
                <Select id="mc-palette" value={s.palette} onChange={(e) => update({ palette: Number(e.target.value) })}>
                  {PALETTES.map((p, i) => (
                    <option key={p.name} value={i}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
            </Field>
          </div>
        </Panel>

        <Panel
          title={`${shapeLabel} · ${W} × ${H}`}
          actions={
            <div className="row mc-zoom">
              <Button size="sm" aria-label="Zoom out" onClick={() => setZoomIdx((i) => Math.max(0, i - 1))} disabled={zoomIdx === 0}>
                −
              </Button>
              <span className="mc-zoom-label" aria-live="polite">
                {Math.round(zoom * 100)}%
              </span>
              <Button size="sm" aria-label="Zoom in" onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))} disabled={zoomIdx === ZOOM_STEPS.length - 1}>
                +
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setZoomIdx(ZOOM_RESET_INDEX)}>
                Reset
              </Button>
            </div>
          }
        >
          <div className="row mc-preview-tools">
            <Toggle checked={s.grid} onChange={(v) => update({ grid: v })} label="Grid lines" />
            <span className="muted mc-readout">
              {hover ? `Column ${hover.x + 1}, row ${hover.y + 1}` : 'Hover the grid for coordinates. Ctrl + wheel to zoom.'}
            </span>
          </div>

          <div ref={scrollRef} className="mc-scroll">
            <canvas
              ref={canvasRef}
              className="mc-canvas"
              role="img"
              aria-label={`${shapeLabel} blueprint, ${W} by ${H} blocks, ${layout.count} blocks`}
              onMouseMove={onCanvasMove}
              onMouseLeave={() => setHover(null)}
            />
          </div>

          <div className="grid-3 mc-stats">
            <Stat label="Blocks" value={layout.count.toLocaleString()} />
            <Stat label="Air" value={(W * H - layout.count).toLocaleString()} />
            <Stat label="Material" value={PALETTES[s.palette].name} />
          </div>

          <div className="row mc-actions">
            <Button onClick={downloadPng}>Download PNG</Button>
            <Button onClick={downloadCsv}>Download CSV</Button>
            <ShareButton toolId={TOOL_ID} data={{ s: s.shape, w: W, h: H, m: s.mode, t: s.thickness, p: s.palette }} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
