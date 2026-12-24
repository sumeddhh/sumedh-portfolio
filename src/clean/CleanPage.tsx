import { useEffect, useRef, useState } from 'react';
import { createGlass } from './glass';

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
  const glassRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => createGlass(glassRef.current!, canvasRef.current!, () => setTouched(true)), []);

  return (
    <main id="content" className="shell flex h-svh min-h-[24rem] flex-col pb-6 pt-[5.5rem] [@media(min-height:30rem)]:pt-24">
      {/* As wide as the tank can be before the picture would lose its top. */}
      <div className="mx-auto flex min-h-0 w-full flex-1 flex-col [@media(min-height:30rem)]:max-w-[calc((100svh-15rem)*1.72)]">
        <h1 className="text-2xl font-semibold tracking-tight md:text-4xl">Clean the glass</h1>

        <div aria-hidden="true" className="mx-[6%] mt-3 h-5 shrink-0 border-x-2 border-t-[7px] border-muted opacity-60" />
        <div
          ref={glassRef}
          tabIndex={0}
          role="application"
          aria-label="Stained fish tank glass. Hold the arrow keys to wipe it, or press Tab to leave."
          className="group relative min-h-0 flex-1 cursor-none touch-none select-none overflow-hidden border-x-2 border-[#dcebe5]/60"
        >
          <Tank theme="light" water="bg-[linear-gradient(#cde2db_9%,#a9cfc6_9%,#7fb3a6)]" />
          <Tank theme="dark" water="bg-[linear-gradient(#3b5a52_9%,#5b9488_9%,#234840)]" />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          <p
            className={`pointer-events-none absolute left-1/2 top-1/2 w-max max-w-[94%] -translate-x-1/2 -translate-y-1/2 rounded-lg bg-page px-4 py-2.5 text-center transition-opacity duration-300 md:text-lg ${touched ? 'opacity-0' : ''}`}
          >
            Give it a wipe.
            <span className="hidden text-muted group-focus-visible:block">Arrow keys work too.</span>
          </p>
        </div>
        <div aria-hidden="true" className="-mx-0.5 h-2 shrink-0 rounded-b bg-muted opacity-60" />

        <p className="meta mt-3">The water at home is hard, so my real tank gets these stains too.</p>
      </div>
    </main>
  );
}
