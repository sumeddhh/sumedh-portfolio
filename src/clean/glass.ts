import { createFish } from './fish';
import { createMarks, paintStains, swayAt, unitOf, type Mark } from './stains';

/** Size of a grid cell in CSS pixels. */
const CELL = 5;
const MAX_RATIO = 2;
/** The glass stops staining over at this point. */
const FULL = 0.92;
/** Below this the glass counts as clean, and the last specks go by themselves. */
const CLEAN = 0.04;
/** Up to this much dirt a cell only shows the runs in it. Above it, the film and tide lines come in too. */
const RUN = 0.5;
/** Seconds the glass stays the way it is after a wipe, and how much of it stains over per second after that. */
const REST = 15;
const REGROWTH = 0.006;

interface Crumb { x: number; y: number; vx: number; vy: number; size: number; life: number }
interface Bead { x: number; y: number; r: number; pace: number; life: number }

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Seconds a new size has to hold before the stains are painted again. Until then the old ones are stretched. */
const SETTLE = 0.2;
/** Stains grow too slowly to see, so they're only drawn again every so many frames while nobody is wiping. */
const LAZY = 8;

/**
 * `dirt` is the only record of how stained the glass is, 0 to 1 per cell. The stains have a canvas of their own,
 * and only cells that changed are written to it, pixel by pixel. No canvas is ever drawn into another one:
 * iPhones can pick up the wrong version of a canvas that keeps changing, which makes the stains flicker.
 */
