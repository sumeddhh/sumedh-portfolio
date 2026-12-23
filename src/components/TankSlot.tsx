import type { SceneId } from '../aquarium/story';

/** On small screens the tank sits in the page here. On wide screens it has its own lane. */
export function TankSlot({ scene, className = '' }: { scene: SceneId; className?: string }) {
  return <div data-tank-slot={scene} aria-hidden="true" className={`tank-slot -mx-6 aspect-[10/9] max-h-[60svh] md:mx-auto md:max-w-2xl lg:hidden ${className}`} />;
}
