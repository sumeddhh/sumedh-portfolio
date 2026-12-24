import * as THREE from 'three';
import { BRANCHES, STONES } from '../aquarium/hardscape';
import { pickQuality } from '../aquarium/quality';
import { createScene } from '../aquarium/scene';
import { BUILT, PLACES } from '../aquarium/story';
import { soilHeight } from '../aquarium/substrate';
import { INNER, TANK } from '../aquarium/tank';
import { FULL } from '../aquarium/water';
import { getTheme } from '../lib/theme';
import { createSplash, createTable, paintClearRoom, TABLE } from './outside';

/** Tank units per second. The tank is 3.6 wide. */
const SPEED = 0.72;
const LIFT = 0.45;
/** Radians per second. */
const TURN = 1.7;
/** How close the nose gets to glass, stone and wood. */
const NOSE = 0.09;
/** Seconds of floating still before the others come over to have a look. */
const CURIOUS = 2.5;
/** Swim up into the surface faster than this and you leave the water. Space on its own isn't enough. */
const ESCAPE = 0.46;
const LEAP = 2.25;
/** Real gravity at this size would be over before you saw it. */
const GRAVITY = 4.1;
/** Seconds between hitting the table and the bad news, then between that and being back in the tank. */
const FLOP = 4;
const COUNT = 5;
const LAMP = { y: TANK.h + 0.3, w: TANK.w * 0.48, d: 0.2 };
const TIN = { x: TANK.w / 2 + 0.55, z: 0.55, r: 0.2, h: 0.55 };
const START = { x: 1.05, y: 1.0, z: 0.6, yaw: 1.25, pitch: -0.08 };
const SPECKS = 320;
const BUBBLES = 90;
const SHAFTS = 7;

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
  return texture;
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

