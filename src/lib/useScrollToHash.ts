import { useEffect } from 'react';

/** The browser looks for a link's #target before React has drawn it, so this looks again. */
export function useScrollToHash() {
  useEffect(() => {
    const { hash } = window.location;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);
}
