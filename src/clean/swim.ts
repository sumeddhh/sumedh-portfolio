import * as THREE from 'three';
import { BRANCHES, STONES } from '../aquarium/hardscape';
import { pickQuality } from '../aquarium/quality';
import { createScene } from '../aquarium/scene';
import { BUILT, PLACES } from '../aquarium/story';
import { soilHeight } from '../aquarium/substrate';
import { INNER, TANK } from '../aquarium/tank';
import { FULL } from '../aquarium/water';
import { getTheme } from '../lib/theme';

/** Tank units per second. The tank is 3.6 wide. */
const SPEED = 0.72;
const LIFT = 0.45;
/** Radians per second. */
const TURN = 1.7;
/** How close the nose gets to glass, stone and wood. */
const NOSE = 0.09;
/** Seconds of floating still before the others come over to have a look. */
const CURIOUS = 2.5;
const SPECKS = 320;

const KEYS: Record<string, [turn: number, ahead: number, lift: number]> = {
  arrowleft: [-1, 0, 0], a: [-1, 0, 0],
  arrowright: [1, 0, 0], d: [1, 0, 0],
  arrowup: [0, 1, 0], w: [0, 1, 0],
  arrowdown: [0, -1, 0], s: [0, -1, 0],
  ' ': [0, 0, 1], shift: [0, 0, -1],
};

/** The room outside, too blurry for a fish to make out: a window, a wall and a table, all through a lot of water. */
function paintRoom() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const wall = ctx.createLinearGradient(0, 0, 0, 256);
  wall.addColorStop(0, '#d9efe6');
  wall.addColorStop(0.5, '#a4d0c4');
  wall.addColorStop(0.62, '#6fa396');
  wall.addColorStop(1, '#3f6f62');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 512, 256);
  for (const [x, y, r, color] of [[215, 88, 70, '255, 252, 240'], [300, 95, 55, '255, 252, 240'], [70, 120, 60, '92, 150, 134'], [430, 125, 70, '104, 146, 126']] as const) {
    const blur = ctx.createRadialGradient(x, y, 0, x, y, r);
    blur.addColorStop(0, `rgba(${color}, 0.9)`);
    blur.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = blur;
    ctx.fillRect(0, 0, 512, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(15, 32, 16),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }),
  );
}

/** Specks hanging in the water. Without them there is nothing to tell you that you're moving. */
function createSpecks() {
  const spots = Float32Array.from({ length: SPECKS * 3 }, (_, i) => [(Math.random() - 0.5) * INNER.w, 0.3 + Math.random() * (FULL - 0.35), (Math.random() - 0.5) * INNER.d][i % 3]);
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const ctx = dot.getContext('2d')!;
  const soft = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, 'rgba(255, 255, 255, 1)');
  soft.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = soft;
  ctx.fillRect(0, 0, 32, 32);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  const specks = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), size: 0.013, color: '#eafff4', opacity: 0.55, transparent: true, depthWrite: false }),
  );
  specks.renderOrder = 6;
  return specks;
}