/** Threads of bubbles that wobble their way up from between the stones and plants, all moved by the shader. */
function createBubbles(time: THREE.IUniform<number>) {
  const springs = [[-0.72, -0.62], [0.28, -0.3], [1.5, 0.1]];
  const start: number[] = [];
  const seed: number[] = [];
  for (let i = 0; i < BUBBLES; i++) {
    // Most of them come from one place, the rest leak out here and there.
    const [x, z] = springs[i % 5 < 3 ? 0 : (i % 5) - 2];
    start.push(x, soilHeight(x, z), z);
    seed.push(Math.random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(start, 3));
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  const bubbles = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uTall: { value: 1 }, uNight: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime, uTall;
        varying float vFade;
        void main() {
          float size = 0.007 + 0.012 * fract(aSeed * 57.3);
          float up = fract(aSeed + uTime * (0.09 + size * 4.0));
          vec3 p = position;
          p.y = mix(position.y, ${FULL.toFixed(2)}, up);
          p.x += sin(up * 26.0 + aSeed * 40.0) * 0.022 * up + (fract(aSeed * 91.7) - 0.5) * 0.05;
          p.z += cos(up * 21.0 + aSeed * 70.0) * 0.022 * up + (fract(aSeed * 33.1) - 0.5) * 0.05;
          vec4 seen = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * seen;
          // They grow a little as the pressure drops.
          gl_PointSize = size * (0.7 + up * 0.5) * uTall / -seen.z;
          vFade = smoothstep(0.0, 0.04, up) * smoothstep(1.0, 0.98, up) * exp(seen.z * 0.4) * smoothstep(0.03, 0.12, -seen.z);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uNight;
        varying float vFade;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float rim = smoothstep(0.55, 0.92, r) * smoothstep(1.0, 0.92, r);
          float glint = smoothstep(0.26, 0.1, length(p - vec2(-0.34, -0.4))) + 0.4 * smoothstep(0.3, 0.1, length(p - vec2(0.36, 0.44)));
          gl_FragColor = vec4(mix(vec3(0.96, 1.0, 0.98), vec3(0.66, 0.94, 0.84), uNight), (0.08 + rim * 0.6 + glint) * vFade);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 6;
  return bubbles;
}

/** Slanted sheets of light under the surface that always turn to face you. */
function createShafts(time: THREE.IUniform<number>) {
  const shafts = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uNight: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying float vGlow;
        void main() {
          vec3 top = instanceMatrix[3].xyz;
          float wide = length(instanceMatrix[0].xyz);
          float seed = top.x * 7.0 + top.z * 3.0;
          vec3 down = vec3(0.24 + 0.03 * sin(uTime * 0.2 + seed), 1.0, -0.2);
          vec2 toEye = cameraPosition.xz - top.xz;
          vec2 across = normalize(vec2(toEye.y, -toEye.x) + 1e-4);
          vec3 p = top + down * position.y * ${(FULL - 0.3).toFixed(2)};
          p.xz += across * position.x * wide * (1.0 - position.y * 0.6);
          vUv = vec2(position.x * 2.0, -position.y);
          // Fades as you swim into it, so you never see that it's flat.
          vGlow = (0.55 + 0.45 * sin(uTime * 0.35 + seed)) * smoothstep(0.15, 0.75, length(toEye));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uNight;
        varying vec2 vUv;
        varying float vGlow;
        void main() {
          float soft = 1.0 - vUv.x * vUv.x;
          float streaks = 0.65 + 0.35 * sin(vUv.x * 9.0 + sin(uTime * 0.3 + vUv.x * 4.0) * 1.5);
          float fall = pow(max(1.0 - vUv.y, 0.0), 1.4) * smoothstep(0.0, 0.06, vUv.y);
          gl_FragColor = vec4(mix(vec3(0.95, 1.0, 0.92), vec3(0.45, 0.85, 0.70), uNight), soft * soft * streaks * fall * vGlow * mix(0.2, 0.26, uNight));
          #include <colorspace_fragment>
        }
      `,
    }),
    SHAFTS,
  );
  const place = new THREE.Matrix4();
  for (let i = 0; i < SHAFTS; i++) {
    const wide = 0.28 + ((i * 0.37) % 1) * 0.3;
    place.makeScale(wide, 1, 1).setPosition(-1.55 + (i / (SHAFTS - 1)) * 2.9, FULL, ((i * 0.62) % 1) * 1.2 - 0.45);
    shafts.setMatrixAt(i, place);
  }
  shafts.frustumCulled = false;
  shafts.renderOrder = 6;
  return shafts;
}

/** Swimming around inside the home page's tank, seen through the eyes of a fish. */
export async function createSwim(
  { view, canvas, stick, veil }: { view: HTMLElement; canvas: HTMLCanvasElement; stick: HTMLElement; veil: HTMLElement },
  onMove: () => void,
  /** Seconds until you're back in the water after landing on the table, or null once you are. */
  onWasted: (left: number | null) => void,
) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const quality = pickQuality(window.matchMedia('(max-width: 1023px)').matches);
  const tank = createScene(canvas, quality, true);
  const camera = new THREE.PerspectiveCamera(74, 1, 0.012, 30);
  camera.rotation.order = 'YXZ';

  const murk = { day: new THREE.Color('#8cc4b6'), night: new THREE.Color('#0f332a'), now: new THREE.Color() };
  const fog = new THREE.FogExp2('#8cc4b6', 0.32);
  const views = { murky: paintRoom(), clear: paintClearRoom() };
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(15, 32, 16),
    new THREE.MeshBasicMaterial({ map: views.murky, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }),
  );
  tank.scene.fog = fog;
  room.renderOrder = -2;
  const dusk = { day: new THREE.Color('#ffffff'), night: new THREE.Color('#1c4a3d') };
  const specks = createSpecks();
  const time = { value: 0 };
  const bubbles = createBubbles(time);
  const shafts = createShafts(time);
  const table = createTable();
  const splash = createSplash(GRAVITY);
  const evening = { day: new THREE.Color('#ffffff'), night: new THREE.Color('#2a312d') };
  const planks = { day: new THREE.Color('#cfcec8'), night: new THREE.Color('#33302b') };
  tank.scene.add(room, specks, bubbles, shafts, table.group, splash.drops);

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
  table.group.visible = false;

  const state = { ...PLACES.contact, ...BUILT.contact, shelf: 0 };
  const position = new THREE.Vector3(START.x, START.y, START.z);
  const velocity = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const lure = new THREE.Vector3();
  const spot = new THREE.Vector3();
  let yaw = START.yaw;
  let pitch = START.pitch;
  let turning = 0;
  let kick = 0;
  let still = 0;
  let rush = 0;
  let fov = 74;
  let where: 'water' | 'air' | 'table' = 'water';
  let wet = true;
  /** Seconds on the table, and what's left of the flopping. */
  let stranded = 0;
  let strength = 0;
  let nextFlop = 0;
  let side = 1;
  let roll = 0;
  let spin = 0;
  /** 1 right after a flop, then the body shivers to a stop. */
  let shiver = 0;
  let left: number | null = null;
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

  const veiled = (color: string, opacity: number, ms: number) => {
    veil.style.background = color;
    veil.animate([{ opacity }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
  };

  /** Everything that changes between water and air: how far you see, and what is out there. */
  const setWet = (now: boolean) => {
    if (wet === now) return;
    wet = now;
    room.material.map = wet ? views.murky : views.clear;
    table.group.visible = !wet;
    // Water running off your eyes, or closing over them.
    veiled('linear-gradient(rgba(226, 244, 238, 0.75), rgba(150, 200, 187, 0.95))', calm.matches ? 0.35 : 0.8, wet ? 380 : 520);
  };

  const splashAt = (y: number, power: number) => {
    if (!calm.matches) splash.burst(spot.set(position.x, y, position.z), power);
  };

  const respawn = () => {
    where = 'water';
    position.set(START.x, START.y, START.z);
    velocity.set(0, 0, 0);
    ({ yaw, pitch } = START);
    turning = stranded = still = rush = roll = spin = shiver = 0;
    left = null;
    table.puddle.visible = false;
    place();
    setWet(true);
    veiled('#0a1c17', 1, 900);
    onWasted(null);
  };

  const leap = () => {
    where = 'air';
    // A last kick of the tail on the way out.
    velocity.x *= 1.9;
    velocity.z *= 1.9;
    velocity.y = LEAP;
    splashAt(FULL, 1);
  };

  const land = () => {
    where = 'table';
    // A finger that stays down would swing the view around later.
    looking = null;
    stranded = 0;
    strength = 1;
    nextFlop = 0.32;
    side = Math.random() < 0.5 ? -1 : 1;
    velocity.set(velocity.x * 0.4, Math.min(0.7, -velocity.y * 0.22), velocity.z * 0.4);
    table.puddle.position.set(position.x, TABLE + 0.006, position.z);
    table.puddle.rotation.y = yaw;
    table.puddle.visible = true;
    splashAt(TABLE + 0.02, 0.6);
  };

  /** Solid things you can hit on the way: the lamp, the glass and the tin of food. */
  const bump = () => {
    const { x, y, z } = position;
    const under = LAMP.y - y;
    const deep = { y: 0.025 + NOSE - Math.abs(under), z: LAMP.d + NOSE * 0.7 - Math.abs(z) };
    if (Math.abs(x) < LAMP.w && deep.y > 0 && deep.z > 0) {
      if (deep.y < deep.z) {
        position.y -= Math.sign(under) * deep.y;
        velocity.y = under > 0 ? -Math.abs(velocity.y) * 0.25 : Math.abs(velocity.y) * 0.2;
        // Nobody stays up there: it's narrow and you're slippery.
        if (under < 0) velocity.z += Math.sign(z || 1) * 0.5;
      } else {
        position.z += Math.sign(z || 1) * deep.z;
        velocity.z *= -0.3;
      }
    }
    if (y < TANK.h + NOSE * 0.5) {
      const half = { x: TANK.w / 2, z: TANK.d / 2 };
      if (Math.abs(x) < half.x && Math.abs(z) < half.z) {
        position.x = THREE.MathUtils.clamp(x, NOSE - half.x, half.x - NOSE);
        position.z = THREE.MathUtils.clamp(z, NOSE - half.z, half.z - NOSE);
      } else {
        const over = { x: half.x + NOSE - Math.abs(x), z: half.z + NOSE - Math.abs(z) };
        if (over.x > 0 && over.z > 0) {
          const axis = over.x < over.z ? 'x' : 'z';
          position[axis] += Math.sign(position[axis]) * over[axis];
        }
      }
    }
    spot.set(position.x - TIN.x, 0, position.z - TIN.z);
    const gap = spot.length();
    if (position.y < TIN.h && gap < TIN.r + NOSE && gap > 0) {
      position.addScaledVector(spot, (TIN.r + NOSE) / gap - 1);
    }
  };

  const fly = (dt: number) => {
    velocity.y -= GRAVITY * dt;
    position.addScaledVector(velocity, dt);
    bump();
    // The nose follows the arc, so you see where you're about to land.
    const heading = Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z) + 0.5) * 0.8;
    pitch += (heading - pitch) * (1 - Math.exp(-dt * 3.2));
    kick += dt * 24;
    roll = Math.sin(kick) * 0.05;
    const inside = Math.abs(position.x) < TANK.w / 2 && Math.abs(position.z) < TANK.d / 2;
    if (inside && velocity.y < 0 && position.y < FULL - 0.07) {
      where = 'water';
      splashAt(FULL, Math.min(1.1, -velocity.y * 0.55));
      velocity.multiplyScalar(0.55);
    } else if (position.y < TABLE + NOSE * 0.6) {
      land();
    }
  };

  /** On its side on the table, throwing itself about, a little weaker every time. */
  const flop = (dt: number) => {
    velocity.y -= GRAVITY * dt;
    position.addScaledVector(velocity, dt);
    bump();
    const floor = TABLE + NOSE * 0.6;
    if (position.y < floor) {
      position.y = floor;
      velocity.multiplyScalar(Math.exp(-dt * 9));
      velocity.y = Math.max(0, -velocity.y * 0.2);
    }
    nextFlop -= dt;
    if (nextFlop < 0 && !left && !calm.matches) {
      velocity.y += 0.6 + 0.6 * strength;
      velocity.x += (Math.random() - 0.5) * 0.7 * strength;
      velocity.z += (Math.random() - 0.5) * 0.7 * strength;
      spin = (Math.random() - 0.5) * 8 * strength;
      if (Math.random() < 0.8) side = -side;
      shiver = 1;
      splashAt(TABLE + 0.02, 0.4 * strength);
      strength *= 0.86;
      // Longer and longer pauses to gasp in between.
      nextFlop = 0.26 + Math.random() * 0.18 + (1 - strength) * 0.45;
    }
    spin *= Math.exp(-dt * 4);
    shiver *= Math.exp(-dt * 4);
    kick += dt * 42;
    // The last thing you see is home.
    const home = Math.atan2(position.x * 0.5, position.z - THREE.MathUtils.clamp(position.z, -0.5, 0.5));
    const off = Math.atan2(Math.sin(home - yaw), Math.cos(home - yaw));
    yaw += (off * 2.2 + spin) * dt;
    // And the others come to the glass to look.
    lure.set(THREE.MathUtils.clamp(position.x, -1.4, 1.4), 0.95, THREE.MathUtils.clamp(position.z, -0.7, 0.7));
    pitch += (0.24 - pitch) * (1 - Math.exp(-dt * 4));
    roll += (side * 1.05 - roll) * (1 - Math.exp(-dt * 9));
  };

  /** Real seconds, however slow the picture goes. */
  const countDown = (seconds: number) => {
    stranded += seconds;
    if (stranded < FLOP) return;
    const next = Math.ceil(FLOP + COUNT - stranded);
    if (next <= 0) return respawn();
    if (next !== left) onWasted((left = next));
  };

  const place = () => {
    const sway = calm.matches ? 0 : 1;
    camera.position.copy(position);
    const shake = where === 'table' ? shiver * (0.4 + 0.6 * strength) : 0;
    camera.rotation.set(pitch + Math.sin(kick * 0.7) * 0.03 * shake, yaw + Math.sin(kick) * 0.06 * shake, where === 'table' ? roll + Math.cos(kick) * 0.09 * shake : roll * sway);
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
    if (velocity.y > ESCAPE && position.y > FULL - 0.065) return leap();

    const speed = velocity.length();
    still = speed < 0.05 && !turn ? still + dt : 0;
    kick += dt * (1.5 + speed * 11);
    roll *= Math.exp(-dt * 5);
    const sway = calm.matches ? 0 : 1;
    place();
    camera.position.y += Math.sin(kick * 0.5) * 0.006 * sway;
    // Every beat of the tail swings the head a little the other way.
    camera.rotation.set(pitch, yaw + Math.sin(kick) * 0.022 * speed * sway, (roll - turning * 0.09 + Math.cos(kick) * 0.008 * speed) * sway);
  };

  const move = (seconds: number) => {
    if (where === 'water') swim(seconds);
    else {
      if (where === 'air') fly(seconds);
      // It all goes slow once it's over.
      else flop(left ? seconds * 0.3 : seconds);
      place();
      if (where === 'table') countDown(seconds);
    }
    setWet(camera.position.y < FULL && where !== 'table' && Math.abs(camera.position.x) < TANK.w / 2 && Math.abs(camera.position.z) < TANK.d / 2);
    // Going fast opens up the view a little.
    const pace = where === 'table' ? 0 : Math.min(1.4, velocity.length() / SPEED);
    rush += (pace - rush) * (1 - Math.exp(-seconds * 3));
    camera.fov = fov + (calm.matches ? 0 : rush * 7);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    splash.update(left ? seconds * 0.3 : seconds);
  };

  const resize = () => {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    tank.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, ratio), 1, false);
    camera.aspect = clientWidth / clientHeight;
    // Tall screens get a taller view, or there would hardly be any tank from side to side.
    fov = camera.aspect < 1 ? 88 : 74;
    splash.uniforms.uTall.value = bubbles.material.uniforms.uTall.value = canvas.height / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
    if (!running) return;
    // A new size wipes the canvas, and waiting for the next frame would show it empty.
    camera.updateProjectionMatrix();
    draw(1e-6);
  };

  const draw = (dt: number) => {
    const dark = getTheme() === 'dark' ? 1 : 0;
    night = calm.matches ? dark : THREE.MathUtils.clamp(night + Math.sign(dark - night) * dt, 0, 1);
    fog.density = wet ? 0.32 : 0;
    fog.color.copy(murk.now.lerpColors(murk.day, murk.night, night));
    const light = wet ? dusk : evening;
    room.material.color.lerpColors(light.day, light.night, night);
    table.shade.lerpColors(planks.day, planks.night, night);
    splash.uniforms.uNight.value = night;
    bubbles.material.uniforms.uNight.value = shafts.material.uniforms.uNight.value = night;
    if (!calm.matches) time.value += dt;
    if (!calm.matches) specks.position.y = Math.sin(last * 0.0003) * 0.03;
    stains.material.color.lerpColors(chalk.day, chalk.night, night);
    tank.render({
      state, night, solid: 0, pointer: { x: 0, y: 0 }, lure: false,
      // A still frame would redraw the shadows every time, so with reduced motion time only crawls.
      dt: calm.matches ? 1e-6 : left ? dt * 0.3 : dt,
      inside: { camera, lure: where === 'table' || still > CURIOUS ? lure : null },
    });
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const ms = now - last;
    last = now;
    const dt = Math.min(0.05, ms / 1000);
    move(dt);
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
    if (looking || event.button !== 0 || where === 'table') return;
    canvas.setPointerCapture(event.pointerId);
    looking = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onLook = (event: PointerEvent) => {
    if (looking?.id !== event.pointerId || where === 'table') return;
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
    if (where !== 'water') respawn();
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
      for (const { material } of [stains, specks]) material.map?.dispose();
      for (const points of [specks, bubbles]) {
        points.geometry.dispose();
        points.material.dispose();
      }
      views.murky.dispose();
      views.clear.dispose();
      table.dispose();
      splash.dispose();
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
