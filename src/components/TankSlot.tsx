/** Small screens: the empty area the tank fills at the start and end of the page. */
export function TankSlot({ scene, className = '' }: { scene: 'hero' | 'contact'; className?: string }) {
  return <div data-tank-slot={scene} aria-hidden="true" className={`tank-slot pointer-events-none relative -mx-6 flex-1 md:mx-0 lg:hidden ${className}`} />;
}
