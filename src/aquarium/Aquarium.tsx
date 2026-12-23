import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { getTheme, subscribeTheme } from '../lib/theme';
import { hasWebGL, pickQuality } from './quality';
import type { AquariumScene } from './scene';
import { StillTank } from './StillTank';
import { BUILT, EMPTY, MAX_WIDTH_PER_HEIGHT, PLACES, SCENES, SLOT, type SceneId, type TankState } from './story';
import { compactTimeline, stillChapters, wideTimeline } from './timeline';

const WIDE = '(min-width: 1024px)';
const CALM = '(prefers-reduced-motion: reduce)';
/** Skips every other frame on 120 Hz screens, which leaves room for scrolling. 60 to 90 Hz draws them all. */
const FRAME_MS = 10;

const findSlots = () =>
  new Map(
    SCENES.flatMap((id) => {
      const slot = document.querySelector<HTMLElement>(`[data-tank-slot="${id}"]`);
      return slot ? [[id, slot] as [SceneId, HTMLElement]] : [];
    }),
  );

/**
 * The one tank that runs through the page. React only mounts the canvas; everything that
 * moves is a plain object animated by GSAP, so scrolling never re-renders a component.
 */
export default function Aquarium() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(() => !hasWebGL());

  useEffect(() => {
    const host = hostRef.current;
    if (!host || failed) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'block h-full w-full opacity-0 transition-opacity duration-700';
    const wide = window.matchMedia(WIDE);
    const calm = window.matchMedia(CALM);
    const state: TankState = { ...PLACES.hero, ...EMPTY };
    const light = { night: getTheme() === 'dark' ? 1 : 0 };
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0, active: false };

    let scene: AquariumScene | null = null;
    let stopTimeline = () => {};
    let ratio = 1;
    let onScreen = true;
    let dirty = true;
    let disposed = false;
    let slow = 0;
    let frames = 0;

    const resize = () => {
      if (!scene || !canvas.parentElement) return;
      const { clientWidth, clientHeight } = canvas.parentElement;
      scene.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, ratio), wide.matches ? MAX_WIDTH_PER_HEIGHT : 1);
      dirty = true;
    };

    const attach = (parent: HTMLElement | null) => {
      onScreen = parent !== null;
      if (!parent || canvas.parentElement === parent) return;
      parent.appendChild(canvas);
      resize();
    };

    const setUp = () => {
      stopTimeline();
      stopTimeline = () => {};
      if (wide.matches) attach(host);
      if (calm.matches) {
        const slots = findSlots();
        stopTimeline = stillChapters((id) => {
          Object.assign(state, PLACES[id], BUILT[id], wide.matches ? {} : SLOT);
          if (!wide.matches) attach(slots.get(id) ?? null);
          dirty = true;
        });
      } else if (wide.matches) {
        stopTimeline = wideTimeline(state, () => (dirty = true));
      } else {
        stopTimeline = compactTimeline(state, findSlots(), attach);
      }
      dirty = true;
    };

    // Struggling devices step down: resolution first, then shadows.
    const watchSpeed = (ms: number) => {
      if (++frames < 40 || ms > 250) return;
      slow = ms > 24 ? slow + 1 : Math.max(0, slow - 2);
      if (slow < 45) return;
      slow = 0;
      if (ratio > 1) {
        ratio = Math.max(1, ratio - 0.5);
        resize();
      } else {
        scene?.disableShadows();
      }
    };

    let previous = '';
    let last = 0;
    const tick = (time: number) => {
      if (!scene || !onScreen || document.hidden) return;
      const ms = (time - last) * 1000;
      if (ms < FRAME_MS) return;
      last = time;
      const still = calm.matches;
      if (!still) {
        pointer.x += (aim.x - pointer.x) * Math.min(1, ms * 0.004);
        pointer.y += (aim.y - pointer.y) * Math.min(1, ms * 0.004);
      }
      const settling = Math.abs(aim.x - pointer.x) + Math.abs(aim.y - pointer.y) > 0.002;
      const alive = !still && (state.growth > 0 || state.water > 0);
      const now = `${Object.values(state).join()}${light.night}`;
      if (!dirty && !alive && (still || !settling) && now === previous) return;
      previous = now;
      dirty = false;
      scene.render({ state, night: light.night, dt: still ? 0 : Math.min(ms / 1000, 0.05), pointer, lure: aim.active });
      if (!still) watchSpeed(ms);
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      aim.x = (event.clientX / window.innerWidth) * 2 - 1;
      aim.y = 1 - (event.clientY / window.innerHeight) * 2;
      aim.active = true;
    };
    const onLeave = () => {
      aim.active = false;
      aim.x = 0;
      aim.y = 0;
    };

    // The room dims first, then the lamp comes up. Switching back is quicker.
    const onTheme = () => {
      const night = getTheme() === 'dark' ? 1 : 0;
      gsap.to(light, { night, duration: calm.matches ? 0 : night ? 1.5 : 1, ease: night ? 'power2.inOut' : 'power2.out', overwrite: true });
      dirty = true;
    };

    const unsubscribeTheme = subscribeTheme(onTheme);
    const rebuild = gsap.delayedCall(0.2, setUp).pause();
    const observer = new ResizeObserver(() => {
      resize();
      rebuild.restart(true);
    });

    import('./scene')
      .then(({ createScene }) => {
        if (disposed) return;
        const quality = pickQuality(!wide.matches);
        ratio = quality.pixelRatio;
        attach(host);
        scene = createScene(canvas, quality);
        // Draw the finished tank once while hidden, so nothing stutters the first time it appears.
        scene.render({ state: { ...PLACES.contact, ...BUILT.contact }, night: light.night, dt: 0, pointer, lure: false });
        setUp();
        resize();
        observer.observe(document.body);
        gsap.ticker.add(tick);
        requestAnimationFrame(() => canvas.classList.remove('opacity-0'));
      })
      .catch((error: unknown) => {
        console.error('Aquarium could not start:', error);
        if (!disposed) setFailed(true);
      });

    const onLost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    calm.addEventListener('change', setUp);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      disposed = true;
      gsap.ticker.remove(tick);
      gsap.killTweensOf(light);
      rebuild.kill();
      observer.disconnect();
      stopTimeline();
      unsubscribeTheme();
      canvas.removeEventListener('webglcontextlost', onLost);
      calm.removeEventListener('change', setUp);
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      scene?.dispose();
      canvas.remove();
    };
  }, [failed]);

  if (failed) return <StillTank />;
  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hidden h-screen lg:block" />;
}
