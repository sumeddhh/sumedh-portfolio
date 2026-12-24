import * as THREE from 'three';

export interface Uniforms {
  [name: string]: THREE.IUniform;
  uTime: THREE.IUniform<number>;
  uNight: THREE.IUniform<number>;
  uSoil: THREE.IUniform<number>;
  uGrowth: THREE.IUniform<number>;
  uRoots: THREE.IUniform<number>;
  /** Water surface height in world units, 0 when dry. */
  uLevel: THREE.IUniform<number>;
  /** 1 when the tank stands in front of the page, so nothing shows through the glass. */
  uSolid: THREE.IUniform<number>;
}

export const createUniforms = (): Uniforms => ({
  uTime: { value: 0 },
  uNight: { value: 0 },
  uSoil: { value: 0 },
  uGrowth: { value: 0 },
  uRoots: { value: 0 },
  uLevel: { value: 0 },
  uSolid: { value: 0 },
});

export const NOISE = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  // Packed round grains: returns brightness, darker in the gaps.
  float grains(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    float best = 1.0;
    float tone = 0.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        float r = hash21(cell + o);
        vec2 c = o + 0.5 + 0.95 * vec2(r - 0.5, hash21(cell + o + 7.1) - 0.5);
        float dist = length(f - c);
        if (dist < best) { best = dist; tone = r; }
      }
    }
    return (0.55 + 0.6 * tone) * (1.0 - smoothstep(0.2, 0.75, best) * 0.6);
  }
`;

interface Patch {
  /** Unique per variant: three.js caches programs by this. */
  key: string;
  vertexHead?: string;
  /** Runs after begin_vertex; edit the vec3 called transformed. */
  vertex?: string;
  fragmentHead?: string;
  /** Runs after color_fragment; edit diffuseColor. */
  color?: string;
  /** 0 to 1: how much of the moving light lands on this surface. */
  ripples?: string;
}

/**
 * Extends a built-in material with our vertex movement, and gives everything
 * below the waterline the same depth tint and moving caustics.
 */
export function patch<T extends THREE.Material>(material: T, uniforms: Uniforms, options: Patch): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime, uSoil, uGrowth, uLevel;
        varying vec3 vTank;
        ${options.vertexHead ?? ''}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${options.vertex ?? ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 tankPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          tankPos = instanceMatrix * tankPos;
        #endif
        vTank = (modelMatrix * tankPos).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime, uNight, uLevel, uSoil;
        varying vec3 vTank;
        ${NOISE}
        float caustics(vec2 p) {
          float c = 0.0;
          for (int i = 0; i < 3; i++) {
            float k = float(i);
            p += 0.55 * vec2(sin(p.y * 1.6 + uTime * 0.5 + k), cos(p.x * 1.8 - uTime * 0.42 + k * 1.7));
            c += 1.0 - abs(sin(p.x + p.y * 0.8 + k));
          }
          return pow(c / 3.0, 7.0) * 3.0;
        }
        ${options.fragmentHead ?? ''}`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${options.color ?? ''}`)
      .replace(
        '#include <opaque_fragment>',
        `float under = uLevel > 0.05 ? smoothstep(uLevel + 0.01, uLevel - 0.03, vTank.y) : 0.0;
        float below = max(uLevel - vTank.y, 0.0);
        #ifdef CLOSE_UP
          // Finer and brighter, and only on what faces the light.
          float lit = smoothstep(-0.1, 0.7, inverseTransformDirection(normal, viewMatrix).y);
          outgoingLight *= 1.0 + under * lit * caustics(vTank.xz * 4.6 + vTank.y * 0.9) * mix(1.0, 1.2, uNight) * ${options.ripples ?? '1.0'};
        #else
          outgoingLight *= 1.0 + under * caustics(vTank.xz * 2.6 + vTank.y * 0.7) * mix(0.18, 0.22, uNight) * ${options.ripples ?? '1.0'};
        #endif
        outgoingLight *= mix(vec3(1.0), exp(-below * vec3(0.20, 0.055, 0.09)), under);
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => options.key;
  return material;
}

/**
 * Shadow pass version of the same movement, so shadows grow with the plants. Time is left out:
 * a shadow that doesn't sway stays right without being redrawn.
 */
export function patchDepth(uniforms: Uniforms, options: Pick<Patch, 'key' | 'vertexHead' | 'vertex'>) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime, uSoil, uGrowth, uLevel;
        ${options.vertexHead ?? ''}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${(options.vertex ?? '').replaceAll('uTime', '0.0')}`);
  };
  material.customProgramCacheKey = () => `${options.key}-depth`;
  return material;
}