/** Swimming around inside the home page's tank, seen through the eyes of a fish. */
export async function createSwim(view: HTMLElement, canvas: HTMLCanvasElement, stick: HTMLElement, onMove: () => void) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const quality = pickQuality(window.matchMedia('(max-width: 1023px)').matches);
  const tank = createScene(canvas, quality);
  const camera = new THREE.PerspectiveCamera(74, 1, 0.012, 30);
  camera.rotation.order = 'YXZ';

  const murk = { day: new THREE.Color('#8cc4b6'), night: new THREE.Color('#0f332a'), now: new THREE.Color() };
  const fog = new THREE.FogExp2('#8cc4b6', 0.32);
  const room = paintRoom();
  tank.scene.fog = fog;
  room.renderOrder = -2;
  const dusk = { day: new THREE.Color('#ffffff'), night: new THREE.Color('#1c4a3d') };
  const specks = createSpecks();
  tank.scene.add(room, specks);

  // What you didn't wipe off is still there, seen from behind and against the light.
  const stains = new THREE.Mesh(
    new THREE.PlaneGeometry(TANK.w, TANK.h),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.6 }),
  );
  stains.position.set(0, TANK.h / 2, INNER.d / 2 - 0.004);
  stains.renderOrder = 7;
  stains.visible = false;
  tank.scene.add(stains);
  const chalk = { day: new THREE.Color('#fbfaf2'), night: new THREE.Color('#8fa69b') };

  await tank.warmUp();

  const state = { ...PLACES.contact, ...BUILT.contact, shelf: 0 };
  const position = new THREE.Vector3(1.05, 1.0, 0.6);
  const velocity = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const lure = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let yaw = 1.25;
  let pitch = -0.08;
  let turning = 0;
  let kick = 0;
  let still = 0;
  let night = getTheme() === 'dark' ? 1 : 0;

  const held = new Set<string>();
  const push = { turn: 0, ahead: 0 };
  let ratio = quality.pixelRatio;
  let slow = 0;
  let last = 0;
  let frame = 0;
  let running = false;

  // Stones are squashed, tilted balls. The wood is a string of small ones.
  const stones = STONES.map(({ x, z, size, turn, lean }, i) => {
    const y = soilHeight(x, z) + size[1] * (i === 0 ? 0.26 : 0.42);
    const place = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(lean * 0.4, turn, lean)),
      new THREE.Vector3(...size).multiplyScalar(0.92).addScalar(NOSE),
    );
    return { place, inverse: place.clone().invert() };
  });
  const wood = BRANCHES.flatMap(({ curve, r0, r1 }) =>
    curve.getSpacedPoints(24).map((point, i) => ({ point, reach: r0 + (r1 - r0) * (i / 24) + NOSE * 0.6 })),
  );

  const keepOut = () => {
    for (const { place, inverse } of stones) {
      spot.copy(position).applyMatrix4(inverse);
      const inside = spot.length();
      if (inside < 1 && inside > 0) position.copy(spot.divideScalar(inside).applyMatrix4(place));
    }
    for (const { point, reach } of wood) {
      spot.copy(position).sub(point);
      const gap = spot.length();
      if (gap < reach && gap > 0) position.copy(point).addScaledVector(spot, reach / gap);
    }
    const x = INNER.w / 2 - NOSE;
    const z = INNER.d / 2 - NOSE;
    position.x = THREE.MathUtils.clamp(position.x, -x, x);
    position.z = THREE.MathUtils.clamp(position.z, -z, z);
    position.y = THREE.MathUtils.clamp(position.y, soilHeight(position.x, position.z) + NOSE * 2.2, FULL - 0.06);
  };

  const swim = (dt: number) => {
    let { turn, ahead } = push;
    let lift = 0;
    for (const key of held) {
      turn += KEYS[key][0];
      ahead += KEYS[key][1];
      lift += KEYS[key][2];
    }
    turn = THREE.MathUtils.clamp(turn, -1, 1);
    ahead = THREE.MathUtils.clamp(ahead, -1, 1);
    if (turn || ahead || lift) onMove();

    turning += (turn * TURN - turning) * (1 - Math.exp(-dt * 6));
    yaw -= turning * dt;
    goal.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    lure.copy(position).addScaledVector(goal, 0.8);
    goal.multiplyScalar(SPEED * ahead * (ahead < 0 ? 0.5 : 1));
    goal.y += lift * LIFT;
    // Water is slow to get going in, and slow to stop in.
    velocity.lerp(goal, 1 - Math.exp(-dt * 2.4));
    spot.copy(position);
    position.addScaledVector(velocity, dt);
    keepOut();

    const speed = velocity.length();
    still = speed < 0.05 && !turn ? still + dt : 0;
    kick += dt * (1.5 + speed * 11);
    const sway = calm.matches ? 0 : 1;
    camera.position.copy(position);
    camera.position.y += Math.sin(kick * 0.5) * 0.006 * sway;
    // Every beat of the tail swings the head a little the other way.
    camera.rotation.set(pitch, yaw + Math.sin(kick) * 0.022 * speed * sway, (-turning * 0.09 + Math.cos(kick) * 0.008 * speed) * sway);
    camera.updateMatrixWorld();
  };

  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    tank.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, ratio), 1, false);
    camera.aspect = clientWidth / clientHeight;
    // Tall screens get a taller view, or there would hardly be any tank from side to side.
    camera.fov = camera.aspect < 1 ? 88 : 74;
    camera.updateProjectionMatrix();
  };

  const draw = (dt: number) => {
    const dark = getTheme() === 'dark' ? 1 : 0;
    night = calm.matches ? dark : THREE.MathUtils.clamp(night + Math.sign(dark - night) * dt, 0, 1);
    fog.color.copy(murk.now.lerpColors(murk.day, murk.night, night));
    room.material.color.lerpColors(dusk.day, dusk.night, night);
    if (!calm.matches) specks.position.y = Math.sin(last * 0.0003) * 0.03;
    stains.material.color.lerpColors(chalk.day, chalk.night, night);
    tank.render({
      state, night, solid: 0, pointer: { x: 0, y: 0 }, lure: false,
      // A still frame would redraw the shadows every time, so with reduced motion time only crawls.
      dt: calm.matches ? 1e-6 : dt,
      inside: { camera, lure: still > CURIOUS ? lure : null },
    });
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const ms = now - last;
    last = now;
    const dt = Math.min(0.05, ms / 1000);
    swim(dt);
    draw(dt);
    // Struggling devices get fewer pixels.
    slow = ms > 24 && ms < 250 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 45 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.5);
      slow = 0;
      resize();
    }
  };

  const letGo = () => {
    held.clear();
    looking = null;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase();
    if (!(key in KEYS) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    held.add(key);
  };
  const onKeyUp = (event: KeyboardEvent) => held.delete(event.key.toLowerCase());

  let looking: { id: number; x: number; y: number } | null = null;
  const onLookStart = (event: PointerEvent) => {
    if (looking || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    looking = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onLook = (event: PointerEvent) => {
    if (looking?.id !== event.pointerId) return;
    // A mouse drags the view along like a map. A thumb next to a stick points where to look.
    const way = event.pointerType === 'mouse' ? 1 : -1;
    const reach = (way * 2.6) / Math.max(400, canvas.clientHeight);
    yaw += (event.clientX - looking.x) * reach;
    pitch = THREE.MathUtils.clamp(pitch + (event.clientY - looking.y) * reach, -1.2, 1.2);
    looking = { id: event.pointerId, x: event.clientX, y: event.clientY };
    still = 0;
    onMove();
  };
  const onLookEnd = (event: PointerEvent) => {
    if (looking?.id === event.pointerId) looking = null;
  };

  const knob = stick.firstElementChild as HTMLElement;
  const setStick = (x: number, y: number) => {
    push.turn = x;
    push.ahead = -y;
    knob.style.transform = `translate(${x * 50}%, ${y * 50}%)`;
  };
  const onStick = (event: PointerEvent) => {
    if (event.type === 'pointerdown') stick.setPointerCapture(event.pointerId);
    else if (!stick.hasPointerCapture(event.pointerId)) return;
    const box = stick.getBoundingClientRect();
    const x = (event.clientX - box.left - box.width / 2) / (box.width * 0.36);
    const y = (event.clientY - box.top - box.height / 2) / (box.height * 0.36);
    const far = Math.max(1, Math.hypot(x, y));
    setStick(x / far, y / far);
  };
  const onStickEnd = () => setStick(0, 0);

  view.addEventListener('keydown', onKeyDown);
  view.addEventListener('keyup', onKeyUp);
  view.addEventListener('blur', letGo);
  canvas.addEventListener('pointerdown', onLookStart);
  canvas.addEventListener('pointermove', onLook);
  canvas.addEventListener('pointerup', onLookEnd);
  canvas.addEventListener('pointercancel', onLookEnd);
  stick.addEventListener('pointerdown', onStick);
  stick.addEventListener('pointermove', onStick);
  stick.addEventListener('pointerup', onStickEnd);
  stick.addEventListener('pointercancel', onStickEnd);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const stop = () => {
    running = false;
    cancelAnimationFrame(frame);
    letGo();
    setStick(0, 0);
  };

  return {
    start(glass: HTMLCanvasElement) {
      if (running) return;
      running = true;
      stains.material.map?.dispose();
      stains.material.map = new THREE.CanvasTexture(glass);
      stains.material.map.colorSpace = THREE.SRGBColorSpace;
      stains.material.needsUpdate = true;
      stains.visible = true;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    },
    stop,
    destroy() {
      stop();
      observer.disconnect();
      for (const { material } of [stains, room, specks]) material.map?.dispose();
      tank.dispose();
      view.removeEventListener('keydown', onKeyDown);
      view.removeEventListener('keyup', onKeyUp);
      view.removeEventListener('blur', letGo);
      canvas.removeEventListener('pointerdown', onLookStart);
      canvas.removeEventListener('pointermove', onLook);
      canvas.removeEventListener('pointerup', onLookEnd);
      canvas.removeEventListener('pointercancel', onLookEnd);
      stick.removeEventListener('pointerdown', onStick);
      stick.removeEventListener('pointermove', onStick);
      stick.removeEventListener('pointerup', onStickEnd);
      stick.removeEventListener('pointercancel', onStickEnd);
    },
  };
}