export function createGlass(glass: HTMLElement, onWipe: () => void) {
  const addLayer = () => {
    const layer = document.createElement('canvas');
    layer.className = 'absolute inset-0 h-full w-full';
    glass.append(layer);
    return layer.getContext('2d')!;
  };
  // Back to front.
  const behind = addLayer();
  const stained = addLayer();
  const sheen = addLayer();
  const ctx = addLayer();
  const canvas = ctx.canvas;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const drawFish = createFish();
  const sponge = new Image();
  sponge.src = '/aquarium/sponge.webp';

  let w = 0;
  let h = 0;
  let unit = 1;
  let ratio = 1;
  let cols = 0;
  let rows = 0;
  let dirt = new Float32Array(0);
  /** Where the glass is still wet from the last wipe. */
  let wet = new Float32Array(0);
  let rough = new Float32Array(0);
  /** Cells to draw again. */
  let stale = new Uint8Array(0);
  /** How much of the film and of the runs shows in each cell. */
  let filmShown = new Float32Array(0);
  let runsShown = new Float32Array(0);
  let sheenPixels: ImageData;
  let stainPixels: ImageData;
  let stains: ReturnType<typeof paintStains>;
  let shape = 0;
  let resizedAt = 0;
  let marks: Mark[] = [];
  let growing: { mark: Mark; age: number }[] = [];
  let crumbs: Crumb[] = [];
  let beads: Bead[] = [];

  let clock = 0;
  let rested = 0;
  let owed = 0;
  /** Runs from 0 to 1 once, when the last stain is gone. */
  let shine = 1;
  let spotless = false;
  let last = 0;
  let frame = 0;
  let paused = false;
  let frames = 0;

  const fingers = new Map<number, { x: number; y: number }>();
  const held = new Set<string>();
  /** Where the sponge is. Null hides it. */
  let pad: { x: number; y: number } | null = null;
  let push = 0;
  let lean = 0;

  const covered = () => {
    let sum = 0;
    for (const value of dirt) sum += value;
    return sum / dirt.length;
  };

  const setDirt = (i: number, value: number) => {
    if (dirt[i] === value) return;
    dirt[i] = value;
    stale[i] = 1;
  };

  /** Adds dirt in an ellipse, up to `most`. The higher `edge`, the harder its outline. */
  const deposit = (x: number, y: number, rx: number, ry: number, amount: number, edge: number, most: number) => {
    const right = Math.min(cols - 1, Math.ceil((x + rx) / CELL));
    const bottom = Math.min(rows - 1, Math.ceil((y + ry) / CELL));
    for (let row = Math.max(0, Math.floor((y - ry) / CELL)); row <= bottom; row++) {
      for (let col = Math.max(0, Math.floor((x - rx) / CELL)); col <= right; col++) {
        const inside = 1 - Math.hypot(((col + 0.5) * CELL - x) / rx, ((row + 0.5) * CELL - y) / ry);
        if (inside <= 0) continue;
        const i = row * cols + col;
        setDirt(i, Math.max(dirt[i], Math.min(most, dirt[i] + amount * Math.min(1, inside * edge))));
      }
    }
  };

  const secondsToGrow = ({ kind, length }: Mark) => (kind === 'film' ? 16 : 3 + length * 6);

  /** Grows one mark from one age to the next. Runs creep down, tide lines spread sideways, film clouds over in place. */
  const grow = (mark: Mark, from: number, to: number) => {
    const x = mark.x * w;
    const y = mark.y * h;
    const r = mark.r * unit;
    const total = secondsToGrow(mark);
    if (mark.kind === 'film') return deposit(x, y, r, r * 1.5, ((to - from) / total) * 0.8, 1.6, 1);
    const length = mark.length * unit * (mark.kind === 'tide' ? 0.5 : 1);
    const end = Math.min(1, to / total) * length;
    for (let at = Math.min(1, from / total) * length; at < end; at += CELL) {
      const amount = (end - at) * 0.1;
      const wide = Math.max(r, CELL * 1.3);
      if (mark.kind === 'run') deposit(x + swayAt(mark, at, unit), y + at, wide, CELL * 1.5, amount, 3, RUN);
      else for (const side of [-1, 1]) deposit(x + side * at, y + swayAt(mark, length + side * at, unit), CELL * 1.5, wide, amount, 1.4, 0.85);
    }
  };

  const areaOf = ({ kind, r, length }: Mark) => ((kind === 'film' ? 1.9 * r * r : 2 * (kind === 'run' ? RUN : 1) * r * length) * unit * unit) / (w * h);

  const dirtAt = ({ kind, x, y, length }: Mark) => {
    const middle = kind === 'run' ? y + (length * unit) / h / 2 : y;
    return dirt[Math.min(rows - 1, Math.floor(middle * rows)) * cols + Math.min(cols - 1, Math.floor(x * cols))];
  };

  /** Mostly somewhere clean: a stain on top of a stain wouldn't show. */
  const pickMark = () => {
    let best = marks[0];
    let least = Infinity;
    for (let i = 0; i < 4; i++) {
      const mark = marks[Math.floor(Math.random() * marks.length)];
      const there = growing.some((other) => other.mark === mark) ? 2 : dirtAt(mark);
      if (there < least) [best, least] = [mark, there];
    }
    return best;
  };

  /** Cleans everything within reach of a straight line, however far apart its ends are. Returns how much came off. */
  const clean = (x0: number, y0: number, x1: number, y1: number, reach: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const span = dx * dx + dy * dy || 1;
    const right = Math.min(cols - 1, Math.ceil((Math.max(x0, x1) + reach) / CELL));
    const bottom = Math.min(rows - 1, Math.ceil((Math.max(y0, y1) + reach) / CELL));
    let removed = 0;
    for (let row = Math.max(0, Math.floor((Math.min(y0, y1) - reach) / CELL)); row <= bottom; row++) {
      for (let col = Math.max(0, Math.floor((Math.min(x0, x1) - reach) / CELL)); col <= right; col++) {
        const x = (col + 0.5) * CELL;
        const y = (row + 0.5) * CELL;
        const along = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / span));
        const strength = Math.min(1, (1 - Math.hypot(x - x0 - along * dx, y - y0 - along * dy) / reach) * 5);
        if (strength <= 0) continue;
        const i = row * cols + col;
        removed += dirt[i] * strength;
        setDirt(i, dirt[i] * (1 - strength));
        wet[i] = Math.max(wet[i], strength);
      }
    }
    return removed;
  };

  const reachOf = () => unit * 0.088;

  const wipe = (x0: number, y0: number, x1: number, y1: number, reach: number) => {
    onWipe();
    rested = 0;
    growing = [];
    const removed = clean(x0, y0, x1, y1, reach);
    push = x1 - x0;
    if (calm.matches) return;
    const spot = () => {
      const at = Math.random();
      return { x: x0 + (x1 - x0) * at + (Math.random() - 0.5) * reach * 1.6, y: y0 + (y1 - y0) * at + (Math.random() - 0.5) * reach };
    };
    for (let i = Math.min(9, Math.random() + removed * 0.09); i >= 1 && crumbs.length < 160; i--) {
      crumbs.push({
        ...spot(),
        vx: (Math.random() - 0.5) * 70 + Math.max(-110, Math.min(110, (x1 - x0) * 3)),
        vy: Math.random() * -70,
        size: 0.5 + Math.random() ** 2 * 2,
        life: 1,
      });
    }
    // Now and then a drop runs off and cuts its own way down through the lime.
    if (removed > 6 && beads.length < 10 && Math.random() < 0.16) {
      const { x, y } = spot();
      beads.push({ x, y: y + reach * 0.6, r: unit * (0.007 + Math.random() * 0.005), pace: 0.5 + Math.random(), life: 1 });
    }
  };

  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || (width === w && height === h)) return;
    const [oldDirt, oldCols, oldRows] = [dirt, cols, rows];
    w = width;
    h = height;
    unit = unitOf(w, h);
    ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
    for (const each of [behind, stained, ctx]) {
      each.canvas.width = Math.round(w * ratio);
      each.canvas.height = Math.round(h * ratio);
    }
    sheen.canvas.width = cols = Math.ceil(w / CELL);
    sheen.canvas.height = rows = Math.ceil(h / CELL);
    sheenPixels = sheen.createImageData(cols, rows);
    sheenPixels.data.fill(255);
    stainPixels = stained.createImageData(stained.canvas.width, stained.canvas.height);
    const cells = cols * rows;
    rough = Float32Array.from({ length: cells }, Math.random);
    wet = new Float32Array(cells);
    dirt = new Float32Array(cells);
    filmShown = new Float32Array(cells);
    runsShown = new Float32Array(cells);
    stale = new Uint8Array(cells).fill(1);
    // A slightly different size keeps the same stains. Turning the phone needs new ones to fill the shape.
    if (!shape || Math.abs(Math.log(w / h / shape)) > 0.3) {
      shape = w / h;
      marks = createMarks(w, h);
    }
    stains = paintStains(marks, w, h, ratio);
    growing = [];
    beads = [];
    fingers.clear();
    held.clear();
    pad = null;
    if (!oldCols) {
      for (const mark of marks) grow(mark, 0, secondsToGrow(mark));
      return;
    }
    // The same places stay dirty, stretched to the new shape and blended so the old cells don't show as blocks.
    for (let i = 0; i < dirt.length; i++) {
      const x = Math.max(0, (((i % cols) + 0.5) / cols) * oldCols - 0.5);
      const y = Math.max(0, ((Math.floor(i / cols) + 0.5) / rows) * oldRows - 0.5);
      const [left, top] = [Math.floor(x), Math.floor(y)];
      const at = (col: number, row: number) => oldDirt[Math.min(oldRows - 1, row) * oldCols + Math.min(oldCols - 1, col)];
      const across = (row: number) => at(left, row) + (at(left + 1, row) - at(left, row)) * (x - left);
      dirt[i] = across(top) + (across(top + 1) - across(top)) * (y - top);
    }
  };

  const moveByKeys = (dt: number) => {
    let dx = 0;
    let dy = 0;
    for (const key of held) {
      dx += ARROWS[key][0];
      dy += ARROWS[key][1];
    }
    const from = pad ?? { x: w / 2, y: h / 2 };
    const step = (unit * 1.7 * dt) / (Math.hypot(dx, dy) || 1);
    pad = { x: Math.min(w, Math.max(0, from.x + dx * step)), y: Math.min(h, Math.max(0, from.y + dy * step)) };
    wipe(from.x, from.y, pad.x, pad.y, reachOf());
  };

  const update = (dt: number) => {
    if (held.size) moveByKeys(dt);
    const dirty = covered();
    if (dirty > CLEAN * 2) spotless = false;
    if (!spotless && dirty < CLEAN) {
      spotless = true;
      shine = calm.matches ? 1 : 0;
    }
    shine = Math.min(1, shine + dt / 1.3);
    // Fish get a little excited about it too.
    if (!calm.matches) clock += dt * (1 + 5 * Math.sin(Math.PI * shine));
    if (spotless && rested < 1) for (let i = 0; i < dirt.length; i++) setDirt(i, Math.max(0, dirt[i] - dt * 2));

    rested += dt;
    if (rested > REST && dirty < FULL) {
      owed += REGROWTH * dt;
      while (owed > 0) {
        const mark = pickMark();
        owed -= areaOf(mark);
        growing.push({ mark, age: 0 });
      }
    }
    for (const item of growing) grow(item.mark, item.age, (item.age += dt));
    growing = growing.filter(({ mark, age }) => age < secondsToGrow(mark));

    for (let i = 0; i < wet.length; i++) wet[i] = Math.max(0, wet[i] - dt * 1.3);
    for (const crumb of crumbs) {
      crumb.vy += 560 * dt;
      crumb.x += crumb.vx * dt;
      crumb.y += crumb.vy * dt;
      crumb.life -= dt * 1.4;
    }
    crumbs = crumbs.filter(({ life }) => life > 0);
    for (const bead of beads) {
      // Drops stick, let go, and stick again.
      const y = bead.y + unit * 0.32 * bead.pace * (0.55 + 0.45 * Math.sin(clock * 5 + bead.pace * 40)) * dt;
      clean(bead.x, bead.y, bead.x, y, bead.r + CELL);
      bead.y = y;
      bead.life -= dt * 0.5;
    }
    beads = beads.filter(({ y, life }) => life > 0 && y < h + 20);
    lean += (Math.max(-1, Math.min(1, push / 30)) - lean) * Math.min(1, dt * 14);
    push = 0;
  };

  const drawSponge = (x: number, y: number, pressed: boolean) => {
    if (!sponge.complete) return;
    const wide = reachOf() * 2.5;
    const tall = (wide * sponge.naturalHeight) / sponge.naturalWidth;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean * 0.16);
    // Foam gives: it flattens when pressed, and drags behind a fast wipe.
    ctx.transform(pressed ? 1.04 : 1, 0, -lean * 0.12, pressed ? 0.93 : 1, 0, 0);
    ctx.shadowColor = 'rgba(8, 22, 18, 0.45)';
    ctx.shadowBlur = (pressed ? 5 : 16) * ratio;
    ctx.shadowOffsetX = (pressed ? 1 : 4) * ratio;
    ctx.shadowOffsetY = (pressed ? 2 : 9) * ratio;
    ctx.drawImage(sponge, -wide / 2, -tall / 2, wide, tall);
    ctx.restore();
  };

  const drawBead = ({ x, y, r, life }: Bead) => {
    ctx.globalAlpha = Math.min(1, life * 3);
    ctx.fillStyle = 'rgba(20, 60, 52, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.45, r * 0.7, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.55, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  };

  /** A band of light that crosses the clean glass once. */
  const drawShine = () => {
    const wide = unit * 0.5;
    const x = -wide * 2 + (w + h * 0.4 + wide * 3) * shine * shine * (3 - 2 * shine);
    const light = ctx.createLinearGradient(x, 0, x + wide, wide * 0.4);
    light.addColorStop(0, 'rgba(255, 255, 255, 0)');
    light.addColorStop(0.45, 'rgba(255, 255, 255, 0.5)');
    light.addColorStop(0.55, 'rgba(255, 255, 255, 0.5)');
    light.addColorStop(0.6, 'rgba(255, 255, 255, 0.12)');
    light.addColorStop(0.75, 'rgba(255, 255, 255, 0.3)');
    light.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
  };

  /** Redraws the stains in every stale cell, and tells the screen about the box around them. */
  const drawStains = () => {
    let left = cols;
    let right = -1;
    let top = rows;
    let bottom = -1;
    for (let i = 0; i < stale.length; i++) {
      if (!stale[i]) continue;
      filmShown[i] = Math.max(0, (dirt[i] - RUN) / (1 - RUN));
      // Rough spots catch lime first, so a run doesn't end in a blur.
      runsShown[i] = Math.min(1, Math.max(0, (dirt[i] / RUN) * 1.4 - rough[i] * 0.4));
      const col = i % cols;
      const row = (i - col) / cols;
      left = Math.min(left, col);
      right = Math.max(right, col);
      top = Math.min(top, row);
      bottom = Math.max(bottom, row);
    }
    if (right < 0) return;
    // Cells blend into their neighbours, so those change too.
    left = Math.max(0, left - 1);
    right = Math.min(cols - 1, right + 1);
    top = Math.max(0, top - 1);
    bottom = Math.min(rows - 1, bottom + 1);
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) if (touchesStale(col, row)) drawCell(col, row);
    }
    stale.fill(0);
    const size = CELL * ratio;
    const x = Math.floor(left * size);
    const y = Math.floor(top * size);
    stained.putImageData(stainPixels, 0, 0, x, y, Math.ceil((right + 1) * size) - x, Math.ceil((bottom + 1) * size) - y);
  };

  const touchesStale = (col: number, row: number) => {
    for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
      for (let x = Math.max(0, col - 1); x <= Math.min(cols - 1, col + 1); x++) if (stale[y * cols + x]) return true;
    }
    return false;
  };

  const drawCell = (col: number, row: number) => {
    const size = CELL * ratio;
    const { width, height, data } = stainPixels;
    const film = stains.film.data;
    const runs = stains.runs.data;
    const endY = Math.min(height, Math.floor((row + 1) * size));
    const endX = Math.min(width, Math.floor((col + 1) * size));
    for (let y = Math.floor(row * size); y < endY; y++) {
      const down = Math.min(rows - 1, Math.max(0, (y + 0.5) / size - 0.5));
      const rowA = Math.floor(down);
      const rowB = Math.min(rows - 1, rowA + 1);
      const ty = down - rowA;
      for (let x = Math.floor(col * size); x < endX; x++) {
        const over = Math.min(cols - 1, Math.max(0, (x + 0.5) / size - 0.5));
        const colA = Math.floor(over);
        const colB = Math.min(cols - 1, colA + 1);
        const tx = over - colA;
        // How much each of the four nearest cells counts for this pixel.
        const a = rowA * cols + colA;
        const b = rowA * cols + colB;
        const c = rowB * cols + colA;
        const d = rowB * cols + colB;
        const wa = (1 - tx) * (1 - ty);
        const wb = tx * (1 - ty);
        const wc = (1 - tx) * ty;
        const wd = tx * ty;
        const i = (y * width + x) * 4;
        const front = (runs[i + 3] / 255) * (runsShown[a] * wa + runsShown[b] * wb + runsShown[c] * wc + runsShown[d] * wd);
        const back = (film[i + 3] / 255) * (filmShown[a] * wa + filmShown[b] * wb + filmShown[c] * wc + filmShown[d] * wd) * (1 - front);
        const alpha = front + back;
        data[i + 3] = alpha * 255;
        if (!alpha) continue;
        for (let k = i; k < i + 3; k++) data[k] = (runs[k] * front + film[k] * back) / alpha;
      }
    }
  };

  /** One pixel per cell. The browser stretches it over the glass, which also makes it soft. */
  const drawSheen = () => {
    for (let i = 0; i < wet.length; i++) sheenPixels.data[i * 4 + 3] = wet[i] * wet[i] * 0.3 * (1 - dirt[i]) * 255;
    sheen.putImageData(sheenPixels, 0, 0);
  };

  const draw = () => {
    behind.setTransform(ratio, 0, 0, ratio, 0, 0);
    behind.clearRect(0, 0, w, h);
    drawFish(behind, w, h, unit, clock);
    if (rested < 1 || beads.length || frames++ % LAZY === 0) drawStains();
    drawSheen();

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    beads.forEach(drawBead);
    ctx.fillStyle = '#f4f3ea';
    for (const { x, y, size, life } of crumbs) {
      ctx.globalAlpha = Math.min(1, life * 1.6);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (shine < 1) drawShine();
    if (fingers.size) for (const { x, y } of fingers.values()) drawSponge(x, y, true);
    else if (pad) drawSponge(pad.x, pad.y, held.size > 0);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    // No frames run in a hidden tab, and the cap keeps that time from counting when it comes back.
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    if (paused) return;
    if (resizedAt && now - resizedAt > SETTLE * 1000) {
      resizedAt = 0;
      resize();
      frames = 0;
    }
    update(dt);
    draw();
  };

  const pointOf = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const point = pointOf(event);
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, point);
    wipe(point.x, point.y, point.x, point.y, reachOf());
  };
  const onMove = (event: PointerEvent) => {
    const point = pointOf(event);
    const from = fingers.get(event.pointerId);
    if (from) {
      fingers.set(event.pointerId, point);
      wipe(from.x, from.y, point.x, point.y, reachOf());
    }
    if (event.pointerType === 'mouse') pad = point;
  };
  const onUp = (event: PointerEvent) => fingers.delete(event.pointerId);
  const onLeave = () => {
    if (!held.size) pad = null;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!(event.key in ARROWS) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    held.add(event.key);
  };
  const onKeyUp = (event: KeyboardEvent) => held.delete(event.key);
  const onBlur = () => {
    held.clear();
    pad = null;
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  const observer = new ResizeObserver(() => (resizedAt = performance.now()));
  observer.observe(canvas);
  resize();
  frame = requestAnimationFrame(tick);

  return {
    press: onKeyDown,
    release: onKeyUp,
    letGo: onBlur,
    pause(on: boolean) {
      paused = on;
    },
    /** What is still on the glass, to look at from the other side. */
    picture() {
      drawStains();
      return stained.canvas;
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const each of [behind, stained, sheen, ctx]) each.canvas.remove();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
    },
  };
}
