import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createFish } from './fish';
import { createFood } from './food';
import { createHardscape } from './hardscape';
import { createPlants } from './plants';
import type { Quality } from './quality';
import { createUniforms } from './shaders';
import { PAGE_WIDTH, type TankState } from './story';
import { createSubstrate, CUT_FACE } from './substrate';
import { createGround, createLamp, createTank, INNER, TANK } from './tank';
import { createTin } from './tin';
import { createWater, FULL } from './water';

const FOV = 22;
const DISTANCE = 12.5;
const TARGET = new THREE.Vector3(0, 1.08, 0);
const lerp = THREE.MathUtils.lerp;
const rad = THREE.MathUtils.degToRad;

export interface Frame {
  state: TankState;
  /** 0 is daylight, 1 is lights out with the lamp on. */
  night: number;
  /** Seconds since the last frame, or 0 for a still. */
  dt: number;
  /** Pointer in the viewport, -1 to 1, already smoothed. */
  pointer: { x: number; y: number };
  /** 0 to 1: how much the tank hides the page behind it. */
  solid: number;
  /** Whether the pointer should attract the fish. */
  lure: boolean;
  /** Looks through this camera instead of the page's, for swimming inside the tank. The fish come to `lure`. */
  inside?: { camera: THREE.PerspectiveCamera; lure: THREE.Vector3 | null };
}

