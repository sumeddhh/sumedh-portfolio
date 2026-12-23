import { TankSlot } from '../components/TankSlot';
import { stack } from '../content';

export function Stack() {
  return (
    <section id="stack" className="shell py-24 lg:py-[20vh]">
      <div className="lg:w-[54%]">
        <h2 className="heading">Stack & Tools</h2>
        <p className="mt-5 max-w-[46ch] text-xl leading-normal text-muted">
          The <span className="font-semibold text-accent">green ones</span> are what I use at work right now. I've worked with
          the rest before.
        </p>
        <TankSlot scene="stack" className="mt-10" />
        <dl className="mt-12 border-t border-line lg:mt-16">
          {stack.map(({ category, now, before }) => (
            <div key={category} className="grid gap-x-8 gap-y-2 border-b border-line py-5 md:grid-cols-[10.5rem_1fr]">
              <dt className="text-muted md:pt-0.5">{category}</dt>
              <dd className="text-lg leading-relaxed">
                {now.length > 0 && (
                  <span className="font-semibold text-accent">
                    <span className="sr-only">Using now: </span>
                    {now.join(', ')}
                    <span aria-hidden="true">, </span>
                    <span className="sr-only">. Used before: </span>
                  </span>
                )}
                {before.join(', ')}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
