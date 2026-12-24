import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRANCHES, STONES } from './hardscape';
import { clamp01, createNoise, seeded, smoothstep } from './random';
import { patch, patchDepth, type Uniforms } from './shaders';
import { soilHeight } from './substrate';
import { INNER } from './tank';

const Y = new THREE.Vector3(0, 1, 0);

/** A leaf of two triangles, for plants so small that a crease would never show. */
function speck(length: number, width: number, droop: number, base: string, tip: string) {
  const mid = length * 0.55;
  const back = Math.sin(droop) * length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -width / 2, mid, back * 0.2, width / 2, mid, back * 0.2, 0, length, back * 0.5], 3));
  const from = new THREE.Color(base);
  const to = new THREE.Color(tip);
  const half = from.clone().lerp(to, 0.6);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([from, half, half, to].flatMap((c) => c.toArray()), 3));
  geometry.setAttribute('aLeaf', new THREE.Float32BufferAttribute([0, 0, -1, 0.55, 1, 0.55, 0, 1], 2));
  geometry.setIndex([0, 2, 1, 1, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

/** A single leaf along +Y with a crease and a droop. Colour runs from base to tip. */
function leaf(length: number, width: number, droop: number, segments: number, base: string, tip: string, round = 0.5) {
  const positions: number[] = [];
  const colors: number[] = [];
  const across: number[] = [];
  const index: number[] = [];
  const from = new THREE.Color(base);
  const to = new THREE.Color(tip);
  const color = new THREE.Color();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Never thinner than a sixth until the very tip, or long leaves break up into dots.
    const taper = Math.sin(Math.PI * Math.min(1, t ** round * 0.96 + 0.04));
    const half = ((i < segments ? Math.max(taper, 0.17) : 0) * width) / 2;
    const y = t * length * Math.cos(droop * t * 0.7);
    const z = Math.sin(droop * t) * length * t * 0.6;
    positions.push(-half, y, z + half * 0.35, 0, y, z, half, y, z + half * 0.35);
    across.push(-1, t, 0, t, 1, t);
    color.copy(from).lerp(to, t);
    for (let k = 0; k < 3; k++) color.toArray(colors, colors.length);
    if (i === segments) continue;
    const a = i * 3;
    index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aLeaf', new THREE.Float32BufferAttribute(across, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const place = (geometry: THREE.BufferGeometry, tilt: number, spin: number, x = 0, y = 0, z = 0) =>
  geometry.clone().rotateX(tilt).rotateY(spin).translate(x, y, z);

/** Low carpet plant: a pinch of tiny round leaves. */
function carpetTuft() {
  const random = seeded(71);
  const one = speck(0.046, 0.021, 0.55, '#2c4f1f', '#6c9640');
  return mergeGeometries(
    Array.from({ length: 12 }, (_, i) =>
      place(one, 0.35 + random() * 0.95, i * 2.4, (random() - 0.5) * 0.045, random() * 0.018, (random() - 0.5) * 0.045),
    ),
  );
}

/** Stem plant, one unit tall, with leaves crossing at every node. */
function stem(base: string, tip: string, seed: number) {
  const random = seeded(seed);
  const parts: THREE.BufferGeometry[] = [];
  const nodes = 13;
  const from = new THREE.Color(base);
  const to = new THREE.Color(tip);
  const stalk = new THREE.CylinderGeometry(0.007, 0.012, 1, 5, 1).translate(0, 0.5, 0);
  stalk.deleteAttribute('uv');
  const stalkColor = from.clone().multiplyScalar(0.8);
  stalk.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: stalk.attributes.position.count }, () => stalkColor.toArray()).flat(), 3));
  stalk.setAttribute('aLeaf', new THREE.Float32BufferAttribute(new Float32Array(stalk.attributes.position.count * 2).fill(1), 2));
  parts.push(stalk);
  for (let n = 1; n <= nodes; n++) {
    const t = n / nodes;
    const color = `#${from.clone().lerp(to, smoothstep(0.35, 1, t)).getHexString()}`;
    const shade = `#${from.clone().lerp(to, smoothstep(0.45, 1.1, t)).multiplyScalar(0.7).getHexString()}`;
    const size = 0.17 * (0.65 + Math.sin(t * Math.PI * 0.85) * 0.5) * (n === nodes ? 0.75 : 1);
    const one = leaf(size, size * 0.4, 0.75, 3, shade, color);
    const around = n % 2 ? 0 : Math.PI / 4;
    for (let k = 0; k < 4; k++) {
      parts.push(place(one, 1.18 - t * 0.55 + random() * 0.16, around + (k * Math.PI) / 2 + random() * 0.3, 0, t * 0.985, 0));
    }
  }
  return mergeGeometries(parts);
}

