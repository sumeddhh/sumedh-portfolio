import { gsap } from 'gsap';
import { ArrowDown } from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { getTheme, subscribeTheme } from '../lib/theme';
import { hasWebGL, measureFrameTime, pickQuality } from './quality';
import type { AquariumScene } from './scene';
import { StillTank } from './StillTank';
import { BUILT, EMPTY, MAX_WIDTH_PER_HEIGHT, PLACES, SCENES, SLOT, type SceneId, type TankState } from './story';
import { compactTimeline, inCorner, MIDDLE, stillChapters, wideTimeline } from './timeline';

const WIDE = '(min-width: 1024px)';
const CALM = '(prefers-reduced-motion: reduce)';
/** Skips every other frame on 120 Hz screens, which leaves room for scrolling. 60 to 90 Hz draws them all. */
const FRAME_MS = 10;
/** A press that moves further than this is a scroll or a drag, not a tap. */
const TAP_SLOP = 10;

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
export default function Aquarium({ feedRef }: { feedRef: RefObject<HTMLButtonElement | null> }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const [failed, setFailed] = useState(() => !hasWebGL());

  useEffect(() => {
    const host = hostRef.current;
    const shelf = shelfRef.current;
    const hint = hintRef.current;
    const feed = feedRef.current;
    if (!host || !shelf || !hint || !feed || failed) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 block h-full w-full opacity-0 transition-opacity duration-700';
    const wide = window.matchMedia(WIDE);
    const calm = window.matchMedia(CALM);
    const state: TankState = { ...PLACES.hero, ...EMPTY, shelf: 0 };
    // On load the tank starts filling by itself. This only holds back what the scroll position allows.
    const intro = { soil: 1, first: 1, hint: 1 };
    const light = { night: getTheme() === 'dark' ? 1 : 0 };
    const pointer = { x: 0, y: 0 };
    const aim = { x: 0, y: 0, active: false };

    let scene: AquariumScene | null = null;
    let stopTimeline = () => {};
    let ratio = 1;
    let solid = 0;
    let dirty = true;
    let disposed = false;
    let slow = 0;
    let slowMs = 24;
    let frames = 0;

    const resize = () => {
      if (!scene || !canvas.parentElement) return;
      const { clientWidth, clientHeight } = canvas.parentElement;
      scene.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, ratio), wide.matches ? MAX_WIDTH_PER_HEIGHT : 1, !wide.matches);
      dirty = true;
    };

    const attach = (parent: HTMLElement) => {
      if (canvas.parentElement === parent) return;
      parent.appendChild(canvas);
      resize();
    };

    // Small screens: what keeps the page's text out of the tank. A shelf across the screen, or a solid tank in the corner.
    const placeBackdrop = () => {
      const pinned = !wide.matches && canvas.parentElement === host;
      const shelfTop = (1 - state.shelf) * host.clientHeight;
      const tankTop = state.y * host.clientHeight - state.w * host.clientWidth * MIDDLE;
      shelf.style.transform = `translateY(${shelfTop}px)`;
      shelf.style.opacity = String(Math.min(1, state.shelf * 12));
      // As soon as the tank rises above the shelf's fade, the page would show through the glass.
      solid = pinned ? Math.min(1, Math.max(0, (shelfTop - tankTop - 40) / 24)) : 0;
      // Stones fade in just above the tank, so nothing falls across the text.
      const top = Math.min(shelfTop, tankTop - 12);
      canvas.style.maskImage = pinned ? `linear-gradient(transparent calc(${top}px - 3rem), #000 calc(${top}px - 1.5rem))` : '';
    };

    const setUp = () => {
      stopTimeline();
      stopTimeline = () => {};
      if (!calm.matches) {
        attach(host);
        stopTimeline = wide.matches
          ? wideTimeline(state, () => (dirty = true))
          : compactTimeline(state, findSlots(), host.clientHeight);
      } else {
        const slots = findSlots();
        stopTimeline = stillChapters((id) => {
          // Small screens: in the page for the first and last chapter, in the corner in between.
          const slot = wide.matches ? undefined : slots.get(id);
          const place = slot ? SLOT : wide.matches ? PLACES[id] : inCorner(host.clientHeight);
          Object.assign(state, PLACES[id], { shelf: 0 }, place, BUILT[id]);
          attach(slot ?? host);
          placeBackdrop();
          dirty = true;
        });
      }
      placeBackdrop();
      dirty = true;
    };

    // Struggling devices step down: resolution first, then shadows.
    const watchSpeed = (ms: number) => {
      if (++frames < 40 || ms > 250) return;
      slow = ms > slowMs ? slow + 1 : Math.max(0, slow - 2);
      if (slow < 45) return;
      slow = 0;
      if (ratio > 1) {
        ratio = Math.max(1, ratio - 0.5);
        resize();
      } else {
        scene?.disableShadows();
      }
    };

    const playIntro = () => {
      if (calm.matches || window.scrollY > window.innerHeight * 0.3) return;
      gsap
        .timeline({ delay: 0.3 })
        .fromTo(intro, { soil: 0 }, { soil: 1, duration: 1.7, ease: 'power1.inOut' }, 0)
        .fromTo(intro, { first: 0 }, { first: 1, duration: 1.5, ease: 'none' }, 1.1)
        .fromTo(intro, { hint: 0 }, { hint: 1, duration: 0.6, ease: 'none' }, 2.3);
    };

    // The real button is an invisible one that follows the tin, so it works with a keyboard too.
    const placeFeed = () => {
      const ready = state.fish > 0.9;
      feed.toggleAttribute('data-ready', ready);
      if (!scene || !ready) return;
      const box = canvas.getBoundingClientRect();
      const { x, top, bottom } = scene.tinBox();
      const tall = (bottom - top) * box.height;
      const half = tall * 0.38;
      const middle = box.left + x * box.width;
      feed.style.transform = `translate(${middle - half}px, ${box.top + top * box.height}px)`;
      feed.style.width = `${half * 2}px`;
      feed.style.height = `${tall}px`;
    };
    const onFeed = () => scene?.pour();
    const onFeedFocus = () => {
      if (state.fish < 0.9) window.scrollTo({ top: document.documentElement.scrollHeight });
    };

    let previous = '';
    let last = 0;
    const tick = (time: number) => {
      if (!scene || document.hidden) return;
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
      const now = [...Object.values(state), ...Object.values(intro), light.night].join();
      if (!dirty && !alive && (still || !settling) && now === previous) return;
      previous = now;
      dirty = false;
      placeBackdrop();
      hint.style.opacity = String(intro.hint * Math.max(0, 1 - window.scrollY / (window.innerHeight * 0.15)));
      const shown = { ...state, soil: Math.min(state.soil, intro.soil), first: Math.min(state.first, intro.first) };
      scene.render({ state: shown, night: light.night, solid, dt: still ? 0 : Math.min(ms / 1000, 0.05), pointer, lure: aim.active });
      placeFeed();
      if (!still) watchSpeed(ms);
    };

    /** The part of the finished tank under the pointer, unless something clickable is in front of it. */
    const touched = (event: PointerEvent) => {
      if (!scene || calm.matches || state.fish < 0.9) return null;
      if ((event.target as Element).closest?.('a, button, input, textarea, .chat-panel')) return null;
      const box = canvas.getBoundingClientRect();
      return scene.touch(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    };

    let press: { x: number; y: number } | null = null;
    const onPress = (event: PointerEvent) => {
      press = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
    };
    const onRelease = (event: PointerEvent) => {
      const tapped = press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < TAP_SLOP;
      press = null;
      if (!tapped) return;
      const part = touched(event);
      if (part === 'top') scene?.feed();
      if (part === 'glass') scene?.tap();
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      aim.x = (event.clientX / window.innerWidth) * 2 - 1;
      aim.y = 1 - (event.clientY / window.innerHeight) * 2;
      aim.active = true;
      document.documentElement.toggleAttribute('data-over-tank', touched(event) !== null);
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

    feed.addEventListener('click', onFeed);
    feed.addEventListener('focus', onFeedFocus);
    const unsubscribeTheme = subscribeTheme(onTheme);
    const rebuild = gsap.delayedCall(0.2, setUp).pause();
    const observer = new ResizeObserver(() => {
      resize();
      rebuild.restart(true);
    });

    setUp();
    import('./scene')
      .then(async ({ createScene }) => {
        if (disposed) return;
        const quality = pickQuality(!wide.matches);
        const created = createScene(canvas, quality);
        const [frameTime] = await Promise.all([measureFrameTime(), created.warmUp()]);
        if (disposed) return created.dispose();
        slowMs = Math.min(48, Math.max(24, frameTime * 1.4));
        ratio = quality.pixelRatio;
        scene = created;
        // Draw the finished tank once while hidden, so nothing stutters the first time it appears.
        scene.render({ state: { ...PLACES.contact, ...BUILT.contact, shelf: 0 }, night: light.night, solid: 1, dt: 0, pointer, lure: false });
        setUp();
        resize();
        observer.observe(document.body);
        playIntro();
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
    window.addEventListener('pointerdown', onPress);
    window.addEventListener('pointerup', onRelease);
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      disposed = true;
      gsap.ticker.remove(tick);
      gsap.killTweensOf([light, intro]);
      rebuild.kill();
      observer.disconnect();
      stopTimeline();
      unsubscribeTheme();
      feed.removeEventListener('click', onFeed);
      feed.removeEventListener('focus', onFeedFocus);
      canvas.removeEventListener('webglcontextlost', onLost);
      calm.removeEventListener('change', setUp);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPress);
      window.removeEventListener('pointerup', onRelease);
      document.documentElement.removeAttribute('data-over-tank');
      document.documentElement.removeEventListener('pointerleave', onLeave);
      scene?.dispose();
      canvas.remove();
    };
  }, [failed, feedRef]);

  if (failed) return <StillTank />;
  // Only its children are visible. Otherwise iPhone Safari takes the shelf's colour for a bottom bar, and keeps
  // painting it around the address bar, which cuts the page off there.
  return (
    <div ref={hostRef} data-tank aria-hidden="true" className="pointer-events-none invisible fixed inset-x-0 bottom-0 z-20 h-svh lg:z-0 [&>*]:visible">
      <div ref={shelfRef} className="tank-shelf absolute inset-0 translate-y-full lg:hidden" />
      <div className="absolute inset-0 mx-auto max-w-page motion-reduce:hidden">
        <p ref={hintRef} className="meta absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap opacity-0 lg:bottom-8 lg:left-[74%]">
          Scroll to build the tank <ArrowDown size={16} />
        </p>
      </div>
    </div>
  );
}
