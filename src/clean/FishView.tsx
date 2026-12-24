import { useEffect, useRef, useState } from 'react';
import { hasWebGL } from '../aquarium/quality';

type Swim = Awaited<ReturnType<typeof import('./swim').createSwim>>;

/** Stays mounted once opened, so going back and forth doesn't rebuild the tank. */
export function FishView({ active, stains }: { active: boolean; stains: () => HTMLCanvasElement | undefined }) {
  const viewRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const [swim, setSwim] = useState<Swim>();
  const [failed, setFailed] = useState(() => !hasWebGL());
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    if (failed) return;
    // A canvas can't be used for 3D again after it's been let go, so every try gets its own.
    const canvas = document.createElement('canvas');
    canvas.className = 'absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing';
    hostRef.current!.append(canvas);
    let made: Swim | undefined;
    let gone = false;
    import('./swim')
      .then(({ createSwim }) => (gone ? undefined : createSwim(viewRef.current!, canvas, stickRef.current!, () => setMoved(true))))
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
      <div ref={hostRef} className={`absolute inset-0 transition-opacity duration-500 ${swim ? '' : 'opacity-0'}`} />
      <div
        ref={stickRef}
        aria-hidden="true"
        className="absolute bottom-4 left-4 hidden h-28 w-28 touch-none place-items-center rounded-full border-2 border-[rgba(247,247,242,0.7)] bg-[rgba(10,30,24,0.3)] [@media(pointer:coarse)]:grid"
      >
        <div className="h-14 w-14 rounded-full bg-[rgba(247,247,242,0.92)] shadow-lg" />
      </div>
      <p
        className={`pointer-events-none absolute left-1/2 top-6 w-max max-w-[94%] -translate-x-1/2 rounded-lg bg-page px-4 py-2.5 text-center transition-opacity duration-300 md:text-lg ${moved && swim ? 'opacity-0' : ''}`}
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
