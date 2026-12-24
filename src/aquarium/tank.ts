import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Uniforms } from './shaders';

/** One unit is roughly 17 cm: a 60 cm tank. */
export const TANK = { w: 3.6, h: 2.1, d: 1.9, glass: 0.024 };
export const INNER = { w: TANK.w - TANK.glass * 2, d: TANK.d - TANK.glass * 2 };

const glassVertex = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// Thin glass is mostly what it reflects: a soft window by day, the lamp by night.
const glassFragment = /* glsl */ `
  uniform float uNight;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vec3 V = normalize(cameraPosition - vW);
    vec3 N = normalize(vN);
    if (dot(N, V) < 0.0) N = -N;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    // Fixed to the glass on purpose: a true reflection slides around whenever the view moves.
    float skew = vW.x * 0.55 + vW.y * 0.5 + vW.z * 0.3;
    float pane = smoothstep(0.5, 0.62, skew) * smoothstep(1.12, 0.98, skew);
    pane += 0.55 * smoothstep(1.2, 1.26, skew) * smoothstep(1.42, 1.36, skew);
    pane *= smoothstep(0.0, 1.9, vW.y);
    float top = smoothstep(1.1, 2.1, vW.y);
    vec3 day = mix(vec3(0.70, 0.82, 0.77), vec3(1.0), pane);
    vec3 night = mix(vec3(0.42, 0.62, 0.55), vec3(0.86, 0.97, 0.92), top);
    float alphaDay = 0.055 + fresnel * 0.35 + pane * 0.17;
    float alphaNight = 0.03 + fresnel * 0.24 + top * 0.055 + pane * 0.03;
    gl_FragColor = vec4(mix(day, night, uNight), mix(alphaDay, alphaNight, uNight));
    #include <colorspace_fragment>
  }
`;

const edgeFragment = /* glsl */ `
  uniform float uNight;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    float up = smoothstep(0.0, 2.1, vW.y);
    vec3 day = mix(vec3(0.43, 0.60, 0.53), vec3(0.66, 0.80, 0.74), up);
    vec3 night = mix(vec3(0.16, 0.30, 0.25), vec3(0.72, 0.94, 0.85), up * up);
    gl_FragColor = vec4(mix(day, night, uNight), mix(0.55, 0.62, uNight));
    #include <colorspace_fragment>
  }
`;

export function createTank(uniforms: Uniforms) {
  const group = new THREE.Group();
  const { w, h, d, glass } = TANK;

  const pane = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const edge = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: glassVertex,
    fragmentShader: edgeFragment,
    transparent: true,
    depthWrite: false,
  });

  // Single planes, back to front, so the glass blends the same from any angle.
  const addPane = (pw: number, ph: number, x: number, y: number, z: number, ry: number, rx = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pane);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    mesh.renderOrder = z > 0 ? 8 : 1;
    group.add(mesh);
    return mesh;
  };
  addPane(w, h, 0, h / 2, -d / 2, 0);
  addPane(w, d, 0, 0.002, 0, 0, -Math.PI / 2);
  const left = addPane(d, h, -w / 2, h / 2, 0, Math.PI / 2);
  const right = addPane(d, h, w / 2, h / 2, 0, Math.PI / 2);
  addPane(w, h, 0, h / 2, d / 2, 0);

  const addEdge = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), edge);
    mesh.position.set(x, y, z);
    mesh.renderOrder = z > 0 ? 9 : 2;
    group.add(mesh);
  };
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) addEdge(glass, h, glass, (x * (w - glass)) / 2, h / 2, (z * (d - glass)) / 2);
    addEdge(glass, glass, d, (x * (w - glass)) / 2, h, 0);
    addEdge(glass, glass, d, (x * (w - glass)) / 2, glass / 2, 0);
  }
  for (const z of [-1, 1]) {
    addEdge(w, glass, glass, 0, h, (z * (d - glass)) / 2);
    addEdge(w, glass, glass, 0, glass / 2, (z * (d - glass)) / 2);
  }

  const mat = new THREE.Mesh(
    new RoundedBoxGeometry(w + 0.02, 0.05, d + 0.02, 3, 0.02),
    new THREE.MeshStandardMaterial({ color: '#878d86', roughness: 1 }),
  );
  mat.position.y = -0.03;
  group.add(mat);

  // The inside walls in the page's colours, for when the tank stands in front of a photo or text.
  const backing = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0),
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uDay: { value: new THREE.Color('#f7f7f2') }, uDark: { value: new THREE.Color('#111714') } },
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uDay, uDark;
        uniform float uNight, uSolid;
        void main() {
          gl_FragColor = vec4(mix(uDay, uDark, uNight), uSolid);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  group.add(backing);

  return {
    group,
    backing,
    /** The side pane nearer the camera has to draw last. */
    sort(azimuth: number) {
      left.renderOrder = azimuth < 0 ? 8 : 1;
      right.renderOrder = azimuth < 0 ? 1 : 8;
    },
  };
}

