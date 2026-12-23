import * as THREE from 'three';
import { clamp01, createNoise, seeded, smoothstep } from './random';
import { patch, patchDepth, type Uniforms } from './shaders';
import { INNER } from './tank';

const noise = createNoise(11);
const FLOOR = 0.012;
/** Where the cross-section ends up: just in front of the main stone. */
export const CUT_FACE = 0.3;

/** Banked towards the back with a mound under the hardscape, the way a scape is actually laid. */
export function soilHeight(x: number, z: number) {
  const back = smoothstep(INNER.d / 2, -INNER.d / 2, z);
  const mound = Math.exp(-((x + 0.5) ** 2) / 0.9 - (z + 0.15) ** 2 / 0.5) * 0.2;
  const right = Math.exp(-((x - 1.35) ** 2) / 0.5 - (z + 0.4) ** 2 / 0.6) * 0.12;
  const bumps = noise.noise(x * 1.6, z * 1.9) * 0.03 + noise.noise(x * 5, z * 5) * 0.008;
  return 0.24 + back * 0.3 + mound + right + bumps;
}

const SOIL_COLOR = /* glsl */ `
  vec2 face = abs(vSoilN.y) > 0.5 ? vTank.xz : (abs(vSoilN.x) > 0.5 ? vTank.zy : vTank.xy);
  float grain = grains(face * 46.0);
  float edge = 0.125 + 0.018 * sin(vTank.x * 3.1) + 0.012 * sin(vTank.x * 7.7 + vTank.z * 3.0);
  float base = 1.0 - smoothstep(edge - 0.012, edge + 0.012, vTank.y);
  vec3 soil = vec3(0.066, 0.043, 0.030) * grain;
  vec3 gravel = vec3(0.36, 0.29, 0.21) * (0.4 + 0.65 * grains(face * 30.0));
  diffuseColor.rgb = mix(soil, gravel, base * step(abs(vSoilN.y), 0.5));
`;

function soilMaterial(uniforms: Uniforms, clip: THREE.Plane[] | null) {
  return patch(new THREE.MeshStandardMaterial({ roughness: 1, clippingPlanes: clip, clipShadows: true }), uniforms, {
    key: 'soil',
    vertexHead: 'varying vec3 vSoilN;',
    vertex: 'vSoilN = normal; transformed.y *= smoothstep(0.0, 1.0, uSoil);',
    fragmentHead: 'varying vec3 vSoilN;',
    color: SOIL_COLOR,
    // On the upright faces they would smear into moving bars.
    ripples: 'smoothstep(0.5, 0.9, vSoilN.y)',
  });
}

function bedGeometry(nx: number, nz: number) {
  const positions: number[] = [];
  const index: number[] = [];
  const { w, d } = INNER;
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * w;
      const z = (j / nz - 0.5) * d;
      positions.push(x, soilHeight(x, z), z);
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  }
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  top.setIndex(index);
  top.computeVertexNormals();
  return top;
}

/** A vertical wall from the floor up to the soil line, used for the glass faces and the cut. */
class SoilWall {
  readonly geometry = new THREE.BufferGeometry();
  private readonly positions: Float32Array;
  private readonly steps: number;

  constructor(steps: number, normal: [number, number, number], flip: boolean) {
    this.steps = steps;
    this.positions = new Float32Array((steps + 1) * 6);
    const normals = new Float32Array((steps + 1) * 6);
    const index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      normals.set(normal, i * 6);
      normals.set(normal, i * 6 + 3);
      if (i === steps) continue;
      const a = i * 2;
      if (flip) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      else index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    this.geometry.setIndex(index);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  }

