import { useEffect, useRef, useState } from 'react';
import { hasWebGL } from '../aquarium/quality';

type Swim = Awaited<ReturnType<typeof import('./swim').createSwim>>;

/** Stays mounted once opened, so going back and forth doesn't rebuild the tank. */
export function FishView({ active, stains }: { active: boolean; stains: () => HTMLCanvasElement | undefined }) {
  const viewRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const [swim, setSwim] = useState<Swim>();
  const [failed, setFailed] = useState(() => !hasWebGL());
  const [moved, setMoved] = useState(false);
  const [wasted, setWasted] = useState<number | null>(null);

  useEffect(() => {
    if (failed) return;
    // A canvas can't be used for 3D again after it's been let go, so every try gets its own.
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing';
    hostRef.current!.append(canvas);
    let made: Swim | undefined;
    let gone = false;
    import('./swim')
      .then(({ createSwim }) => (gone ? undefined : createSwim({ view: viewRef.current!, canvas, stick: stickRef.current!, veil: veilRef.current! }, () => setMoved(true), setWasted)))
      .then((created) => {
        made = created;
        if (gone) made?.destroy();
        else setSwim(created);
      })
      .catch((error: unknown) => {
        console.error('The fish view could not start:', error);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      made?.destroy();
      canvas.remove();
    };
  }, [failed]);

  // So the arrow keys work right away.
  useEffect(() => {
    if (active) viewRef.current?.focus({ preventScroll: true });
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const glass = stains();
    if (!swim || !glass) return;
    swim.start(glass);
    return swim.stop;
  }, [active, swim, stains]);

  return (
    <div
      ref={viewRef}
      tabIndex={0}
      role="application"
      aria-label="Inside the fish tank. Arrow keys swim, space goes up, shift goes down. Press Tab to leave."
      className={`absolute inset-0 touch-none select-none bg-surface ${active ? '' : 'invisible'}`}
    >
      <div
        ref={hostRef}
        className={`absolute inset-0 transition duration-700 ${swim ? '' : 'opacity-0'} ${wasted ? 'brightness-[0.7] contrast-125 grayscale' : ''}`}
      />
      {/* The edges of what a fish can see. */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-[radial-gradient(farthest-corner,transparent_55%,rgba(6,34,28,0.32))] ${swim ? '' : 'opacity-0'}`} />
      <div ref={veilRef} aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-0" />
      <div
        ref={stickRef}
        aria-hidden="true"
        className={`absolute bottom-4 left-4 hidden h-28 w-28 touch-none place-items-center rounded-full border-2 border-[rgba(247,247,242,0.7)] bg-[rgba(10,30,24,0.3)] [@media(pointer:coarse)]:grid ${wasted ? 'opacity-0' : ''}`}
      >
        <div className="h-14 w-14 rounded-full bg-[rgba(247,247,242,0.92)] shadow-lg" />
      </div>
      {wasted && (
        <div className="wasted pointer-events-none absolute inset-0 grid place-items-center">
          <div className="w-full bg-[linear-gradient(90deg,transparent,rgba(0,0,0,0.72)_22%,rgba(0,0,0,0.72)_78%,transparent)] py-4 text-center md:py-7">
            <p role="status" className="wasted-word font-display text-6xl font-extrabold uppercase leading-none text-[#c9252d] md:text-8xl">
              Wasted
            </p>
            <p aria-hidden="true" className="mt-2 font-medium tabular-nums text-[#f7f7f2] md:mt-4 md:text-lg">
              Respawning in {wasted}
            </p>
          </div>
        </div>
      )}
      <p
        className={`pointer-events-none absolute left-1/2 top-[4.25rem] w-max sm:top-6 max-w-[94%] -translate-x-1/2 rounded-lg bg-page px-4 py-2.5 text-center transition-opacity duration-300 md:text-lg ${moved && swim ? 'opacity-0' : ''}`}
      >
        {failed && "Your browser can't draw this one, sorry."}
        {!failed && !swim && 'Getting in...'}
        {!failed && swim && (
          <>
            <span className="hidden [@media(pointer:coarse)]:inline">Stick to swim, drag to look.</span>
            <span className="[@media(pointer:coarse)]:hidden">Arrow keys to swim, drag to look. Space goes up, shift goes down.</span>
          </>
        )}
      </p>
    </div>
  );
}
