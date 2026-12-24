import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Flake } from './food';
import { seeded, smoothstep } from './random';
import { patch, type Uniforms } from './shaders';
import { INNER } from './tank';
import { FULL } from './water';

/** Ember tetra, nose along +X, one unit long. */
function fishGeometry(close: boolean) {
  const rings = close ? 28 : 16;
  const sides = close ? 24 : 10;
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const back = new THREE.Color('#a83410');
  const flank = new THREE.Color('#ea5f1c');
  const belly = new THREE.Color('#f6b27a');
  const color = new THREE.Color();
  const push = (geometry: THREE.BufferGeometry, hex: THREE.ColorRepresentation) => {
    const c = new THREE.Color(hex);
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geometry.attributes.position.count }, () => c.toArray()).flat(), 3));
    return geometry;
  };
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const x = 0.5 - t * 0.78;
    const height = Math.sin(Math.PI * t ** 0.62) * 0.155 * (1 - t * 0.35) + 0.022 * t;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const up = Math.cos(a);
      positions.push(x, up * height, Math.sin(a) * height * 0.48);
      color.copy(flank);
      if (up > 0) color.lerp(back, up * 0.85);
      else color.lerp(belly, -up * 0.8);
      color.toArray(colors, colors.length);
      if (i < rings && j < sides) {
        const v = i * (sides + 1) + j;
        index.push(v, v + 1, v + sides + 1, v + 1, v + sides + 2, v + sides + 1);
      }
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  body.setIndex(index);
  body.computeVertexNormals();

  const fin = (points: [number, number][]) => {
    const geometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))));
    geometry.deleteAttribute('uv');
    return push(geometry, '#d9541f');
  };
  const eye = (z: number, r: number, hex: string) => {
    const geometry = new THREE.SphereGeometry(r, close ? 18 : 8, close ? 12 : 6).translate(0.36, 0.032, z);
    geometry.deleteAttribute('uv');
    return push(geometry, hex);
  };
  return mergeGeometries([
    body,
    fin([[-0.26, 0.02], [-0.5, 0.15], [-0.43, 0], [-0.5, -0.15], [-0.26, -0.02]]),
    fin([[0.06, 0.13], [-0.06, 0.25], [-0.14, 0.09]]),
    fin([[-0.02, -0.12], [-0.13, -0.21], [-0.22, -0.05]]),
    eye(0.047, 0.027, '#f4ead6'), eye(-0.047, 0.027, '#f4ead6'),
    eye(0.062, 0.017, '#15120f'), eye(-0.062, 0.017, '#15120f'),
  ]);
}

/** Scales, a gill, a shiny stripe and fin rays. They fade out before they get too small to draw. */
const SKIN = /* glsl */ `
  #ifdef CLOSE_UP
    float near = 1.0 - smoothstep(0.2, 0.55, fwidth(vFish.x) * 40.0);
    if (abs(vFish.z) < 0.0005) {
      vec2 root = vFish.x < -0.2 ? vec2(-0.16, 0.0) : vec2(0.04, 0.0);
      float ray = sin(atan(vFish.y - root.y, root.x - vFish.x) * 46.0);
      diffuseColor.rgb *= 1.0 + near * ray * 0.22;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.52, 0.2), 0.35 * smoothstep(0.05, 0.3, distance(vFish.xy, root)));
    } else if (distance(vFish.xy, vec2(0.36, 0.032)) > 0.0275) {
      vec2 cell = vFish.xy * vec2(40.0, 48.0);
      cell.x += 0.5 * mod(floor(cell.y), 2.0);
      float scale = smoothstep(0.62, 0.3, length(fract(cell) - vec2(0.62, 0.5)));
      float body = smoothstep(0.24, 0.16, vFish.x);
      diffuseColor.rgb *= 1.0 + near * body * (scale * 0.34 - 0.2);
      float gill = smoothstep(0.012, 0.0, abs(distance(vFish.xy, vec2(0.33, 0.0)) - 0.12)) * step(vFish.x, 0.3) * smoothstep(0.075, 0.03, abs(vFish.y));
      diffuseColor.rgb *= 1.0 - near * gill * 0.35;
      float stripe = smoothstep(0.022, 0.0, abs(vFish.y - 0.028)) * smoothstep(-0.25, 0.0, vFish.x) * body;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.66, 0.36), stripe * 0.5);
    }
  #endif
`;

interface Fish {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  wander: number;
  size: number;
  /** 1 right after a tap on the glass, back to 0 as it calms down. */
  panic: number;
  /** Seconds before it goes for another bite. */
  chewing: number;
}

const CRUISE = 0.44;
const HUNGRY = 0.95;
const FLEE = 1.9;
/** How close they come to `eye`, from the middle of the fish. */
const POLITE = 0.24;
/** Food below this is lost among the plants. */
const REACH = 0.8;

