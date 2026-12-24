import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp01, createNoise, seeded, smoothstep } from './random';
import { patch, type Uniforms } from './shaders';
import { soilHeight } from './substrate';
import { TANK } from './tank';

interface StoneSpec {
  x: number;
  z: number;
  /** Half extents. */
  size: [number, number, number];
  turn: number;
  lean: number;
  seed: number;
}

// One lead stone off-centre, a second leaning the same way, small ones trailing off.
export const STONES: StoneSpec[] = [
  { x: -0.62, z: -0.2, size: [0.46, 0.8, 0.4], turn: 0.5, lean: 0.24, seed: 3 },
  { x: -1.2, z: 0.02, size: [0.34, 0.46, 0.32], turn: 1.4, lean: 0.34, seed: 8 },
  { x: -0.08, z: 0.02, size: [0.3, 0.36, 0.26], turn: 2.3, lean: -0.14, seed: 14 },
  { x: 0.72, z: -0.05, size: [0.27, 0.24, 0.22], turn: 0.2, lean: 0.2, seed: 21 },
  { x: -0.82, z: 0.42, size: [0.2, 0.17, 0.16], turn: 0.9, lean: 0.1, seed: 27 },
  { x: 0.28, z: 0.34, size: [0.14, 0.12, 0.12], turn: 1.9, lean: 0, seed: 33 },
  { x: 1.2, z: 0.22, size: [0.15, 0.13, 0.13], turn: 2.8, lean: 0.1, seed: 41 },
];

function stoneGeometry({ size, seed }: StoneSpec, detail: number) {
  const random = seeded(seed * 97);
  const noise = createNoise(seed);
  const base = new THREE.IcosahedronGeometry(1, detail);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const geometry = mergeVertices(base, 1e-4);
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();

  // Flat cuts give it broken faces instead of a potato.
  const cuts = Array.from({ length: 24 }, () => ({
    n: new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.7, random() - 0.5).normalize(),
    d: 0.52 + random() * 0.34,
  }));
  const colors = new Float32Array(pos.count * 3);
  const dark = new THREE.Color('#3b423f');
  const mid = new THREE.Color('#7c837d');
  const vein = new THREE.Color('#c4c3b6');
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    p.multiplyScalar(1 + noise.noise3d(p.x, p.y, p.z) * 0.16);
    for (const { n, d } of cuts) {
      const over = p.dot(n) - d;
      if (over > 0) p.addScaledVector(n, -over);
    }
    // Tilted layers with worn ledges, then a few deep cracks.
    const layer = p.y * 4.2 + p.x * 1.3 + noise.noise3d(p.x * 1.3, p.y * 1.3, p.z * 1.3) * 1.1;
    const ledge = Math.abs((layer - Math.floor(layer)) * 2 - 1);
    const crack = (1 - Math.abs(noise.noise3d(p.x * 1.5 + 4, p.y * 1.1, p.z * 1.5))) ** 12;
    const pits = noise.noise3d(p.x * 6, p.y * 8, p.z * 6);
    p.multiplyScalar(1 - ledge ** 3 * 0.045 - crack * 0.085 + pits * 0.011);

    const tone = clamp01(0.52 + noise.noise3d(p.x * 1.4, p.y * 2.4, p.z * 1.4) * 0.38 + pits * 0.22);
    color.copy(dark).lerp(mid, tone);
    const line = 1 - Math.abs(noise.noise3d(p.x * 1.1 + 9, p.y * 2.6, p.z * 1.1));
    color.lerp(vein, smoothstep(0.86, 1, line) * 0.32);
    color.multiplyScalar(1 - crack * 0.6 - ledge ** 4 * 0.28);
    color.toArray(colors, i * 3);
    pos.setXYZ(i, p.x * size[0], p.y * size[1], p.z * size[2]);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const tube = new THREE.Vector3();

