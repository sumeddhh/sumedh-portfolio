import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useLayoutEffect, useRef } from 'react';
import Aquarium from './aquarium/Aquarium';
import { FeedButton } from './components/FeedButton';
import { About } from './sections/About';
import { Contact } from './sections/Contact';
import { Experience } from './sections/Experience';
import { Hero } from './sections/Hero';
import { Stack } from './sections/Stack';
import { Work } from './sections/Work';

gsap.registerPlugin(ScrollTrigger);

export default function HomePage() {
  const mainRef = useRef<HTMLElement>(null);
  const feedRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const media = gsap.matchMedia(mainRef);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        '[data-reveal]',
        { clipPath: 'inset(0% 0% 100% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: '[data-reveal]', start: 'top 92%', end: 'top 45%', scrub: 0.5 } },
      );
    });
    return () => media.revert();
  }, []);

  useEffect(() => {
    // Sections only exist once React has rendered, so honour links like /#work here.
    const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant' });
  }, []);

  return (
    <>
      <Aquarium feedRef={feedRef} />
      <main id="content" ref={mainRef} className="relative z-10">
        <Hero />
        <About />
        <Work />
        <Stack />
        <Experience />
        <Contact />
      </main>
      <FeedButton ref={feedRef} />
    </>
  );
}
