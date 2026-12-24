/** One place where lime builds up. Positions are fractions of the glass, sizes are fractions of `unitOf`, so they survive a resize. */
export interface Mark {
  /** A run goes down the glass, a tide line goes across it, and film is the cloud between them. */
  kind: 'run' | 'tide' | 'film';
  x: number;
  y: number;
  /** Half the width of a line, or of a patch of film. */
  r: number;
  length: number;
  seed: number;
}

/** Height of the water, as a fraction of the glass. */
const WATERLINE = 0.09;

const CHALK = '244, 243, 234';
const SHADE = 'rgb(52, 72, 66)';
const GRAIN = 256;

export const unitOf = (w: number, h: number) => Math.sqrt(w * h);

/** Starts over before every painting, so the same marks always come out as the same picture. */
let random = Math.random;
function reseed(seed: number) {
  let a = seed;
  random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (min: number, max: number) => min + random() * (max - min);

export function createMarks(w: number, h: number): Mark[] {
  random = Math.random;
  const unit = unitOf(w, h);
  const across = w / unit;
  const down = h / unit;
  const marks: Mark[] = [];
  const add = (kind: Mark['kind'], x: number, y: number, r: number, length: number) => marks.push({ kind, x, y, r, length, seed: between(0, 6) });

  // Most runs start where the water stops. The rest start wherever a drop once sat.
  const runs = Math.round(across * 74);
  for (let i = 0; i < runs; i++) {
    const y = random() < 0.62 ? between(0.03, 0.2) : between(0.2, 0.62);
    add('run', (i + between(-0.4, 1.4)) / runs, y, between(0.008, 0.013), (1 - y) * down * (0.2 + random() ** 1.4 * 0.8));
  }
  // Evaporation leaves a line at every level the water rested, mostly just under the top.
  const tides = Math.round(down * 11);
  for (let i = 0; i < tides; i++) {
    add('tide', between(0, 1), WATERLINE + (i / tides) ** 3 * 0.8, between(0.013, 0.02), across * between(0.4, 1.1));
  }
  const cols = Math.ceil(across / 0.2);
  const rows = Math.ceil(down / 0.26);
  for (let i = 0; i < cols * rows; i++) {
    add('film', ((i % cols) + between(0.2, 0.8)) / cols, (Math.floor(i / cols) + between(0.2, 0.8)) / rows, between(0.19, 0.25), 0);
  }
  return marks;
}

/** How far a line has wandered off after `along` pixels. */
export const swayAt = ({ kind, seed }: Mark, along: number, unit: number) => {
  const at = along / unit;
  return kind === 'tide'
    ? (Math.sin(at * 5 + seed) + Math.sin(at * 17 + seed * 2) * 0.35) * unit * 0.004
    : (Math.sin(at * 6 + seed) + Math.sin(at * 31 + seed * 2) * 0.3) * unit * 0.0028;
};

function newCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  return [canvas, canvas.getContext('2d')!] as const;
}

/** A canvas of random see-through chalk, one value per pixel. */
function speckle(w: number, h: number, alpha: (random: number) => number) {
  const [canvas, ctx] = newCanvas(w, h);
  const image = ctx.createImageData(canvas.width, canvas.height);
  reseed(canvas.width);
  for (let i = 0; i < image.data.length; i += 4) {
    image.data.set([244, 243, 234, alpha(random()) * 255], i);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Knocks tiny holes in a layer, so it looks like powder and not paint. */
function powder(ctx: CanvasRenderingContext2D, w: number, h: number, strength: number) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = ctx.createPattern(speckle(GRAIN, GRAIN, (n) => (n > 0.88 ? 1 : n * 0.6) * strength), 'repeat')!;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}

/** A thin shadow behind the chalk gives it some thickness, and keeps it visible in daylight. */
function addDepth(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number) {
  const [shadow, shade] = newCanvas(canvas.width, canvas.height);
  shade.drawImage(canvas, 0, 0);
  shade.globalCompositeOperation = 'source-in';
  shade.fillStyle = SHADE;
  shade.fillRect(0, 0, shadow.width, shadow.height);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.globalAlpha = 0.35;
  ctx.drawImage(shadow, 0.7, 0.7, w, h);
}

/** Follows a mark and fills it in as one shape, so it can thicken, thin out and break up without showing any joints. */
function trace(ctx: CanvasRenderingContext2D, mark: Mark, w: number, h: number, offset: number, from: number, to: number, width: number, alpha: number) {
  const unit = unitOf(w, h);
  const across = mark.kind === 'tide';
  const x = mark.x * w - (across ? (mark.length * unit) / 2 : 0);
  const y = mark.y * h;
  const phase = mark.seed * 7 + offset;
  const point = (at: number, side: number) => {
    const bulge = 0.6 + 0.25 * Math.sin(at * 0.03 + phase) + 0.2 * Math.sin(at * 0.11 + phase * 3) + 0.12 * Math.sin(at * 0.37 + phase * 5);
    // A run ends in the drop that dried there.
    const drop = across ? 0 : Math.max(0, 1 - Math.abs(to - at - width * 2) / (width * 2.5)) * 0.45;
    const round = across ? 1 : Math.sqrt(Math.min(1, (to - at) / (width * 1.4)));
    const off = offset + swayAt(mark, at, unit) + (side * width * (bulge + drop) * round) / 2;
    return across ? ([x + at, y + off] as const) : ([x + off, y + at] as const);
  };
  ctx.beginPath();
  for (let at = from; at < to; at += 3) ctx.lineTo(...point(at, 1));
  for (let at = to; at > from; at -= 3) ctx.lineTo(...point(at, -1));
  ctx.closePath();
  const fill = across ? ctx.createLinearGradient(x + from, 0, x + to, 0) : ctx.createLinearGradient(0, y + from, 0, y + to);
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const ends = Math.min(1, t * 6) * (across ? Math.min(1, (1 - t) * 6) : 1);
    fill.addColorStop(t, `rgba(${CHALK}, ${alpha * ends * between(0.45, 1)})`);
  }
  ctx.fillStyle = fill;
  ctx.fill();
}