/** Slim aquarium light on two wire legs. Off by day, the only light in the room at night. */
export function createLamp(uniforms: Uniforms) {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#d9dbd8', roughness: 0.45, metalness: 0.35 });
  const y = TANK.h + 0.3;

  const bar = new THREE.Mesh(new RoundedBoxGeometry(TANK.w * 0.96, 0.05, 0.4, 4, 0.022), metal);
  bar.position.y = y;
  bar.castShadow = false;
  group.add(bar);

  const leg = new THREE.CylinderGeometry(0.012, 0.012, 1, 10);
  for (const x of [-1, 1]) {
    const px = x * (TANK.w / 2 - TANK.glass / 2);
    for (const z of [-0.16, 0.16]) {
      const foot = new THREE.Vector3(px, TANK.h, z);
      const top = new THREE.Vector3(x * TANK.w * 0.472, y, z);
      const wire = new THREE.Mesh(leg, metal);
      wire.position.copy(foot).lerp(top, 0.5);
      wire.scale.y = foot.distanceTo(top);
      wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
      group.add(wire);
    }
  }

  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(TANK.w * 0.9, 0.012, 0.3),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uNight;
        void main() {
          gl_FragColor = vec4(mix(vec3(0.78, 0.80, 0.77), vec3(1.0, 1.0, 0.97), uNight), 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  glow.position.y = y - 0.028;
  group.add(glow);

  // Light falling through the tank. Barely there, but it sells the dark theme.
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(TANK.w * 0.97, TANK.h + 0.27, TANK.d * 0.9),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      // Adds light without touching alpha, so the page still shows through the canvas.
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */ `
        varying vec3 vP;
        void main() {
          vP = position;
          vec3 p = position;
          p.xz *= mix(1.0, 0.92, smoothstep(0.7, 1.19, p.y));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        #define HALF ${((TANK.h + 0.27) / 2).toFixed(3)}
        uniform float uNight, uLevel, uTime;
        varying vec3 vP;
        void main() {
          // Shafts fan out from the lamp and only show in water. They drift slowly enough not to catch the eye.
          float x = vP.x * (1.0 - 0.13 * (1.1 - vP.y));
          float shafts = (0.5 + 0.5 * sin(x * 6.3 + 0.9 * sin(x * 2.7) + uTime * 0.07)) * (0.55 + 0.45 * sin(x * 14.0 - uTime * 0.05));
          shafts *= smoothstep(0.5, 1.9, uLevel) * smoothstep(0.02, -0.12, vP.y + HALF - uLevel) * smoothstep(-1.2, 0.5, vP.y);
          float fall = smoothstep(-1.2, 1.1, vP.y) * (1.0 - smoothstep(0.95, 1.18, vP.y));
          float sides = 1.0 - smoothstep(0.3, 1.72, abs(vP.x));
          gl_FragColor = vec4(vec3(0.72, 0.86, 0.80) * fall * sides * (fall * fall * 0.09 + shafts * 0.28) * uNight, 1.0);
        }
      `,
    }),
  );
  beam.position.y = (TANK.h + 0.27) / 2;
  beam.renderOrder = 7;
  group.add(beam);

  return { group, beam };
}

/** Contact shadow by day, a pool of tank light on the table at night. */
export function createGround(uniforms: Uniforms) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 9),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vP;
        void main() {
          vP = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uNight, uSolid;
        varying vec2 vP;
        float box(vec2 p, vec2 b) {
          vec2 q = abs(p) - b;
          return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        }
        void main() {
          float near = 1.0 - smoothstep(-0.12, 0.34, box(vP, vec2(1.74, 0.9)));
          float far = 1.0 - smoothstep(-0.2, 1.5, box(vP - vec2(0.25, -0.2), vec2(1.6, 0.8)));
          float day = near * 0.36 + far * far * 0.16;
          float spill = 1.0 - smoothstep(-0.2, 2.6, box(vP, vec2(1.6, 0.8)));
          float night = near * 0.55;
          vec3 color = mix(vec3(0.10, 0.14, 0.11), mix(vec3(0.47, 0.72, 0.60), vec3(0.01, 0.02, 0.015), near), uNight);
          // A little noise hides the banding a soft shadow gets in 8 bits.
          float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 90.0;
          float alpha = mix(day, max(night, spill * spill * 0.24 * (1.0 - uSolid)), uNight);
          gl_FragColor = vec4(color, alpha + dither * smoothstep(0.0, 0.02, alpha));
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.056;
  mesh.renderOrder = -1;
  return mesh;
}