/** Tall grass, one unit high. */
function grassTuft() {
  const random = seeded(77);
  return mergeGeometries(
    Array.from({ length: 7 }, (_, i) =>
      place(
        leaf(0.7 + random() * 0.35, 0.042, 0.35 + random() * 0.5, 9, '#27501f', '#7fab46', 0.35),
        random() * 0.12, i * 0.9 + random(), (random() - 0.5) * 0.06, 0, (random() - 0.5) * 0.06,
      ),
    ),
  );
}

/** Broad-leaved plant for the wood and the feet of the stones. */
function rosette() {
  const random = seeded(83);
  return mergeGeometries(
    Array.from({ length: 11 }, (_, i) =>
      place(leaf(0.2 + random() * 0.1, 0.095, 0.7, 5, '#1f4326', '#4c8245', 0.62), 0.45 + random() * 0.75, i * 2.4, 0, random() * 0.03, 0),
    ),
  );
}

function mossTuft() {
  const random = seeded(89);
  const one = speck(0.062, 0.012, 0.5, '#294a1a', '#6a9535');
  return mergeGeometries(Array.from({ length: 11 }, (_, i) => place(one, 0.2 + random() * 1.15, i * 2.4)));
}

interface Spot {
  position: THREE.Vector3;
  up?: THREE.Vector3;
  scale: [number, number];
  /** 0 to 0.55: when in the growth it wakes up. */
  delay: number;
  tone: number;
}

const GROW_HEAD = 'attribute float aDelay; attribute float aSeed; attribute vec2 aLeaf; varying vec2 vLeaf;';
/** A rib, side veins and a darker edge. They fade out before they get too small to draw. */
const VEINS = /* glsl */ `
  #ifdef CLOSE_UP
    float side = abs(vLeaf.x);
    float vein = vLeaf.y * 11.0 - side * 1.3;
    float near = 1.0 - smoothstep(0.12, 0.4, fwidth(vein));
    float rib = 1.0 - smoothstep(0.03, 0.12, side);
    float veins = smoothstep(0.8, 1.0, 0.5 + 0.5 * sin(vein * 6.283));
    diffuseColor.rgb *= 1.0 + near * (max(rib * 0.5, veins * 0.22) - smoothstep(0.75, 1.0, side) * 0.16);
  #endif
`;
// Heads for the light first, then thickens; keeps filling out after growth passes 1.
const grow = (sway: number) => /* glsl */ `
  vLeaf = aLeaf;
  float g = smoothstep(aDelay, aDelay + 0.45, uGrowth);
  float lush = clamp((uGrowth - 1.0) * 2.0, 0.0, 1.0);
  transformed *= vec3(sqrt(g), g, sqrt(g)) * mix(vec3(0.82, 0.74, 0.82), vec3(1.0), lush);
  float bend = position.y * position.y;
  float wet = uLevel > 0.4 ? 1.0 : 0.22;
  transformed.x += sin(uTime * 0.9 + aSeed * 6.283 + position.y * 2.2) * bend * ${sway.toFixed(3)} * wet * g;
  transformed.z += cos(uTime * 0.7 + aSeed * 9.1 + position.y * 1.7) * bend * ${(sway * 0.7).toFixed(3)} * wet * g;
`;

function plant(geometry: THREE.BufferGeometry, spots: Spot[], uniforms: Uniforms, clip: THREE.Plane[], sway: number, shadow: boolean) {
  const key = `plant-${sway}`;
  const vertex = grow(sway);
  const material = patch(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, clippingPlanes: clip }),
    uniforms,
    { key, vertexHead: GROW_HEAD, vertex, fragmentHead: 'varying vec2 vLeaf;', color: VEINS },
  );
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const random = seeded(spots.length);
  const delays = new Float32Array(spots.length);
  const seeds = new Float32Array(spots.length);
  const matrix = new THREE.Matrix4();
  const tilt = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const color = new THREE.Color();
  spots.forEach((spot, i) => {
    tilt.setFromUnitVectors(Y, spot.up ?? Y);
    spin.setFromAxisAngle(Y, random() * Math.PI * 2);
    matrix.compose(spot.position, tilt.multiply(spin), new THREE.Vector3(spot.scale[0], spot.scale[1], spot.scale[0]));
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color.setScalar(spot.tone));
    delays[i] = spot.delay;
    seeds[i] = random();
  });
  geometry.setAttribute('aDelay', new THREE.InstancedBufferAttribute(delays, 1));
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.receiveShadow = true;
  mesh.castShadow = shadow;
  if (shadow) mesh.customDepthMaterial = patchDepth(uniforms, { key, vertexHead: GROW_HEAD, vertex });
  mesh.frustumCulled = false;
  return mesh;
}

