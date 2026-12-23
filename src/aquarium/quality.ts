export interface Quality {
  pixelRatio: number;
  shadows: boolean;
  shadowMap: number;
  granules: number;
  /** Plant count multiplier. */
  density: number;
  stoneDetail: number;
  fish: number;
}

const FULL: Quality = { pixelRatio: 1.5, shadows: true, shadowMap: 1536, granules: 6000, density: 1, stoneDetail: 24, fish: 16 };
const LIGHT: Quality = { pixelRatio: 1.75, shadows: false, shadowMap: 512, granules: 2200, density: 0.55, stoneDetail: 18, fish: 9 };

export const pickQuality = (compact: boolean): Quality =>
  compact || (navigator.hardwareConcurrency ?? 8) <= 4 ? LIGHT : FULL;

export function hasWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}
