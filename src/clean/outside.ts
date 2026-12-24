import * as THREE from 'three';

/** Top of the table the tank stands on. */
export const TABLE = -0.06;
const DROPS = 90;

/** Draws small and blows it up, which blurs it like things far away from a fish. */
function blurred(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const small = document.createElement('canvas');
  small.width = 192;
  small.height = 96;
  paint(small.getContext('2d')!);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(small, 0, 0, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The room as it looks out of the water: a window with a curtain, a picture, a shelf and a lamp. */
export const paintClearRoom = () =>
  blurred(1024, 512, (ctx) => {
    const fill = (color: string, x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    const wall = ctx.createLinearGradient(0, 0, 0, 96);
    wall.addColorStop(0, '#f3f1ea');
    wall.addColorStop(0.35, '#e9e5da');
    wall.addColorStop(0.58, '#d5cfc1');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 192, 96);
    const floor = ctx.createLinearGradient(0, 51.5, 0, 96);
    floor.addColorStop(0, '#8d7259');
    floor.addColorStop(1, '#5f4a38');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 51.5, 192, 45);
    fill('#f7f5ee', 0, 50.3, 192, 1.4);
    // Window.
    fill('#fbfaf5', 64, 20, 34, 25);
    fill('#dcebf0', 65.5, 21.5, 15, 22);
    fill('#dcebf0', 81.5, 21.5, 15, 22);
    fill('#b9cdb0', 65.5, 36, 15, 7.5);
    fill('#b9cdb0', 81.5, 34, 15, 9.5);
    fill('#cfc4ae', 58, 18, 8, 31);
    fill('#cfc4ae', 96, 18, 8, 31);
    // Pictures.
    fill('#4b3a2c', 122, 30, 11, 14);
    fill('#dfe3d8', 123, 31, 9, 12);
    fill('#c98f5f', 125, 36, 5, 7);
    fill('#4b3a2c', 136, 33, 8, 8);
    fill('#7fa193', 137, 34, 6, 6);
    // Shelf with books.
    fill('#7a5b41', 8, 24, 28, 28);
    fill('#3f3027', 9.5, 25.5, 25, 7);
    fill('#3f3027', 9.5, 34, 25, 7);
    fill('#3f3027', 9.5, 42.5, 25, 7);
    ['#a8483a', '#d7b25c', '#44695d', '#e6ddc8', '#3f5877', '#b8704a', '#7f8f6a', '#c9c1ae'].forEach((color, i) => {
      fill(color, 10 + (i % 8) * 2.6, 27, 2.1, 5.5);
      fill(color, 12 + ((i * 3) % 8) * 2.6, 35.6, 2.1, 5.4);
    });
    // Standing lamp.
    fill('#3a332c', 163.4, 30, 0.9, 22);
    fill('#f1dcae', 159, 22, 10, 9);
  });

/** Planks with a grain fine enough to look at with your eye on the wood. */
function paintWood() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  for (let plank = 0; plank < 4; plank++) {
    const top = plank * 256;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, 1024, 256);
    ctx.clip();
    ctx.fillStyle = ['#b28a62', '#a87f58', '#b99069', '#ad865e'][plank];
    ctx.fillRect(0, top, 1024, 256);
    for (let i = 0; i < 150; i++) {
      const y = top + Math.random() * 256;
      const wave = Math.random() * 6;
      ctx.strokeStyle = Math.random() < 0.7 ? `rgba(84, 52, 28, ${0.05 + Math.random() * 0.2})` : `rgba(236, 204, 160, ${0.05 + Math.random() * 0.16})`;
      ctx.lineWidth = 0.6 + Math.random() ** 3 * 5;
      ctx.beginPath();
      // Whole waves, so the ends meet where the picture repeats.
      for (let x = 0; x <= 1024; x += 32) ctx.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 2 + plank * 2 + i * 0.02) * wave);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(40, 24, 12, 0.7)';
    ctx.fillRect(0, top, 1024, 3);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** The table, and the wet patch you leave on it. */
export function createTable() {
  const wood = paintWood();
  wood.repeat.set(3.2, 2.2);
  const top = new THREE.Mesh(new THREE.BoxGeometry(9, 0.22, 6), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62 }));
  top.position.set(0.3, TABLE - 0.11, 0.2);

  const blob = document.createElement('canvas');
  blob.width = blob.height = 1024;
  const ctx = blob.getContext('2d')!;
  ctx.scale(4, 4);
  ctx.fillStyle = '#fff';
  const spot = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    spot(128 + Math.cos(a) * i * 1.9, 128 + Math.sin(a) * i * 1.4, 34 - i * 0.7);
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4;
    const r = 66 + ((i * 37) % 54);
    spot(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.85, 1.5 + ((i * 13) % 6));
  }
  const puddle = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ alphaMap: new THREE.CanvasTexture(blob), color: '#2c1b10', roughness: 0.04, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  puddle.visible = false;
  // Above the soft shadow under the tank.
  puddle.renderOrder = 0;

  const group = new THREE.Group();
  group.add(top, puddle);
  return {
    group,
    puddle,
    shade: top.material.color,
    dispose() {
      wood.dispose();
      puddle.material.alphaMap?.dispose();
      for (const mesh of [top, puddle]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}

/** Drops thrown up from one point. They fall by themselves in the shader. */
export function createSplash(gravity: number) {
  const throws = Float32Array.from({ length: DROPS * 3 }, () => Math.random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
  geometry.setAttribute('aThrow', new THREE.BufferAttribute(throws, 3));
  const uniforms = {
    uAge: { value: 9 },
    uPower: { value: 1 },
    uFrom: { value: new THREE.Vector3() },
    uTall: { value: 1 },
    uNight: { value: 0 },
  };
  const drops = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aThrow;
        uniform float uAge, uPower, uTall;
        uniform vec3 uFrom;
        varying float vFade;
        void main() {
          float a = aThrow.x * 6.2832;
          float out_ = (0.15 + aThrow.y * 0.75) * uPower;
          vec3 p = uFrom + vec3(cos(a) * 0.04, 0.0, sin(a) * 0.04);
          p += vec3(cos(a) * out_, (0.5 + aThrow.z * 1.3) * uPower, sin(a) * out_) * uAge;
          p.y -= 0.5 * ${gravity.toFixed(2)} * uAge * uAge;
          vec4 seen = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = (0.006 + 0.016 * aThrow.y * aThrow.z) * uTall / -seen.z;
          vFade = smoothstep(uFrom.y - 0.04, uFrom.y + 0.01, p.y) * smoothstep(0.04, 0.14, -seen.z);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uNight;
        varying float vFade;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float glint = smoothstep(0.35, 0.1, length(p - vec2(-0.3, -0.38)));
          vec3 color = mix(vec3(0.80, 0.93, 0.90), vec3(0.40, 0.66, 0.58), uNight);
          gl_FragColor = vec4(color * (0.78 + 0.22 * r) + glint, (0.28 + 0.45 * smoothstep(0.5, 0.95, r) + glint) * vFade * smoothstep(1.0, 0.9, r));
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  drops.frustumCulled = false;
  drops.renderOrder = 10;
  drops.visible = false;
  return {
    drops,
    uniforms,
    burst(at: THREE.Vector3, power: number) {
      uniforms.uFrom.value.copy(at);
      uniforms.uPower.value = power;
      uniforms.uAge.value = 0;
    },
    update(dt: number) {
      uniforms.uAge.value += dt;
      drops.visible = uniforms.uAge.value < 1.6;
    },
    dispose() {
      geometry.dispose();
      drops.material.dispose();
    },
  };
}
