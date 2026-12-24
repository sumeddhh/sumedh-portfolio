import { Maximize, Minimize } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FishView } from './FishView';
import { createGlass } from './glass';
import { useFullscreen } from './useFullscreen';

const FISH_HASH = '#fish';

const TABS = [
  { id: 'glass', label: 'Clean the glass', note: 'The water at home is hard, so my real tank gets these stains too.' },
  { id: 'fish', label: 'Be the fish', note: "Swim up fast and you can jump out. Mind where you land." },
] as const;
type Tab = (typeof TABS)[number]['id'];

const Tank = ({ theme, water }: { theme: 'light' | 'dark'; water: string }) => (
  <div className={`theme-${theme} absolute inset-0 ${water}`}>
    <img
      src={`/aquarium/clean-${theme}.webp`}
      alt=""
      loading="lazy"
      className="absolute inset-x-0 bottom-0 h-full w-full object-cover object-[50%_70%] portrait:h-[78%] portrait:[mask-image:linear-gradient(transparent,#000_35%)]"
    />
  </div>
);

export default function CleanPage() {
  const panelRef = useRef<HTMLDivElement>(null);
  const { full, toggle } = useFullscreen(panelRef);
  const layersRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<ReturnType<typeof createGlass>>(null);
  const [touched, setTouched] = useState(false);
  const [tab, setTab] = useState<Tab>(() => (window.location.hash === FISH_HASH ? 'fish' : 'glass'));
  const [beenIn, setBeenIn] = useState(tab === 'fish');

  useEffect(() => {
    const game = createGlass(layersRef.current!, () => setTouched(true));
    gameRef.current = game;
    return () => game.destroy();
  }, []);

  useEffect(() => gameRef.current?.pause(tab !== 'glass'), [tab]);

  const open = (next: Tab) => {
    setTab(next);
    if (next === 'fish') setBeenIn(true);
    window.history.replaceState(null, '', next === 'fish' ? FISH_HASH : window.location.pathname);
  };
  const resize = () => {
    toggle();
    // Back to the tank, or the arrow keys would stop working.
    panelRef.current!.querySelector<HTMLElement>('[role=application]:not(.invisible)')?.focus({ preventScroll: true });
  };
  const stains = useCallback(() => gameRef.current?.picture(), []);

  return (
    <main id="content" className="shell flex h-svh min-h-[24rem] flex-col pb-6 pt-[5.5rem] [@media(min-height:30rem)]:pt-24">
      <h1 className="sr-only">My fish tank</h1>
      {/* As wide as the tank can be before the picture would lose its top. */}
      <div className="mx-auto flex min-h-0 w-full flex-1 flex-col [@media(min-height:30rem)]:max-w-[calc((100svh-15rem)*1.72)]">
        <div role="group" aria-label="What to do" className="flex gap-5 font-display text-2xl font-semibold tracking-tight md:gap-8 md:text-4xl">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => open(id)}
              className="whitespace-nowrap text-muted opacity-80 transition hover:opacity-100 aria-pressed:text-ink aria-pressed:opacity-100"
            >
              {label}
            </button>
          ))}
        </div>

        <div aria-hidden="true" className="mx-[6%] mt-3 h-5 shrink-0 border-x-2 border-t-[7px] border-muted opacity-60" />
        <div
          ref={panelRef}
          className={`overflow-hidden bg-page ${full === 'page' ? 'absolute inset-x-0 top-0 z-50 h-dvh' : 'relative min-h-0 flex-1'} ${full ? '' : 'border-x-2 border-[#dcebe5]/60'}`}
        >
          <div
            onKeyDown={(event) => gameRef.current?.press(event.nativeEvent)}
            onKeyUp={(event) => gameRef.current?.release(event.nativeEvent)}
            onBlur={() => gameRef.current?.letGo()}
            tabIndex={0}
            role="application"
            aria-label="Stained fish tank glass. Hold the arrow keys to wipe it, or press Tab to leave."
            className={`group absolute inset-0 cursor-none touch-none select-none ${tab === 'glass' ? '' : 'invisible'}`}
          >
            <Tank theme="light" water="bg-[linear-gradient(#cde2db_9%,#a9cfc6_9%,#7fb3a6)]" />
            <Tank theme="dark" water="bg-[linear-gradient(#3b5a52_9%,#5b9488_9%,#234840)]" />
            <div ref={layersRef} className="absolute inset-0" />
            <p
              className={`pointer-events-none absolute left-1/2 top-1/2 w-max max-w-[94%] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-page px-4 py-2.5 text-center transition-opacity duration-300 md:text-lg ${touched ? 'opacity-0' : ''}`}
            >
              Give it a wipe.
              <span className="hidden text-muted group-focus-visible:block">Arrow keys work too.</span>
            </p>
          </div>
          {beenIn && <FishView active={tab === 'fish'} stains={stains} />}
          <button
            type="button"
            onClick={resize}
            aria-label={full ? 'Leave full screen' : 'Full screen'}
            title={full ? 'Leave full screen' : 'Full screen'}
            className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[rgba(10,30,24,0.4)] text-[#f7f7f2] transition-colors hover:bg-[rgba(10,30,24,0.65)]"
          >
            {full ? <Minimize size={20} /> : <Maximize size={20} />}
          </button>
        </div>
        <div aria-hidden="true" className="-mx-0.5 h-2 shrink-0 rounded-b bg-muted opacity-60" />

        <p className="meta mt-3">{TABS.find(({ id }) => id === tab)!.note}</p>
      </div>
    </main>
  );
}