/** The cloud between the runs, streaky from top to bottom because it dried on its way down, and the tide lines across it. */
function paintFilm(marks: Mark[], w: number, h: number, ratio: number) {
  const unit = unitOf(w, h);
  const [canvas, ctx] = newCanvas(w * ratio, h * ratio);
  ctx.scale(ratio, ratio);
  for (const [wide, tall, strength] of [[110, 130, 0.5], [26, 210, 0.36], [7, 260, 0.3], [2.5, 90, 0.2], [3, 3, 0.16]]) {
    ctx.drawImage(speckle(w / wide + 2, h / tall + 2, (n) => n * strength), 0, 0, w + wide * 2, h + tall * 2);
  }
  reseed(1);
  for (const mark of marks) {
    if (mark.kind !== 'tide') continue;
    const length = mark.length * unit;
    const strength = 1 - mark.y * 0.75;
    // A sharp line where the water stood, with a haze hanging under it.
    for (let i = 0; i < 5; i++) trace(ctx, mark, w, h, unit * (0.003 + i * 0.0035), 0, length, unit * 0.01 * (1 + i * 0.6), 0.2 * strength);
    trace(ctx, mark, w, h, 0, 0, length, Math.max(1, unit * between(0.0022, 0.0046)), strength);
    trace(ctx, mark, w, h, unit * between(0.006, 0.014), length * between(0, 0.4), length * between(0.6, 1), Math.max(0.8, unit * 0.0014), 0.7 * strength);
  }
  // Crumbs packed into a thin crust along the waterline.
  const crumbs = Math.round((w / unit) * 5200);
  for (let i = 0; i < crumbs; i++) {
    const spread = (random() + random() + random() - 1.5) / 1.5;
    const x = random() * w;
    ctx.fillStyle = `rgba(${CHALK}, ${between(0.2, 0.85)})`;
    ctx.beginPath();
    ctx.arc(x, WATERLINE * h + spread * unit * (0.016 + 0.008 * Math.sin(x * 0.03)), (0.0006 + random() ** 3 * 0.0018) * unit, 0, Math.PI * 2);
    ctx.fill();
  }
  powder(ctx, w, h, 0.45);
  addDepth(canvas, ctx, w, h);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function paintRuns(marks: Mark[], w: number, h: number, ratio: number) {
  const unit = unitOf(w, h);
  const [canvas, ctx] = newCanvas(w * ratio, h * ratio);
  ctx.scale(ratio, ratio);
  reseed(2);
  for (const mark of marks) {
    if (mark.kind !== 'run') continue;
    const length = mark.length * unit;
    // A few heavy ones, and a lot that are barely there.
    const weight = 0.25 + random() ** 1.6 * 0.75;
    trace(ctx, mark, w, h, 0, 0, length, Math.max(1.2, unit * 0.0068 * weight), 0.5 + weight * 0.5);
    for (let i = 0; i < 2; i++) {
      const start = length * between(0, 0.4);
      const end = start + (length - start) * between(0.3, 0.95);
      trace(ctx, mark, w, h, between(-1, 1) * mark.r * unit, start, end, Math.max(0.8, unit * between(0.001, 0.0022)), between(0.35, 0.75));
    }
  }
  powder(ctx, w, h, 0.35);
  addDepth(canvas, ctx, w, h);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** The glass at its worst, as pixels. Only the parts of this that have grown back are ever shown. */
export const paintStains = (marks: Mark[], w: number, h: number, ratio: number) => ({
  film: paintFilm(marks, w, h, ratio),
  runs: paintRuns(marks, w, h, ratio),
});
