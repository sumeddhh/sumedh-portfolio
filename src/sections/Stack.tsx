import { stack } from '../content';

export function Stack() {
  return (
    <section id="stack" className="shell py-16 lg:py-[20vh]">
      <div className="lg:w-[54%]">
        <h2 className="heading">Stack & Tools</h2>
        <p className="mt-5 text-xl text-muted">What I use at work right now:</p>
        <p className="mt-3 font-display font-semibold leading-[1.12] tracking-display text-accent [font-size:clamp(1.75rem,3.1vw,3rem)]">
          {stack.flatMap(({ now }) => now).join(', ')}
        </p>
        <p className="mt-14 text-xl text-muted lg:mt-20">And what I've worked with before:</p>
        <dl className="mt-5 border-t border-line">
          {stack.filter(({ before }) => before.length).map(({ category, before }) => (
            <div key={category} className="grid gap-x-8 gap-y-1 border-b border-line py-4 md:grid-cols-[10.5rem_1fr]">
              <dt className="text-muted">{category}</dt>
              <dd>{before.join(', ')}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-muted">Plus plenty more over the years, depending on the client.</p>
      </div>
    </section>
  );
}
