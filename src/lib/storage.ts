/** Browser storage that never throws. With cookies blocked, even looking at it is an error. */
type Area = 'localStorage' | 'sessionStorage';

export function load(area: Area, key: string) {
  try {
    return window[area].getItem(key);
  } catch {
    return null;
  }
}

export function save(area: Area, key: string, value: string) {
  try {
    window[area].setItem(key, value);
  } catch {
    // It just won't be remembered.
  }
}
