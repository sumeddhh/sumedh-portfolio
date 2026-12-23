import '@fontsource/gochi-hand/latin.css';
import type { Ref } from 'react';

const Arrow = ({ line, head, className }: { line: string; head: string; className: string }) => (
  <svg aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className={`absolute left-1/2 ${className}`}>
    <path pathLength={1} d={line} />
    <path pathLength={1} d={head} />
  </svg>
);

/**
 * The clickable area over the tin of fish food, which the 3D scene keeps in place, with a scribbled note.
 * The note sits above the tin, or under the tank on small screens. CSS hides it all when there is no live tank.
 */
export function FeedButton({ ref }: { ref: Ref<HTMLButtonElement> }) {
  return (
    <button ref={ref} type="button" className="feed fixed left-0 top-0 z-30 text-ink">
      <Arrow line="M54 10C34 3 11 12 8 43" head="M1 34L8 44L17 36" className="bottom-[calc(100%+0.375rem)] hidden h-[46px] w-[60px] lg:block" />
      <Arrow line="M-22 27C-6 30 4 22 3 6" head="M-5 13L3 4L11 12" className="top-[calc(100%+0.25rem)] h-[32px] w-[14px] overflow-visible lg:hidden" />
      <span className="absolute right-[calc(50%+1.75rem)] top-[calc(100%+0.875rem)] -rotate-2 whitespace-nowrap text-left font-hand text-[1.375rem] leading-none lg:bottom-[calc(100%+1.125rem)] lg:left-[calc(50%+4rem)] lg:right-auto lg:top-auto lg:-rotate-3 lg:text-[1.625rem]">
        <span className="hidden [@media(hover:hover)]:inline">Click</span>
        <span className="[@media(hover:hover)]:hidden">Tap</span> me to <br className="hidden lg:inline" />
        feed the fish!
      </span>
    </button>
  );
}