export function createPlants(uniforms: Uniforms, clip: THREE.Plane[], density: number, shadows: boolean) {
  const group = new THREE.Group();
  const random = seeded(101);
  const noise = createNoise(19);
  const onStone = (x: number, z: number, margin: number) =>
    STONES.some((s) => ((x - s.x) / (s.size[0] * margin)) ** 2 + ((z - s.z) / (s.size[2] * margin)) ** 2 < 1);
  const ground = (x: number, z: number, lift = 0) => new THREE.Vector3(x, soilHeight(x, z) + lift, z);
  const halfW = INNER.w / 2 - 0.05;
  const halfD = INNER.d / 2 - 0.05;

  const carpet: Spot[] = [];
  const wanted = Math.round(4200 * density);
  for (let tries = 0; carpet.length < wanted && tries < wanted * 6; tries++) {
    const x = (random() * 2 - 1) * halfW;
    const z = -0.3 + random() * (halfD + 0.3);
    if (onStone(x, z, 0.8)) continue;
    // Leaves a little bare soil at the edges, so it looks planted and not painted.
    if (noise.noise(x * 1.3 + 4, z * 1.6) < -0.52 - z * 0.1) continue;
    const spread = Math.hypot(x + 0.5, (z - 0.25) * 1.3) / 2.4;
    const size = 0.75 + random() * 0.7;
    carpet.push({
      position: ground(x, z, -0.004),
      scale: [size, size * (0.8 + random() * 0.5)],
      delay: clamp01(spread) * 0.42 + random() * 0.12,
      tone: 0.72 + random() * 0.5,
    });
  }
  group.add(plant(carpetTuft(), carpet, uniforms, clip, 0.5, false));

  const bush = (cx: number, cz: number, rx: number, rz: number, count: number, low: number, high: number, delay: number) =>
    Array.from({ length: Math.round(count * Math.max(density, 0.6)) }, (): Spot => {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      const x = THREE.MathUtils.clamp(cx + Math.cos(a) * r * rx, -halfW + 0.16, halfW - 0.16);
      const z = THREE.MathUtils.clamp(cz + Math.sin(a) * r * rz, -halfD + 0.14, halfD - 0.14);
      // Domed like a trimmed bush: tallest in the middle and at the back.
      const dome = 1 - r * r * 0.4 - (z - cz) * 0.25;
      const height = (low + random() * (high - low)) * dome;
      return { position: ground(x, z, -0.02), scale: [0.85 + random() * 0.35, height], delay: delay + r * 0.14 + random() * 0.1, tone: 0.78 + random() * 0.4 };
    });

  group.add(
    plant(stem('#2f5722', '#93b347', 91), bush(1.3, -0.52, 0.44, 0.3, 52, 0.7, 1.02, 0.14), uniforms, clip, 0.05, shadows),
    plant(stem('#5a5a2c', '#b8483f', 92), [...bush(0.5, -0.62, 0.36, 0.22, 40, 0.72, 1.06, 0.24), ...bush(-1.44, -0.35, 0.14, 0.26, 15, 0.4, 0.62, 0.3)], uniforms, clip, 0.05, shadows),
    plant(grassTuft(), bush(-1.08, -0.66, 0.32, 0.14, 24, 1.0, 1.4, 0.08), uniforms, clip, 0.1, shadows),
  );

  const feet: [number, number, number][] = [
    [-0.2, 0.18, 0.9], [-1.0, 0.24, 0.8], [0.5, 0.06, 0.95], [0.95, 0.02, 0.75], [-0.42, 0.24, 0.62], [0.12, -0.16, 1.05], [-1.5, 0.2, 0.7],
  ];
  const broad: Spot[] = feet.map(([x, z, s], i) => ({ position: ground(x, z), scale: [s, s], delay: 0.1 + i * 0.05, tone: 0.9 + random() * 0.25 }));
  const point = new THREE.Vector3();
  const lean = new THREE.Vector3();
  for (const [b, t] of [[0, 0.36], [0, 0.6], [1, 0.5], [2, 0.42], [5, 0.5]] as const) {
    BRANCHES[b].curve.getPointAt(t, point);
    lean.set((random() - 0.5) * 0.8, 1, 0.55).normalize();
    broad.push({ position: point.clone().addScaledVector(lean, 0.03), up: lean.clone(), scale: [0.72, 0.72], delay: 0.3 + random() * 0.2, tone: 1 });
  }
  group.add(plant(rosette(), broad, uniforms, clip, 0.35, shadows));

  const moss: Spot[] = [];
  for (const { curve, r0, r1 } of BRANCHES) {
    const count = Math.round(curve.getLength() * 170 * density);
    for (let i = 0; i < count; i++) {
      const t = random() ** 0.8;
      if (noise.noise(t * 5, r0 * 90) < -0.05) continue;
      curve.getPointAt(t, point);
      lean.set((random() - 0.5) * 1.5, 0.35 + random(), (random() - 0.5) * 1.5).normalize();
      const s = 0.7 + random() * 0.7;
      moss.push({
        position: point.clone().addScaledVector(lean, (r0 + (r1 - r0) * t) * 0.85),
        up: lean.clone(), scale: [s, s], delay: 0.2 + t * 0.3, tone: 0.75 + random() * 0.5,
      });
    }
  }
  group.add(plant(mossTuft(), moss, uniforms, clip, 0.6, false));

  return {
    group,
    update(growth: number) {
      group.visible = growth > 0.001;
    },
  };
}
