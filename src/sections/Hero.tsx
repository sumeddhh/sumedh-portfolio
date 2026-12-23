import { TankSlot } from '../components/TankSlot';

export function Hero() {
  return (
    <section id="hero" className="shell relative flex min-h-svh flex-col pb-10 pt-28 lg:justify-center lg:pb-16">
      <div className="lg:w-[48%]">
        <h1 className="font-semibold leading-[0.96] tracking-[-0.03em] [font-size:clamp(3.25rem,6.3vw,7.25rem)]">
          Sup, I'm <br />
          Sumedh Bajracharya.
        </h1>
        <p className="mt-6 max-w-[34ch] text-xl leading-normal text-muted">
          Frontend engineer in Kathmandu, mostly React and TypeScript.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#work" className="btn-solid">View work</a>
          <a href="#contact" className="btn-quiet">Contact</a>
        </div>
      </div>
      <TankSlot scene="hero" className="min-h-[14rem]" />
    </section>
  );
}