/** `close` adds detail that only shows from inside the tank: veins, scales, and the surface seen from below. */
export function createScene(canvas: HTMLCanvasElement, quality: Quality, close = false) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = quality.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = environment;

  const uniforms = createUniforms();
  const cut = new THREE.Plane(new THREE.Vector3(0, 0, -1), INNER.d / 2);
  const clip = [cut];

  const tank = createTank(uniforms);
  const lamp = createLamp(uniforms);
  const substrate = createSubstrate(uniforms, clip, quality.granules);
  const hardscape = createHardscape(uniforms, clip, quality.stoneDetail);
  const plants = createPlants(uniforms, clip, quality.density, quality.shadows);
  const water = createWater(uniforms);
  const fish = createFish(uniforms, quality.fish, close);
  const food = createFood(uniforms);
  const tin = createTin((x) => food.drop(x));
  scene.add(createGround(uniforms), tank.group, lamp.group, substrate.group, hardscape.group, plants.group, water.group, fish.group, food.group, tin.group);

  if (close) {
    // Down on the table, where you can see what it stands on.
    tin.group.position.y = -0.058;
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) object.material.defines = { ...object.material.defines, CLOSE_UP: '' };
    });
  }

  // One key light plays both parts: window sun by day, tank lamp by night.
  const key = new THREE.DirectionalLight();
  key.castShadow = quality.shadows;
  key.shadow.mapSize.setScalar(quality.shadowMap);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 1, far: 14 });
  const fill = new THREE.HemisphereLight();
  scene.add(key, key.target, fill);
  key.target.position.copy(TARGET);

  const sun = { position: new THREE.Vector3(-3.4, 6.4, 4.2), color: new THREE.Color('#fff3dd') };
  const led = { position: new THREE.Vector3(0.2, 8, 0.9), color: new THREE.Color('#fffaf2') };
  const sky = { day: new THREE.Color('#f4f7f0'), night: new THREE.Color('#4b5a55') };
  const bounce = { day: new THREE.Color('#8b8573'), night: new THREE.Color('#10130f') };

  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 40);
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.3);
  const front = new THREE.Plane(new THREE.Vector3(0, 0, 1), -TANK.d / 2);
  const lure = new THREE.Vector3();
  const touch = new THREE.Vector3();
  let width = 1;
  let height = 1;
  let maxWidthPerHeight = 1;
  let compact = false;
  let time = 0;
  let shadowed = '';

  const aim = ({ state, pointer }: Frame) => {
    const az = rad(state.az + pointer.x * 2);
    const el = rad(state.el - pointer.y);
    camera.position
      .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
      .multiplyScalar(DISTANCE)
      .add(TARGET);
    camera.lookAt(TARGET);
    camera.aspect = width / height;
    // Tank width in pixels drives the zoom, capped so it always fits the height.
    const pixelsPerUnit = height / (2 * DISTANCE * Math.tan(rad(FOV / 2)));
    const page = Math.min(width, PAGE_WIDTH);
    const target = Math.min(state.w * page, height * maxWidthPerHeight);
    camera.zoom = target / (TANK.w * 1.04 * pixelsPerUnit);
    // Shifting the view instead of the tank keeps the perspective identical wherever it sits.
    camera.setViewOffset(width, height, (0.5 - state.x) * page, (0.5 - state.y) * height, width, height);
    tank.sort(state.az);
  };

  return {
    scene,

    /**
     * Compiles the shaders in the background. Safari can take seconds over this on a first visit,
     * and drawing before it's done freezes the page.
     */
    async warmUp() {
      const meshes: (THREE.Mesh | THREE.Points)[] = [];
      scene.traverse((object) => (object instanceof THREE.Mesh || object instanceof THREE.Points) && meshes.push(object));
      const isCut = ({ material }: THREE.Mesh | THREE.Points) => Boolean((material as THREE.Material).clippingPlanes);
      const compile = (mesh: THREE.Mesh | THREE.Points) => renderer.compileAsync(mesh, camera, scene);
      const whole = meshes.filter((mesh) => !isCut(mesh)).map(compile);
      // Compiling uses the number of clipping planes from the last render, so an empty one sets it for the cut materials.
      renderer.clippingPlanes = clip;
      renderer.render(new THREE.Scene(), camera);
      const cutAway = meshes.filter(isCut).map(compile);
      renderer.clippingPlanes = [];
      await Promise.all([...whole, ...cutAway]);
    },

    resize(w: number, h: number, ratio: number, widthPerHeight: number, small: boolean) {
      compact = small;
      maxWidthPerHeight = widthPerHeight;
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    },

    /** What is under a point on the canvas (-1 to 1): the open top, the glass, or nothing. */
    touch(x: number, y: number): 'top' | 'glass' | null {
      ray.setFromCamera(ndc.set(x, y), camera);
      if (!ray.ray.intersectPlane(front, touch) || Math.abs(touch.x) > TANK.w / 2) return null;
      if (touch.y < 0 || touch.y > TANK.h + 0.4) return null;
      return touch.y > FULL - 0.2 ? 'top' : 'glass';
    },

    /** Drops food where the top was last touched. */
    feed() {
      food.drop(touch.x);
    },

    /** The tin does the feeding. */
    pour: tin.pour,
    tinBox: () => tin.box(camera),

    /** Startles the fish at the last touched point. */
    tap() {
      fish.startle(touch);
    },

    disableShadows() {
      key.castShadow = false;
    },

    render(frame: Frame) {
      const { state, night, solid, dt, inside } = frame;
      time += dt;
      uniforms.uTime.value = time;
      uniforms.uNight.value = night;
      uniforms.uSolid.value = solid;
      tank.backing.visible = solid > 0;
      uniforms.uSoil.value = state.soil;
      uniforms.uGrowth.value = state.growth;
      uniforms.uRoots.value = state.roots;

      const cutZ = lerp(INNER.d / 2, CUT_FACE, state.cut);
      cut.constant = cutZ + 0.002;
      substrate.update(state.soil, cutZ, state.cut > 0.98 ? state.roots : 0);
      hardscape.update(state.first, state.stones, state.wood);
      plants.update(state.growth);
      water.update(state.water);

      key.position.lerpVectors(sun.position, led.position, night);
      key.color.lerpColors(sun.color, led.color, night);
      key.intensity = lerp(3.0, 5.4, night);
      fill.color.lerpColors(sky.day, sky.night, night);
      fill.groundColor.lerpColors(bounce.day, bounce.night, night);
      fill.intensity = lerp(0.95, 0.38, night);
      scene.environmentIntensity = lerp(0.42, 0.08, night);
      renderer.toneMappingExposure = lerp(1.0, 1.0, night);
      lamp.beam.visible = night > 0.01;

      if (!inside) {
        aim(frame);
        camera.updateMatrixWorld();
      }

      let lured: THREE.Vector3 | null = inside?.lure ?? null;
      if (frame.lure && state.fish > 0.5) {
        ray.setFromCamera(ndc.set(frame.pointer.x, frame.pointer.y), camera);
        const hit = ray.ray.intersectPlane(plane, lure);
        if (hit && Math.abs(hit.x) < TANK.w / 2 + 0.2 && hit.y > 0.3 && hit.y < TANK.h + 0.3) lured = hit;
      }
      fish.update(state.fish * (state.water > 0.75 ? 1 : 0), Math.min(dt, 0.05), time, lured, food.flakes, inside?.camera.position);
      food.update(dt, time);
      tin.update(dt === 0 ? 0 : THREE.MathUtils.smoothstep(state.fish, 0.5, 1), compact, night, dt);

      // Nothing that moves by itself casts a shadow, so they only change while the tank is being built or the light moves.
      const built = [state.soil, state.first, state.stones, state.wood, state.growth, state.cut, state.water, night].join();
      if (dt === 0 || built !== shadowed) {
        renderer.shadowMap.needsUpdate = true;
        shadowed = built;
      }

      renderer.render(scene, inside?.camera ?? camera);
    },

    dispose() {
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach((m: THREE.Material) => m.dispose());
        object.customDepthMaterial?.dispose();
        if (object instanceof THREE.InstancedMesh) object.dispose();
      });
      tin.dispose();
      environment.dispose();
      renderer.dispose();
    },
  };
}

export type AquariumScene = ReturnType<typeof createScene>;
