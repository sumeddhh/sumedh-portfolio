import { LINKEDIN } from '../content';

export function About() {
  return (
    <section id="about" className="shell py-16 lg:min-h-[145vh] lg:py-[22vh]">
      <div className="lg:ml-[41%]">
        <h2 className="heading">About</h2>
        <p className="mt-6 max-w-[38ch] text-[1.375rem] leading-[1.45] tracking-tight md:text-[1.625rem] lg:mt-8">
          I've been building web apps for 6 years, and right now I'm a frontend engineer at Flockjay. Before that I was at
          GritFeat for over five and a half years. I joined as a junior and grew into a senior contributor.
        </p>
        <div className="mt-14 grid items-end gap-10 sm:grid-cols-[3fr_2fr] lg:mt-16 lg:gap-12">
          <img
            src="/about_portrait.jpg"
            alt="Sumedh in a dark three-piece suit, standing by a balcony railing"
            width={747}
            height={1024}
            loading="lazy"
            data-reveal
            className="aspect-[4/5] w-full rounded-lg object-cover object-[45%_60%]"
          />
          <div className="space-y-6 text-lg text-muted">
            <p>
              Frontend is my main thing, but I've also worked on backends, done UX, mentored junior engineers and helped
              with hiring.
            </p>
            <p>
              Outside work I take photos, shoot and edit videos, and keep a planted tank. I put fish in it on day one,
              before the water was ready, and they all died. A few months later it was full of fish, plants and driftwood.
            </p>
            <p>
              <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="link">LinkedIn</a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
