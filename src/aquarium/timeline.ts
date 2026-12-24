import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BUILT, DRIFT, PLACES, SCENES, type Build, type Placement, type SceneId, type TankState } from './story';

gsap.registerPlugin(ScrollTrigger);

type Key = keyof TankState;

const top = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

/** Adds explicit from/to segments, so jumping anywhere on the timeline gives the same tank. */
function createTrack(state: TankState) {
  const last = { ...state };
  const timeline = gsap.timeline({ paused: true });
  return {
    timeline,
    to(values: Partial<TankState>, start: number, end: number, ease = 'none') {
      const from: Partial<TankState> = {};
      for (const key of Object.keys(values) as Key[]) from[key] = last[key];
      const at = Math.max(0, start);
      timeline.fromTo(state, from, { ...values, ease, duration: Math.max(1, end - at), immediateRender: false }, at);
      Object.assign(last, values);
    },
  };
}

const pick = (scene: SceneId, ...keys: (keyof Build)[]) =>
  Object.fromEntries(keys.map((key) => [key, BUILT[scene][key]])) as Partial<Build>;

/** What gets built in each chapter, between the scroll positions where it arrives and leaves. */
function build(track: ReturnType<typeof createTrack>, id: SceneId, arrive: number, leave: number, vh: number) {
  if (id === 'about') {
    track.to(pick(id, 'stones'), arrive - vh * 0.7, Math.max(arrive + vh * 0.2, leave - vh * 0.12));
    track.to(pick(id, 'wood'), arrive + vh * 0.02, Math.max(arrive + vh * 0.35, leave + vh * 0.05));
  }
  if (id === 'work') track.to(pick(id, 'growth'), arrive - vh * 0.25, leave);
  if (id === 'stack') {
    track.to(pick(id, 'cut'), arrive - vh * 0.5, arrive - vh * 0.04, 'sine.inOut');
    track.to(pick(id, 'roots'), arrive - vh * 0.02, Math.max(arrive + vh * 0.4, leave - vh * 0.1));
  }
  if (id === 'experience') {
    track.to(pick(id, 'cut'), arrive - vh * 0.85, arrive - vh * 0.35, 'sine.inOut');
    track.to(pick(id, 'roots'), arrive - vh * 0.84, arrive - vh * 0.8);
    track.to(pick(id, 'water', 'growth'), arrive - vh * 0.2, leave - vh * 0.1);
  }
  if (id === 'contact') track.to(pick(id, 'fish'), arrive - vh * 0.6, arrive - vh * 0.02);
}

/**
 * Wide screens: one scrubbed timeline, measured in scroll pixels. The tank changes lanes
 * as a section arrives, and the building happens while that section is being read.
 */
export function wideTimeline(state: TankState, onUpdate: () => void) {
  Object.assign(state, PLACES.hero, BUILT.hero, { shelf: 0 });
  const vh = window.innerHeight;
  const max = Math.max(1, ScrollTrigger.maxScroll(window));
  const track = createTrack(state);
  const sections = SCENES.map((id) => document.getElementById(id)!);
  const start = sections.map(top);
  const end = (i: number) => (i + 1 < start.length ? start[i + 1] : max + vh);

  SCENES.forEach((id, i) => {
    if (i === 0) return;
    const arrive = Math.min(start[i], max);
    const leave = end(i) - vh;
    track.to(PLACES[id], arrive - vh * 0.92, arrive - vh * 0.12, 'power2.inOut');
    const drift = DRIFT[id];
    if (drift && leave > arrive + vh * 0.2) track.to({ az: PLACES[id].az + drift }, arrive - vh * 0.1, leave + vh * 0.06, 'sine.inOut');

    build(track, id, arrive, leave, vh);
  });
  track.timeline.set({}, {}, max);

  const trigger = ScrollTrigger.create({ animation: track.timeline, start: 0, end: max, scrub: 0.7, onRefresh: onUpdate });
  // Land on the right state straight away after a reload or a jump to an anchor.
  track.timeline.progress(Math.min(1, window.scrollY / max));
  return () => {
    trigger.kill();
    track.timeline.kill();
  };
}

