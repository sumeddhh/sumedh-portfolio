import * as THREE from 'three';
import { smoothstep } from './random';
import { TANK } from './tank';

const RADIUS = 0.2;
const HEIGHT = 0.5;
const LID = 0.1;
/** Seconds for the whole trip, and the part of it spent tipped over the water. */
const TRIP = 2;
const POUR = 0.4;

function drawLabel(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  c.fillStyle = '#efe9da';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#3e7055';
  c.fillRect(0, h * 0.62, w, h * 0.38);
  // The middle of the texture faces the visitor.
  c.save();
  c.translate(w / 2, h * 0.33);
  c.fillStyle = '#e2622a';
  c.beginPath();
  c.ellipse(12, 0, 74, 40, 0, 0, Math.PI * 2);
  c.moveTo(-50, 0);
  c.lineTo(-104, -40);
  c.lineTo(-92, 0);
  c.lineTo(-104, 40);
  c.fill();
  c.fillStyle = '#efe9da';
  c.beginPath();
  c.arc(52, -8, 8, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.fillStyle = '#f7f7f2';
  c.font = '700 62px "Hanken Grotesk Variable", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('Fish food', w / 2, h * 0.82);
}

function shadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!;
  const fade = c.createRadialGradient(32, 32, 6, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,0.42)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = fade;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** A tin of fish food standing by the tank. It hops up and tips itself over the water. */
export function createTin(onPour: (x: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 400;
  drawLabel(canvas);
  const label = new THREE.CanvasTexture(canvas);
  label.colorSpace = THREE.SRGBColorSpace;
  label.anisotropy = 4;
  document.fonts.load('700 62px "Hanken Grotesk Variable"').then(() => {
    drawLabel(canvas);
    label.needsUpdate = true;
  });

  const paper = new THREE.MeshStandardMaterial({ map: label, roughness: 0.55, emissive: '#ffffff', emissiveMap: label });
  const plastic = new THREE.MeshStandardMaterial({ color: '#e2622a', roughness: 0.5, emissive: '#e2622a' });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS, RADIUS, HEIGHT, 40, 1), paper);
  // Turned a little towards the middle, where the camera is.
  body.rotation.y = Math.PI - 0.2;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS * 1.05, RADIUS * 1.05, LID, 40), plastic);
  lid.position.y = (HEIGHT + LID) / 2;
  const tin = new THREE.Group();
  tin.add(body, lid);

  const shadowMap = shadowTexture();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  const group = new THREE.Group();
  group.add(tin, shadow);

  const rest = new THREE.Vector3();
  const over = new THREE.Vector3();
  const corner = new THREE.Vector3();
  let trip = 0;
  let poured = true;

  return {
    group,

    pour() {
      if (trip > 0) return;
      trip = TRIP;
      poured = false;
    },

    /** Beside the tank when there's room, otherwise in front of its corner. */
    update(shown: number, inFront: boolean, night: number, dt: number) {
      group.visible = shown > 0.001;
      if (!group.visible) return;
      // The lamp lights the tank, not the tin, so it gets a little help in the dark.
      paper.emissiveIntensity = plastic.emissiveIntensity = night * 0.3;
      rest.set(inFront ? 1.32 : TANK.w / 2 + 0.55, HEIGHT / 2, inFront ? TANK.d / 2 + 0.35 : 0.55);
      over.set(0.75, TANK.h + 0.42, TANK.d / 2 + 0.1);
      trip = Math.max(0, trip - dt);
      const t = trip > 0 ? 1 - trip / TRIP : 0;
      const away = smoothstep(0, 0.32, t) * (1 - smoothstep(0.68, 1, t));
      const tip = smoothstep(0.22, POUR, t) * (1 - smoothstep(0.6, 0.78, t));
      const shake = tip * Math.sin(t * 75) * 0.09;
      tin.position.lerpVectors(rest, over, away);
      tin.position.y += Math.sin(away * Math.PI) * 0.25 + shake * 0.5;
      tin.rotation.z = tip * 2.1 + shake;
      tin.scale.setScalar(shown);
      shadow.position.set(rest.x, 0.004, rest.z);
      shadow.scale.setScalar(RADIUS * 4.2 * shown * (1 - away * 0.9));
      if (!poured && t > POUR) {
        poured = true;
        onPour(over.x - 0.35);
      }
    },

    /** Where the tin stands on screen, in fractions of the canvas. */
    box(camera: THREE.Camera) {
      corner.set(rest.x, HEIGHT + LID, rest.z).project(camera);
      const top = (1 - corner.y) / 2;
      corner.set(rest.x, 0, rest.z).project(camera);
      return { x: (corner.x + 1) / 2, top, bottom: (1 - corner.y) / 2 };
    },

    dispose() {
      label.dispose();
      shadowMap.dispose();
    },
  };
}
