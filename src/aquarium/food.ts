import * as THREE from 'three';
import { seeded } from './random';
import { patch, type Uniforms } from './shaders';
import { soilHeight } from './substrate';
import { INNER } from './tank';
import { FULL } from './water';

/** Enough for a few pinches at once. More than that is ignored until some gets eaten. */
const MAX = 48;
const PINCH = 16;
/** Seconds a flake lies on the soil before it's gone. */
const LEFTOVER = 4;

export interface Flake {
  position: THREE.Vector3;
  active: boolean;
  /** Seconds left at the surface before it sinks. */
  float: number;
  rest: number;
  drift: number;
}

export function createFood(uniforms: Uniforms) {
  const random = seeded(77);
  const material = patch(new THREE.MeshStandardMaterial({ color: '#b4662b', roughness: 0.8 }), uniforms, { key: 'food' });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.025, 0), material, MAX);
  mesh.frustumCulled = false;
  mesh.visible = false;

  const flakes: Flake[] = Array.from({ length: MAX }, () => ({ position: new THREE.Vector3(), active: false, float: 0, rest: 0, drift: random() * 10 }));
  const matrix = new THREE.Matrix4();

  return {
    group: mesh,
    flakes,

    drop(x: number) {
      const free = flakes.filter((flake) => !flake.active);
      if (free.length < PINCH) return;
      const reach = INNER.w / 2 - 0.35;
      const center = THREE.MathUtils.clamp(x, -reach, reach);
      free.slice(0, PINCH).forEach((flake) => {
        flake.position.set(center + (random() - 0.5) * 0.5, FULL + 0.15 + random() * 0.25, 0.3 + (random() - 0.5) * 0.5);
        flake.float = 0.3 + random() * 1.5;
        flake.rest = 0;
        flake.active = true;
      });
    },

    update(dt: number, time: number) {
      mesh.visible = flakes.some((flake) => flake.active);
      if (!mesh.visible) return;
      flakes.forEach((flake, i) => {
        const { position } = flake;
        if (flake.active) {
          const floor = soilHeight(position.x, position.z) + 0.03;
          if (position.y > FULL) position.y = Math.max(FULL, position.y - dt * 1.3);
          else if (flake.float > 0) flake.float -= dt;
          else if (position.y > floor) {
            position.y -= dt * 0.13;
            position.x += Math.sin(time * 1.6 + flake.drift) * dt * 0.05;
          } else if ((flake.rest += dt) > LEFTOVER) flake.active = false;
        }
        matrix.makeScale(1, 0.5, 1).multiplyScalar(flake.active ? 1 : 0.0001).setPosition(position);
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