export function createFish(uniforms: Uniforms, count: number, close: boolean) {
  const random = seeded(301);
  const geometry = fishGeometry(close);
  const seeds = new Float32Array(count).map(() => random());
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  const material = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }), uniforms, {
    key: 'fish',
    vertexHead: 'attribute float aSeed; varying vec3 vFish;',
    fragmentHead: 'varying vec3 vFish;',
    color: SKIN,
    vertex: /* glsl */ `
      vFish = position;
      float back = smoothstep(0.35, -0.5, position.x);
      transformed.z += sin(uTime * (8.0 + aSeed * 3.0) + position.x * 5.0 + aSeed * 40.0) * 0.085 * back * back;
    `,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;

  const school: Fish[] = Array.from({ length: count }, () => ({
    position: new THREE.Vector3(-0.2 + (random() - 0.5) * 1.6, 1.2 + (random() - 0.5) * 0.5, 0.35 + (random() - 0.5) * 0.6),
    velocity: new THREE.Vector3(random() - 0.5, 0, (random() - 0.5) * 0.4).multiplyScalar(0.3),
    wander: random() * 100,
    size: 0.17 + random() * 0.05,
    panic: 0,
    chewing: 0,
  }));

  const goal = new THREE.Vector3();
  const steer = new THREE.Vector3();
  const away = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const basis = new THREE.Matrix4();
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const bound = { x: INNER.w / 2 - 0.22, z: INNER.d / 2 - 0.16 };

  return {
    group: mesh,

    /** Everyone near the tap darts away from it, and the closest go fastest. */
    startle(point: THREE.Vector3) {
      school.forEach((fish) => {
        away.copy(fish.position).sub(point);
        const near = 1 - smoothstep(0.5, 2.6, away.length());
        if (near <= 0) return;
        away.z *= 0.4;
        fish.panic = Math.max(fish.panic, near);
        fish.velocity.addScaledVector(away.normalize(), FLEE * near);
      });
    },

    /** `lure` is a point in the tank the school gets curious about, or null. Nobody swims through `eye`. */
    update(amount: number, dt: number, time: number, lure: THREE.Vector3 | null, food: Flake[], eye?: THREE.Vector3) {
      mesh.visible = amount > 0.001;
      if (!mesh.visible) return;
      goal.set(Math.sin(time * 0.17) * 1.1, 1.22 + Math.sin(time * 0.23) * 0.26, 0.38 + Math.cos(time * 0.13) * 0.22);
      if (lure) goal.lerp(lure, 0.75);

      school.forEach((fish, i) => {
        const { position, velocity } = fish;
        fish.panic = Math.max(0, fish.panic - dt * 0.8);
        fish.chewing = Math.max(0, fish.chewing - dt);
        let meal: Flake | null = null;
        let nearest = Infinity;
        if (fish.panic < 0.3 && fish.chewing === 0) {
          for (const flake of food) {
            if (!flake.active || flake.position.y > FULL || flake.position.y < REACH) continue;
            const distance = flake.position.distanceToSquared(position);
            if (distance < nearest) [meal, nearest] = [flake, distance];
          }
        }
        if (meal) steer.copy(meal.position).sub(position).normalize().multiplyScalar(2.4);
        else steer.copy(goal).sub(position).multiplyScalar(fish.panic > 0 ? 0 : 0.16);
        steer.x += Math.sin(time * 0.5 + fish.wander) * 0.16;
        steer.y += Math.sin(time * 0.37 + fish.wander * 1.7) * 0.07;
        steer.z += Math.cos(time * 0.43 + fish.wander * 0.6) * 0.09;
        for (let j = 0; j < school.length; j++) {
          if (j === i) continue;
          away.copy(position).sub(school[j].position);
          const gap = away.length();
          if (gap < 0.34 && gap > 0) steer.addScaledVector(away, ((0.34 - gap) / gap) * (meal ? 0.8 : 1.7));
        }
        if (eye) {
          const gap = away.copy(position).sub(eye).length();
          if (gap < POLITE * 1.8 && gap > 0) steer.addScaledVector(away, ((POLITE * 1.8 - gap) / gap) * 6);
        }
        // Turn before the glass, and stay above the stones.
        steer.x -= Math.max(0, Math.abs(position.x) - bound.x + 0.3) * Math.sign(position.x) * 3;
        steer.z -= Math.max(0, Math.abs(position.z) - bound.z + 0.2) * Math.sign(position.z) * 3;
        steer.y += Math.max(0, 0.92 - position.y) * 2 - (meal ? 0 : Math.max(0, position.y - (FULL - 0.24)) * 3);
        velocity.addScaledVector(steer, dt);
        velocity.y *= 1 - dt * 1.4;
        const speed = velocity.length();
        const top = Math.max(meal ? HUNGRY : CRUISE, FLEE * fish.panic);
        // Eases back to cruising instead of braking the moment the food is gone.
        const next = speed > top ? Math.max(top, speed - dt * 2.5) : Math.max(speed, 0.1);
        velocity.multiplyScalar(next / Math.max(speed, 1e-4));
        position.addScaledVector(velocity, dt);
        if (eye) {
          const gap = away.copy(position).sub(eye).length();
          if (gap < POLITE && gap > 0) position.addScaledVector(away, POLITE / gap - 1);
        }
        position.x = THREE.MathUtils.clamp(position.x, -bound.x, bound.x);
        position.z = THREE.MathUtils.clamp(position.z, -bound.z, bound.z);
        position.y = THREE.MathUtils.clamp(position.y, 0.75, FULL - (meal ? 0.03 : 0.08));
        if (meal && nearest < 0.02) {
          meal.active = false;
          fish.chewing = 1 + (fish.wander % 1.5);
        }

        heading.copy(velocity).normalize();
        // Real fish tilt, but rarely point straight up.
        heading.y = THREE.MathUtils.clamp(heading.y, -0.5, 0.5);
        heading.normalize();
        side.crossVectors(heading, up.set(0, 1, 0)).normalize();
        up.crossVectors(side, heading);
        basis.makeBasis(heading, up, side);
        const s = fish.size * smoothstep((i / count) * 0.6, (i / count) * 0.6 + 0.4, amount);
        matrix.compose(position, quaternion.setFromRotationMatrix(basis), scale.setScalar(Math.max(s, 0.0001)));
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