  trace(at: (t: number) => [number, number]) {
    for (let i = 0; i <= this.steps; i++) {
      const [x, z] = at(i / this.steps);
      this.positions.set([x, FLOOR, z, x, soilHeight(x, z), z], i * 6);
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}

/** Fine aquasoil: loose granules over the bed that rain in and settle. */
function createGranules(uniforms: Uniforms, count: number, clip: THREE.Plane[]) {
  const random = seeded(5);
  const vertexHead = 'attribute float aDelay;';
  const vertex = /* glsl */ `
    float land = clamp((uSoil - aDelay * 0.62) / 0.38, 0.0, 1.0);
    transformed *= step(0.002, uSoil) * smoothstep(0.0, 0.12, land);
    transformed.y += (1.0 - land * land) * 60.0 * (0.8 + aDelay * 0.5);
  `;
  const material = patch(new THREE.MeshStandardMaterial({ roughness: 1, clippingPlanes: clip }), uniforms, {
    key: 'granules',
    vertexHead,
    vertex,
  });
  const geometry = new THREE.OctahedronGeometry(1, 0);
  const delays = new Float32Array(count);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const x = (random() - 0.5) * (INNER.w - 0.04);
    const z = (random() - 0.5) * (INNER.d - 0.04);
    const r = 0.009 + random() * 0.01;
    matrix.makeScale(r, r * 0.85, r);
    matrix.setPosition(x, soilHeight(x, z) + r * 0.2, z);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, color.setRGB(0.068, 0.044, 0.031).multiplyScalar(0.55 + random() * 0.95));
    delays[i] = clamp01(random() * 0.8 + (x / INNER.w + 0.5) * 0.2);
  }
  geometry.setAttribute('aDelay', new THREE.InstancedBufferAttribute(delays, 1));
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Roots drawn on the cut face, growing down and out from the plants above. */
function createRoots(uniforms: Uniforms) {
  const random = seeded(23);
  const positions: number[] = [];
  const along: number[] = [];
  const edge = INNER.w / 2 - 0.04;
  const branch = (x: number, y: number, angle: number, width: number, length: number, start: number, depth: number) => {
    const steps = Math.max(5, Math.round(length / 0.022));
    let dir = angle;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      dir += (random() - 0.5) * 0.55 - (dir + Math.PI / 2) * 0.05;
      const nx = THREE.MathUtils.clamp(x + Math.cos(dir) * (length / steps), -edge, edge);
      const ny = Math.max(0.05, y + Math.sin(dir) * (length / steps));
      const w0 = width * (1 - t * 0.8);
      const w1 = width * (1 - (t + 1 / steps) * 0.8);
      const px = -Math.sin(dir);
      const py = Math.cos(dir);
      positions.push(
        x + px * w0, y + py * w0, 0, x - px * w0, y - py * w0, 0, nx + px * w1, ny + py * w1, 0,
        x - px * w0, y - py * w0, 0, nx - px * w1, ny - py * w1, 0, nx + px * w1, ny + py * w1, 0,
      );
      const a = start + t * (1 - start) * 0.9;
      const b = start + (t + 1 / steps) * (1 - start) * 0.9;
      along.push(a, a, b, a, b, b);
      if (depth < 2 && i > 1 && random() < 0.3) {
        branch(nx, ny, dir + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6), width * 0.6, length * (0.35 + random() * 0.25), b, depth + 1);
      }
      x = nx;
      y = ny;
    }
  };
  for (let i = 0; i < 26; i++) {
    const x = (i / 25 - 0.5) * (INNER.w - 0.25) + (random() - 0.5) * 0.1;
    const y = soilHeight(x, CUT_FACE) - 0.004;
    for (let k = 0; k < 3; k++) branch(x, y, -Math.PI / 2 + (random() - 0.5) * 1.5, 0.0052, 0.17 + random() * 0.2, random() * 0.2, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aAlong;
        varying float vAlong;
        void main() {
          vAlong = aAlong;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uRoots, uNight;
        varying float vAlong;
        void main() {
          if (vAlong > uRoots) discard;
          gl_FragColor = vec4(mix(vec3(0.86, 0.77, 0.61), vec3(0.62, 0.58, 0.46), uNight) * (1.0 - vAlong * 0.25), 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  mesh.position.z = CUT_FACE + 0.006;
  return mesh;
}

export function createSubstrate(uniforms: Uniforms, clip: THREE.Plane[], granules: number) {
  const group = new THREE.Group();
  const clipped = soilMaterial(uniforms, clip);
  const solid = soilMaterial(uniforms, null);
  const { w, d } = INNER;

  // The walls use the same steps as the bed, so no gaps show along the soil line.
  const steps = { x: 90, z: 46 };
  const bed = new THREE.Mesh(bedGeometry(steps.x, steps.z), clipped);
  bed.receiveShadow = true;
  bed.castShadow = true;
  bed.customDepthMaterial = patchDepth(uniforms, { key: 'soil', vertex: 'transformed.y *= smoothstep(0.0, 1.0, uSoil);' });
  group.add(bed);

  const side = (x: number, normal: number) => {
    const wall = new SoilWall(steps.z, [normal, 0, 0], normal > 0);
    wall.trace((t) => [x, (t - 0.5) * d]);
    group.add(new THREE.Mesh(wall.geometry, clipped));
  };
  side(-w / 2, -1);
  side(w / 2, 1);

  // The front wall doubles as the cut face: it slides back as the section opens.
  const front = new SoilWall(steps.x, [0, 0, 1], false);
  const face = new THREE.Mesh(front.geometry, solid);
  group.add(face);

  const roots = createRoots(uniforms);
  group.add(roots, createGranules(uniforms, granules, clip));

  let tracedAt = Number.NaN;
  return {
    group,
    update(soil: number, cutZ: number, rootsShown: number) {
      group.visible = soil > 0.001;
      roots.visible = rootsShown > 0.001;
      if (cutZ === tracedAt) return;
      tracedAt = cutZ;
      front.trace((t) => [(t - 0.5) * w, cutZ]);
    },
  };
}
