import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BUILT, DRIFT, PLACES, SCENES, SLOT, type Build, type SceneId, type TankState } from './story';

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

/**
 * Wide screens: one scrubbed timeline, measured in scroll pixels. The tank changes lanes
 * as a section arrives, and the building happens while that section is being read.
 */
export function wideTimeline(state: TankState, onUpdate: () => void) {
  Object.assign(state, PLACES.hero, BUILT.hero);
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

    if (id === 'about') {
      track.to(pick(id, 'soil'), arrive - vh * 0.75, arrive - vh * 0.08);
      track.to(pick(id, 'stones'), arrive - vh * 0.22, Math.max(arrive + vh * 0.2, leave - vh * 0.12));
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

/**
 * Small screens: the tank lives inside the page, in a slot per chapter, and the same
 * canvas is handed from slot to slot. Building happens as each slot scrolls into view.
 */
export function compactTimeline(state: TankState, slots: Map<SceneId, HTMLElement>, onSlot: (slot: HTMLElement | null) => void) {
  const framed = (id: SceneId): Partial<TankState> => ({ ...SLOT, az: PLACES[id].az, el: PLACES[id].el });
  Object.assign(state, BUILT.hero, framed('hero'));
  const vh = window.innerHeight;
  const max = Math.max(1, ScrollTrigger.maxScroll(window));
  const track = createTrack(state);
  const triggers: ScrollTrigger[] = [];

  let previous = 0;
  SCENES.forEach((id, i) => {
    const slot = slots.get(id);
    if (!slot) return;
    const y = top(slot);
    const enter = Math.max(previous, y - vh);
    const settled = Math.min(max, y + slot.offsetHeight / 2 - vh * 0.48);
    if (i > 0) {
      track.to(framed(id), enter - 2, enter - 1);
      const { soil, stones, wood, ...rest } = BUILT[id];
      if (id === 'about') {
        const span = settled - enter;
        track.to({ soil }, enter + span * 0.15, enter + span * 0.6);
        track.to({ stones }, enter + span * 0.5, settled + span * 0.15);
        track.to({ wood }, enter + span * 0.75, settled + span * 0.3);
      } else if (id === 'stack') {
        track.to({ cut: rest.cut }, enter, enter + (settled - enter) * 0.5);
        track.to({ roots: rest.roots }, enter + (settled - enter) * 0.52, settled);
      } else {
        track.to({ cut: rest.cut, roots: rest.roots }, enter - 1, enter);
        track.to({ growth: rest.growth, water: rest.water, fish: rest.fish }, enter + 1, settled);
      }
    }
    previous = y + slot.offsetHeight;
    triggers.push(
      ScrollTrigger.create({
        start: Math.max(0, y - vh * 1.05),
        end: Math.max(1, y + slot.offsetHeight + vh * 0.05),
        onToggle: ({ isActive }) => {
          if (isActive) onSlot(slot);
          else if (!triggers.some((t) => t.isActive)) onSlot(null);
        },
      }),
    );
  });
  track.timeline.set({}, {}, max);
  triggers.push(ScrollTrigger.create({ animation: track.timeline, start: 0, end: max, scrub: 0.4 }));
  track.timeline.progress(Math.min(1, window.scrollY / max));
  const visible = [...slots.values()].find((slot) => {
    const box = slot.getBoundingClientRect();
    return box.bottom > 0 && box.top < vh;
  });
  onSlot(visible ?? null);

  return () => {
    triggers.forEach((t) => t.kill());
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
