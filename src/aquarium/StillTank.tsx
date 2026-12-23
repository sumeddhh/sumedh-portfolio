import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAX_WIDTH_PER_HEIGHT, PLACES, SCENES, type SceneId } from './story';
import { stillChapters } from './timeline';

/** Pre-rendered frames of the same tank, for browsers without WebGL. */
const Frame = ({ id }: { id: SceneId }) => (
  <>
    <img src={`/aquarium/${id}-light.webp`} alt="" loading="lazy" className="still theme-light absolute inset-0 h-full w-full object-contain" />
    <img src={`/aquarium/${id}-dark.webp`} alt="" loading="lazy" className="still theme-dark absolute inset-0 h-full w-full object-contain" />
  </>
);

export function StillTank() {
  const [active, setActive] = useState<SceneId>('hero');
  const [slots, setSlots] = useState<[SceneId, Element][]>([]);

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setSlots(
        SCENES.flatMap((id) => {
          const slot = document.querySelector(`[data-tank-slot="${id}"]`);
          return slot ? [[id, slot] as [SceneId, Element]] : [];
        }),
      ),
    );
    const stop = stillChapters(setActive);
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 mx-auto hidden max-w-page lg:block">
        {SCENES.map((id) => {
          const { x, y, w } = PLACES[id];
          return (
            <div
              key={id}
              className={`absolute aspect-[5/4] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500 ${id === active ? '' : 'opacity-0'}`}
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `min(${w * 118}%, ${MAX_WIDTH_PER_HEIGHT * 118}vh)` }}
            >
              <Frame id={id} />
            </div>
          );
        })}
      </div>
      {slots.map(([id, slot]) => createPortal(<Frame id={id} />, slot, id))}
    </>
  );
}
