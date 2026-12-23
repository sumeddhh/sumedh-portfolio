export const SCENES = ['hero', 'about', 'work', 'stack', 'experience', 'contact'] as const;
export type SceneId = (typeof SCENES)[number];

/** Matches maxWidth.page in tailwind.config.js, so the tank stays on the same grid as the text. */
export const PAGE_WIDTH = 1664;

/** Tallest the tank may get next to the text, as tank width over viewport height. Keeps it off the footer. */
export const MAX_WIDTH_PER_HEIGHT = 0.74;

/** Where the tank sits (x and w are fractions of the page, y of the viewport) and how the camera looks at it. */
export interface Placement {
  x: number;
  y: number;
  /** Tank width as a fraction of page width. */
  w: number;
  /** Camera azimuth and elevation, in degrees. */
  az: number;
  el: number;
}

/** How built the tank is. Every value runs 0 to 1, except growth, which keeps filling out past 1. */
export interface Build {
  soil: number;
  stones: number;
  wood: number;
  growth: number;
  water: number;
  fish: number;
  /** Cross-section: how far the front of the substrate is cut away. */
  cut: number;
  roots: number;
}

export type TankState = Placement & Build;

export const EMPTY: Build = { soil: 0, stones: 0, wood: 0, growth: 0, water: 0, fish: 0, cut: 0, roots: 0 };

const HARDSCAPE: Build = { ...EMPTY, soil: 1, stones: 1, wood: 1 };

/** The finished state of each chapter. Used directly for reduced motion and as timeline targets. */
export const BUILT: Record<SceneId, Build> = {
  hero: EMPTY,
  about: HARDSCAPE,
  work: { ...HARDSCAPE, growth: 1 },
  stack: { ...HARDSCAPE, growth: 1, cut: 1, roots: 1 },
  experience: { ...HARDSCAPE, growth: 1.5, water: 1 },
  contact: { ...HARDSCAPE, growth: 1.5, water: 1, fish: 1 },
};

export const PLACES: Record<SceneId, Placement> = {
  hero: { x: 0.74, y: 0.55, w: 0.4, az: -30, el: 12 },
  about: { x: 0.215, y: 0.62, w: 0.3, az: 24, el: 15 },
  work: { x: 0.785, y: 0.56, w: 0.33, az: -20, el: 12 },
  stack: { x: 0.765, y: 0.55, w: 0.37, az: -34, el: 20 },
  experience: { x: 0.225, y: 0.56, w: 0.33, az: 26, el: 9 },
  contact: { x: 0.5, y: 0.65, w: 0.46, az: 0, el: 7 },
};

/** Framing inside an in-page slot, where the tank has the width to itself. */
export const SLOT = { x: 0.5, y: 0.48, w: 0.82 };

/** Slow turn while a chapter is being read, so the tank is never a still image. */
export const DRIFT: Partial<Record<SceneId, number>> = {
  about: 14,
  work: 22,
  stack: 30,
  experience: -20,
};
