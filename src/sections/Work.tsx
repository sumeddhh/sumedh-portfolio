import { ProjectSketch } from '../components/ProjectSketch';
import { flockjay, projects } from '../content';
import { openChat } from '../lib/chat';

export function Work() {
  return (
    <section id="work" className="shell py-16 lg:pb-[18vh] lg:pt-[20vh]">
      <div className="lg:w-[57%]">
        <h2 className="heading">Highlighted Work</h2>

        <article className="mt-10 lg:mt-16">
          <p className="text-muted">Where I work now</p>
          <h3 className="mt-2 font-semibold leading-none tracking-[-0.035em] [font-size:clamp(3.75rem,8vw,8rem)]">Flockjay</h3>
          <p className="mt-6 max-w-[48ch] text-xl leading-normal text-muted">
            A web app that helps sales teams get better at their jobs. I'm on the frontend team, and this is where most of my time goes:
          </p>
          <ul className="mt-8 border-t border-line">
            {flockjay.areas.map((area) => (
              <li key={area} className="border-b border-line py-4 font-display text-2xl font-semibold tracking-tight md:text-[1.75rem]">
                {area}
              </li>
            ))}
          </ul>
          <p className="meta mt-5">{flockjay.tech.join(', ')}</p>
        </article>

        <ul className="mt-20 space-y-16 lg:mt-28">
          {projects.map((project) => (
            <li key={project.id} className="project grid items-start gap-x-8 gap-y-4 sm:grid-cols-2">
              <div className="overflow-hidden rounded-lg bg-surface">
                <ProjectSketch id={project.id} />
              </div>
              <div>
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-xl font-semibold tracking-tight">{project.title}</h3>
                  <span className="meta shrink-0">Under NDA</span>
                </div>
                <p className="mt-1.5 text-muted">{project.summary}</p>
                <p className="meta mt-3">{project.tech.join(', ')}</p>
              </div>
            </li>
          ))}
        </ul>

        <article className="mt-24 border-t border-line pt-8">
          <h3 className="text-xl font-semibold tracking-tight">This site</h3>
          <p className="mt-2 max-w-[46ch] text-muted">I built this too. It has an AI assistant you can chat with, and a blog.</p>
          <p className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
            <a href="/blog" className="link">Read the blog</a>
            <button type="button" onClick={openChat} className="link">Talk to AI</button>
            <a href="/clean" className="link">Clean my fish tank</a>
          </p>
        </article>
      </div>
    </section>
  );
}