/** Tapered, knotty tube along a curve. */
function branchGeometry(curve: THREE.CatmullRomCurve3, r0: number, r1: number, seed: number) {
  const noise = createNoise(seed);
  const segments = 46;
  const sides = 11;
  const frames = curve.computeFrenetFrames(segments);
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const bark = new THREE.Color('#4a3323');
  const light = new THREE.Color('#8f6a48');
  const color = new THREE.Color();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, tube);
    const taper = r0 + (r1 - r0) * t ** 0.8;
    for (let j = 0; j <= sides; j++) {
      const a = ((j % sides) / sides) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const grain = noise.noise3d(cos * 1.4, sin * 1.4, t * 5);
      const twist = noise.noise3d(cos * 3 + t * 2, sin * 3, t * 14);
      const r = taper * (1 + grain * 0.24 + twist * 0.12) * (i === segments ? 0.15 : 1);
      positions.push(
        tube.x + (frames.normals[i].x * cos + frames.binormals[i].x * sin) * r,
        tube.y + (frames.normals[i].y * cos + frames.binormals[i].y * sin) * r,
        tube.z + (frames.normals[i].z * cos + frames.binormals[i].z * sin) * r,
      );
      color.copy(bark).lerp(light, clamp01(0.42 + grain * 0.4 + twist * 0.5)).toArray(colors, colors.length);
      if (i < segments && j < sides) {
        const v = i * (sides + 1) + j;
        index.push(v, v + sides + 1, v + 1, v + 1, v + sides + 1, v + sides + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const BRANCHES = [
  { points: [v(-0.32, 0.34, -0.3), v(0.1, 0.72, -0.24), v(0.5, 0.92, -0.12), v(0.96, 1.26, -0.14), v(1.34, 1.72, -0.28)], r0: 0.12, r1: 0.024 },
  { points: [v(0.34, 0.84, -0.18), v(0.66, 0.84, 0.08), v(1.0, 0.94, 0.26), v(1.28, 0.86, 0.4)], r0: 0.066, r1: 0.013 },
  { points: [v(0.74, 1.08, -0.13), v(0.82, 1.36, -0.02), v(0.72, 1.64, 0.06), v(0.8, 1.86, 0.02)], r0: 0.05, r1: 0.011 },
  { points: [v(0.02, 0.64, -0.26), v(-0.06, 0.98, -0.4), v(0.08, 1.3, -0.48), v(0.02, 1.56, -0.56)], r0: 0.055, r1: 0.012 },
  { points: [v(1.02, 1.32, -0.15), v(1.24, 1.38, 0.04), v(1.42, 1.32, 0.14)], r0: 0.032, r1: 0.009 },
  { points: [v(0.5, 0.9, -0.12), v(0.78, 0.66, -0.36), v(1.06, 0.5, -0.5)], r0: 0.06, r1: 0.03 },
].map((b) => ({ ...b, curve: new THREE.CatmullRomCurve3(b.points) }));

/** Lowered in from above the rim, then set down. */
const lowered = (t: number) => ({ show: smoothstep(0, 0.16, t), drop: smoothstep(0.12, 1, t) });

export function createHardscape(uniforms: Uniforms, clip: THREE.Plane[], detail: number) {
  const group = new THREE.Group();
  const stoneMaterial = patch(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, clippingPlanes: clip, side: THREE.DoubleSide }),
    uniforms,
    {
      key: 'stone',
      // Seen from inside, a cut stone reads as a solid flat face.
      color: /* glsl */ `
        diffuseColor.rgb *= 0.72 + 0.42 * grains((vTank.xy + vTank.z * 0.7) * 70.0);
        #ifdef CLOSE_UP
          // Laid on from whichever side the stone faces, or it would smear.
          vec3 face = abs(cross(dFdx(vTank), dFdy(vTank)));
          vec2 grit = (face.y > max(face.x, face.z) ? vTank.xz : face.x > face.z ? vTank.zy : vTank.xy) * 200.0;
          float gritty = 1.0 - smoothstep(0.25, 0.9, length(fwidth(vTank)) * 200.0);
          diffuseColor.rgb *= 1.0 + gritty * (grains(grit) * 0.75 - 0.52);
        #endif
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.30, 0.32, 0.31) * (0.85 + 0.15 * grains(vTank.xy * 26.0));
      `,
    },
  );
  const woodMaterial = patch(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, clippingPlanes: clip, side: THREE.DoubleSide }),
    uniforms,
    { key: 'wood' },
  );

  const stones = STONES.map((spec, i) => {
    const mesh = new THREE.Mesh(stoneGeometry(spec, spec.size[1] > 0.3 ? detail : Math.round(detail / 2)), stoneMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // The tall stone stands alone at first, so it sits deeper.
    mesh.userData.rest = soilHeight(spec.x, spec.z) + spec.size[1] * (i === 0 ? 0.26 : 0.42);
    group.add(mesh);
    return mesh;
  });

  const wood = new THREE.Mesh(
    mergeGeometries(BRANCHES.map(({ curve, r0, r1 }, i) => branchGeometry(curve, r0, r1, 60 + i))),
    woodMaterial,
  );
  wood.castShadow = true;
  wood.receiveShadow = true;
  group.add(wood);

  return {
    group,
    update(firstT: number, stonesT: number, woodT: number) {
      stones.forEach((mesh, i) => {
        const spec = STONES[i];
        const start = (i - 1) * 0.1;
        const { show, drop } = lowered(i === 0 ? firstT : clamp01((stonesT - start) / (1 - 0.1 * (STONES.length - 2))));
        mesh.visible = show > 0.001;
        mesh.scale.setScalar(Math.max(show, 0.001));
        mesh.position.set(spec.x, mesh.userData.rest + (1 - drop) * (TANK.h - 0.1), spec.z);
        mesh.rotation.set(spec.lean * 0.4, spec.turn + (1 - drop) * 0.7, spec.lean + (1 - drop) * 0.25);
      });
      const { show, drop } = lowered(woodT);
      wood.visible = show > 0.001;
      wood.scale.setScalar(Math.max(show, 0.001));
      wood.position.y = (1 - drop) * (TANK.h - 0.2);
      wood.rotation.y = (1 - drop) * -0.5;
    },
  };
}
