import * as THREE from 'three';
import type { Uniforms } from './shaders';
import { INNER, TANK } from './tank';

export const FULL = TANK.h - 0.16;

const RIPPLES = /* glsl */ `
  // Sum of small travelling waves. Returns the slope, which is all we need for a normal.
  vec2 slope(vec2 p) {
    vec2 s = vec2(0.0);
    s += vec2(1.0, 0.35) * cos(dot(p, vec2(1.0, 0.35)) * 4.2 + uTime * 0.9);
    s += vec2(-0.5, 0.9) * cos(dot(p, vec2(-0.5, 0.9)) * 6.1 + uTime * 1.15);
    s += vec2(0.8, -0.7) * cos(dot(p, vec2(0.8, -0.7)) * 9.3 - uTime * 1.3) * 0.6;
    s += vec2(0.2, 1.0) * cos(dot(p, vec2(0.2, 1.0)) * 14.0 + uTime * 1.8) * 0.35;
    return s * 0.045;
  }
`;

export function createWater(uniforms: Uniforms) {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    // A hair bigger than the soil. Sharing a plane with it makes the two flicker as the view moves.
    new THREE.BoxGeometry(INNER.w + 0.01, 1, INNER.d + 0.01).translate(0, 0.5, 0),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vN = normal;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uNight, uLevel;
        varying vec3 vW;
        varying vec3 vN;
        void main() {
          if (abs(vN.y) > 0.5) discard;
          vec3 V = normalize(cameraPosition - vW);
          float fresnel = pow(1.0 - abs(dot(normalize(vN), V)), 2.0);
          float depth = clamp((uLevel - vW.y) / 2.0, 0.0, 1.0);
          vec3 day = mix(vec3(0.66, 0.84, 0.78), vec3(0.26, 0.52, 0.45), depth);
          vec3 night = mix(vec3(0.45, 0.80, 0.68), vec3(0.05, 0.17, 0.15), depth);
          float alpha = mix(0.035 + depth * 0.075, 0.05 + depth * 0.10, uNight) + fresnel * 0.08;
          gl_FragColor = vec4(mix(day, night, uNight), alpha);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  body.renderOrder = 5;

  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(INNER.w, INNER.d).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime, uNight, uLevel;
        varying vec3 vW;
        ${RIPPLES}
        void main() {
          vec2 s = slope(vW.xz * 1.6);
          vec3 N = normalize(vec3(-s.x, 1.0, -s.y));
          vec3 V = normalize(cameraPosition - vW);
          float facing = abs(dot(N, V));
          float fresnel = pow(1.0 - facing, 2.4);
          vec3 R = reflect(-V, N);
          float glint = pow(max(dot(R, normalize(vec3(-0.45, 0.75, -0.5))), 0.0), 40.0);
          float bar = smoothstep(0.9, 0.0, abs(vW.x + s.x * 1.5) / 1.8);
          vec3 day = mix(vec3(0.55, 0.76, 0.70), vec3(0.95, 0.98, 0.96), fresnel) + glint * 0.4;
          vec3 night = mix(vec3(0.10, 0.34, 0.28), vec3(0.62, 0.93, 0.82), clamp(fresnel * 0.7 + bar * 0.6, 0.0, 1.0));
          float alpha = mix(0.24 + fresnel * 0.45 + glint * 0.2, 0.26 + fresnel * 0.35 + bar * 0.32, uNight);
          #ifdef CLOSE_UP
            // From below you only see out through a round window overhead. Around it the surface is a wobbly mirror.
            if (cameraPosition.y < uLevel) {
            vec2 wave = slope(vW.xz * 3.4) * 1.5 + slope(vW.zx * 7.1 + 4.0) * 0.6;
            float steep = abs(dot(normalize(vec3(-wave.x, 1.0, -wave.y)), V));
            float window = smoothstep(0.52, 0.74, steep);
            float crest = smoothstep(0.1, 0.0, abs(steep - 0.6));
            float lamp = smoothstep(0.5, 0.1, abs(vW.z + wave.y * 2.0)) * window;
            day = mix(vec3(0.42, 0.70, 0.62), vec3(0.93, 0.99, 0.96), window * 0.75 + crest * 0.35);
            night = mix(vec3(0.03, 0.15, 0.12), vec3(0.50, 0.86, 0.74), crest * 0.5 + lamp * 0.6);
            alpha = mix(0.82, 0.34, window) + crest * 0.12;
            }
          #endif
          gl_FragColor = vec4(mix(day, night, uNight), alpha);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  surface.renderOrder = 6;

  // Water climbs the glass a little: the bright line that makes a level readable.
  const rimMaterial = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uNight;
      void main() {
        gl_FragColor = vec4(mix(vec3(0.88, 0.96, 0.93), vec3(0.75, 1.0, 0.90), uNight), 0.7);
        #include <colorspace_fragment>
      }
    `,
  });
  const rim = new THREE.Group();
  for (const s of [-1, 1]) {
    const long = new THREE.Mesh(new THREE.BoxGeometry(INNER.w, 0.014, 0.008), rimMaterial);
    long.position.z = (s * INNER.d) / 2;
    const short = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.014, INNER.d), rimMaterial);
    short.position.x = (s * INNER.w) / 2;
    long.renderOrder = short.renderOrder = 7;
    rim.add(long, short);
  }

  group.add(body, surface, rim);
  return {
    group,
    update(water: number) {
      const level = water * FULL;
      uniforms.uLevel.value = level;
      group.visible = level > 0.03;
      body.scale.y = Math.max(level, 0.001);
      surface.position.y = level;
      rim.position.y = level;
    },
  };
}
