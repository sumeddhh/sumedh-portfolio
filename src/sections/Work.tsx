import { ProjectSketch } from '../components/ProjectSketch';
import { TankSlot } from '../components/TankSlot';
import { flockjay, projects } from '../content';
import { openChat } from '../lib/chat';

export function Work() {
  return (
    <section id="work" className="shell py-24 lg:pb-[18vh] lg:pt-[20vh]">
      <div className="lg:w-[57%]">
        <h2 className="heading">Highlighted Work</h2>

        <article className="mt-10 lg:mt-16">
          <p className="text-muted">Where I work now</p>
          <h3 className="mt-2 font-semibold leading-none tracking-[-0.04em] [font-size:clamp(3.25rem,6.6vw,6.25rem)]">Flockjay</h3>
          <p className="mt-6 max-w-[48ch] text-xl leading-normal text-muted">
            A sales enablement platform. I'm on the frontend team, and these are some of the things I've worked on:
          </p>
          <ul className="mt-8 border-t border-line">
            {flockjay.areas.map((area) => (
              <li key={area} className="border-b border-line py-4 text-xl font-medium tracking-tight md:text-2xl">
                {area}
              </li>
            ))}
          </ul>
          <p className="meta mt-5">{flockjay.tech.join(', ')}</p>
        </article>

        <TankSlot scene="work" className="mt-16" />

        <ul className="mt-20 grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:mt-36">
          {projects.map((project, i) => (
            <li key={project.id} className={`project ${i % 2 ? 'sm:mt-24' : ''}`}>
              <div className="overflow-hidden rounded-lg bg-surface">
                <ProjectSketch id={project.id} />
              </div>
              <div className="mt-4 flex items-baseline justify-between gap-4">
                <h3 className="text-xl font-semibold tracking-tight">{project.title}</h3>
                <span className="meta shrink-0">Under NDA</span>
              </div>
              <p className="mt-1.5 text-muted">{project.summary}</p>
              <p className="meta mt-3">{project.tech.join(', ')}</p>
            </li>
          ))}
        </ul>

        <article className="mt-24 border-t border-line pt-8">
          <h3 className="text-xl font-semibold tracking-tight">This site</h3>
          <p className="mt-2 max-w-[46ch] text-muted">I built this too. It has an AI assistant you can chat with, and a blog.</p>
          <p className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
            <a href="/blog" className="link">Read the blog</a>
            <button type="button" onClick={openChat} className="link">Talk to AI</button>
          </p>
        </article>
      </div>
    </section>
  );
}
