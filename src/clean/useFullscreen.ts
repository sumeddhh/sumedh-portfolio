import { useCallback, useEffect, useState, type RefObject } from 'react';

// iPhones can't do it, and iPads leave again as soon as you swipe down.
const isIOS = () => CSS.supports('-webkit-touch-callout', 'none');

/** Real full screen where that works. Elsewhere `full` is 'page': the element should cover the page by itself. */
export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [full, setFull] = useState<false | 'screen' | 'page'>(false);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement ? 'screen' : false);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (full !== 'page') return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setFull(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.body.style.overflow = 'hidden';
    // Everything it covers has to be out of reach too.
    const covered: Element[] = [];
    for (let at: Element | null = ref.current; at && at !== document.body; at = at.parentElement) {
      covered.push(...[...at.parentElement!.children].filter((other) => other !== at && !other.hasAttribute('inert')));
    }
    covered.forEach((other) => other.setAttribute('inert', ''));
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      covered.forEach((other) => other.removeAttribute('inert'));
      window.removeEventListener('keydown', onKey);
    };
  }, [full, ref]);

  const toggle = useCallback(() => {
    if (full === 'page') setFull(false);
    else if (full) void document.exitFullscreen();
    else if (isIOS() || !document.fullscreenEnabled) setFull('page');
    else ref.current!.requestFullscreen().catch(() => setFull('page'));
  }, [full, ref]);

  return { full, toggle };
}