/** Drawn height of the tank and its centre, both relative to its width. */
const TALL = 0.86;
export const MIDDLE = 0.4;
/** Space above and below the tank together. */
const SPACE = 24;
/** In the corner: one fixed view, so the tank stands still while people read. */
const CORNER_VIEW = { az: -18, el: 10 };
const CORNER_MARGIN = 20;
/** The page finishes fading out this far below the top of an empty area. */
const FADE_IN = 40;
/** Room under the tank for the scroll hint in the hero, and the button at the end. */
const UNDER = { hero: 36, contact: 48 };

/** Screen height with a phone's address bar out of the way. */
function largestHeight() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;height:100lvh;visibility:hidden';
  document.body.append(probe);
  const height = probe.offsetHeight;
  probe.remove();
  return height || window.innerHeight;
}

/** CSS owns the height of the corner tank, because focused links have to stop above it. */
const cornerHeight = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom);

/** The small tank in the bottom right corner of a small screen, in the units of a placement. */
export function inCorner(vh: number): Placement & { shelf: number } {
  const room = cornerHeight();
  const width = (room - SPACE) / TALL;
  return {
    ...CORNER_VIEW,
    x: 1 - (CORNER_MARGIN + width / 2) / window.innerWidth,
    y: (vh - room + SPACE / 2 + width * MIDDLE) / vh,
    w: width / window.innerWidth,
    shelf: 0,
  };
}

/**
 * Small screens: the tank stands on a shelf at the bottom in the hero and at the end, and the page
 * scrolls behind it. While there is something to read it waits in the corner, with text beside it.
 */
export function compactTimeline(state: TankState, slots: Map<SceneId, HTMLElement>, vh: number) {
  const page = document.documentElement.scrollHeight;
  const max = Math.max(1, page - vh);
  // The page ends sooner once the browser's address bar has slid away.
  const land = Math.max(1, page - largestHeight());
  const vw = window.innerWidth;
  // Fills the empty area the page leaves for the tank, as it is on screen at the given scroll position.
  const inSlot = (id: 'hero' | 'contact', scroll: number) => {
    const slot = slots.get(id)!;
    const edge = top(slot) - scroll;
    const room = slot.offsetHeight - UNDER[id];
    const width = Math.min(vw * 0.8, (room - SPACE) / TALL);
    const y = edge + (room - width * TALL) / 2 + width * MIDDLE;
    return { ...PLACES[id], x: 0.5, y: y / vh, w: width / vw, shelf: 1 - (edge + FADE_IN) / vh };
  };

  Object.assign(state, BUILT.hero, inSlot('hero', 0));
  const track = createTrack(state);
  const start = SCENES.map((id) => top(document.getElementById(id)!));

  SCENES.forEach((id, i) => {
    if (i === 0) return;
    const last = id === 'contact';
    const arrive = last ? land : Math.min(start[i], land);
    const leave = last ? land : Math.max(arrive, start[i + 1] - vh);
    if (id === 'about') track.to(inCorner(vh), 0, arrive * 0.7, 'sine.inOut');
    if (last) {
      // The canvas is pinned to the bottom of the screen, so this holds with or without the address bar.
      track.to(inSlot(id, max), land - vh * 0.5, land, 'sine.inOut');
    }
    build(track, id, arrive, leave, vh);
  });
  track.timeline.set({}, {}, max);

  const trigger = ScrollTrigger.create({ animation: track.timeline, start: 0, end: max, scrub: 0.35 });
  track.timeline.progress(Math.min(1, window.scrollY / max));
  return () => {
    trigger.kill();
    track.timeline.kill();
  };
}

/** Reduced motion: no scrubbing. Each chapter simply shows its finished state. */
export function stillChapters(onChapter: (id: SceneId) => void) {
  const triggers = SCENES.map((id) =>
    ScrollTrigger.create({
      trigger: `#${id}`,
      start: 'top 55%',
      end: 'bottom 55%',
      onToggle: ({ isActive }) => isActive && onChapter(id),
    }),
  );
  const line = window.innerHeight * 0.55;
  const current = [...SCENES].reverse().find((id) => document.getElementById(id)!.getBoundingClientRect().top <= line);
  onChapter(current ?? 'hero');
  return () => triggers.forEach((t) => t.kill());
}
