/** The same ember tetras as on the home page, flat. One unit long, nose to the right. */
const BODY = new Path2D('M.5 0C.42-.1.24-.17.06-.16C-.08-.15-.2-.06-.28-.02L-.28.02C-.2.06-.08.14.06.15C.24.16.42.1.5 0Z');
const FINS = new Path2D('M.06-.14L-.06-.25L-.14-.1ZM-.02.13L-.13.21L-.22.05Z');
const TAIL = new Path2D('M0-.02L-.24-.15L-.17 0L-.24.15L0 .02Z');

const COUNT = 7;

export function createFish() {
  const school = Array.from({ length: COUNT }, (_, i) => ({
    start: i * 0.32 + Math.random() * 0.5,
    y: 0.27 + (((i * 3) % COUNT) / COUNT) * 0.36,
    pace: 0.26 + Math.random() * 0.05,
    size: 0.062 + Math.random() * 0.025,
  }));

  return (ctx: CanvasRenderingContext2D, w: number, h: number, unit: number, time: number) => {
    const colors = ctx.createLinearGradient(0, -0.16, 0, 0.16);
    colors.addColorStop(0, '#a83410');
    colors.addColorStop(0.45, '#ea5f1c');
    colors.addColorStop(1, '#f6b27a');
    for (const { start, y, pace, size } of school) {
      const at = start + time * pace;
      // They swim back and forth, and turn around by narrowing to a sliver first.
      const heading = Math.max(-1, Math.min(1, Math.cos(at) * 3));
      const length = size * unit;
      ctx.save();
      ctx.translate(w * (0.5 + 0.42 * Math.sin(at)), h * (y + 0.025 * Math.sin(time * 0.9 + start * 9)));
      ctx.scale(length * (Math.abs(heading) < 0.15 ? 0.15 : heading), length);
      ctx.fillStyle = '#d9541f';
      ctx.fill(FINS);
      ctx.save();
      ctx.translate(-0.26, 0);
      ctx.scale(0.8 + 0.25 * Math.sin(time * 9 + start * 20), 1);
      ctx.fill(TAIL);
      ctx.restore();
      ctx.fillStyle = colors;
      ctx.fill(BODY);
      for (const [r, color] of [[0.036, '#f4ead6'], [0.022, '#15120f']] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(0.35, -0.03, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };
}
